-- Applied to dedicated Neon database besuden, project dawn-brook-49862628.
-- No credentials or invitation code stored here.
CREATE SCHEMA IF NOT EXISTS studio_access;
CREATE TABLE IF NOT EXISTS studio_access.config(singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),owner_hash text NOT NULL CHECK(length(owner_hash)=64),artist_hash text CHECK(artist_hash IS NULL OR length(artist_hash)=64),enabled boolean NOT NULL DEFAULT false,revision bigint NOT NULL DEFAULT 0,updated_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS studio_access.sessions(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),token_hash text NOT NULL UNIQUE CHECK(length(token_hash)=64),role text NOT NULL CHECK(role IN ('owner','artist')),device text NOT NULL CHECK(length(device)<=100),browser text NOT NULL CHECK(length(browser)<=100),network_prefix text CHECK(network_prefix IS NULL OR length(network_prefix)<=80),network_seen_at timestamptz,created_at timestamptz NOT NULL DEFAULT now(),last_seen timestamptz NOT NULL DEFAULT now(),expires_at timestamptz NOT NULL,revoked_at timestamptz);
CREATE INDEX IF NOT EXISTS sessions_active_idx ON studio_access.sessions(role,expires_at) WHERE revoked_at IS NULL;
CREATE TABLE IF NOT EXISTS studio_access.rate_limits(scope text NOT NULL,subject text NOT NULL,window_no bigint NOT NULL,attempts integer NOT NULL CHECK(attempts>0),PRIMARY KEY(scope,subject,window_no));
CREATE TABLE IF NOT EXISTS studio_access.audit(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,event text NOT NULL,actor_session uuid,target_session uuid,at timestamptz NOT NULL DEFAULT now());
REVOKE ALL ON SCHEMA studio_access FROM PUBLIC;
REVOKE ALL ON ALL TABLES IN SCHEMA studio_access FROM PUBLIC;
-- Runtime role besuden_access_runtime has read_write access to this schema only.

-- PIN migration: private link hashes, never plaintext credentials.
ALTER TABLE studio_access.config ADD COLUMN IF NOT EXISTS owner_link_hash text CHECK(owner_link_hash IS NULL OR length(owner_link_hash)=64);
ALTER TABLE studio_access.config ADD COLUMN IF NOT EXISTS owner_pin_hash text CHECK(owner_pin_hash IS NULL OR length(owner_pin_hash)=64);
ALTER TABLE studio_access.config ADD COLUMN IF NOT EXISTS artist_pin_hash text CHECK(artist_pin_hash IS NULL OR length(artist_pin_hash)=64);

-- Device enrollment, additive migration.
CREATE TABLE IF NOT EXISTS studio_access.person_invites(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),name text NOT NULL CHECK(length(name) BETWEEN 1 AND 100),key_hash text NOT NULL UNIQUE CHECK(length(key_hash)=64),pin_hash text NOT NULL CHECK(length(pin_hash)=64),enabled boolean NOT NULL DEFAULT true,attempts integer NOT NULL DEFAULT 0 CHECK(attempts BETWEEN 0 AND 5),created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS studio_access.connected_devices(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),invite_id uuid NOT NULL REFERENCES studio_access.person_invites(id),key_hash text NOT NULL UNIQUE CHECK(length(key_hash)=64),pin_hash text NOT NULL CHECK(length(pin_hash)=64),device text NOT NULL CHECK(length(device)<=100),browser text NOT NULL CHECK(length(browser)<=100),network_prefix text,network_seen_at timestamptz,created_at timestamptz NOT NULL DEFAULT now(),last_seen timestamptz NOT NULL DEFAULT now(),expires_at timestamptz NOT NULL,revoked_at timestamptz,attempts integer NOT NULL DEFAULT 0 CHECK(attempts BETWEEN 0 AND 5));
CREATE TABLE IF NOT EXISTS studio_access.enrollment_challenges(token_hash text PRIMARY KEY CHECK(length(token_hash)=64),invite_id uuid NOT NULL REFERENCES studio_access.person_invites(id),expires_at timestamptz NOT NULL,used_at timestamptz);
ALTER TABLE studio_access.sessions ADD COLUMN IF NOT EXISTS device_id uuid REFERENCES studio_access.connected_devices(id);
CREATE INDEX IF NOT EXISTS session_device_idx ON studio_access.sessions(device_id) WHERE revoked_at IS NULL;
GRANT SELECT,INSERT,UPDATE ON studio_access.person_invites,studio_access.connected_devices,studio_access.enrollment_challenges TO besuden_access_runtime;

-- Reproducible invitation keys; private HMAC secret lives only in server configuration.
ALTER TABLE studio_access.person_invites ADD COLUMN IF NOT EXISTS link_seed text CHECK(link_seed IS NULL OR length(link_seed)=64);
ALTER TABLE studio_access.enrollment_challenges ADD COLUMN IF NOT EXISTS invite_key_hash text CHECK(invite_key_hash IS NULL OR length(invite_key_hash)=64);

-- Owner-confirmed removal, with narrow function privilege and transactional referential cleanup.
CREATE OR REPLACE FUNCTION studio_access.remove_person_access(p_actor_hash text, p_invite_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'pg_catalog', 'studio_access'
AS $function$
DECLARE
  v_actor uuid;
BEGIN
  SELECT s.id INTO v_actor
  FROM studio_access.sessions s
  WHERE s.token_hash=p_actor_hash AND s.role='owner'
    AND s.revoked_at IS NULL AND s.expires_at>now()
    AND s.last_seen>now()-interval '2 hours'
    AND (s.device_id IS NULL OR EXISTS (
      SELECT 1 FROM studio_access.connected_devices d
      WHERE d.id=s.device_id AND d.revoked_at IS NULL AND d.expires_at>now()
    ))
  FOR UPDATE;
  IF NOT FOUND THEN RETURN false; END IF;
  PERFORM 1 FROM studio_access.person_invites WHERE id=p_invite_id FOR UPDATE;
  IF NOT FOUND THEN RETURN false; END IF;
  -- Block concurrent device unlocks and enrollment before removing credentials.
  PERFORM d.id FROM studio_access.connected_devices d WHERE d.invite_id=p_invite_id ORDER BY d.id FOR UPDATE;
  IF to_regclass('studio_access.exhibition_requests') IS NOT NULL THEN
    DELETE FROM studio_access.exhibition_requests r
    WHERE r.session_id IN (SELECT s.id FROM studio_access.sessions s JOIN studio_access.connected_devices d ON d.id=s.device_id WHERE d.invite_id=p_invite_id);
  END IF;
  DELETE FROM studio_access.sessions s WHERE s.device_id IN (SELECT d.id FROM studio_access.connected_devices d WHERE d.invite_id=p_invite_id);
  DELETE FROM studio_access.enrollment_challenges WHERE invite_id=p_invite_id;
  DELETE FROM studio_access.connected_devices WHERE invite_id=p_invite_id;
  DELETE FROM studio_access.person_invites WHERE id=p_invite_id;
  INSERT INTO studio_access.audit(event,actor_session) VALUES ('invitation_deleted',v_actor);
  RETURN true;
END
$function$
;
REVOKE ALL ON FUNCTION studio_access.remove_person_access(text,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION studio_access.remove_person_access(text,uuid) TO besuden_access_runtime;

-- Versioned, peppered scrypt PIN verifiers; legacy upgraded on successful verification.
ALTER TABLE studio_access.person_invites ADD COLUMN IF NOT EXISTS pin_version smallint NOT NULL DEFAULT 1 CHECK(pin_version IN (1,2));
ALTER TABLE studio_access.connected_devices ADD COLUMN IF NOT EXISTS pin_version smallint NOT NULL DEFAULT 1 CHECK(pin_version IN (1,2));
ALTER TABLE studio_access.config ADD COLUMN IF NOT EXISTS owner_pin_version smallint NOT NULL DEFAULT 1 CHECK(owner_pin_version IN (1,2));


-- Invitation lifecycle: one successful device enrollment, with a bounded seven-day link.
-- Existing invitations receive a seven-day migration window; existing active devices
-- are still detected by the enrollment queries and cannot be duplicated.
ALTER TABLE studio_access.person_invites
  ADD COLUMN IF NOT EXISTS expires_at timestamptz NOT NULL DEFAULT (now()+interval '7 days');
ALTER TABLE studio_access.person_invites
  ADD COLUMN IF NOT EXISTS consumed_at timestamptz;
CREATE INDEX IF NOT EXISTS person_invites_expiry_idx
  ON studio_access.person_invites(expires_at) WHERE enabled AND consumed_at IS NULL;


-- Initial gallery scope and explicit artist ranks.
-- The current product has one known gallery; future galleries use their own stable IDs.
CREATE TABLE IF NOT EXISTS studio_access.galleries(
  id text PRIMARY KEY CHECK(id ~ '^[a-z][a-z0-9-]{2,63}$'),
  name text NOT NULL CHECK(length(name) BETWEEN 1 AND 120),
  created_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO studio_access.galleries(id,name)
VALUES('eckhard-besuden','Eckhard Besuden')
ON CONFLICT(id) DO NOTHING;

ALTER TABLE studio_access.person_invites
  ADD COLUMN IF NOT EXISTS gallery_id text REFERENCES studio_access.galleries(id);
ALTER TABLE studio_access.person_invites
  ADD COLUMN IF NOT EXISTS rank smallint NOT NULL DEFAULT 6 CHECK(rank IN (5,6));
UPDATE studio_access.person_invites
SET gallery_id='eckhard-besuden'
WHERE gallery_id IS NULL;
ALTER TABLE studio_access.person_invites
  ALTER COLUMN gallery_id SET NOT NULL;

CREATE TABLE IF NOT EXISTS studio_access.gallery_memberships(
  invite_id uuid NOT NULL REFERENCES studio_access.person_invites(id) ON DELETE CASCADE,
  gallery_id text NOT NULL REFERENCES studio_access.galleries(id),
  rank smallint NOT NULL CHECK(rank IN (5,6)),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY(invite_id,gallery_id)
);
INSERT INTO studio_access.gallery_memberships(invite_id,gallery_id,rank)
SELECT id,gallery_id,rank FROM studio_access.person_invites
ON CONFLICT(invite_id,gallery_id) DO UPDATE SET rank=EXCLUDED.rank;

ALTER TABLE studio_access.connected_devices
  ADD COLUMN IF NOT EXISTS gallery_id text REFERENCES studio_access.galleries(id);
ALTER TABLE studio_access.connected_devices
  ADD COLUMN IF NOT EXISTS rank smallint CHECK(rank IN (5,6));
UPDATE studio_access.connected_devices d
SET gallery_id=i.gallery_id,rank=i.rank
FROM studio_access.person_invites i
WHERE d.invite_id=i.id AND d.gallery_id IS NULL;
ALTER TABLE studio_access.connected_devices
  ALTER COLUMN gallery_id SET NOT NULL;
ALTER TABLE studio_access.connected_devices
  ALTER COLUMN rank SET NOT NULL;

ALTER TABLE studio_access.sessions
  ADD COLUMN IF NOT EXISTS gallery_id text REFERENCES studio_access.galleries(id);
ALTER TABLE studio_access.sessions
  ADD COLUMN IF NOT EXISTS rank smallint;
UPDATE studio_access.sessions s
SET gallery_id=d.gallery_id,rank=d.rank
FROM studio_access.connected_devices d
WHERE s.device_id=d.id AND s.role='artist' AND s.gallery_id IS NULL;
UPDATE studio_access.sessions SET rank=1 WHERE role='owner' AND rank IS NULL;
DO $migration$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname='sessions_rank_role_check'
      AND conrelid='studio_access.sessions'::regclass
  ) THEN
    ALTER TABLE studio_access.sessions
      ADD CONSTRAINT sessions_rank_role_check
      CHECK((role='owner' AND rank=1 AND gallery_id IS NULL) OR (role='artist' AND ((rank IN (5,6) AND gallery_id IS NOT NULL) OR (rank IS NULL AND gallery_id IS NULL))));
  END IF;
END
$migration$;
GRANT SELECT ON studio_access.galleries TO besuden_access_runtime;
GRANT SELECT,INSERT,UPDATE ON studio_access.gallery_memberships TO besuden_access_runtime;


-- Issuer-selected, independently bounded invitation and device lifetimes.
ALTER TABLE studio_access.person_invites
  ADD COLUMN IF NOT EXISTS invite_duration_days smallint NOT NULL DEFAULT 7
  CHECK(invite_duration_days IN (1,3,7));
ALTER TABLE studio_access.person_invites
  ADD COLUMN IF NOT EXISTS device_duration_days smallint NOT NULL DEFAULT 90
  CHECK(device_duration_days IN (30,90,180,365));

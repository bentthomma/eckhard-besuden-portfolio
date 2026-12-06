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

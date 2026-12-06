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

BEGIN;
CREATE TABLE IF NOT EXISTS invitations (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),token_hash text UNIQUE NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),expires_at timestamptz NOT NULL,revoked_at timestamptz
);
CREATE TABLE IF NOT EXISTS sessions (
 token_hash text PRIMARY KEY, invitation_id uuid NOT NULL REFERENCES invitations ON DELETE CASCADE,
 expires_at timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS sessions_expiry ON sessions(expires_at);
CREATE TABLE IF NOT EXISTS replies (
 invitation_id uuid PRIMARY KEY REFERENCES invitations ON DELETE CASCADE,
 choice text NOT NULL CHECK(choice IN ('yes','time','friends')),
 note text CHECK(char_length(note)<=500),created_at timestamptz NOT NULL DEFAULT now()
);
COMMIT;

CREATE TABLE IF NOT EXISTS revoked_jwt_tokens (
    token_hash VARCHAR(64) PRIMARY KEY,
    expires_at_epoch BIGINT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_revoked_jwt_tokens_expiry ON revoked_jwt_tokens (expires_at_epoch);

CREATE TABLE IF NOT EXISTS revoked_user_sessions (
    user_id UUID PRIMARY KEY,
    revoked_at_epoch BIGINT NOT NULL
);

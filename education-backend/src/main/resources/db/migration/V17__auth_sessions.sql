-- Mỗi lần đăng nhập là một phiên (một thiết bị). Refresh token mang id phiên (sid) và jti;
-- chỉ jti hiện tại của phiên mới làm mới được. Dùng lại jti cũ = token bị lộ -> thu hồi phiên.
CREATE TABLE auth_sessions (
    id UUID PRIMARY KEY,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    current_jti UUID NOT NULL,
    previous_jti UUID,
    rotated_at TIMESTAMP WITH TIME ZONE,
    user_agent VARCHAR(255),
    ip_address VARCHAR(64),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    last_used_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP,
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
    revoked_at TIMESTAMP WITH TIME ZONE
);

CREATE INDEX idx_auth_sessions_user_active ON auth_sessions(user_id) WHERE revoked_at IS NULL;

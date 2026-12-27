-- Xác thực 2 lớp (TOTP): bí mật được mã hoá AES-GCM trước khi lưu; mã dự phòng lưu dạng bcrypt.
ALTER TABLE users ADD COLUMN totp_secret VARCHAR(255);
ALTER TABLE users ADD COLUMN totp_enabled BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE users ADD COLUMN totp_last_step BIGINT;
ALTER TABLE users ADD COLUMN totp_recovery_codes TEXT;

-- Xác minh email bằng mã 6 số.
ALTER TABLE users ADD COLUMN email_verified BOOLEAN NOT NULL DEFAULT FALSE;

-- Nghị định 13/2023: xử lý dữ liệu cá nhân của trẻ em (dưới 16 tuổi) cần sự đồng ý của cha mẹ/người giám hộ.
-- NOT_REQUIRED: từ 16 tuổi hoặc tài khoản người lớn; PENDING/GRANTED/DENIED: tài khoản trẻ em.
ALTER TABLE users ADD COLUMN birth_year INT;
ALTER TABLE users ADD COLUMN parent_email VARCHAR(100);
ALTER TABLE users ADD COLUMN consent_status VARCHAR(20) NOT NULL DEFAULT 'NOT_REQUIRED';
ALTER TABLE users ADD COLUMN consent_updated_at TIMESTAMP WITH TIME ZONE;

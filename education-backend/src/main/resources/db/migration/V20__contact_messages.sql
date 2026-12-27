-- Tin nhắn từ form liên hệ. Trước đây chỉ ghi một dòng vào nhật ký kiểm toán nên admin không đọc được để trả lời.
CREATE TABLE contact_messages (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    full_name VARCHAR(100) NOT NULL,
    email VARCHAR(100) NOT NULL,
    phone VARCHAR(20),
    sender_role VARCHAR(30),
    grade VARCHAR(30),
    subject VARCHAR(150),
    message TEXT NOT NULL,
    client_ip VARCHAR(45),
    status VARCHAR(20) NOT NULL DEFAULT 'NEW',      -- NEW, READ, RESOLVED
    handled_by UUID REFERENCES users(id) ON DELETE SET NULL,
    handled_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_contact_messages_created ON contact_messages(created_at DESC);
CREATE INDEX idx_contact_messages_new ON contact_messages(created_at DESC) WHERE status = 'NEW';

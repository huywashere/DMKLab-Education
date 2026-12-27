-- Tài liệu tự nạp từ kho lưu trữ (Cloudinary): ghi mã tệp để lần quét sau không nạp trùng.
ALTER TABLE knowledge_documents ADD COLUMN IF NOT EXISTS source_ref VARCHAR(512);

CREATE UNIQUE INDEX IF NOT EXISTS ux_knowledge_documents_source_ref
    ON knowledge_documents (source_ref) WHERE source_ref IS NOT NULL;

-- DocRoute AI: Document classification, routing rules, and processing pipeline support

-- Routing rules table: maps document types to target departments
CREATE TABLE IF NOT EXISTS metadata.routing_rules (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    document_type TEXT NOT NULL,
    target_department TEXT NOT NULL,
    security_level TEXT NOT NULL DEFAULT 'confidential',
    priority INTEGER DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT now()
);

-- Document processing records: tracks AI pipeline results per document
CREATE TABLE IF NOT EXISTS metadata.document_processing (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    workspace_id UUID NOT NULL,
    file_name TEXT NOT NULL,
    file_path TEXT NOT NULL,
    file_type TEXT NOT NULL DEFAULT 'pdf', -- pdf, jpg, png
    file_size BIGINT DEFAULT 0,

    -- AI classification results
    document_type TEXT,
    security_level TEXT DEFAULT 'unclassified'
        CHECK (security_level IN ('unclassified', 'confidential', 'secret', 'top_secret')),
    ai_confidence REAL DEFAULT 0,
    ai_summary TEXT,
    assigned_department TEXT,
    extracted_text TEXT, -- OCR result

    -- Processing status
    status TEXT DEFAULT 'pending'
        CHECK (status IN ('pending', 'processing', 'completed', 'failed')),
    processing_steps JSONB DEFAULT '[]'::jsonb,
    error_message TEXT,

    -- Timestamps
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now(),
    completed_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_doc_processing_workspace ON metadata.document_processing(workspace_id);
CREATE INDEX IF NOT EXISTS idx_doc_processing_status ON metadata.document_processing(status);
CREATE INDEX IF NOT EXISTS idx_doc_processing_security ON metadata.document_processing(security_level);
CREATE INDEX IF NOT EXISTS idx_doc_processing_department ON metadata.document_processing(assigned_department);

-- Seed routing rules for Vietnamese government document types
INSERT INTO metadata.routing_rules (document_type, target_department, security_level, priority) VALUES
    ('land_use_request',     'Phòng Tài nguyên & Môi trường',     'confidential', 10),
    ('citizen_complaint',    'Phòng Tiếp công dân',               'confidential', 10),
    ('business_license',     'Phòng Đăng ký Kinh doanh',          'unclassified', 10),
    ('construction_permit',  'Phòng Quản lý Đô thị',              'unclassified', 10),
    ('tax_inquiry',          'Chi cục Thuế',                       'confidential', 10),
    ('legal_petition',       'Phòng Tư pháp',                     'secret',       10),
    ('general_inquiry',      'Văn phòng UBND',                    'unclassified',  5)
ON CONFLICT DO NOTHING;

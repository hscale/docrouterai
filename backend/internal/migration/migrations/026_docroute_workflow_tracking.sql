-- DocRoute AI: Add workflow execution tracking to document_processing
ALTER TABLE metadata.document_processing
  ADD COLUMN IF NOT EXISTS workflow_execution JSONB DEFAULT NULL;

-- Index for quick stats queries
CREATE INDEX IF NOT EXISTS idx_docroute_doc_type ON metadata.document_processing(document_type);
CREATE INDEX IF NOT EXISTS idx_docroute_status ON metadata.document_processing(status);
CREATE INDEX IF NOT EXISTS idx_docroute_dept ON metadata.document_processing(assigned_department);

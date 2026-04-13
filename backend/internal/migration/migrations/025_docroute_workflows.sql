-- DocRoute AI: Seed workflow definitions for document processing
-- These are inserted for all existing workspaces

-- Insert DocRoute workflow node types (global, workspace_id is NULL for builtins)
INSERT INTO metadata.workflow_node_type (type, label, description, icon, category, color, color_hex, config_schema, module_name)
VALUES
  ('docroute.documentUploaded', 'Document Uploaded', 'Fires when a new document is uploaded for AI processing',
   'M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12',
   'trigger', 'blue', '#3b82f6', '{"properties":{"fileType":{"type":"string","title":"File Type Filter","enum":["all","pdf","image"]}}}', 'docroute'),

  ('docroute.ocrExtract', 'Qwen OCR Extract', 'Extract text from scanned document using Qwen-VL-Plus vision model',
   'M15 12a3 3 0 11-6 0 3 3 0 016 0z M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z',
   'action', 'cyan', '#06b6d4', '{"properties":{"model":{"type":"string","enum":["qwen-vl-plus","qwen-vl-max"]},"language":{"type":"string","enum":["auto","vi","en"]}}}', 'docroute'),

  ('docroute.classify', 'Qwen AI Classify', 'Classify document type and security level using Qwen-Max',
   'M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z',
   'action', 'violet', '#8b5cf6', '{"properties":{"model":{"type":"string","enum":["qwen-max","qwen-plus"]},"enableMemorixBoost":{"type":"boolean","default":true}}}', 'docroute'),

  ('docroute.memorixSearch', 'Memorix Search', 'Search institutional memory for similar past documents',
   'M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z',
   'action', 'amber', '#f59e0b', '{"properties":{"topK":{"type":"number","default":5},"searchType":{"type":"string","enum":["documents","corrections","all"]}}}', 'docroute'),

  ('docroute.autoRoute', 'Auto-Route to Department', 'Route document to correct department based on classification',
   'M13 5l7 7-7 7M5 5l7 7-7 7',
   'action', 'blue', '#3b82f6', '{"properties":{"fallbackDepartment":{"type":"string","default":"Văn phòng UBND"}}}', 'docroute'),

  ('docroute.summarize', 'Qwen AI Summarize', 'Generate structured Vietnamese summary using Qwen-Max',
   'M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z',
   'action', 'green', '#22c55e', '{"properties":{"model":{"type":"string","enum":["qwen-max","qwen-plus"]},"language":{"type":"string","enum":["vi","en"]}}}', 'docroute'),

  ('docroute.securityCheck', 'Security Clearance Check', 'Verify officer has clearance for document security level',
   'M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z',
   'action', 'red', '#ef4444', '{"properties":{"requiredRole":{"type":"string","enum":["viewer","member","editor","admin"]}}}', 'docroute'),

  ('docroute.memorixStore', 'Store in Institutional Memory', 'Save document and AI results to Memorix for future learning',
   'M8 7v8a2 2 0 002 2h6M8 7V5a2 2 0 012-2h4.586a1 1 0 01.707.293l4.414 4.414a1 1 0 01.293.707V15a2 2 0 01-2 2h-2M8 7H6a2 2 0 00-2 2v10a2 2 0 002 2h8a2 2 0 002-2v-2',
   'action', 'indigo', '#6366f1', '{"properties":{"includeSummary":{"type":"boolean","default":true}}}', 'docroute'),

  ('docroute.notifyDepartment', 'Notify Department', 'Send notification to assigned department about new document',
   'M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9',
   'action', 'sky', '#0ea5e9', '{"properties":{"priority":{"type":"string","enum":["normal","high","urgent"]}}}', 'docroute')
ON CONFLICT DO NOTHING;

-- Seed 3 workflow definitions for every existing workspace
INSERT INTO metadata.workflow_definition (workspace_id, name, description, status, trigger_type, trigger_config, definition)
SELECT
  w.id,
  'Xử lý Đơn khiếu nại đất đai',
  'Quy trình xử lý đơn khiếu nại về quyền sử dụng đất — OCR, phân loại, kiểm tra pháp lý, phê duyệt giám đốc, chuyển phòng Tài nguyên',
  'active',
  'docroute.documentUploaded',
  '{"fileType": "all", "documentType": "land_use_request"}'::jsonb,
  '{
    "nodes": [
      {"id": "trigger-1", "type": "docroute.documentUploaded", "position": {"x": 50, "y": 200}, "data": {"label": "Nhận tài liệu", "config": {"fileType": "all"}}},
      {"id": "ocr-1", "type": "docroute.ocrExtract", "position": {"x": 250, "y": 200}, "data": {"label": "Qwen OCR", "config": {"model": "qwen-vl-plus", "language": "vi"}}},
      {"id": "memorix-1", "type": "docroute.memorixSearch", "position": {"x": 450, "y": 200}, "data": {"label": "Tra cứu hồ sơ tương tự", "config": {"topK": 5, "searchType": "all"}}},
      {"id": "classify-1", "type": "docroute.classify", "position": {"x": 650, "y": 200}, "data": {"label": "Phân loại AI", "config": {"model": "qwen-max", "enableMemorixBoost": true}}},
      {"id": "security-1", "type": "docroute.securityCheck", "position": {"x": 850, "y": 200}, "data": {"label": "Kiểm tra bảo mật", "config": {"requiredRole": "editor"}}},
      {"id": "approval-1", "type": "approval", "position": {"x": 1050, "y": 200}, "data": {"label": "Phê duyệt Giám đốc", "config": {"approverRole": "admin", "timeout": "48h"}}},
      {"id": "route-1", "type": "docroute.autoRoute", "position": {"x": 1250, "y": 200}, "data": {"label": "Chuyển phòng TN&MT", "config": {"fallbackDepartment": "Phòng Tài nguyên & Môi trường"}}},
      {"id": "summarize-1", "type": "docroute.summarize", "position": {"x": 1450, "y": 200}, "data": {"label": "Tóm tắt AI", "config": {"model": "qwen-max", "language": "vi"}}},
      {"id": "store-1", "type": "docroute.memorixStore", "position": {"x": 1650, "y": 200}, "data": {"label": "Lưu trí nhớ tổ chức", "config": {"includeSummary": true}}},
      {"id": "notify-1", "type": "docroute.notifyDepartment", "position": {"x": 1850, "y": 200}, "data": {"label": "Thông báo phòng ban", "config": {"priority": "high"}}}
    ],
    "edges": [
      {"id": "e1", "source": "trigger-1", "target": "ocr-1"},
      {"id": "e2", "source": "ocr-1", "target": "memorix-1"},
      {"id": "e3", "source": "memorix-1", "target": "classify-1"},
      {"id": "e4", "source": "classify-1", "target": "security-1"},
      {"id": "e5", "source": "security-1", "target": "approval-1"},
      {"id": "e6", "source": "approval-1", "target": "route-1"},
      {"id": "e7", "source": "route-1", "target": "summarize-1"},
      {"id": "e8", "source": "summarize-1", "target": "store-1"},
      {"id": "e9", "source": "store-1", "target": "notify-1"}
    ]
  }'::jsonb
FROM core.workspace w
WHERE NOT EXISTS (
  SELECT 1 FROM metadata.workflow_definition wd
  WHERE wd.workspace_id = w.id AND wd.name = 'Xử lý Đơn khiếu nại đất đai'
);

-- Workflow 2: Business License Processing
INSERT INTO metadata.workflow_definition (workspace_id, name, description, status, trigger_type, trigger_config, definition)
SELECT
  w.id,
  'Xử lý Giấy phép kinh doanh',
  'Quy trình cấp giấy phép kinh doanh — OCR, phân loại, kiểm tra tuân thủ, chuyển phòng ĐKKD',
  'active',
  'docroute.documentUploaded',
  '{"fileType": "all", "documentType": "business_license"}'::jsonb,
  '{
    "nodes": [
      {"id": "trigger-1", "type": "docroute.documentUploaded", "position": {"x": 50, "y": 200}, "data": {"label": "Nhận hồ sơ", "config": {"fileType": "pdf"}}},
      {"id": "ocr-1", "type": "docroute.ocrExtract", "position": {"x": 250, "y": 200}, "data": {"label": "Qwen OCR", "config": {"model": "qwen-vl-plus"}}},
      {"id": "classify-1", "type": "docroute.classify", "position": {"x": 450, "y": 200}, "data": {"label": "Phân loại AI", "config": {"model": "qwen-max"}}},
      {"id": "validate-1", "type": "validate", "position": {"x": 650, "y": 200}, "data": {"label": "Kiểm tra hồ sơ hợp lệ", "config": {"rules": "businessLicenseChecklist"}}},
      {"id": "route-1", "type": "docroute.autoRoute", "position": {"x": 850, "y": 200}, "data": {"label": "Chuyển phòng ĐKKD", "config": {}}},
      {"id": "summarize-1", "type": "docroute.summarize", "position": {"x": 1050, "y": 200}, "data": {"label": "Tóm tắt AI", "config": {"model": "qwen-max", "language": "vi"}}},
      {"id": "store-1", "type": "docroute.memorixStore", "position": {"x": 1250, "y": 200}, "data": {"label": "Lưu trí nhớ", "config": {"includeSummary": true}}},
      {"id": "notify-1", "type": "docroute.notifyDepartment", "position": {"x": 1450, "y": 200}, "data": {"label": "Thông báo", "config": {"priority": "normal"}}}
    ],
    "edges": [
      {"id": "e1", "source": "trigger-1", "target": "ocr-1"},
      {"id": "e2", "source": "ocr-1", "target": "classify-1"},
      {"id": "e3", "source": "classify-1", "target": "validate-1"},
      {"id": "e4", "source": "validate-1", "target": "route-1"},
      {"id": "e5", "source": "route-1", "target": "summarize-1"},
      {"id": "e6", "source": "summarize-1", "target": "store-1"},
      {"id": "e7", "source": "store-1", "target": "notify-1"}
    ]
  }'::jsonb
FROM core.workspace w
WHERE NOT EXISTS (
  SELECT 1 FROM metadata.workflow_definition wd
  WHERE wd.workspace_id = w.id AND wd.name = 'Xử lý Giấy phép kinh doanh'
);

-- Workflow 3: General Inquiry (Fast Track)
INSERT INTO metadata.workflow_definition (workspace_id, name, description, status, trigger_type, trigger_config, definition)
SELECT
  w.id,
  'Xử lý Hồ sơ chung (Nhanh)',
  'Quy trình nhanh cho hồ sơ thông thường — OCR, phân loại, chuyển văn phòng UBND',
  'active',
  'docroute.documentUploaded',
  '{"fileType": "all", "documentType": "general_inquiry"}'::jsonb,
  '{
    "nodes": [
      {"id": "trigger-1", "type": "docroute.documentUploaded", "position": {"x": 50, "y": 200}, "data": {"label": "Nhận hồ sơ", "config": {}}},
      {"id": "ocr-1", "type": "docroute.ocrExtract", "position": {"x": 250, "y": 200}, "data": {"label": "Qwen OCR", "config": {"model": "qwen-vl-plus"}}},
      {"id": "classify-1", "type": "docroute.classify", "position": {"x": 450, "y": 200}, "data": {"label": "Phân loại nhanh", "config": {"model": "qwen-plus"}}},
      {"id": "route-1", "type": "docroute.autoRoute", "position": {"x": 650, "y": 200}, "data": {"label": "Chuyển VP UBND", "config": {"fallbackDepartment": "Văn phòng UBND"}}},
      {"id": "summarize-1", "type": "docroute.summarize", "position": {"x": 850, "y": 200}, "data": {"label": "Tóm tắt", "config": {"model": "qwen-plus", "language": "vi"}}},
      {"id": "notify-1", "type": "docroute.notifyDepartment", "position": {"x": 1050, "y": 200}, "data": {"label": "Thông báo", "config": {"priority": "normal"}}}
    ],
    "edges": [
      {"id": "e1", "source": "trigger-1", "target": "ocr-1"},
      {"id": "e2", "source": "ocr-1", "target": "classify-1"},
      {"id": "e3", "source": "classify-1", "target": "route-1"},
      {"id": "e4", "source": "route-1", "target": "summarize-1"},
      {"id": "e5", "source": "summarize-1", "target": "notify-1"}
    ]
  }'::jsonb
FROM core.workspace w
WHERE NOT EXISTS (
  SELECT 1 FROM metadata.workflow_definition wd
  WHERE wd.workspace_id = w.id AND wd.name = 'Xử lý Hồ sơ chung (Nhanh)'
);

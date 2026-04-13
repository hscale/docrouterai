# Requirements: AI Document Processing Pipeline

## Overview

The core document processing pipeline that orchestrates Qwen AI models via DuraDX workflow engine. Takes an uploaded document (PDF or scanned image), runs OCR → classification → routing → summarization, and updates the BPMS record with results.

## User Stories

### US-1: Document upload and intake

**As a** government officer,
**I want** to upload a PDF or scanned image document,
**So that** it enters the AI processing pipeline automatically.

**Acceptance Criteria:**
- [ ] AC-1.1: API endpoint accepts PDF and image file uploads (POST /api/documents/upload)
- [ ] AC-1.2: Uploaded files are stored in `/var/bpms/storage/documents/`
- [ ] AC-1.3: Upload triggers the DuraDX document processing workflow
- [ ] AC-1.4: Processing status is trackable via API (pending → processing → completed / failed)

### US-2: OCR text extraction

**As a** system,
**I want** to extract text from scanned document images using Qwen-VL,
**So that** downstream AI steps can process the content.

**Acceptance Criteria:**
- [ ] AC-2.1: Scanned images (JPG, PNG) are sent to Qwen-VL-Plus for OCR
- [ ] AC-2.2: PDF documents with extractable text skip OCR (text extracted directly)
- [ ] AC-2.3: Vietnamese text is extracted accurately
- [ ] AC-2.4: OCR result is stored as a processing step with timestamp

### US-3: Document classification

**As a** system,
**I want** documents classified by type and security level using Qwen-Max,
**So that** they can be automatically routed to the correct department.

**Acceptance Criteria:**
- [ ] AC-3.1: Classification returns document_type (one of 7 categories)
- [ ] AC-3.2: Classification returns security_level (one of 4 tiers)
- [ ] AC-3.3: Classification returns confidence score (0.0–1.0)
- [ ] AC-3.4: Low confidence (<0.7) flags document for manual review
- [ ] AC-3.5: Classification result is stored in document metadata

### US-4: Auto-routing to department

**As a** system,
**I want** classified documents auto-routed to the correct department based on routing rules,
**So that** documents reach the right team without manual distribution.

**Acceptance Criteria:**
- [ ] AC-4.1: Routing matches document_type against routing_rules table
- [ ] AC-4.2: Highest-priority matching rule determines target department
- [ ] AC-4.3: Routing result is stored in assigned_department field
- [ ] AC-4.4: Document appears in the target department's kanban/list view

### US-5: AI summarization

**As a** department officer,
**I want** an AI-generated summary of each incoming document,
**So that** I can quickly understand the request without reading the full document.

**Acceptance Criteria:**
- [ ] AC-5.1: Qwen-Max generates a structured summary (sender, subject, key facts, deadline, required actions)
- [ ] AC-5.2: Summary is in Vietnamese when document is Vietnamese
- [ ] AC-5.3: Summary is stored in ai_summary field
- [ ] AC-5.4: Summary generation is the final pipeline step

### US-6: Processing timeline

**As a** system,
**I want** each AI pipeline step recorded with timestamps,
**So that** users can see processing progress and audit the AI decisions.

**Acceptance Criteria:**
- [ ] AC-6.1: Each step (OCR, classify, route, summarize) is logged with start/end timestamps
- [ ] AC-6.2: Step results and any errors are stored in processing_steps JSON
- [ ] AC-6.3: Pipeline completes all steps in under 2 minutes for a typical document

## Out of Scope

- Cross-department consultation workflow (nice-to-have, Day 3)
- Response draft generation (nice-to-have)
- Batch document upload
- Real-time streaming of AI responses

## Constraints

- Pipeline must work both as DuraDX workflow and as direct API call (for demo reliability)
- Qwen API calls via DashScope Singapore endpoint
- File storage: local filesystem (not S3/cloud storage)
- Must handle Qwen API failures gracefully (retry once, then mark as failed)

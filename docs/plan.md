# DocRoute AI — Implementation Plan

**Timeline:** Apr 13–17, 2026 (4 days)
**Submission Deadline:** Apr 17, 11:59 PM GMT+7

---

## What We're Building

An AI-powered document processing system that automatically classifies, summarizes, routes, and tracks administrative documents across government departments — with multi-level security and Vietnamese language support.

### Innovation Challenge Answer

> "How might public sector organizations implement a secure, AI-assisted document intelligence capability that can automatically classify, summarize, route, and track administrative documents across departments while complying with strict security and confidentiality requirements?"

**Our answer:** A production-grade BPM platform (already deployed) enhanced with Qwen AI to automate the 6-step manual workflow, reducing 5-7 day processing to minutes.

---

## What We Already Have (BPMS)

| Feature | Status | Maps To |
|---------|--------|---------|
| Document ingestion (email MIME, attachments) | Production | Intake step |
| State machine process engine (transitions, history) | Production | Routing + approval cycles |
| 4-role RBAC (Admin/Editor/Member/Viewer) | Production | Security access control |
| Dynamic entity CRUD (metadata-driven) | Production | Document records |
| Kanban board + table views | Production | Status tracking dashboard |
| Global search (Cmd+K) | Production | Document retrieval |
| Process instances + history tracking | Production | Audit trail |
| Vietnamese i18n | Production | Vietnamese document support |
| AI conversation tables | Schema ready | AI chat interface |
| 30+ workflow node types | Production | Multi-step automation |

---

## What We Need to Build

### Database Changes

```sql
-- Add security classification to documents
ALTER TABLE metadata.object ADD COLUMN security_level TEXT 
  CHECK (security_level IN ('unclassified', 'confidential', 'secret', 'top_secret'))
  DEFAULT 'unclassified';

-- Add department routing table
CREATE TABLE metadata.routing_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  document_type TEXT NOT NULL,
  target_department TEXT NOT NULL,
  security_level TEXT NOT NULL,
  priority INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT now()
);
```

### Frontend Changes

| Component | Change | Effort |
|-----------|--------|--------|
| Document upload page | Drag-drop for PDF/image, processing progress | 3h |
| Classification badge | Doc type + security level color-coded | 1h |
| AI summary panel | Qwen-generated summary in document detail | 2h |
| Routing visualization | Department assignment + reason | 2h |
| Security level filter | Filter documents by classification level | 1h |
| Processing timeline | Each AI step with timestamp | 2h |
| Demo data seeder | Vietnamese government documents (sample) | 2h |

### Qwen API Integration

```go
// dashscope.go — Qwen API client for BPMS
type DashScopeClient struct {
    APIKey   string
    Endpoint string // https://dashscope-intl.aliyuncs.com
}

// Models:
// - qwen-max: classification + summarization
// - qwen-vl-plus: OCR for scanned documents
// - qwen-plus: quick metadata extraction
```

---

## Task Breakdown

### Day 1 (Apr 13-14): Foundation

- [ ] Fork BPMS repo → `qwen-hackathon-gov` branch
- [ ] Set up Alibaba Cloud account + claim $50 credit
- [ ] Get DashScope API key (Singapore endpoint)
- [ ] Add security_level field to document schema
- [ ] Create routing_rules table + seed data
- [ ] Build DashScope Go client (shared/)
- [ ] Test Qwen-VL with sample Vietnamese document image

### Day 2 (Apr 14-15): AI Pipeline

- [ ] Create DuraDX workflow for document processing
- [ ] Wire Qwen classification → BPMS process state update
- [ ] Wire Qwen summarization → document summary field
- [ ] Wire Qwen-VL OCR → text extraction for scanned docs
- [ ] Build auto-routing logic (classification → department)
- [ ] Test end-to-end: upload → classify → route → summarize

### Day 3 (Apr 15-16): Frontend + Polish

- [ ] Document upload page (drag-drop PDF/image)
- [ ] Classification badge + security level indicator
- [ ] AI summary panel in document detail view
- [ ] Processing timeline component
- [ ] Routing visualization (department assignment)
- [ ] Security level filter on document list
- [ ] Create demo data (Vietnamese government documents)
- [ ] Deploy to clean demo instance

### Day 4 (Apr 16-17): Demo + Submit

- [ ] Record video demo (5 min walkthrough)
- [ ] Write DevPost submission
- [ ] Screenshot key screens
- [ ] Final deploy + smoke test
- [ ] Submit on DevPost before 11:59 PM

---

## Evaluation Alignment

| Criteria | Our Strength |
|----------|-------------|
| **Problem Relevance** | Directly addresses all 3 operational challenges (manual identification, cross-dept consolidation, approval cycles) |
| **Solution Quality** | Production-grade BPMS with real RBAC, process engine, dashboard — not a prototype |
| **Use of AI (Qwen)** | Qwen-VL for OCR, Qwen Max for classification + summarization, orchestrated via DuraDX |
| **Execution & Demo** | Live deployed system with real Vietnamese document processing |

---

## Risk Mitigation

| Risk | Mitigation |
|------|-----------|
| Qwen API latency | Singapore endpoint. Background processing + progress bar. |
| Vietnamese OCR accuracy | Qwen-VL Plus (best multilingual). Fallback: manual text input. |
| Classification errors | Confidence score. Low confidence → manual review queue. |
| Demo fails live | Pre-recorded video backup. Screenshots ready. |
| Time runs out | Cut scope: Day 1-2 = must-have (classify + route). Day 3 = nice-to-have (OCR, timeline). |

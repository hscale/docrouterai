# DocRoute AI -- Architecture

## System Overview

```
+---------------------------------------------------+
|                  React Frontend                     |
|  DocRoute UI | Workflow Builder | Kanban | Search   |
|  Upload | Badges | Timeline | Similar Cases | i18n  |
+------------------------+---------------------------+
                         | REST API
+------------------------+---------------------------+
|              Go Backend (BPMS + DocRoute)            |
|  Auth/RBAC | Entity Engine | Process Engine          |
|  DocRoute Handler | DashScope Client | Memorix Client|
+------+----------------+------------------+----------+
       |                |                  |
+------+------+ +-------+--------+ +------+------+
| PostgreSQL  | | DuraDX Workflow | |   Memorix   |
| 3-schema    | |    Engine       | | Semantic    |
| multi-tenant| |                 | | Memory      |
|             | | 9 DocRoute nodes| |             |
| - core      | | 3 pre-built     | | LanceDB     |
| - metadata  | |   workflows     | | all-MiniLM  |
| - workspace | | 30+ infra nodes | | REST API    |
+-------------+ +---------+------+ +-------------+
                          | Anthropic Messages API
                   +------+------+
                   | Qwen Models  |
                   | qwen3.5-plus |
                   | qwen3.6-plus |
                   | (DashScope)  |
                   +-------------+
```

## Workflow-Driven Pipeline (Day 4)

The pipeline is **workflow-driven** — each document type has its own workflow template with different paths. The engine recursively dispatches nodes, evaluates conditions, and handles parallel gateways.

```
Citizen submits document (PDF / scanned image)
    |
    v
[1. UPLOAD] -- REST POST /docroute/upload (multipart)
    |
    v
[2. SELECT WORKFLOW] -- Match document to template (citizen_complaint, construction_permit, or default)
    |
    v
[3. OCR] -- qwen3.5-plus vision reads document -> extracts Vietnamese text
    |
    v
[4. MEMORIX BOOST] -- Query institutional memory for past corrections
    |                  Inject correction context into classification prompt
    v
[5. CLASSIFY] -- qwen3.5-plus -> document type + security level + confidence
    |
    v
[6. CONDITION BRANCH] -- Evaluate workflow conditions
    |                     citizen_complaint: confidence > 80%? -> auto-path vs manual review
    |                     construction_permit: -> fork to 3 parallel approvals
    |                     default: -> single officer review
    v
[7. ROUTE] -- Rule-based department assignment
    |           +-- land_use_request -> Phòng Tài nguyên & Môi trường
    |           +-- citizen_complaint -> Phòng Tiếp công dân
    |           +-- business_license -> Phòng Đăng ký Kinh doanh
    |           +-- construction_permit -> Phòng Quản lý Đô thị
    |           +-- tax_inquiry -> Chi cục Thuế
    |           +-- legal_petition -> Phòng Tư pháp
    |           +-- general_inquiry -> Văn phòng UBND
    v
[8. SUMMARIZE] -- qwen3.5-plus -> structured Vietnamese summary
    |
    v
[9. HUMAN REVIEW] -- Workflow PAUSES at review node
    |                  Officer sees task in inbox
    |                  Actions: approve / reject / escalate
    |                  Parallel gateway: multiple officers review simultaneously
    v
[10. MEMORIX STORE] -- Save to institutional memory for future learning
    |
    v
[11. NOTIFY] -- Alert assigned department, update kanban board
    |
    v
[12. COMPLETE] -- Status -> completed (or escalated/rejected)
```

### 3 Workflow Templates

| Template | Document Type | Flow |
|----------|--------------|------|
| **citizen_complaint** | Complaints | OCR → Classify → *if confidence > 80%: auto-route, else: manual review* → Summarize → Store |
| **construction_permit** | Permits | OCR → Classify → Route → *fork: Zoning + Fire + Environmental reviews (parallel)* → *join* → Summarize → Store |
| **default** | All others | OCR → Classify → Route → Summarize → *single officer review* → Store |

## The Three Pillars

### 1. Qwen AI (Brain)
- **qwen3.5-plus**: OCR, classification, summarization (text + vision)
- **qwen3.6-plus**: Alternative model for higher accuracy
- DashScope Coding Plan via Anthropic Messages API protocol
- Endpoint: `https://coding-intl.dashscope.aliyuncs.com/apps/anthropic`

### 2. Memorix (Learns)
- Semantic vector search (384-dim, all-MiniLM-L6-v2)
- Stores processed documents as memories for similarity search
- Stores officer corrections as learning memories
- Pre-classify boost: past corrections injected into Qwen prompt
- "Similar cases" panel shows related past documents
- Built in Rust, LanceDB storage, REST API

### 3. DuraDX (Scales)
- Visual workflow builder with drag-and-drop canvas
- 9 DocRoute-specific AI node types
- 13 infrastructure nodes (condition, parallel, wait, timer, etc.)
- 3 pre-built workflow templates: citizen_complaint, construction_permit, default
- Human-in-the-loop: workflow pauses at review nodes, officers approve/reject/escalate
- Condition branching: AI confidence > 80% auto-path vs manual review
- Parallel gateway: fork to multiple simultaneous department reviews, join when all complete
- Task inbox: workflow human nodes create task assignments for officers
- Government IT teams can customize workflows without code
- Handles 3,000+ monthly cases per province

## Security Classification Levels

| Level | Color | Access | Vietnamese |
|-------|-------|--------|------------|
| Unclassified | Green | All staff | Cong khai |
| Confidential | Yellow | Department + above | Mat |
| Secret | Purple | Director + above | Toi mat |
| Top Secret | Red | Leadership only | Tuyet mat |

## Data Model (4 BPMS Objects)

### GovernmentDocument
22 fields including: title, referenceNumber, documentType (SELECT, 7 values), securityLevel (SELECT, 4 tiers), status (SELECT, 9 stages), aiConfidence, aiSummary, senderName/ID/address/phone, deadline, priority, processingSteps (JSON)

### Department
10 fields: name, code, headOfficer, contactEmail/Phone, securityClearance, documentCount, pendingCount

### OfficerCorrection
8 fields: documentId (RELATION), originalType, correctedType, originalSecurity, correctedSecurity, reason, officerName, learnedByAI

### DocumentRoutingRule
7 fields: documentType, targetDepartmentId (RELATION), securityLevel, priority, requiresApproval, approverRole

All objects get automatic: table view, kanban board, inline editing, filters, search, side panel, detail page, process state machine.

## API Endpoints

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | /docroute/upload | JWT | Upload document for AI processing |
| GET | /docroute/documents | JWT | List documents (filter by security/status) |
| GET | /docroute/documents/:id | JWT | Get document + AI results |
| GET | /docroute/documents/:id/file | JWT | Download original file |
| GET | /docroute/documents/:id/similar | JWT | Similar cases from Memorix |
| POST | /docroute/documents/:id/correct | JWT | Officer correction -> Memorix learns |
| POST | /docroute/documents/:id/action | JWT | Approve/reject/escalate document |
| GET | /docroute/pending-reviews | JWT | Officer pending task queue |
| GET | /docroute/events | JWT | SSE real-time workflow updates |
| GET | /docroute/routing-rules | JWT | List routing rules |
| GET | /docroute/stats | JWT | Dashboard statistics (totals, breakdowns) |
| GET | /docroute/memorix-graph | JWT | Knowledge graph visualization data |
| GET | /docroute/workflows | JWT | Active DuraDX workflow definitions |
| POST | /docroute/reprocess-stuck | JWT | Recover stuck documents |

## Deployment

| Component | Host | URL |
|-----------|------|-----|
| Frontend | Hetzner ARM64 | https://docroute.isobpms.com |
| API | Hetzner ARM64 | https://docroute-api.isobpms.com |
| Memorix | Hetzner ARM64 | localhost:8420 (internal) |
| PostgreSQL | Hetzner ARM64 | localhost:5432 |
| Qwen API | Alibaba Cloud | DashScope Coding endpoint |

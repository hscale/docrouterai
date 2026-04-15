# Changelog

## 2026-04-15 — Task Click Navigation (PR #7)

### Fixed
- Clicking a task in the inbox now navigates to DocRoute page with the document auto-selected, instead of navigating to /object/document_processing

## 2026-04-15 — Fix Task Assignee (PR #6)

### Fixed
- Task inbox matching now resolves workspace admin user_id correctly for task assignment

## 2026-04-15 — Wire Workflow Tasks (PR #5)

### Added
- Workflow human nodes now create task assignments in the task inbox
- Officers see pending tasks from workflow pause points in their inbox
- Task completion triggers workflow resume

## [Day 4] 2026-04-15 — Real Workflow System (PR #4)

### Added
- 3 workflow templates: citizen_complaint (confidence branching), construction_permit (3 parallel approvals), default (single officer review)
- Human-in-the-loop: workflow pauses at review nodes, officers approve/reject/escalate
- Condition nodes: AI confidence > 80% routes to auto-path vs manual review
- Parallel gateway: construction permits fork to Zoning + Fire + Environmental reviews simultaneously
- POST /docroute/documents/{id}/action — officer approve/reject/escalate endpoint
- GET /docroute/pending-reviews — officer pending task queue
- GET /docroute/events — SSE real-time workflow updates
- New document statuses: waiting_review, approved, rejected, escalated
- Purple action panel with approve/reject buttons in frontend
- Pending review badge on Workflows tab
- Edge labels on workflow visualization (Duyệt/Từ chối, Có/Không)

### Changed
- pipeline.go: rewritten from linear 5-step to recursive workflow-driven execution
- WorkflowNode: added action_required, action_options fields
- WorkflowEdge: added label field for condition branches
- WorkflowExecution: added action_history for audit trail
- Database: updated CHECK constraint to allow new statuses

### Fixed
- DB CHECK constraint silently blocking new status values (waiting_review etc.)
- Missing error logging on UpdateDocument calls in pipeline

## 2026-04-14 -- E2E Fixes + Recovery (Day 3)

12 files modified, 18 new files, 731 insertions, 146 deletions

### Fixed
- "Xem tài liệu gốc" button now fetches with JWT auth (was: `<a>` tag → 401 UNAUTHENTICATED)
- Blob URL UTF-8 encoding for Vietnamese text files (was: garbled diacritics)
- 27 documents stuck at "Tóm tắt AI Running..." recovered via new resume pipeline
- Memorix client timeout increased 10s → 60s (was: context deadline exceeded on ARM64)

### Added
- Backend: POST /docroute/reprocess-stuck — recovers documents stuck in processing
- Backend: ResumeDocument() pipeline method — resumes from last completed step
- Backend: ListStuckDocuments() store query
- Backend: DocRoute AI chatbot tools (docroute_query, docroute_get_document, docroute_stats, docroute_routing_rules)
- Demo: 15 new Vietnamese government sample documents (gas station permits, complaints, memos)
- Docs: devpost-submission.md, track-public-sector.md, updated demo-script.md

### Changed
- DocRoutePage.tsx: "Xem tài liệu gốc" changed from <a> link to <button> with fetch+blob
- memorix client.go: HTTP timeout 10s → 60s
- system_prompt.go: enhanced AI system prompt for DocRoute context

## 2026-04-13 evening -- Command Center (Day 2)

23 files changed, 2364 insertions, 436 deletions

### Added
- 12 new Vietnamese government documents (construction_permit x2, tax_inquiry x2, legal_petition x2, citizen_complaint x2, land_use x2, business_license x1, general_inquiry x1) — 15 total now covering all 7 types
- Backend: GET /docroute/stats — dashboard statistics (totals, averages, breakdowns by type/dept/security)
- Backend: GET /docroute/memorix-graph — knowledge graph data (department/type/document/correction nodes + edges)
- Backend: GET /docroute/workflows — active DuraDX workflow definitions
- Backend: DuraDX workflow execution tracking in pipeline (per-node status: pending→running→completed)
- Backend: Migration 026 — workflow_execution JSONB column + indexes
- Frontend: Complete DocRoutePage.tsx rewrite as unified command center
- Frontend: 4 tabs — Documents, DuraDX Workflows, Memorix Graph, Data Models
- Frontend: React Flow v12 for workflow visualization (animated nodes, edges, glow effects)
- Frontend: React Flow for Memorix knowledge graph (interactive, draggable, MiniMap)
- Frontend: React Flow for data models entity relationship diagram
- Frontend: Recharts PieChart for type distribution, BarChart for department load
- Frontend: Stats dashboard bar with 7 metric cards
- Frontend: recharts dependency added

### Changed
- Pipeline now persists workflow state after route step for real-time progress
- seed_demo.py updated to upload all 15 documents with correct MIME types

## 2026-04-13 -- Initial Build (Day 1)

### Added
- dashscope go client (anthropic messages api, qwen3.5-plus text + vision)
- document processing pipeline (ocr -> classify -> route -> summarize)
- migration 024_docroute.sql (document_processing + routing_rules tables)
- migration 025_docroute_workflows.sql (9 node types + 3 workflow definitions)
- memorix go client (store, search, similar docs, corrections)
- memorix integration in pipeline (pre-classify boost from past corrections)
- docroute bpms module manifest (4 objects, 9 workflow nodes, 3 relations)
- docroute react page (upload, badges, timeline, correction ui, similar cases)
- government onboarding page (vietnamese, 4 roles, feature cards)
- demo data seeder (3 vietnamese sample documents)
- deployment guide (docs/deployment.md)

### Changed
- default module: crm -> docroute (new signups get docroute, not crm)
- login/signup branding: "iso bpms" -> "docroute ai"
- post-login redirect: /ai -> /docroute
- sidebar order: docroute ai first, workflows second
- sidebar: hide crm module items
- onboarding: generic bpms -> government sector (vietnamese)
- hackathon mode: new signups auto-join shared workspace as admin

### Fixed
- background goroutine using r.Context() (cancelled on response) -> detached context with 5min timeout
- frontend auth: getToken() -> getValidToken() with automatic refresh
- unconditional 3s polling -> only poll when documents processing
- excessive db writes (6 per pipeline) -> batched to 3
- swallowed json.Marshal errors in store.go
- hardcoded hex colors -> css variables
- unicode escape for keyboard shortcut -> actual characters
- .txt file upload rejected by backend -> added .txt support

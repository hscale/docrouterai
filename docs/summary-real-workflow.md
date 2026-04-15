# W5H Summary: DocRoute AI -- Linear Pipeline to Real Workflow

## WHO

- **Developer:** AIKU Viet (Claude Code + human pair)
- **Project:** DocRoute AI -- Qwen Hackathon 2026

## WHAT

Transformed a linear 5-step pipeline (OCR -> Classify -> Route -> Summarize -> Memorix) into a real workflow system with:

- **3 workflow templates** per document type: `citizen_complaint`, `construction_permit`, `default`
- **Human-in-the-loop:** officer approve/reject/escalate at review nodes
- **Condition branching:** confidence-based routing (>80% auto-approve vs manual review)
- **Parallel approvals:** construction permits require 3 simultaneous reviews (Zoning, Fire, Environmental)
- **Real-time SSE updates** for workflow progress
- **Pending review queue** for officers

## WHEN

- **2026-04-15** (Day 4 of hackathon)

## WHERE

- **Backend:** Go (`backend/internal/docroute/`)
- **Frontend:** React + TypeScript (`app/src/pages/DocRoutePage.tsx`)
- **Deployed:** https://docroute.isobpms.com + https://docroute-api.isobpms.com
- **Server:** Hetzner ARM64 (135.181.46.209)

## WHY

- The old system was a linear pipeline -- every document followed the exact same path A->B->C->D->E
- No human decision points, no branching, no approval gates
- Real government document workflows require officer review, conditional routing, parallel approvals, and escalation
- Hackathon judges expect real workflow capabilities, not just automation

## HOW

### Files Changed (6 files, +1192/-366 lines)

| # | File | Change |
|---|------|--------|
| 1 | `backend/internal/docroute/workflow_templates.go` | **NEW** -- 3 workflow templates with nodes, edges, conditions |
| 2 | `backend/internal/docroute/models.go` | New statuses (`waiting_review`, `approved`, `rejected`, `escalated`), WorkflowNode action fields, edge labels, ActionRequest type |
| 3 | `backend/internal/docroute/pipeline.go` | Rewritten: workflow-driven execution with recursive node dispatch, condition evaluation, parallel gateway fork/join, human node pause/resume |
| 4 | `backend/internal/docroute/handler.go` | 3 new endpoints: `POST /action` (approve/reject), `GET /pending-reviews`, `GET /events` (SSE) |
| 5 | `app/src/pages/DocRoutePage.tsx` | Action buttons on human nodes, pending review panel, purple waiting status, edge labels, branching visualization |
| 6 | Database | `ALTER TABLE` to add new statuses to CHECK constraint |

### Steps

1. Analyzed existing pipeline code and workflow engine
2. Designed 3 workflow templates with branching paths
3. Created `workflow_templates.go` with `citizen_complaint`, `construction_permit`, `default` workflows
4. Updated `models.go` with new types and fields
5. Rewrote `pipeline.go` for workflow-driven execution
6. Added handler endpoints for officer actions
7. Updated frontend with action UI, badges, SSE
8. Built and deployed backend (Go cross-compile ARM64) and frontend (Vite)
9. Discovered DB CHECK constraint blocking new statuses -- fixed with `ALTER TABLE`
10. Verified 3 documents successfully reach `waiting_review` status with correct workflow shapes

### Tokens / Effort

- Approximately 2 hours of implementation
- 6 files modified, 1 new file created
- 1 database migration (CHECK constraint update)
- 1 deployment cycle with hotfix for constraint issue

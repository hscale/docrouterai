# DocRoute AI — Session Summary

## Day 4 Summary (2026-04-15)

### W5H

**Who:** AIKU Viet (hackathon team) + Claude Code AI agent
**What:** Real workflow system + human-in-the-loop + task inbox integration
**When:** 2026-04-15 (Day 4, hackathon)
**Where:** DocRoute AI — https://docroute.isobpms.com + https://docroute-api.isobpms.com
**Why:** Linear pipeline had no human decision points, branching, or approval gates — real government workflows require officer review, conditional routing, parallel approvals, and escalation
**How:** Rewrote pipeline.go from linear 5-step to recursive workflow-driven execution, added 3 workflow templates, wired human nodes to task inbox

### Changes (4 PRs merged)

**PR #4 — Real Workflow System**
- 3 workflow templates: citizen_complaint (confidence branching), construction_permit (3 parallel approvals), default (single review)
- Human-in-the-loop: workflow pauses at review nodes, officers approve/reject/escalate
- Condition nodes, parallel gateway with fork/join semantics
- SSE real-time workflow updates
- New endpoints: POST /action, GET /pending-reviews, GET /events
- New statuses: waiting_review, approved, rejected, escalated

**PR #5 — Wire Workflow Tasks**
- Workflow human nodes create task assignments in the task inbox
- Officers see pending tasks from workflow pause points

**PR #6 — Fix Task Assignee**
- Resolved workspace admin user_id for correct task inbox matching

**PR #7 — Fix Task Click Navigation**
- Task click navigates to DocRoute page with document auto-selected

### Files Changed (6 files, +1192/-366 lines for PR #4, plus 3 follow-up PRs)

| File | Change |
|------|--------|
| `backend/internal/docroute/workflow_templates.go` | NEW — 3 workflow templates |
| `backend/internal/docroute/models.go` | New statuses, action fields, edge labels |
| `backend/internal/docroute/pipeline.go` | Rewritten: recursive workflow execution |
| `backend/internal/docroute/handler.go` | 3 new endpoints + task wiring |
| `app/src/pages/DocRoutePage.tsx` | Action UI, badges, SSE, task navigation |
| Database migration | CHECK constraint update for new statuses |

---

## Day 3 Summary (2026-04-14)

### W5H

**Who:** AIKU Viet (hackathon team) + Claude Code AI agent
**What:** E2E bug fixes for "Xem tai lieu goc" (view original document) flow + stuck document recovery + Memorix timeout fix
**When:** 2026-04-14 (Day 3, hackathon)
**Where:** DocRoute AI — https://docroute.isobpms.com + https://docroute-api.isobpms.com
**Why:** The "View original document" button returned UNAUTHENTICATED errors, 27/32 documents were stuck at "Tom tat AI" (summarize) step, and Memorix store operations timed out
**How:** E2E testing with agent-browser, code fixes in React frontend + Go backend, deploy to Hetzner ARM64 server, reprocess stuck documents via new API endpoint

### Steps Taken

1. **ISSUE-001: "Xem tai lieu goc" returns UNAUTHENTICATED** — Fixed by replacing `<a href>` with `<button>` that fetches via `fetch()` with Authorization header, creates blob URL
2. **ISSUE-002: Blob UTF-8 encoding** — Fixed Vietnamese diacritics with explicit `charset=utf-8`
3. **ISSUE-003: 27 documents stuck** — Added `ResumeDocument()` method + `POST /docroute/reprocess-stuck` endpoint
4. **ISSUE-004: Memorix timeout** — HTTP client timeout 10s -> 60s for ARM64

### Files Changed (12 modified + 18 new, 731 insertions, 146 deletions)

- `app/src/pages/DocRoutePage.tsx` — Auth fetch + blob URL + UTF-8 fix
- `backend/internal/docroute/handler.go` — Reprocess-stuck endpoint
- `backend/internal/docroute/pipeline.go` — ResumeDocument() method
- `backend/internal/docroute/store.go` — ListStuckDocuments() query
- `backend/internal/memorix/client.go` — HTTP timeout 10s -> 60s
- `backend/internal/ai/tool_docroute.go` — DocRoute AI chatbot tools
- `demo/samples/*.txt` — 15 new Vietnamese government sample documents

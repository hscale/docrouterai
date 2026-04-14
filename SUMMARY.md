# DocRoute AI — Session Summary (2026-04-14)

## W5H

**Who:** AIKU Viet (hackathon team) + Claude Code AI agent
**What:** E2E bug fixes for "Xem tài liệu gốc" (view original document) flow + stuck document recovery + Memorix timeout fix
**When:** 2026-04-14 (Day 3, hackathon)
**Where:** DocRoute AI — https://docroute.isobpms.com (frontend) + https://docroute-api.isobpms.com (Go API backend)
**Why:** The "View original document" button returned UNAUTHENTICATED errors, 27/32 documents were stuck at "Tóm tắt AI" (summarize) step, and Memorix store operations timed out
**How:** E2E testing with agent-browser, code fixes in React frontend + Go backend, deploy to Hetzner ARM64 server, reprocess stuck documents via new API endpoint

## Steps Taken

1. **ISSUE-001: "Xem tài liệu gốc" returns UNAUTHENTICATED** — The `<a href>` tag opened the file URL in a new tab without JWT token. Fixed by replacing with `<button>` that fetches via `fetch()` with Authorization header, creates blob URL, opens in pre-opened window (avoids popup blocker).

2. **ISSUE-002: Blob UTF-8 encoding** — Vietnamese diacritics rendered as garbage in blob URLs. Fixed by creating blob with explicit `charset=utf-8` for text content types.

3. **ISSUE-003: 27 documents stuck at "Tóm tắt AI Running..."** — Server restarts killed pipeline goroutines mid-step. Added `ResumeDocument()` method that detects which step each doc completed and resumes from there. Added `POST /docroute/reprocess-stuck` endpoint. Successfully reprocessed all 27 → 30 completed.

4. **ISSUE-004: Memorix "Lưu Memorix" always fails** — HTTP client timeout was 10s, too short for local embedding generation on ARM64. Increased to 60s. Also reset bloated Lance DB (1.9GB, 59K versions → clean). Memorix binary needs rebuild (OOM during release build on 8GB server).

## Files Changed (731 insertions, 146 deletions across 12 modified + 18 new files)

### Frontend
- `app/src/pages/DocRoutePage.tsx` — "Xem tài liệu gốc" button: auth fetch + blob URL + UTF-8 fix

### Backend  
- `backend/internal/docroute/handler.go` — `POST /docroute/reprocess-stuck` endpoint
- `backend/internal/docroute/pipeline.go` — `ResumeDocument()` method for stuck document recovery
- `backend/internal/docroute/store.go` — `ListStuckDocuments()` query
- `backend/internal/memorix/client.go` — HTTP timeout 10s → 60s
- `backend/cmd/api/main.go` — DocRoute AI tool registration for chatbot
- `backend/internal/ai/system_prompt.go` — Updated system prompt
- `backend/internal/ai/tools.go` — Tool registry updates
- `backend/internal/ai/tool_docroute.go` — New: DocRoute query/stats/rules tools for AI chatbot

### Demo & Docs
- `demo/seed_demo.py` — Updated seed script
- `demo/samples/*.txt` — 15 new Vietnamese government sample documents
- `docs/demo-script.md` — Updated demo script
- `docs/workflows.md` — Workflow documentation
- `docs/devpost-submission.md` — Devpost submission draft
- `docs/track-public-sector.md` — Public sector track notes

## Token Usage (estimated)
- ~150K input tokens, ~30K output tokens across this session

# E2E Fix: DocRoute AI Chatbot Integration (Qwen switch)

## Objective
- **Flows:** Open AI Chat → ask document question → verify Qwen model answers with tool call
- **Real objective:** Chatbot default switched from Gemini 2.5 Pro/Flash to Qwen 3.5 Plus, end-to-end path works
- **Success criteria:** Backend logs `model: qwen3.5-plus`; `/ai/chat` returns real SSE stream with content; tool call executes; user sees Vietnamese answer with real data
- **Anti-patterns:** Silent empty responses, dropped tool calls, hardcoded gemini model string

## Target
- **App:** DocRoute AI
- **URL:** https://docroute.isobpms.com
- **API:** https://docroute-api.isobpms.com
- **Date:** 2026-04-18

## Issues

### ISSUE-001 — Qwen tool calls silently dropped (Critical, Bug)
- **URL:** https://docroute.isobpms.com/ai
- **Symptom:** Asking "Có bao nhiêu tài liệu trong hệ thống?" returned empty response (98-byte SSE = session + done events only). No tool call, no answer in UI.
- **Root cause:** `internal/ai/service.go` collected tool calls with `for i := 0; ; i++ { toolCalls[i] }`, which breaks at the first gap. Qwen emits `tool_calls` starting at `index: 1`, so the loop exited immediately without collecting Qwen's calls. Gemini happened to use `index: 0` so this bug was latent.
- **Fix:** Collect tool calls by iterating the sorted map keys instead of assuming 0..N contiguous (`service.go` parseOpenAIStream). Added `sort` import.
- **Evidence before:** `evidence/screenshots/09-chat-answer.png` (only user message visible)
- **Evidence after:** `evidence/screenshots/10-after-fix.png` (full Vietnamese stats rendered)
- **Backend log proof:** `POST /ai/chat ... 200 7067B in 10.53s` after fix (was 98B before)
- **Status:** FIXED

## Summary

| Severity | Found | Fixed | Blocked | Skipped |
|----------|-------|-------|---------|---------|
| Critical | 1 | 1 | 0 | 0 |
| Major    | 0 | 0 | 0 | 0 |
| Minor    | 0 | 0 | 0 | 0 |
| **Total** | **1** | **1** | **0** | **0** |

**Overall status:** ✅ All fixed — chatbot now uses Qwen 3.5 Plus end-to-end with working tool calls.

## Deploy Log
- Backend: cross-compiled `docroute-api-linux-arm64` → scp to 135.181.46.209 → `systemctl restart docroute-api` (twice: once for model default, once for tool-call-index fix)
- Frontend: `vite build` (cleared `node_modules/.vite` first — symlinked DuraDX package wasn't picked up otherwise) → `tar + scp` → extract to `/opt/apps/docroute/frontend`
- Source edits: `backend/internal/config/config.go` (AI_MODEL default), `backend/internal/ai/service.go` (tool-call index fix), `qwen-hackathon/duradx/packages/workflow-builder-react/src/ai/types.ts` (DEFAULT_AGENT_CONFIG.model), `app/src/pages/WorkflowEditorPage.tsx` (comment)

## Switch to DashScope Direct (2026-04-18)
- **Why:** Stop routing chatbot through the `aiproxies.win` proxy; go direct to Alibaba's DashScope Coding Plan.
- **Endpoint:** DashScope exposes an OpenAI-compatible surface at `https://coding-intl.dashscope.aliyuncs.com/v1` that accepts the Coding Plan key (`sk-sp-...`). Tool calls use `index: 0` as expected.
- **Server .env** (`/opt/apps/docroute/api/.env`):
  - `AI_BASE_URL=https://coding-intl.dashscope.aliyuncs.com/v1`
  - `AI_API_KEY=sk-sp-525fa0de089b4004af342ab8d888a503`
  - `AI_MODEL=qwen3.5-plus`
- **Verification:** Boot log shows `AI chatbot enabled (model: qwen3.5-plus, api: https://coding-intl.dashscope.aliyuncs.com/v1)`. E2E on https://docroute.isobpms.com/ai returned real `docroute_stats` tool call + Vietnamese answer (5430-byte SSE, 10.97s). Evidence: `evidence/screenshots/11-dashscope-direct.png`.

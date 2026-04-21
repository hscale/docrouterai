# E2E Fix: "Xem tài liệu gốc" Flow

## Objective
- **Flows:** Click "Xem tài liệu gốc" button on document detail → view original uploaded file
- **Real objective:** Original document (TXT, PDF, image) opens correctly in new tab with auth
- **Success criteria:** File endpoint returns 200, real file content displayed in new tab
- **Anti-patterns:** UNAUTHENTICATED error, empty page, 401/403 response

## Target
- **App:** DocRoute AI
- **URL:** https://docroute.isobpms.com
- **API:** https://docroute-api.isobpms.com
- **Date:** 2026-04-14

## Issues

### ISSUE-001: "Xem tài liệu gốc" returns UNAUTHENTICATED error [FIXED]
- **Severity:** Critical
- **Category:** Auth/API
- **URL:** Document detail page → "Xem tài liệu gốc" button
- **Root cause:** The button was an `<a href>` tag opening `/docroute/documents/{id}/file` in a new tab. The endpoint is inside the JWT auth middleware group, but `<a>` tags don't send Authorization headers. New tab gets 401.
- **Fix:** Replaced `<a>` with `<button>` that: (1) opens a blank window synchronously (to avoid popup blocker), (2) fetches the file via `fetch()` with `Authorization: Bearer` header, (3) creates a blob URL, (4) navigates the new window to the blob URL.
- **File:** `app/src/pages/DocRoutePage.tsx` lines 725-743
- **Evidence:**
  - Before: `evidence/screenshots/05-file-served.png` — shows `{"errors":[{"message":"Missing authorization","extensions":{"code":"UNAUTHENTICATED"}}]}`
  - After: Network log shows `(Fetch) 200` for the file endpoint with correct content

## Summary

| Severity | Found | Fixed | Blocked | Skipped |
|----------|-------|-------|---------|---------|
| Critical | 1 | 1 | 0 | 0 |
| Major    | 0 | 0 | 0 | 0 |
| Minor    | 0 | 0 | 0 | 0 |
| **Total** | **1** | **1** | **0** | **0** |

**Status:** All fixed

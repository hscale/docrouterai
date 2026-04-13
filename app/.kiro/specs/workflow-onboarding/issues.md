# E2E Fix Issues: {APP_NAME}

| Field | Value |
|-------|-------|
| **Date** | {DATE} |
| **App URL** | {URL} |
| **Spec** | `.kiro/specs/{SPEC_NAME}/` |
| **Session** | `--session {SESSION_NAME}` |
| **Flow** | {FLOW_DESCRIPTION} |
| **Source root** | {SOURCE_ROOT} |

---

## Summary

| Severity | Found | Fixed | Blocked | Skipped | Remaining |
|----------|-------|-------|---------|---------|-----------|
| Critical | 0 | 0 | 0 | 0 | 0 |
| High | 0 | 0 | 0 | 0 | 0 |
| Medium | 0 | 0 | 0 | 0 | 0 |
| Low | 0 | 0 | 0 | 0 | 0 |
| **Total** | **0** | **0** | **0** | **0** | **0** |

**Overall status:** 🔴 In progress

<!-- Update to one of:
  🔴 In progress
  ⚠️  Fixed with known issues  (some blocked/skipped with user acceptance)
  ✅ All fixed
-->

**Last session:** {DATE} — {what was last worked on, or "initial exploration"}

---

## Resuming This Session

If this file already exists when the skill initializes, the agent must:

1. Read this file to determine current state.
2. Reconstruct the `task_list` from the issues below:
   - `FOUND` or `IN_PROGRESS` → `pending`
   - `FIXED` → `done`
   - `BLOCKED` → `blocked`
   - `WONT-FIX` / `SKIPPED` → `skipped`
3. Continue from the Fix Loop (Phase 3) — do not re-explore issues already found.
4. Re-explore (Phase 4 Regression Check) only after all currently open tasks are closed.

---

## Issues

<!-- For each issue:
     - Append it here immediately when found during exploration (Phase 2).
     - Update the [FIX] and [AFTER] sections after fixing and verifying (Phase 3).
     - Never delete or reorder issues. Status values:
         FOUND | IN_PROGRESS | FIXED | BLOCKED | WONT-FIX | SKIPPED
     - task_list alignment:
         FOUND        → pending
         IN_PROGRESS  → in_progress
         FIXED        → done
         BLOCKED      → blocked
         WONT-FIX     → blocked (user must accept before skipping)
         SKIPPED      → skipped (user accepted)
-->

### ISSUE-001: {Short title}

**Status:** `FOUND`

| Field | Value |
|-------|-------|
| **Severity** | critical / high / medium / low |
| **Category** | visual / functional / ux / content / performance / console / accessibility |
| **URL** | {page URL where issue was found} |

**Description**

{What is wrong. What was expected. What actually happened.}

#### [BEFORE] Repro Evidence

| Evidence | Path |
|----------|------|
| Repro video | `evidence/videos/issue-001-repro.webm` or N/A |
| Broken state | `evidence/screenshots/issue-001-before-broken.png` |
| Before snapshot | `evidence/snapshots/issue-001-before.txt` |
| Console (JSON) | `evidence/snapshots/issue-001-console.json` |
| Errors (JSON) | `evidence/snapshots/issue-001-errors.json` |

**Repro Steps**

1. Navigate to `{URL}`
   ![Before step 1](evidence/screenshots/issue-001-before-step-1.png)

2. {Action — e.g., click "Submit"}
   ![Before step 2](evidence/screenshots/issue-001-before-step-2.png)

3. **Observe:** {what goes wrong}
   ![Broken state](evidence/screenshots/issue-001-before-broken.png)

#### [FIX] Code Change

<!-- Fill in after the fix is made. -->

| Field | Value |
|-------|-------|
| **File(s) edited** | — |
| **Root cause** | — |
| **Change made** | — |
| **Build command** | — or N/A |
| **Attempt** | 1 of 2 |

#### [AFTER] Verification Evidence

<!-- Fill in after re-running the repro steps post-fix. -->

| Evidence | Path |
|----------|------|
| Verify video | `evidence/videos/issue-001-after.webm` or N/A |
| Fixed state | `evidence/screenshots/issue-001-after-result.png` |
| Snapshot diff | `evidence/screenshots/issue-001-diff.png` or N/A |

**Verification Steps**

1. Navigate to `{URL}`
   ![After step 1](evidence/screenshots/issue-001-after-step-1.png)

2. {Same action as before}
   ![After step 2](evidence/screenshots/issue-001-after-step-2.png)

3. **Observe:** {what now happens correctly}
   ![Fixed state](evidence/screenshots/issue-001-after-result.png)

**Console after fix:** No new errors / {list any new errors if present}
**Network after fix:** No failed API calls / {list any 4xx/5xx if present}
**Snapshot diff:** DOM changed as expected / {note any unexpected changes}

---

<!-- ── COPY THIS BLOCK FOR EACH ADDITIONAL ISSUE ──────────────────────────

### ISSUE-NNN: {Short title}

**Status:** `FOUND`

| Field | Value |
|-------|-------|
| **Severity** | |
| **Category** | |
| **URL** | |

**Description**

#### [BEFORE] Repro Evidence

| Evidence | Path |
|----------|------|
| Repro video | `evidence/videos/issue-NNN-repro.webm` or N/A |
| Broken state | `evidence/screenshots/issue-NNN-before-broken.png` |
| Before snapshot | `evidence/snapshots/issue-NNN-before.txt` |
| Console (JSON) | `evidence/snapshots/issue-NNN-console.json` |
| Errors (JSON) | `evidence/snapshots/issue-NNN-errors.json` |

**Repro Steps**

1.
2.
3. **Observe:**

#### [FIX] Code Change

| Field | Value |
|-------|-------|
| **File(s) edited** | |
| **Root cause** | |
| **Change made** | |
| **Build command** | |
| **Attempt** | 1 of 2 |

#### [AFTER] Verification Evidence

| Evidence | Path |
|----------|------|
| Verify video | `evidence/videos/issue-NNN-after.webm` or N/A |
| Fixed state | `evidence/screenshots/issue-NNN-after-result.png` |
| Snapshot diff | `evidence/screenshots/issue-NNN-diff.png` or N/A |

**Verification Steps**

1.
2.
3. **Observe:**

**Console after fix:** No new errors / {list any}
**Network after fix:** No failed API calls / {list any 4xx/5xx}
**Snapshot diff:** DOM changed as expected / {note any unexpected changes}

---

-->

## Final Smoke Test

<!-- Filled in at Phase 6 (Wrap Up), after the Done Gate passes. -->

| Field | Value |
|-------|-------|
| **Video** | `evidence/videos/final-smoke.webm` |
| **Result** | Pass / Pass with known issues / — |
| **Notes** | — |

---

## Evidence Index

<!-- Add each file as you create it. -->

### Screenshots

| File | Issue | Stage | Description |
|------|-------|-------|-------------|
| | | before / after / diff / smoke | |

### Videos

| File | Issue | Stage | Description |
|------|-------|-------|-------------|
| | | repro / after / smoke | |

### Snapshots & Structured Output

| File | Issue | Type | Description |
|------|-------|------|-------------|
| | | snapshot / console / errors | |
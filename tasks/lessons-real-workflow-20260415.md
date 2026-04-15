# Lessons Learned: Transforming DocRoute AI from Pipeline to Real Workflow

**Date:** 2026-04-15
**Project:** DocRoute AI (qwen-hackathon)
**Context:** Converting the linear document processing pipeline into a real workflow system with branching, approvals, and pause/resume semantics.

---

## 1. Database CHECK constraints block new statuses silently

The `document_processing` table had a CHECK constraint limiting `status` to `(pending, processing, completed, failed)`. When the pipeline tried to set `status='waiting_review'`, the SQL UPDATE silently failed because the Go code did not check the error return from `UpdateDocument()`.

**Takeaway:** Always check DB write errors, especially when adding new enum values. A schema-level constraint will reject values that the application code considers valid, and without error checking you will never know.

---

## 2. Always log DB write errors in pipeline code

The pipeline called `p.store.UpdateDocument(ctx, doc)` dozens of times without checking the returned error. This made debugging impossible -- the log showed the pipeline reached the human node, but the DB never updated. Adding error returns to every call revealed the constraint issue in seconds.

**Takeaway:** Every database write must have its error checked and logged. "Fire and forget" writes in pipeline code create silent data loss and hours of wasted debugging.

---

## 3. Linear pipeline vs real workflow is an architectural shift, not a feature add

You cannot just add "approval steps" to a linear pipeline. A real workflow requires recursive node execution, condition evaluation, and pause/resume semantics. The rewrite was approximately 750 lines, but the mental model change was the larger challenge.

**Takeaway:** Recognize early when a feature request implies an architectural change. Trying to bolt workflow semantics onto a linear pipeline leads to fragile hacks. Plan for the rewrite upfront.

---

## 4. Parallel approvals need fork/join semantics

For construction permits with 3 parallel reviewers, the system needs to:

- (a) Set all 3 nodes to `waiting` simultaneously.
- (b) Track each approval independently.
- (c) Only continue after ALL are resolved.

This is a gateway pattern (fork/join), not just "run 3 things in parallel."

**Takeaway:** Parallel human tasks require explicit fork/join tracking. Each branch must be independently stateful, and the join point must wait for all branches before proceeding. Do not try to fake this with sequential logic.

---

## 5. Frontend workflow visualization needs real position data

The old linear layout (`x: i * 180, y: 0`) does not work for branching workflows. Each node needs explicit x,y positions from the template. Edge labels are essential for condition branches (e.g., Duyet/Tu choi).

**Takeaway:** When the backend model changes from linear to graph, the frontend visualization must change too. Hardcoded linear positions will break. Store node positions in the workflow template and pass them to the frontend.

---

## 6. Test with real DB constraints, not just Go code

The Go code compiled and ran perfectly. The workflow logic was correct. But the DB constraint was the blocker. The full stack -- including DB schema, migrations, and constraints -- must be verified when adding new status values or enum-like fields.

**Takeaway:** Unit tests and compilation are not enough. Integration tests that exercise the actual database (with its real constraints, triggers, and indexes) are necessary to catch schema-level issues before they reach production.

---

## Summary

The core theme across all lessons is **full-stack awareness**. Application code, database schema, and frontend visualization are tightly coupled in a workflow system. A change in one layer (adding a new status, switching from linear to graph) ripples through all others. Verify every layer, check every error, and plan for architectural shifts when the feature scope demands it.

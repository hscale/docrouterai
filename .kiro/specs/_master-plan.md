# DocRoute AI — Master Plan (Hackathon Win Strategy)

## Overview

AI-powered government document classification, routing & tracking system for the Qwen AI Hackathon (Public Sector track). Built by cloning and modifying the existing BPMS codebase.

**Deadline:** Apr 17, 2026 11:59 PM GMT+7

## Specs (Execution Order)

| # | Spec | Scope | Status |
|---|------|-------|--------|
| 1 | [dashscope-client](dashscope-client/) | Go client for DashScope API in `backend/internal/dashscope/` | Done |
| 2 | [document-schema](document-schema/) | DB migration for routing_rules + document_processing tables | Done |
| 3 | [ai-pipeline](ai-pipeline/) | Document upload handler + AI pipeline (OCR/classify/route/summarize) in `backend/internal/docroute/` | Done |
| 4 | [document-processing-ui](document-processing-ui/) | DocRoutePage with upload, badges, summary, timeline, security filter | Done |
| 5 | [demo-setup](demo-setup/) | Vietnamese sample documents + seeder script | Done |
| 6 | [demo-documents-expansion](demo-documents-expansion/) | 12+ more Vietnamese government documents across all 7 types | Done |
| 7 | [backend-stats-workflow](backend-stats-workflow/) | Stats API + Memorix graph API + workflow tracking in pipeline | Done |
| 8 | [command-center-ui](command-center-ui/) | Unified command center: workflow viz, memorix graph, stats dashboard, data models | Done |

## Key Files

### Existing (Day 1)
- `backend/internal/dashscope/client.go` — DashScope API client
- `backend/internal/docroute/models.go` — Data models
- `backend/internal/docroute/store.go` — Database persistence
- `backend/internal/docroute/pipeline.go` — AI processing pipeline
- `backend/internal/docroute/handler.go` — HTTP handler
- `backend/internal/memorix/client.go` — Memorix REST client
- `backend/internal/migration/migrations/024_docroute.sql` — Document schema
- `backend/internal/migration/migrations/025_docroute_workflows.sql` — Workflow definitions
- `app/src/pages/DocRoutePage.tsx` — Frontend page
- `demo/samples/*.txt` — 3 Vietnamese sample documents
- `demo/seed_demo.py` — Demo data seeder

### New (Day 2 — Hackathon Enhancement)
- `demo/samples/*.txt` — 12+ more Vietnamese sample documents
- `backend/internal/docroute/handler.go` — Enhanced with stats + memorix graph + workflow endpoints
- `backend/internal/docroute/store.go` — Enhanced with stats queries
- `backend/internal/docroute/pipeline.go` — Enhanced with workflow tracking
- `app/src/pages/DocRoutePage.tsx` — Unified command center with all 3 pillars

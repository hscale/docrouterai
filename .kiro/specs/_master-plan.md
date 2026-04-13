# DocRoute AI — Master Plan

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

## Files Created/Modified

### New Files
- `backend/internal/dashscope/client.go` — DashScope API client
- `backend/internal/dashscope/json.go` — JSON parsing helper
- `backend/internal/docroute/models.go` — Data models
- `backend/internal/docroute/store.go` — Database persistence
- `backend/internal/docroute/pipeline.go` — AI processing pipeline
- `backend/internal/docroute/handler.go` — HTTP handler
- `backend/internal/migration/migrations/024_docroute.sql` — Database migration
- `app/src/pages/DocRoutePage.tsx` — Frontend page
- `demo/samples/*.txt` — 3 Vietnamese sample documents
- `demo/seed_demo.py` — Demo data seeder

### Modified Files
- `backend/internal/config/config.go` — Added DashScopeConfig
- `backend/internal/migration/migrator.go` — Registered migration 024
- `backend/cmd/api/main.go` — Wired DocRoute handler + routes
- `app/src/App.tsx` — Added /docroute route
- `app/src/components/Layout.tsx` — Added sidebar nav item
- `app/src/index.css` — Added spin animation
- `app/src/i18n/en.json` — Added DocRoute i18n keys
- `app/src/i18n/vi.json` — Added DocRoute i18n keys

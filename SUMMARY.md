# DocRoute AI -- W5H Summary

## WHO
Solo developer using Claude Code (Opus 4.6) as AI coding agent.

## WHAT
Built DocRoute AI -- an AI-powered government document classification, routing, and tracking system for the Qwen AI Hackathon (Public Sector track).

## WHEN
April 13, 2026 (Day 1 of 4-day hackathon, deadline Apr 17).

## WHERE
Built on existing BPMS platform (app.isobpms.com), deployed to Hetzner ARM64 (135.181.46.209), live at docroute.isobpms.com.

## WHY
Vietnamese provinces process 3,000+ documents per month manually, taking 5-7 days per document. DocRoute AI automates this to minutes using Qwen AI + institutional memory + visual workflows.

## HOW
Cloned BPMS (Go + React), then added:

1. **DashScope Go client** -- Anthropic Messages API format for qwen3.5-plus (text + vision)
2. **Document processing pipeline** -- OCR -> Classify -> Route -> Summarize, background goroutine with batched DB writes
3. **Memorix integration** -- semantic memory for learning from corrections, similar cases retrieval, pre-classify boost
4. **DuraDX workflow module** -- 9 custom AI node types, 3 pre-built workflow definitions (land use, business license, general inquiry)
5. **DocRoute BPMS module** -- 4 data model objects (GovernmentDocument with 22 fields, Department, OfficerCorrection, RoutingRule)
6. **React frontend** -- DocRoutePage with upload, classification badges, AI summary, processing timeline, correction UI, similar cases panel
7. **Government onboarding** -- Vietnamese language, role selection, feature cards
8. **Deployment** -- Hetzner ARM64, nginx, systemd, Memorix server built from source

## Steps Completed

1. Spec-driven development -- 5 specs (dashscope-client, document-schema, ai-pipeline, document-processing-ui, demo-setup)
2. DashScope Go client -- Anthropic Messages API format for qwen3.5-plus (text + vision)
3. Database migration 024_docroute.sql -- document_processing + routing_rules tables
4. AI pipeline -- 4-step (OCR -> Classify -> Route -> Summarize) with background goroutine, batched DB writes
5. Memorix integration -- store docs, store corrections, pre-classify boost, similar cases endpoint
6. DuraDX module -- 9 custom workflow node types, 3 pre-built workflow definitions (land use, business license, general inquiry)
7. Data model -- 4 BPMS objects (GovernmentDocument 22 fields, Department, OfficerCorrection, RoutingRule)
8. Frontend -- DocRoutePage (upload, classification badges, AI summary, processing timeline, correction UI, similar cases panel)
9. Branding -- all "ISO BPMS" changed to "DocRoute AI", Vietnamese onboarding, government role selection
10. Deployment -- Hetzner ARM64, nginx, systemd, Memorix server built from source
11. E2E testing -- browser automation, found and fixed .txt upload bug + context cancellation bug
12. Code review (/simplify) -- fixed 10 issues (cancelled context, auth refresh, polling optimization, batched DB writes)
13. Hackathon mode -- new signups auto-join shared workspace as admin

## Token Usage

~1M+ context window, Opus 4.6 model, multiple parallel agent calls for exploration, code review, and implementation.

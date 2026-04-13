# DocRoute AI -- W5H Summary

## WHO
Solo developer using Claude Code (Opus 4.6) as AI coding agent.

## WHAT

**Day 1 (Apr 13):** Built DocRoute AI from scratch -- AI-powered government document classification, routing, and tracking system for the Qwen AI Hackathon (Public Sector track). Core pipeline (OCR, Classify, Route, Summarize), Memorix integration, DuraDX workflow definitions, React frontend, Vietnamese onboarding, deployment.

**Day 2 (Apr 13):** Hackathon Day 2 enhancements -- unified command center UI with stats dashboard, live DuraDX workflow visualization (React Flow v12), Memorix knowledge graph, Recharts charts, 12 new demo documents (15 total), backend stats/graph/workflow APIs, migration 026.

## WHEN
- Day 1: April 13, 2026
- Day 2: April 13, 2026

Hackathon deadline: April 17, 2026.

## WHERE
- Frontend: https://docroute.isobpms.com
- API: https://docroute-api.isobpms.com
- Infra: Hetzner ARM64 server (135.181.46.209)

## WHY
Vietnamese provinces process 3,000+ documents per month manually, taking 5-7 days per document. DocRoute AI automates this to minutes using Qwen AI + institutional memory + visual workflows. Goal: win the Qwen AI Hackathon (Public Sector track) -- judges need to see all 3 pillars (Qwen + Memorix + DuraDX) working together visually.

## HOW

### Day 1 -- Foundation
Cloned BPMS (Go + React), then added:
1. **DashScope Go client** -- Anthropic Messages API format for qwen3.5-plus (text + vision)
2. **Document processing pipeline** -- OCR -> Classify -> Route -> Summarize, background goroutine with batched DB writes
3. **Memorix integration** -- semantic memory for learning from corrections, similar cases retrieval, pre-classify boost
4. **DuraDX workflow module** -- 9 custom AI node types, 3 pre-built workflow definitions (land use, business license, general inquiry)
5. **DocRoute BPMS module** -- 4 data model objects (GovernmentDocument 22 fields, Department, OfficerCorrection, RoutingRule)
6. **React frontend** -- DocRoutePage with upload, classification badges, AI summary, processing timeline, correction UI, similar cases panel
7. **Government onboarding** -- Vietnamese language, role selection, feature cards
8. **Deployment** -- Hetzner ARM64, nginx, systemd, Memorix server built from source

### Day 2 -- Visual Command Center
1. **Backend: Go** -- added 3 new API endpoints (stats, memorix-graph, workflows), workflow execution tracking in pipeline, migration 026 for workflow_execution JSONB column
2. **Frontend: React 19** -- complete DocRoutePage.tsx rewrite using React Flow v12 for workflow/graph visualization, Recharts for charts, 4-tab unified command center
3. **Demo data** -- 12 new Vietnamese government documents across all 7 types, updated seed script (15 total)
4. **Deploy** -- ARM64 cross-compile, scp to Hetzner server, systemd restart

## Steps Completed

### Day 1
1. Spec-driven development -- 5 specs (dashscope-client, document-schema, ai-pipeline, document-processing-ui, demo-setup)
2. DashScope Go client -- Anthropic Messages API format for qwen3.5-plus (text + vision)
3. Database migration 024_docroute.sql -- document_processing + routing_rules tables
4. AI pipeline -- 4-step (OCR -> Classify -> Route -> Summarize) with background goroutine, batched DB writes
5. Memorix integration -- store docs, store corrections, pre-classify boost, similar cases endpoint
6. DuraDX module -- 9 custom workflow node types, 3 pre-built workflow definitions
7. Data model -- 4 BPMS objects (GovernmentDocument 22 fields, Department, OfficerCorrection, RoutingRule)
8. Frontend -- DocRoutePage (upload, classification badges, AI summary, processing timeline, correction UI, similar cases panel)
9. Branding -- all "ISO BPMS" changed to "DocRoute AI", Vietnamese onboarding, government role selection
10. Deployment -- Hetzner ARM64, nginx, systemd, Memorix server built from source
11. E2E testing -- browser automation, found and fixed .txt upload bug + context cancellation bug
12. Code review (/simplify) -- fixed 10 issues (cancelled context, auth refresh, polling optimization, batched DB writes)
13. Hackathon mode -- new signups auto-join shared workspace as admin

### Day 2
1. Planning -- Day 2 spec with 3 deliverables (stats dashboard, workflow viz, demo expansion)
2. Backend stats API -- `/api/v1/docroute/stats` returning document counts, type breakdown, processing times
3. Backend graph API -- `/api/v1/docroute/memorix-graph` returning knowledge graph nodes/edges for visualization
4. Backend workflow API -- `/api/v1/docroute/workflows` returning live workflow execution state per document
5. Migration 026 -- added workflow_execution JSONB column to document_processing table
6. Pipeline update -- workflow execution tracking embedded in processing pipeline steps
7. Frontend rewrite -- DocRoutePage.tsx rebuilt as 4-tab unified command center (Documents, Stats, Workflows, Knowledge Graph)
8. React Flow v12 -- live DuraDX workflow visualization with animated edges and step status
9. Recharts -- bar/pie charts for document type distribution and processing stats
10. Memorix graph -- interactive knowledge graph visualization using React Flow
11. Demo expansion -- 12 new Vietnamese government documents (land use, business license, citizen complaint, budget report, environmental permit, public health, education policy) seeded via script
12. Deployment -- ARM64 cross-compile, scp, systemd restart, UI fix iteration

## Token Usage
- **Day 1:** ~1M+ context window, Opus 4.6 model, multiple parallel agent calls for exploration, code review, and implementation.
- **Day 2:** ~200K tokens estimated (planning + 3 specs + deployment + UI fix).

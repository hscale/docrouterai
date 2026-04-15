# DocRoute AI

AI-powered government document classification, routing & tracking system with institutional memory and visual workflows.

**Track:** Public Sector (Government)
**Stack:** BPMS Platform + Qwen AI + Memorix + DuraDX

## The Problem

Vietnamese government agencies process 3,000+ documents per month per province. Each document goes through 6 manual steps taking 5-7 days. Officers manually read, classify, and route every document.

## The Solution

Upload a document -> Qwen AI classifies it, assigns security level, routes to the correct department, generates a Vietnamese summary. The system **learns from officer corrections** and gets smarter over time. Each document type has a **customizable visual workflow**.

## Three Pillars

| Pillar | What it does | Why it matters |
|--------|-------------|----------------|
| **Qwen AI** | OCR, classification, summarization | Automates the brain work |
| **Memorix** | Stores corrections, finds similar cases | System gets smarter over time |
| **DuraDX** | Visual workflow builder, 9 AI node types | Scales to 3,000+ cases/month |

## Quick Start

```bash
# Backend (port 9091)
cd backend
export DATABASE_URL="postgres://$(whoami)@localhost:5432/docroute?sslmode=disable"
export JWT_SECRET="docroute-dev-secret"
export DASHSCOPE_API_KEY="sk-your-dashscope-key"
export DASHSCOPE_ENDPOINT="https://coding-intl.dashscope.aliyuncs.com/apps/anthropic"
export MEMORIX_URL="http://127.0.0.1:8420"
export PORT=9091
go run ./cmd/api

# Frontend (port 3001)
cd app
npm install
VITE_API_URL=http://localhost:9091 npx vite --port 3001

# Memorix (port 8420)
cd /path/to/memorix
MEMORIX_PORT=8420 cargo run --release

# Seed demo data
pip3 install requests
API_URL=http://localhost:9091 python3 demo/seed_demo.py
```

**Demo credentials:** `admin@docroute.demo` / `DocRoute2026!`

## Data Model (4 BPMS Objects)

All objects get automatic table view, kanban board, inline editing, filters, global search, side panel, and process state machine.

- **GovernmentDocument** -- 22 fields, 9 status stages, 7 document types, 4 security levels
- **Department** -- Government departments with clearance levels
- **OfficerCorrection** -- AI learning audit trail
- **DocumentRoutingRule** -- Configurable routing with approval requirements

## Workflow Templates (3 pre-built)

| Template | Trigger | Key Feature |
|----------|---------|-------------|
| **citizen_complaint** | Confidence branching | >80% auto-path vs manual review |
| **construction_permit** | Parallel gateway | 3 simultaneous approvals (Zoning, Fire, Environmental) |
| **default** | Single review | One officer approve/reject/escalate |

All workflows support **human-in-the-loop**: execution pauses at review nodes, officers approve/reject/escalate, workflow resumes automatically. Real-time SSE updates push status changes to the frontend.

## API Endpoints

| Method | Path | Description |
|--------|------|-------------|
| POST | /docroute/upload | Upload document for AI processing |
| GET | /docroute/documents | List documents (filterable) |
| GET | /docroute/documents/:id | Get document + AI results |
| GET | /docroute/documents/:id/file | Download original file |
| GET | /docroute/documents/:id/similar | Similar cases (Memorix) |
| POST | /docroute/documents/:id/correct | Officer correction -> AI learns |
| POST | /docroute/documents/:id/action | Approve/reject/escalate document |
| GET | /docroute/pending-reviews | Officer pending task queue |
| GET | /docroute/events | SSE real-time workflow updates |
| GET | /docroute/routing-rules | List routing rules |
| GET | /docroute/stats | Dashboard statistics |
| GET | /docroute/memorix-graph | Knowledge graph visualization |
| GET | /docroute/workflows | Active DuraDX workflows |

## DuraDX Workflow Nodes (9 custom)

| Node | Type | Purpose |
|------|------|---------|
| Document Uploaded | trigger | Starts processing pipeline |
| Qwen OCR Extract | action | Vision-based text extraction |
| Qwen AI Classify | action | Document type + security level |
| Memorix Search | action | Find similar past documents |
| Auto-Route | action | Rule-based department assignment |
| Qwen AI Summarize | action | Structured Vietnamese summary |
| Security Check | action | Verify officer clearance |
| Store in Memory | action | Save to institutional memory |
| Notify Department | action | Alert assigned department |

## Document Statuses

`pending` → `processing` → `waiting_review` → `approved` / `rejected` / `escalated` → `completed`

Failed documents get `failed` status with error details.

## Docs

- [Architecture](docs/architecture.md) -- System design + data flow
- [Deployment](docs/deployment.md) -- Server setup + deploy commands
- [Demo Script](docs/demo-script.md) -- Video demo + pitch script
- [Workflows](docs/workflows.md) -- DuraDX workflow definitions
- [DevPost Submission](docs/devpost-submission.md) -- Hackathon submission
- [Plan](docs/plan.md) -- Implementation plan
- [Track Brief](docs/track-brief.md) -- Public Sector challenge details

## Production URL

- Frontend: https://docroute.isobpms.com
- API: https://docroute-api.isobpms.com

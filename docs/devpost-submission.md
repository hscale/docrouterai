# DocRoute AI — DevPost Submission

## Project Name
DocRoute AI

## Tagline
AI-powered document classification, routing & tracking with institutional memory for Vietnamese government agencies

## Track
Public Sector (Government)

---

## Inspiration

Vietnamese government agencies process thousands of administrative documents daily — citizen complaints, land use requests, business permits, tax inquiries. Each document passes through a **6-step manual workflow** taking **5-7 days**: intake, registration, distribution, review, consultation, and response. Officers manually read every document, classify it, route it to the correct department, and track its status. Misrouting causes delays. Cross-department coordination is fragmented. Security classification is inconsistent.

We asked: what if AI could do in minutes what takes officers days?

## What it does

DocRoute AI automates the entire government document lifecycle:

1. **Upload** — Drag-drop PDF, image, or text documents
2. **OCR** — Qwen-VL extracts text from scanned documents (Vietnamese/English)
3. **Classify** — Qwen-Max identifies document type (7 categories) and security level (4 levels: Unclassified → Top Secret)
4. **Route** — Automatically assigns documents to the correct department based on classification rules
5. **Summarize** — Generates structured Vietnamese summaries with sender info, key facts, deadlines, and required actions
6. **Learn** — Memorix institutional memory stores officer corrections and improves future accuracy

### The Killer Feature: Institutional Memory

When an officer corrects the AI's classification, the correction is stored in **Memorix** — our semantic memory engine. Next time a similar document arrives, the AI uses those corrections to classify more accurately. Over time, DocRoute gets smarter, adapting to each agency's specific patterns. When experienced officers retire, their knowledge stays in the system.

## How we built it

### Architecture
- **Backend**: Go API server with GraphQL, PostgreSQL, JWT auth, 4-role RBAC
- **Frontend**: React + TypeScript with ReactFlow (workflow visualization) + Recharts (analytics)
- **AI Engine**: Qwen-VL-Plus for OCR, Qwen-Max for classification and summarization via DashScope API
- **Memory**: Memorix semantic memory engine (Rust) with Lance vector DB
- **Workflows**: DuraDX visual workflow engine with 9 AI-specific node types
- **Deployment**: Hetzner ARM64 server, systemd services, nginx reverse proxy, Cloudflare DNS

### Key Technical Decisions
- **Production BPMS foundation**: Built on our existing business process management platform — not a hackathon prototype but real enterprise software with RBAC, process engine, kanban boards, Vietnamese i18n
- **Qwen for Vietnamese**: Qwen's strong multilingual capabilities handle Vietnamese government documents natively
- **Memorix for learning**: Semantic vector search finds similar past documents and corrections, boosting classification confidence
- **DuraDX for orchestration**: Each document type has a customizable visual workflow — government IT teams can modify without code

## Challenges we ran into

- **Vietnamese document formatting**: Government documents follow specific formats (header, body, signature blocks) that the AI needed to learn
- **Ambiguous documents**: Some documents touch multiple topics (land + construction + tax) — building the correction-based learning loop solved this
- **Security classification**: Detecting implicit security levels (not just explicit "MẬT" markers) required prompt engineering with Qwen
- **Cross-department routing**: A single gas station permit application generates 8 documents across 5+ departments — tracking dependencies required careful workflow design

## Accomplishments we're proud of

- **30 authentic Vietnamese government documents** covering all 7 document types, all 4 security levels, and real scenarios including failed inspections, citizen protests, and cross-department reviews
- **Complete gas station permit case**: 8 documents across 5 departments with real problems — road widening conflicts, missing drainage, expired permits, citizen objections
- **Memorix learning loop**: Upload an ambiguous document → AI classifies with 65% confidence → officer corrects → upload similar document → 82% confidence. The system actually learns.
- **Production-grade security**: 4-level classification (Unclassified to Top Secret) with RBAC enforcement — not toy auth

## What we learned

- Government document processing is deeply cross-departmental — you can't solve it with just classification, you need workflow orchestration
- Institutional memory is more valuable than a better model — corrections from experienced officers encode domain knowledge that no prompt can capture
- Vietnamese citizens write with remarkable detail and legal precision — the AI summaries must preserve this, not simplify it

## What's next for DocRoute AI

- **PDF and image OCR**: Full Qwen-VL integration for scanned physical documents
- **Multi-workspace**: Each province/district gets their own workspace with shared Memorix
- **Deadline tracking**: Automatic alerts when document response deadlines approach
- **Response drafting**: AI-generated response letters based on department decisions
- **Pilot deployment**: Working with Vietnamese government contacts from the hackathon to pilot in a real district office

## Built With

- qwen-max
- qwen-vl-plus
- dashscope
- go
- react
- typescript
- postgresql
- rust (memorix)
- reactflow
- recharts
- nginx
- cloudflare

## Try it out

- **Live demo**: https://docroute.isobpms.com
- **API**: https://docroute-api.isobpms.com
- **Demo login**: admin@docroute.demo / DocRoute2026!
- **Source**: https://github.com/hscale/docroute-ai

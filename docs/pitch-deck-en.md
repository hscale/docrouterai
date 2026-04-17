---
marp: true
theme: default
paginate: true
size: 16:9
title: DocRoute AI — Pitch Deck (EN)
---

<!-- _class: lead -->

# DocRoute AI

### AI-powered document classification, routing & tracking — with institutional memory — for the public sector

**Qwen Hackathon 2026 · Public Sector Track**

NetADX AI Team · hoanganhhung.vp@gmail.com
github.com/hscale · docroute.isobpms.com

---

## The Problem

Vietnamese government agencies process **3,000+ administrative documents per province each month** — complaints, land requests, permits, tax inquiries, petitions.

Today, each document runs a **6-step manual workflow**:

1. Intake → 2. Registration → 3. Distribution → 4. Review → 5. Consultation → 6. Response

**Average cycle: 5–7 days.** Every step is human.

---

## Why It Hurts

- **Manual identification.** Officers read every page to classify, securing, and route it.
- **Fragmented flow.** No real-time visibility; departments duplicate work.
- **Inconsistent security.** 4 classification levels (Unclassified → Top Secret) applied by hand.
- **Knowledge loss.** When a senior officer retires, their judgment leaves with them.

> *"Same document, six desks, seven days."*

---

## The Solution — DocRoute AI

**Upload a document → minutes later it's classified, routed, summarized, approved, and archived.**

1. **OCR** with Qwen-VL (Vietnamese-native)
2. **Classify** — 7 document types, 4 security levels, confidence score
3. **Route** — rule-based department assignment
4. **Summarize** — structured Vietnamese summary with deadlines & legal citations
5. **Review** — human-in-the-loop approval via task inbox
6. **Learn** — Memorix stores corrections → the AI gets smarter over time

---

## Three Pillars

| Pillar | What it does | Why it matters |
|---|---|---|
| **Qwen AI** | OCR, classification, summarization | Automates the brain work in Vietnamese |
| **Memorix** | Semantic memory for corrections & cases | System gets **smarter** over time |
| **DuraDX** | Visual workflow engine (9 AI nodes) | Scales to 3,000+ cases/month with real approvals |

Built on a production BPMS foundation — not a hackathon prototype.

---

## The Killer Feature — Institutional Memory

Officers correct the AI. **Memorix** stores the pattern. The next similar document gets it right.

```
Upload ambiguous multi-topic doc  →  AI: general_inquiry · 65%
Officer corrects → land_use_request (core issue = parcel split)
Upload a similar doc              →  AI: land_use_request · 82% ✔
```

When an experienced officer retires, **their knowledge stays in the system.**

---

## Real Workflow Engine — Not a Pipeline

Every document type has its own visual workflow (DuraDX). Three templates out-of-the-box:

- **Citizen complaint** — confidence branching: auto-path if >80%, manual review otherwise
- **Construction permit** — parallel gateway: Zoning + Fire + Environmental must all approve
- **Default** — single officer review (approve / reject / escalate)

Human-in-the-loop with live SSE updates. Officers see tasks in their inbox; workflow pauses and resumes automatically.

---

## Live Demo Flow (5 minutes)

1. **Dashboard** — 30+ real Vietnamese government docs already seeded
2. **Live upload** — urgent citizen complaint processed in ~30 seconds
3. **Security** — upload Top Secret doc → red badge, RBAC-gated
4. **Learning loop** — correct an ambiguous doc → similar doc jumps from 65% to 82%
5. **Approval** — workflow pauses, officer approves, workflow resumes live
6. **Vietnamese chatbot** — *"Có bao nhiêu tài liệu mật đang chờ xử lý?"*

Live: **https://docroute.isobpms.com** · admin@docroute.demo / DocRoute2026!

---

## Architecture

```
 React + ReactFlow + Recharts  (frontend, Vietnamese i18n)
              │ REST / SSE
   Go Backend (BPMS + DocRoute)   ── JWT · 4-role RBAC
     │              │              │
 PostgreSQL    DuraDX Engine    Memorix (Rust + LanceDB)
 3-schema      9 AI nodes       semantic recall of corrections
 multi-tenant  3 workflows
                                  │
                           Qwen-VL · Qwen-Max
                              (DashScope API)
```

Deployed on Hetzner ARM64 · systemd · nginx · Cloudflare.

---

## Challenge Fit — All Boxes Checked

| Required Capability | DocRoute AI |
|---|---|
| Automated ingestion | PDF / image / text + Qwen-VL OCR |
| Intelligent classification | 7 types · 4 security levels · confidence |
| Auto-routing | Rule-based department assignment |
| AI summarization | Structured Vietnamese summaries |
| Cross-department collaboration | Parallel gateways + consultation |
| Real-time tracking | SSE live updates, workflow visualization |
| Centralized indexing | Searchable repository with Memorix recall |
| Access control | 4-level RBAC, audit trail |

**Plus the differentiator:** Memorix institutional memory.

---

## Traction & Accomplishments

- **30+ authentic Vietnamese government sample documents** — all 7 types, all 4 security levels, real scenarios (failed inspections, citizen protests, collective complaints)
- **End-to-end gas-station permit case** — 8 linked documents across 5 departments, not a happy-path toy
- **Production-grade security** — JWT, 4-role RBAC, 4-level classification enforcement
- **Real workflow engine** with branching, parallel approvals, and human-in-the-loop
- **Live system** deployed, seeded, and publicly demo-able

---

## Impact

| Metric | Before | With DocRoute AI |
|---|---|---|
| Processing time | 5–7 days | **Minutes** |
| Misrouting | Frequent | Rule-based + learned |
| Cross-dept consolidation | Manual, duplicated | Parallel gateway |
| Knowledge retention | Lost on retirement | **Preserved in Memorix** |
| Audit & security | Paper trail | 4-level RBAC + digital audit |

At 3,000 docs/month/province × 63 provinces = **~2.3M documents/year** addressable in Vietnam alone.

---

## Roadmap

- **Q2 2026** — Full Qwen-VL OCR for scanned paper documents
- **Q2 2026** — Multi-workspace (per-province / per-district) with shared Memorix
- **Q3 2026** — Deadline tracking & automatic escalation alerts
- **Q3 2026** — AI-generated response letter drafting
- **Q3 2026** — Drag-and-drop workflow editor for government IT teams
- **Q4 2026** — Pilot deployment at a Vietnamese district office

---

## Team

**NetADX AI Team** — builders of production BPMS, DuraDX workflow engine, and Memorix.

- **Contact:** Hoang Anh Hung · hoanganhhung.vp@gmail.com
- **GitHub:** github.com/hscale
- **Live demo:** docroute.isobpms.com
- **API:** docroute-api.isobpms.com

We ship real enterprise software — this hackathon entry is deployed, not a mockup.

---

<!-- _class: lead -->

# Thank you

**DocRoute AI** — Qwen AI, Memorix memory, DuraDX workflows.
Five-day cycles become five-minute decisions.

Try it live: **docroute.isobpms.com**

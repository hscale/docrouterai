# DocRoute AI — Demo Script (5 Minutes)

**Target:** Qwen Hackathon — Public Sector Track
**Judge:** Vietnamese government deputy director
**Prize:** USD 1,000 + government deployment potential

---

## Pre-Demo Setup

1. Run `python3 demo/seed_demo.py` to load all 20+ sample documents
2. Login as `admin@docroute.demo` / `DocRoute2026!`
3. Open DocRoute AI page → Dashboard tab should show stats
4. Have these docs ready to upload LIVE during demo:
   - `urgent_complaint_deadline.txt` (Scene 2 — live upload)
   - `top_secret_security_incident.txt` (Scene 3 — security)
   - `ambiguous_mixed_type_01.txt` (Scene 4 — learning loop)
   - `ambiguous_mixed_type_02.txt` (Scene 4 — similar doc after correction)

---

## Scene 1: The Problem + Dashboard (0:00–0:30)

**Script:**
> "Vietnamese government agencies receive thousands of administrative documents daily — complaints, land use requests, tax inquiries, legal petitions. Today, each document goes through a 6-step manual process taking 5 to 7 days. Officers must read every document, classify it, determine the security level, decide which department handles it, write a summary, and track the status.
>
> DocRoute AI automates all of this with Qwen AI — in minutes, not days."

**Show:** Dashboard tab with charts:
- Document distribution by type (pie chart — all 7 types)
- Processing by department (bar chart)
- Security level breakdown (4 levels, 4 colors)
- Average confidence score, total docs processed

---

## Scene 2: Live Document Processing (0:30–1:45) ⭐

**Action:** Upload `urgent_complaint_deadline.txt` live

**Script:**
> "Let me show you a real document — an urgent citizen complaint about a wrongful demolition order. Watch the AI pipeline process it in real-time."

**Show:**
1. Drag-drop the file onto the upload area
2. Switch to **Workflows tab** — show ReactFlow visualization
3. Nodes light up as they execute: **OCR → Memorix Search → Classify → Security Check → Route → Summarize**
4. Switch back to **Documents tab** — show the result card:
   - **Type:** citizen_complaint (Khiếu nại) — red badge
   - **Security:** unclassified — green badge
   - **Department:** Thanh tra (Inspectorate)
   - **Confidence:** 95%+
   - **AI Summary:** Structured Vietnamese summary with sender info, legal citations, 48-hour deadline

**Key talking point:**
> "In 30 seconds, Qwen AI did what an officer does in an hour: read the document, identified it as an urgent complaint about wrongful demolition, cited the legal references, extracted the 48-hour response deadline, and routed it to the Inspectorate. The AI even pulled the specific law articles — Luật Khiếu nại 2011, Nghị định 166."

---

## Scene 3: Security Classification (1:45–2:30) ⭐

**Action:** Upload `top_secret_security_incident.txt`

**Script:**
> "Security is critical in government. Documents have 4 classification levels. Watch how the AI handles a Top Secret document."

**Show:**
1. Upload the top secret document
2. Processing pipeline executes — note the **Security Check** node in workflow
3. Result appears with **RED badge: TUYỆT MẬT (Top Secret)**
4. Show the document card — restricted indicators
5. Point out: only admin-level users with Top Secret clearance can view content

**Key talking point:**
> "The AI detected 'TUYỆT MẬT' marking in the document header and classified it as Top Secret. The security check step verified clearance — a regular officer would see 'Access Denied'. This is the 4-level classification system the challenge requires: Unclassified, Confidential, Secret, Top Secret — each with role-based access enforcement."

**Quick show:** Filter documents by security level — show all 4 colors

---

## Scene 4: The Learning Loop — Memorix (2:30–3:45) ⭐⭐ THE WOW MOMENT

**Action:** Upload `ambiguous_mixed_type_01.txt` → correct → upload `ambiguous_mixed_type_02.txt`

**Script:**
> "What makes DocRoute different from a simple API wrapper? It LEARNS. Let me show you Memorix — our institutional memory system."

**Step 1: Upload ambiguous document**
1. Upload `ambiguous_mixed_type_01.txt`
2. AI classifies as `general_inquiry` with **~65% confidence** (low — uncertain)
3. Click into document detail — summary shows it covers 5 topics: land, construction, tax, business, legal

**Script:**
> "This document touches 5 different areas — land parcel division, construction permits, tax obligations, business registration, and a legal dispute. The AI classified it as a general inquiry with only 65% confidence. It's uncertain."

**Step 2: Officer correction**
4. Click **Correct Classification** button
5. Change type from `general_inquiry` → `land_use_request`
6. Add reason: "Vấn đề cốt lõi là tách thửa đất — các vấn đề khác là hệ quả"
7. Correction saved → Memorix stores the pattern

**Script:**
> "An experienced officer knows that the core issue is land parcel division — everything else follows from that. They correct the classification. Memorix stores this correction pattern."

**Step 3: Test the learning**
8. Upload `ambiguous_mixed_type_02.txt` (another multi-topic doc centered on land)
9. AI now classifies as `land_use_request` with **~82% confidence** — IT LEARNED!

**Script:**
> "Look — a similar multi-topic document, but now the AI classifies it correctly as a land use request with 82% confidence. Memorix remembered the officer's correction and boosted the right classification.
>
> This is institutional memory. When an experienced officer retires, their knowledge doesn't leave with them — it stays in the system. Over months and years, DocRoute gets smarter, adapting to each agency's specific patterns."

**Show:** Memorix tab — knowledge graph visualization showing connected documents and corrections

---

## Scene 5: Workflow Approval (3:45–4:30) ⭐

**Action:** Show a document in `waiting_review` status and approve it

**Script:**
> "DocRoute doesn't just automate — it knows when to pause and ask a human. Let me show you the approval workflow."

**Show:**
1. Click **Workflows tab** — show pending review badge (number of docs waiting)
2. Click into a document with `waiting_review` status (purple badge)
3. Show the **workflow visualization** — highlight the paused node (glowing)
4. Show the **action panel** — purple bar with Approve / Reject buttons
5. Click **Approve** — workflow resumes automatically
6. Watch SSE update push the status change in real-time
7. Document moves to `completed` status

**Key talking point:**
> "This citizen complaint was processed by AI — OCR, classification, routing, summarization — all automatic. But at the review node, the workflow PAUSED. The officer sees this in their task inbox, reviews the AI summary against the original document, and approves. The workflow resumes and completes.
>
> For construction permits, it's even more powerful — the workflow forks into 3 parallel reviews: Zoning, Fire Safety, and Environmental. All three officers must approve before the permit proceeds. This is real workflow orchestration, not just automation."

**Quick show:** Task inbox — click a task, auto-navigate to the document

---

## Scene 6: AI Chatbot (4:30–4:45)

**Action:** Open the AI chat floating panel

**Script:**
> "Officers can also query the system in natural language — in Vietnamese."

**Demo queries:**
1. **"Có bao nhiêu tài liệu mật đang chờ xử lý?"** → AI queries and answers: X classified documents pending
2. **"Phòng nào đang có nhiều hồ sơ nhất?"** → AI shows department workload ranking
3. **"Tóm tắt đơn khiếu nại khẩn cấp của bà Đặng Thị Mai Lan"** → AI pulls up the urgent complaint summary

**Key talking point:**
> "The chatbot uses Qwen AI to understand Vietnamese queries and has access to all DocRoute tools — querying documents, statistics, similar cases, even navigation."

---

## Scene 7: Close (4:45–5:00)

**Show:** Dashboard with all stats updated after the live uploads

**Script:**
> "To summarize what DocRoute AI delivers against the challenge requirements:
>
> ✅ **Automated Ingestion** — PDF, image, or text upload with Qwen-VL OCR
> ✅ **Intelligent Classification** — 7 document types, 4 security levels, confidence scoring
> ✅ **Auto-Routing** — Rule-based department assignment
> ✅ **AI Summarization** — Structured Vietnamese summaries
> ✅ **Cross-Dept Collaboration** — Parallel approvals, consultation workflow with AI briefings
> ✅ **Human-in-the-Loop** — Officers approve/reject/escalate via task inbox
> ✅ **Real-time Tracking** — Visual workflow execution, live SSE updates, dashboard
> ✅ **Centralized Indexing** — Searchable document repository
> ✅ **Access Control** — 4-level classification with RBAC enforcement
>
> Plus our unique differentiator: **Memorix institutional memory** — the AI learns from officer corrections and gets smarter over time.
>
> We reduced 5-7 days of manual processing to minutes — powered by Qwen AI, orchestrated by DuraDX workflow engine, continuously improving with Memorix.
>
> Thank you."

---

## Bonus Scene: Gas Station Case (if time permits or for Q&A)

**The "toy" case: Trạm Xăng Bến Lức Số 5** — one permit application that generates 8 documents across 5+ departments.

**Show:** The pre-seeded gas station docs in the document list. Filter by keyword "Bến Lức".

> "Here's a real-world case. A citizen wants to open a gas station. This single application generates 8 documents: business license application to Sở Công Thương, fire safety report to PCCC, environmental assessment to Sở TN&MT, construction permit to Phòng QLĐT, land zoning confirmation to Phòng TN&MT... and then the problems start."

**Click** `gas_station_inspection_failed.txt`:
> "The field inspection FAILED. They discovered the highway widening plan will take 100m² of his land. The drainage system doesn't exist. The old traffic permit is expired. This is marked CONFIDENTIAL because it involves internal planning data."

**Click** `gas_station_citizen_objection.txt`:
> "Three neighboring families filed an objection — they're worried about fire, pollution, and traffic."

**Click** `gas_station_dept_review.txt`:
> "Now 4 departments must coordinate in 10 days. This is exactly the cross-department fragmentation the challenge describes. DocRoute tracks all 8 documents as one case, routes each to the right department, and alerts everyone when dependencies change."

---

## Backup Plan

If live demo fails at any point:
- Pre-recorded video of the full flow (record during rehearsal)
- Screenshots of all key screens
- Pre-processed documents already in the system from seed data

---

## Sample Documents Inventory (30 docs)

### By Security Level (all 4 covered)
| Level | Color | Count | Key Samples |
|-------|-------|-------|-------------|
| Unclassified | Green | 24 | complaints, permits, licenses, inquiries |
| Confidential | Yellow | 3 | internal memo, inspection report, dept review |
| Secret | Purple | 1 | `citizen_complaint_03_secret.txt` — corruption report |
| Top Secret | Red | 1 | `top_secret_security_incident.txt` — fake document ring |

### By Document Type (all 7 covered)
| Type | Vietnamese | Count |
|------|-----------|-------|
| citizen_complaint | Khiếu nại | 5 (urgent, collective, secret, objection) |
| land_use_request | Đất đai | 4 |
| business_license | Giấy phép KD | 3 (incl. gas station) |
| construction_permit | Xây dựng | 4 (incl. cross-dept, gas station) |
| tax_inquiry | Thuế | 2 |
| legal_petition | Kiến nghị | 3 (incl. citizen objection) |
| general_inquiry | Hồ sơ chung | 5 (PCCC, environmental, ambiguous) |

### Gas Station Case File (8 docs, 5+ departments)
| Doc | Department | Drama |
|-----|-----------|-------|
| `business_license_gas_station.txt` | Sở Công Thương | Main application — clean |
| `gas_station_pccc_report.txt` | PCCC | Fire safety PASSED |
| `gas_station_environmental.txt` | Sở TN&MT | Environmental PASSED |
| `gas_station_construction_permit.txt` | Phòng QLĐT | Building permit request |
| `gas_station_land_confirmation.txt` | Phòng TN&MT | Land zoning check |
| `gas_station_citizen_objection.txt` | UBND Xã | 3 neighbors PROTEST |
| `gas_station_inspection_failed.txt` | Phòng QLĐT | FAILED — road widening overlap |
| `gas_station_dept_review.txt` | Multi-dept | 4 depts must respond in 10 days |

### Special Demo Scenarios
| Scenario | File | Demo Purpose |
|----------|------|-------------|
| **Urgent/deadline** | `urgent_complaint_deadline.txt` | Priority routing, deadline extraction |
| **Top Secret** | `top_secret_security_incident.txt` | 4-level security, access control |
| **Cross-department** | `cross_dept_land_construction.txt` | Consultation workflow |
| **Ambiguous (learn)** | `ambiguous_mixed_type_01.txt` | Low confidence → officer correction |
| **Similar (verify)** | `ambiguous_mixed_type_02.txt` | Memorix boost → higher confidence |
| **Inspection FAILED** | `gas_station_inspection_failed.txt` | Real problems, not happy path |
| **Citizen objection** | `gas_station_citizen_objection.txt` | Conflict between investor & residents |
| **Multi-dept review** | `gas_station_dept_review.txt` | 4 depts coordinating under deadline |
| **Collective complaint** | `batch_related_case_01.txt` | Multi-citizen, escalation |
| **Confidential memo** | `confidential_interoffice_memo.txt` | Internal circulation only |
| **Secret report** | `citizen_complaint_03_secret.txt` | Anonymous whistleblower |

---

## Evaluation Criteria Mapping

| Criteria | Our Answer | Score Target |
|----------|-----------|-------------|
| **Problem Relevance** | Maps to ALL 3 operational challenges + ALL 8 desired capabilities | 10/10 |
| **Solution Quality** | Production BPMS with RBAC, workflows, dashboards, Vietnamese i18n — not a prototype | 9/10 |
| **Use of AI (Qwen)** | Qwen-VL OCR + Qwen-Max classification + Qwen-Max summarization + Memorix learning loop | 10/10 |
| **Execution & Demo** | Live upload → real-time processing → learning demonstration | 9/10 |

# DocRoute AI — 3-Minute Submission Video Script

**Target:** Qwen AI Hackathon — Public Sector Track
**Duration:** 3:00
**Format:** Screen recording with burned-in captions

---

## SCENE 1: The Problem (0:00–0:20)

**[SCREEN: Title slide or Dashboard]**

> Vietnamese government agencies process thousands of documents daily —
> complaints, permits, tax inquiries, legal petitions.
> Each document goes through 6 manual steps, taking 5 to 7 days.
> Officers must read, classify, route, and track every single one.
>
> DocRoute AI automates this entire pipeline — powered by Qwen — in minutes, not days.

**[ACTION: Show dashboard with stats, charts — pie chart by type, bar chart by department]**

---

## SCENE 2: Live Document Upload (0:20–1:10) -- THE CORE DEMO

**[SCREEN: DocRoute page — Documents tab, upload area]**

> Let me upload a real document — an urgent citizen complaint
> about a wrongful demolition order.

**[ACTION: Drag-drop `urgent_complaint_deadline.txt` onto upload area]**

> Watch the AI pipeline process it in real time.

**[ACTION: Switch to Workflows tab — show ReactFlow nodes lighting up]**

> OCR extraction... Memorix context search... Qwen AI classification...
> security check... auto-routing... and Vietnamese summary generation.

**[ACTION: Switch back to Documents tab — show result card]**

> In 30 seconds, Qwen identified this as an urgent citizen complaint,
> extracted the 48-hour response deadline,
> cited the relevant laws — Luat Khieu Nai 2011 —
> and routed it to the Inspectorate department.
> All with 95% confidence.

---

## SCENE 3: Security Classification (1:10–1:35)

**[SCREEN: Upload area]**

> Security is critical in government.
> Documents have 4 classification levels.

**[ACTION: Upload `top_secret_security_incident.txt`]**

> This document describes a fake-document ring.
> Watch — the AI detects the Top Secret marking.

**[ACTION: Show result with RED badge: TUYET MAT]**

> Top Secret — only leadership with clearance can access this.
> Unclassified, Confidential, Secret, Top Secret —
> each level enforced with role-based access control.

---

## SCENE 4: The Learning Loop — Memorix (1:35–2:30) -- THE WOW MOMENT

**[SCREEN: Documents tab]**

> What makes DocRoute different? It learns from officers.
> This is Memorix — our institutional memory system.

**[ACTION: Upload `ambiguous_mixed_type_01.txt`]**

> This document touches 5 topics — land, construction, tax, business, and legal.
> The AI classified it as "general inquiry" with only 65% confidence. It's uncertain.

**[ACTION: Click Correct Classification button]**

> An experienced officer knows the core issue is land parcel division.
> They correct the classification.

**[ACTION: Change to `land_use_request`, add reason, save]**

> Memorix stores this correction pattern.
> Now watch what happens with a similar document.

**[ACTION: Upload `ambiguous_mixed_type_02.txt`]**

> Same multi-topic structure — but now the AI classifies it correctly
> as "land use request" with 82% confidence.
> It learned from the officer's correction.

**[ACTION: Switch to Memorix Graph tab — show knowledge graph]**

> When experienced officers retire, their knowledge stays in the system.
> DocRoute gets smarter over time.

---

## SCENE 5: Workflow Engine + Close (2:30–3:00)

**[SCREEN: Workflows tab — show construction permit workflow]**

> Each document type has its own workflow.
> Construction permits fork to 3 parallel reviews —
> Zoning, Fire Safety, and Environmental —
> then rejoin for final approval.
> Officers approve, reject, or escalate right from this interface.

**[ACTION: Show parallel gateway in ReactFlow, then switch to Dashboard]**

> DocRoute AI delivers everything the challenge requires:
> automated ingestion, intelligent classification,
> auto-routing, AI summarization, cross-department collaboration,
> real-time tracking, and 4-level security —
> all powered by Qwen, with Memorix institutional memory
> that gets smarter with every correction.
>
> Thank you.

---

## Recording Checklist

Before recording:
1. Run `python3 demo/seed_demo.py` to load sample data
2. Login: `admin@docroute.demo` / `DocRoute2026!`
3. Have these files ready on desktop:
   - `demo/samples/urgent_complaint_deadline.txt`
   - `demo/samples/top_secret_security_incident.txt`
   - `demo/samples/ambiguous_mixed_type_01.txt`
   - `demo/samples/ambiguous_mixed_type_02.txt`
4. Clear any previously uploaded test documents
5. Set browser zoom to 100%, resolution 1920x1080
6. Use OBS or QuickTime to record screen + audio

# DocRoute AI -- Demo Script

## Video Demo (5 min)

### Opening (15s)

"DocRoute AI -- intelligent document processing for government agencies. We turn 5-7 day manual workflows into minutes using Qwen AI, institutional memory, and visual workflows."

### Screen 1: The Problem (30s)

Show the current 6-step manual workflow:
Intake -> Registration -> Distribution -> Review -> Consultation -> Response

"A Vietnamese province processes 3,000 documents per month. Each goes through 6 manual steps. Average processing time: 5-7 days. Officers read every document, classify it manually, route it by hand. Misrouting causes delays. Multiple departments duplicate effort."

### Screen 2: Upload Document (30s)

- Open DocRoute AI dashboard (docroute.isobpms.com)
- Show the DocRoute AI nav item in sidebar
- Drag-drop a scanned Vietnamese land use complaint
- Show upload progress

"An officer receives a document. They drag and drop it into DocRoute."

### Screen 3: AI Processing (45s)

Show real-time processing pipeline:

1. "Qwen reads the scanned document..." (OCR)
2. "Checking institutional memory for similar cases..." (Memorix)
3. "Classifying document type..." -> **Land Use Request**
4. "Assigning security level..." -> **Confidential** (yellow badge)
5. "Routing to department..." -> **Phong Tai nguyen & Moi truong**
6. "Generating summary..." (Vietnamese structured summary)

"In 30 seconds, Qwen AI has done what used to take an officer an hour."

### Screen 4: AI Results (45s)

- Click into document detail view
- Show: classification badge, security badge, confidence score
- Show: Vietnamese AI summary with sender info, key facts, deadline
- Show: processing timeline with each step logged
- Click "Xem tai lieu goc" to view original document

"The department head sees the document instantly, with a complete AI summary in Vietnamese."

### Screen 5: Institutional Memory (45s) -- THE DIFFERENTIATOR

- Show "Ho so tuong tu" (Similar Cases) panel with past documents
- "The system found 3 similar land disputes from the past 6 months"
- Click "Chinh sua phan loai" (Correct Classification)
- Change document type from "general_inquiry" to "land_use_request"
- Click "Luu & Hoc" (Save & Learn)
- Show success: "He thong da hoc tu chinh sua nay"

"Here's what makes DocRoute different from every other AI system. The officer corrects a classification. The system LEARNS. Next time a similar document arrives, it will be classified correctly."

- Upload a second similar document
- Show higher confidence score

"Notice the confidence is higher now. DocRoute remembered the officer's correction."

### Screen 6: Visual Workflows (45s) -- THE SCALE STORY

- Navigate to Workflows page
- Show 3 pre-built workflows
- Click into "Xu ly Don khieu nai dat dai" (Land Use workflow)
- Show the visual DuraDX builder with 10 connected nodes
- Point out: OCR -> Memorix -> Classify -> Security Check -> Director Approval -> Route -> Summarize

"This isn't hardcoded. Each document type has its own customizable workflow. Government IT teams can modify these without writing code."

- Drag an "Approval" node, connect it
- "Need a new approval step? Drag, drop, done."

### Screen 7: Data Model (30s)

- Navigate to Settings > Data Model
- Show 4 DocRoute objects: GovernmentDocument, Department, OfficerCorrection, RoutingRule
- Click into GovernmentDocument -- show 22 fields, all configurable
- Switch to kanban view -- drag documents between statuses

"The entire data model is configurable. Add fields, change statuses, create new document types -- all through the admin UI."

### Screen 8: Security (15s)

- Show filter by security level
- Show 4 levels with color coding
- "Login as Viewer role -- Secret documents are hidden"

"Four security levels with role-based access. Compliant with government confidentiality requirements."

### Closing (15s)

"5-7 days becomes 5 minutes. The system learns from every correction. 3,000 cases per month, each with its own customizable workflow. Built on production BPMS with Qwen AI, Memorix institutional memory, and DuraDX workflow engine. DocRoute AI."

---

## Pitch Script (3-5 min, live)

### 1. Problem (30s)

"Vietnamese government agencies process thousands of documents daily. Each goes through 6 manual steps. Average: 5-7 days. A province handles 3,000 documents per month. Officers manually read, classify, and route every one."

### 2. Solution (30s)

"DocRoute AI automates this entire workflow. Upload a document -- Qwen AI classifies it, assigns security level, routes it, generates a Vietnamese summary. But we go further: the system LEARNS from officer corrections and gets smarter over time."

### 3. Live Demo (2 min)

Upload -> Process -> Show results -> Correct -> Show learning -> Show workflow builder

### 4. Three Pillars (30s)

"Three technologies working together:
- Qwen 3.5 Plus for OCR, classification, and summarization
- Memorix -- our semantic memory engine -- makes the system learn from every correction
- DuraDX workflow engine -- lets IT teams customize document processing without code"

### 5. Why Production-Ready (30s)

"Built on our production BPMS platform -- deployed, running, with RBAC, Vietnamese i18n, kanban boards, process engine. This isn't 4 days of hacking. It's AI intelligence on top of real enterprise software."

### 6. Impact (30s)

"5-7 days reduced to minutes. Works with physical and digital documents. Four security levels for compliance. Customizable workflows for 3,000+ monthly cases. Institutional memory that preserves knowledge when experienced officers retire. Replicable across every province in Vietnam."

---

## Demo Data Checklist

- [ ] 3 sample Vietnamese government documents uploaded and processed
- [ ] 3 departments configured (TN&MT, DKKD, VP UBND)
- [ ] 4 user accounts (admin/editor/member/viewer)
- [ ] Routing rules seeded for all 7 document types
- [ ] 3 DuraDX workflows visible in workflow builder
- [ ] At least 1 officer correction stored (to demonstrate learning)
- [ ] 1 pre-processed document as backup
- [ ] Memorix running with stored memories

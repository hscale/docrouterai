# Requirements: Demo Setup

## Overview

Sample Vietnamese government documents, demo data seeder, and deployment configuration for the hackathon demo video and live presentation.

## User Stories

### US-1: Sample documents

**As a** demo presenter,
**I want** realistic Vietnamese government document samples,
**So that** the demo shows authentic use cases.

**Acceptance Criteria:**
- [ ] AC-1.1: 3 sample documents: land use complaint (scanned image), business license application (PDF), general citizen inquiry (typed text)
- [ ] AC-1.2: Documents contain realistic Vietnamese government language
- [ ] AC-1.3: At least 1 document is a scanned image to demonstrate OCR

### US-2: Pre-configured demo data

**As a** demo presenter,
**I want** seeded departments, routing rules, and user accounts,
**So that** the demo environment is ready to go.

**Acceptance Criteria:**
- [ ] AC-2.1: 3 departments configured (Natural Resources, Business Registration, General Administration)
- [ ] AC-2.2: 4 user accounts (Admin/Director, Editor/Dept Head, Member/Officer, Viewer/Citizen)
- [ ] AC-2.3: Routing rules seeded for all 7 document types
- [ ] AC-2.4: 1 pre-processed document (backup if API is slow during demo)

### US-3: Deployment

**As a** demo presenter,
**I want** the system deployed to a public URL,
**So that** judges can see a live working system.

**Acceptance Criteria:**
- [ ] AC-3.1: Frontend at docroute-demo.isobpms.com
- [ ] AC-3.2: API at docroute-api.isobpms.com
- [ ] AC-3.3: DashScope API key configured on server
- [ ] AC-3.4: Demo works end-to-end on deployed instance

## Out of Scope

- CI/CD pipeline
- Monitoring/alerting
- Load testing
- Data backup strategy

## Constraints

- Deployment target: Hetzner ARM64 (135.181.46.209) — same server as production BPMS
- Must not interfere with existing BPMS deployment (separate nginx sites, separate DB)
- Demo video max 5 minutes

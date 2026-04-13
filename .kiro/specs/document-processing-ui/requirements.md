# Requirements: Document Processing UI

## Overview

Frontend components for the DocRoute AI document processing experience. Adds a document upload page, classification badges, AI summary panel, routing visualization, security level filter, and processing timeline — all integrated into the existing BPMS React frontend.

## User Stories

### US-1: Document upload

**As a** government officer,
**I want** to drag-and-drop a document (PDF/image) for AI processing,
**So that** I can submit documents quickly without complex forms.

**Acceptance Criteria:**
- [ ] AC-1.1: Drag-and-drop zone accepts PDF, JPG, PNG files
- [ ] AC-1.2: Upload shows progress bar during file transfer
- [ ] AC-1.3: After upload, real-time processing pipeline status is shown (OCR ✓, Classifying..., etc.)
- [ ] AC-1.4: On completion, user is navigated to the document detail view

### US-2: Classification display

**As a** department officer,
**I want** to see document type and security level as color-coded badges,
**So that** I can quickly identify document priority and classification.

**Acceptance Criteria:**
- [ ] AC-2.1: Document type badge shows classified category with icon
- [ ] AC-2.2: Security level badge is color-coded (green=unclassified, yellow=confidential, orange=secret, red=top_secret)
- [ ] AC-2.3: Confidence score shown next to classification (e.g., "95% confident")
- [ ] AC-2.4: Badges appear in both list view and detail view

### US-3: AI summary panel

**As a** department officer,
**I want** to see the AI-generated summary in the document detail view,
**So that** I can understand the document without reading the full text.

**Acceptance Criteria:**
- [ ] AC-3.1: Summary panel shows structured fields (sender, subject, key facts, deadline, required actions)
- [ ] AC-3.2: Summary is displayed in a collapsible card in the document detail
- [ ] AC-3.3: Original document (PDF/image) is viewable alongside the summary

### US-4: Routing visualization

**As a** department officer,
**I want** to see which department a document was routed to and why,
**So that** I can verify the AI routing decision.

**Acceptance Criteria:**
- [ ] AC-4.1: Assigned department is shown with department name
- [ ] AC-4.2: Routing reason (based on document type → rule match) is displayed

### US-5: Security level filter

**As a** department officer,
**I want** to filter the document list by security level,
**So that** I can focus on documents at a specific classification.

**Acceptance Criteria:**
- [ ] AC-5.1: Filter dropdown with 4 security levels on document list page
- [ ] AC-5.2: Filter respects role-based access (only shows levels the user can see)

### US-6: Processing timeline

**As a** department officer,
**I want** to see the AI processing timeline for each document,
**So that** I can see what the AI did and when.

**Acceptance Criteria:**
- [ ] AC-6.1: Timeline shows each pipeline step (OCR, Classify, Route, Summarize) with timestamps
- [ ] AC-6.2: Each step shows status (completed, failed, skipped) with duration
- [ ] AC-6.3: Failed steps show error message

## Out of Scope

- Cross-department consultation UI
- Response draft generation UI
- Document annotation/editing
- Batch upload UI

## Constraints

- Must use BPMS CSS variables (no hardcoded hex colors)
- Must support dark/light theme via existing `useTheme()` hook
- Must support Vietnamese i18n via existing `useLocale()` hook
- No new CSS frameworks (use existing `index.css` patterns)
- Tabler Icons only (no emoji)
- B2B style, SVG icons

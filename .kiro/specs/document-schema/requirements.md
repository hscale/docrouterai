# Requirements: Document Schema & Routing Rules

## Overview

Database schema changes to support AI-powered document classification and routing. Adds a new SQL migration for routing rules table and leverages BPMS metadata system for document classification fields (document_type, security_level, ai_confidence, ai_summary, assigned_department, processing_steps).

## User Stories

### US-1: Document classification fields

**As a** system,
**I want** documents to have classification metadata fields,
**So that** AI results (type, security level, summary) are stored and queryable.

**Acceptance Criteria:**
- [ ] AC-1.1: `document_type` field stores AI-classified category (citizen_complaint, land_use_request, business_license, construction_permit, tax_inquiry, general_inquiry, legal_petition)
- [ ] AC-1.2: `security_level` field stores 4-tier classification (unclassified, confidential, secret, top_secret) with default 'unclassified'
- [ ] AC-1.3: `ai_confidence` field stores classification confidence score (0.0–1.0)
- [ ] AC-1.4: `ai_summary` field stores Qwen-generated summary text
- [ ] AC-1.5: `assigned_department` field stores auto-routed target department
- [ ] AC-1.6: `processing_steps` JSON field stores array of AI pipeline steps with timestamps

### US-2: Routing rules

**As an** administrator,
**I want** a routing rules table that maps document types to target departments,
**So that** the AI pipeline can auto-route classified documents.

**Acceptance Criteria:**
- [ ] AC-2.1: `routing_rules` table exists with document_type, target_department, security_level, priority columns
- [ ] AC-2.2: Seed data covers all 7 document types with correct department mappings
- [ ] AC-2.3: Multiple rules per document type are supported (priority-based selection)

### US-3: Security-based access control

**As a** department officer,
**I want** document visibility filtered by my role's security clearance,
**So that** I only see documents at or below my clearance level.

**Acceptance Criteria:**
- [ ] AC-3.1: Admin role sees all security levels
- [ ] AC-3.2: Editor role sees up to 'secret'
- [ ] AC-3.3: Member role sees up to 'confidential'
- [ ] AC-3.4: Viewer role sees only 'unclassified'

## Out of Scope

- Full RBAC overhaul (use existing BPMS 4-role system)
- Document versioning
- Encryption at rest for classified documents

## Constraints

- Must use BPMS migration pattern (`backend/internal/migration/`)
- Fields added via BPMS metadata system where possible (dynamic entity model)
- PostgreSQL 14+, multi-tenant schema architecture

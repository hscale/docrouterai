# Requirements: DashScope Client (Qwen API)

## Overview

A Go client library for Alibaba Cloud's DashScope API in `backend/internal/dashscope/`. Provides access to Qwen models (Qwen-Max, Qwen-VL-Plus, Qwen-Plus) for the document processing pipeline. Uses `net/http` stdlib only, matching BPMS backend conventions.

## User Stories

### US-1: Text-based AI completion

**As a** backend developer,
**I want** to send text prompts to Qwen-Max and Qwen-Plus models,
**So that** I can classify documents and generate summaries.

**Acceptance Criteria:**
- [ ] AC-1.1: Client can send a text prompt and receive a text response from `qwen-max`
- [ ] AC-1.2: Client can send a text prompt to `qwen-plus` for lighter tasks
- [ ] AC-1.3: Response includes token usage information
- [ ] AC-1.4: Client supports system prompt + user prompt (multi-message)

### US-2: Vision-based document OCR

**As a** backend developer,
**I want** to send document images to Qwen-VL-Plus,
**So that** I can extract Vietnamese text from scanned government documents.

**Acceptance Criteria:**
- [ ] AC-2.1: Client can send an image (base64 or URL) with a text prompt to `qwen-vl-plus`
- [ ] AC-2.2: Response contains extracted text from the document image
- [ ] AC-2.3: Client handles multi-modal input (image + text in same request)

### US-3: Structured JSON output

**As a** backend developer,
**I want** Qwen responses parsed as structured JSON,
**So that** I can extract classification results (type, security_level, confidence) programmatically.

**Acceptance Criteria:**
- [ ] AC-3.1: Client provides a helper to parse JSON from Qwen text responses
- [ ] AC-3.2: Parse errors return a clear error with the raw response for debugging

### US-4: Error handling and resilience

**As a** backend developer,
**I want** the client to handle API errors gracefully,
**So that** the document processing pipeline can retry or degrade.

**Acceptance Criteria:**
- [ ] AC-4.1: Rate limit errors (429) are identified with retry-after information
- [ ] AC-4.2: Timeout errors are surfaced with configurable request timeout
- [ ] AC-4.3: Authentication errors (401/403) are clearly reported
- [ ] AC-4.4: Client supports context cancellation

## Out of Scope

- Streaming responses
- Fine-tuning, embeddings, billing APIs
- Caching layer (handled at pipeline level)

## Constraints

- DashScope international endpoint: `https://dashscope-intl.aliyuncs.com`
- API key via `DASHSCOPE_API_KEY` env var
- Go 1.25, `net/http` stdlib only (no external HTTP deps)
- Must be usable from DuraDX workflow steps and standalone HTTP handlers

# Changelog

## 2026-04-13 -- Initial Build (Day 1)

### Added
- dashscope go client (anthropic messages api, qwen3.5-plus text + vision)
- document processing pipeline (ocr -> classify -> route -> summarize)
- migration 024_docroute.sql (document_processing + routing_rules tables)
- migration 025_docroute_workflows.sql (9 node types + 3 workflow definitions)
- memorix go client (store, search, similar docs, corrections)
- memorix integration in pipeline (pre-classify boost from past corrections)
- docroute bpms module manifest (4 objects, 9 workflow nodes, 3 relations)
- docroute react page (upload, badges, timeline, correction ui, similar cases)
- government onboarding page (vietnamese, 4 roles, feature cards)
- demo data seeder (3 vietnamese sample documents)
- deployment guide (docs/deployment.md)

### Changed
- default module: crm -> docroute (new signups get docroute, not crm)
- login/signup branding: "iso bpms" -> "docroute ai"
- post-login redirect: /ai -> /docroute
- sidebar order: docroute ai first, workflows second
- sidebar: hide crm module items
- onboarding: generic bpms -> government sector (vietnamese)
- hackathon mode: new signups auto-join shared workspace as admin

### Fixed
- background goroutine using r.Context() (cancelled on response) -> detached context with 5min timeout
- frontend auth: getToken() -> getValidToken() with automatic refresh
- unconditional 3s polling -> only poll when documents processing
- excessive db writes (6 per pipeline) -> batched to 3
- swallowed json.Marshal errors in store.go
- hardcoded hex colors -> css variables
- unicode escape for keyboard shortcut -> actual characters
- .txt file upload rejected by backend -> added .txt support

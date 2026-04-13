# DocRoute AI — Lessons Learned (Day 1)

## 1. DashScope API endpoint matters

The "coding plan" API key only works with `coding-intl.dashscope.aliyuncs.com/apps/anthropic` using the Anthropic Messages API format. It does not work with the standard `dashscope-intl` OpenAI-compatible endpoint. Model names are also specific — use `qwen3.5-plus`, not `qwen-max`. Getting the wrong endpoint or model name results in silent auth failures that waste debugging time.

## 2. Background goroutines must use detached context

`r.Context()` is cancelled the moment the HTTP response completes. The pipeline goroutine was silently failing because it inherited the request context, which died as soon as the handler returned. Always use `context.Background()` with an explicit timeout for any background work that outlives the request.

## 3. Memorix as differentiator

"Institutional memory" — the system learns from corrections — is the key differentiator versus other hackathon teams doing stateless AI classification. The pre-classify boost (injecting past corrections into the Qwen prompt) and the similar cases panel make the system genuinely intelligent over time. This is the narrative that will resonate with judges.

## 4. DuraDX for scale narrative

Showing visual workflows with 9 custom AI nodes convinces judges the system can handle 3,000 cases/month across different document types. It bridges the gap between "prototype" and "production platform." Without the workflow visualization, the demo looks like a one-off script.

## 5. Data model objects for free

The BPMS metadata-driven entity system gives you table view, kanban, inline editing, filters, search, side panel, and process state machine — zero frontend code. Creating the DocRoute module manifest with 4 objects was 30 minutes of work for hours of UI. Lean into the platform instead of building custom screens.

## 6. Hackathon mode signup

Auto-joining a shared workspace as admin is critical for demo. Judges must sign up and immediately see data, not an empty workspace. The bug where `tx.QueryRow` inside a transaction couldn't see committed data from another transaction was fixed by querying with `s.pool` (outside the transaction) first, then proceeding.

## 7. Branding consistency

Every "ISO BPMS" reference must be replaced for hackathon. This includes: HTML title, meta description, PWA manifest, login page, signup page, sidebar, and i18n files. Missing even one breaks the illusion that this is a purpose-built product. Do a full-text search across the entire codebase before demo.

## 8. ARM64 Rust build on 8GB server

Memorix compilation was OOM-killed during the `lance` crate linking phase. Fix: add 4GB swap and set `CARGO_BUILD_JOBS=1` to serialize compilation. RocksDB C++ compilation takes 15+ minutes on ARM64. You also need `libclang-dev` and `protobuf-compiler` installed or the build fails with cryptic errors.

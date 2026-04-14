# Lessons Learned — E2E Fixes (2026-04-14)

## 1. JWT auth + new tab = broken by design
- `<a href target="_blank">` opens a new browser tab that does NOT carry Authorization headers
- Fix pattern: open window synchronously (avoids popup blocker), then fetch with auth + blob URL
- Must set `charset=utf-8` explicitly on text blobs for non-ASCII content

## 2. Server restarts kill background goroutines silently
- Go goroutines spawned from HTTP handlers die when the process restarts
- Documents in "processing" status stay stuck forever with no recovery
- Fix: add a recovery endpoint/startup check that finds stuck docs and resumes them
- Resume logic should detect progress by checking which data fields are populated (not step status)

## 3. Memorix local embeddings are slow on ARM64
- fastembed on 4-core ARM64 with 8GB RAM takes 10-30s per embedding
- Default 10s HTTP timeout causes every store operation to fail
- Lance DB accumulates versions rapidly (59K+) causing further slowdown
- Fix: increase timeout to 60s, periodically compact/reset Lance DB

## 4. Rust release builds OOM on 8GB servers
- Lance crate with `codegen-units=1` + LTO requires >8GB RAM to compile
- Debug builds work but are ~10x slower at runtime
- Fix: cross-compile on a beefier machine, or add swap, or use `codegen-units=16`

## 5. Cloudflare caches old bundles aggressively
- After deploying new frontend, browser may load old JS bundle from Cloudflare cache
- Vite's content-hashed filenames help, but the HTML (`index.html`) itself gets cached
- Fix: purge Cloudflare cache after deploy, or set short TTL on index.html

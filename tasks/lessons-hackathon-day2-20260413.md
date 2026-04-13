# Lessons Learned — Hackathon Day 2

**Date:** 2026-04-13

---

## 1. Use existing libraries, not hand-rolled SVG

First attempt used raw SVG for workflow visualization and knowledge graph. Looked amateur. React Flow v12 was already installed in the project (`@xyflow/react`). Switching to it instantly made everything look professional with interactive nodes, MiniMap, controls, and animations.

**Takeaway:** Always check `package.json` before rolling your own solution.

---

## 2. Persist intermediate pipeline state

The AI pipeline only wrote to DB twice (after OCR+classify, and at completion). The summarize step takes 30-90s calling Qwen API. Without an intermediate persist after route, the frontend showed stale workflow state.

**Fix:** Added a DB write after the route step for real-time progress updates.

---

## 3. DuraDX workflow definitions need workspace_id matching

Migration 025 used `FROM core.workspace w` but the workspace IDs didn't match. Had to manually INSERT workflow definitions with the correct `workspace_id`.

**Takeaway:** For hackathons, always verify seed data matches the actual workspace.

---

## 4. Demo documents across ALL categories matter

Starting with only 3 documents (3 of 7 types) meant judges couldn't see the full classification breadth. Expanding to 15 documents (all 7 types) with realistic Vietnamese government content proved the system works broadly.

**Takeaway:** Coverage across categories is more convincing than depth in a few.

---

## 5. Stats and charts win judges

Raw numbers mean nothing. A donut chart showing type distribution and a bar chart showing department load tell the story instantly. Recharts was trivial to add and had massive demo impact.

**Takeaway:** Invest time in visual summaries — they communicate faster than tables.

---

## 6. Workflow visualization is the killer feature

Judges can see the 3 pillars (Qwen / Memorix / DuraDX) working together when the workflow shows animated nodes turning green in sequence. This is the "aha moment" that other teams won't have.

**Takeaway:** Make the architecture visible and interactive, not just a slide.

---

## 7. Deploy early, verify in production

Building locally and only deploying at the end risks discovering issues too late. The GraphQL signup mutation format, the slow Qwen API, and the workflow persistence issue were all discovered only after deploying.

**Takeaway:** Deploy after every major feature, not just at the end.

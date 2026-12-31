# Design

## Context

See `proposal.md` and `specs/session-next-step-suggestions/spec.md`. The manual Continue-doings / in-progress bundle is installed and accepted at 0.1.0; this change adds an automatic, read-only hover-card suggestion source without touching persisted manual state.

## Goals / Non-Goals

**Goals:**

- Cheap, local, no-LLM detection of the latest answer's closing next step for recent top-level conversations.
- No stale suggestions after a new user message, no suggestions for completed answers or courtesy-only offers.
- Reuse native hover-card slots and tokens; preserve manual Continue-doings ordering and behavior.

**Non-Goals:**

- No new row badge or persistence for automatic suggestions.
- No semantic LLM calls, cross-session summaries, reminder scheduling, or controls on the automatic suggestion.

## Decisions

### 1. Current-surface read and incremental scan

`lib/next-step.js` defines `analyzeSurfaceEvents()` and `NextStepScanner`. The scanner lists sessions through `sessionQuery.listSessions()`, skips `subagent`/`side` origins and migration-required records, reads current surface events via `sessionQuery.readSurface(id)` (with `observeSession` fallback), and observes only the latest assistant answer. A pending later user message suppresses the old answer.

The scanner caches per-session `{revision, eventCount, updatedAt, suggestion}` using `sessionPersistence.list()` snapshots, so only changed or live sessions are reread. It scans at startup and every 15 seconds in an owned `ctx.effect`, with a 4-worker read pool. It never blocks activation or UI reads. The cache and suggestions are in memory; startup rebuilds them.

### 2. Deterministic closing-section classifier

`extractNextStep()` normalizes the latest answer into blocks, looks for a next-step heading among the last three blocks, otherwise considers the last block(s). It strips fenced code and courtesy-only clauses, requires an explicit action/wait/decision cue, and rejects strong no-action/completion phrases such as “无需进一步”, “没有下一步”, or “no further action”. A direct user choice question is also actionable.

For display, the heading becomes a bounded title; list items become a bounded summary (first steps + total step count when truncated). Inline markdown is flattened. No model or network call is involved; ambiguous closings are conservatively omitted.

Alternative: classify with the primary LLM. Rejected for cost, latency, and privacy; deterministic cues are enough for the requested “下一步 / 等你 / 已完成” contrast and are unit-testable.

### 3. Separate API/UI channel

The Host HTTP state payload gains `suggestions` (map by session id) and `suggestionsRevision` (in-memory counter). The persisted Continue-doings `revision` is untouched. Client `applyPayload()` accepts a payload when either revision changes, sends both through a shared sanitizer, and renders a second hover section from `snap.suggestions[sessionId]`.

The Client hover component now returns a stack: manual Continue-doings section when present, then an automatic `<section data-open-items-auto>` with localized title/auto badge, optional heading, and bounded summary. It uses hover-card tokens, adds no buttons, and returns null when both sources are empty. Manual Continue-doings remain first.

## Risks / Trade-offs

- **Heuristic false positives/negatives** → conservative cue/no-action rules, explicit courtesy stripping, unit tests including the WorkBuddy example and negatives; auto suggestions are read-only and disappear on the next scan, so a mistake is low-cost.
- **Initial full scan latency** → first build may take tens of seconds across many sessions; subsequent scans are cached and incremental, and existing manual features remain immediately available.
- **User message without assistant reply** → old suggestion is suppressed until a new answer is committed; this avoids presenting stale next steps as current.
- **Session surface read cost** → revision/event-count cache and 4-worker pool limit work; live sessions are reread each cycle.

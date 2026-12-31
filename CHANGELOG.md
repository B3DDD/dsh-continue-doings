# Changelog

## 0.2.0 — 2026-12-31

- Add automatic **Next step from the latest answer** suggestions in the native hover card.
- Scan only top-level sessions active in the last 7 days; inspect the closing section of the latest assistant answer and skip completed, no-further-action, and courtesy-only replies.
- Keep suggestions in a separate in-memory cache and `suggestionsRevision`; automatic hints add no row marker and never modify manual Continue-doings.
- Hide an old suggestion while a new user message is waiting for an assistant reply.
- Support direct decisions, Chinese/English next-step lists, and explicit requests to send files or details.
- Fix duplicate punctuation in numbered next-step summaries.

## 0.1.0 — 2026-12-31

- Add explicit Continue-doings registered by the `open_items` agent tool.
- Persist a blue open-loop marker, manual complete/cancel controls in the native hover card, and menu fallbacks.
- Add the user-controlled violet **Manually in progress** lamp with clear labels.
- Store state locally under `~/.dsh/storages/open-items/state.v1.json` with atomic writes and corrupt-file backup.

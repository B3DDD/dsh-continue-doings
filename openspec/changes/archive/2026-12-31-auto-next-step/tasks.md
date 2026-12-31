# Tasks

## 1. Host detector and scanner

- [x] 1.1 Add `lib/next-step.js` with content extraction, current-surface analysis, closing-section classification, and the WorkBuddy example; verify with `node --test tests/next-step.test.mjs`.
- [x] 1.2 Implement `NextStepScanner` with seven-day recency, top-level filter, pending-user suppression, persistence-revision cache, background interval, and owned start/stop; verify with the scanner test fixtures.
- [x] 1.3 Wire the scanner into `index.js` with `sessionQuery` injection and readable logging; verify syntax and the manifest/inject contract test.

## 2. HTTP and Client

- [x] 2.1 Extend `/open-items/api` UI responses with `suggestions` and `suggestionsRevision`; verify with the HTTP suggestion fixture test.
- [x] 2.2 Extend the Client shared store to sanitize suggestions, accept revisions independently, and render the automatic hover-card section after manual Continue-doings; verify with contract tests and live UI.
- [x] 2.3 Add localized automatic-section title/badge, theme-token styling, and no empty slot when absent; verify with client-contract tests.

## 3. Live verification and docs

- [x] 3.1 Reload the plugin and verify the WorkBuddy conversation's hover card shows “最新回答的下一步 / 自动” with the heading “下一步（接 WorkBuddy，需要时我继续）” and bounded steps; save `verification/auto-workbuddy-final.png`.
- [x] 3.2 Update plugin version and descriptions/README for the automatic scan, seven-day scope, excluded completed answers, no extra row marker, and local/derived nature.
- [x] 3.3 Add a validation addendum with the new fixture count, evidence, known limits, and rerun the independent fixture gate.

## 4. P2 follow-up

- [ ] 4.1 Present the automatic next-step adjustment for user acceptance before continuing to the Freehand port and publication tasks.

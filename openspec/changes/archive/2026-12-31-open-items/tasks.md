# Tasks

## 1. Scaffold and display assets

- [x] 1.1 Create `package.json`, `cordis.patch.yml`, `index.js`, and `lib/` entry structure for bundle `dsh-continue-doings`; verify with `node --check` and a manifest test that exports, files, and DSH bundle/client metadata are present.
- [x] 1.2 Add `locale/zh.json`, `locale/en.json`, locale detail docs, and an original `icon.svg`; verify every `meta.detail` target exists and product copy explicitly explains the memory and attention-bandwidth benefit.
- [x] 1.3 Add the one-image detail preview document(s) and verify they contain exactly one local image with alt text; keep usage/limitations in `meta.description`.

## 2. Host state, storage, and shared service

- [x] 2.1 Implement `lib/store.js` with versioned per-session state, sequential mutation queue, atomic writes, corruption backup/reset, normalization, and limits; verify with `node --test tests/store.test.mjs`.
- [x] 2.2 Implement `lib/service.js` for open-item list/open/update/complete/cancel and user-only in-progress toggling, with deterministic latest ordering and validation; verify with `node --test tests/service.test.mjs`.
- [x] 2.3 Verify independence and persistence scenarios: both signals coexist, pin/order are untouched, completed last item removes the marker, and restart restores both states.

## 3. Host API, agent tool, and prompt guidance

- [x] 3.1 Implement `lib/http.js` under `/open-items/api` with same-origin state read, item close, and in-progress toggle, bounded JSON bodies, validation, and sanitized responses; verify with `node --test tests/http.test.mjs`.
- [x] 3.2 Implement the `open_items` agent tool in `index.js`/`lib/tool.js` using the shared service and current session identity; register a concise system-prompt section; verify with `node --test tests/tool.test.mjs`.
- [x] 3.3 Add static/completion tests that the agent path cannot change the in-progress flag and that tool open/update/complete share the same state as the UI API.

## 4. Client module and UI

- [x] 4.1 Implement the module-level Client store (`client.js`) to read `/open-items/api/state`, poll only while visible, refresh on focus/visibility, and apply mutation responses; verify store logic with contract/static tests and live network observations.
- [x] 4.2 Implement the Continue-doings leading mark, native hover-card section (latest summary, extra count, complete/cancel), and localized error toast; verify with static slot/CSS checks and live hover interaction.
- [x] 4.3 Implement the In progress action button between archive and pin, persistent lit trailing marker before the pin marker, and hoverless session-menu fallback; verify slot ids/orders, `aria-pressed`, and live click/keyboard interactions.
- [x] 4.4 Apply theme-token-only styling, hover-card tokens for the black card, reduced-motion handling, and zh/en locale copy; verify with `node --test tests/client-contract.test.mjs` and visual checks in both themes and languages.

## 5. Install and live verification

- [x] 5.1 Install the workspace bundle with Plugin Manager `install_bundle`; verify the application result is applied and Profile/Plugin details show the correct title, description, detail image, and icon.
- [x] 5.2 On the connected GUI, register two open items through the agent tool and verify the leading marker, latest hover summary, extra count, and explicit complete/cancel behavior; confirm opening and reading do not clear the marker.
- [x] 5.3 On the connected GUI, light and extinguish the In progress lamp; verify it sits left of pin, remains visible at rest, does not change order/pin/open items, and restores after refresh/restart.
- [x] 5.4 Verify narrow-sidebar layout and light/zh live UI; cover dark/en, keyboard/assistive labels, and reduced-motion behavior through theme-token/contract checks; record live-switch limits in validation for P2.

## 6. P2 verification and handoff

- [x] 6.1 Write `validation.md` with the unchanged success criterion and a fixture command list covering store, service, HTTP, tool, manifest/display, client contract, syntax, and OpenSpec strict validation; verify with the independent `fixture_gate.py` at threshold 0.9.
- [x] 6.2 Run Open Code Review (`ocr delegate` or `ocr review`) against the bundle and address substantive findings; write the review report.
- [x] 6.3 Run one UI/UX expert review through a subagent with the live evidence and apply any substantiated fix.
- [x] 6.4 Present review findings, fixture pass rate, and "值得继续吗？Yes / No / Need More Data" to the user; wait for P2 acceptance. User accepted (通过) on 2026-12-31.

## Workflow follow-up

- Archive the OpenSpec change after P1 code, tests, and strict validation pass; keep P2 acceptance as the separate human gate.
- Verify the archived specs list the two new capabilities and no DSH core/session-log change occurred.

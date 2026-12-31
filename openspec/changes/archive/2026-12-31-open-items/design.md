# Design

## Context

See `proposal.md` for the motivation and the two capability specs for the observable contract.

The target is DSH Desktop `0.4.0-rc.2`. Live slot inspection and installed sources show:

- `sidebar.session.row.leading` is a 16px leading cell mounted only while the row's primary status is idle. Native unread, pending-interaction, and activity states keep priority.
- `sidebar.session.row.hover` renders inside DSH's automatic dark hover card between the relative time and trailing status line. Its content is portalled and pointer-interactive; existing sections use `--dsw-alias-hovercard-label-*` tokens.
- `sidebar.workspaces.session.row.action` contains native `archive` (order 100) and `pin` (order 200) hover buttons. `sidebar.session.row.trailing` sits before the pin marker; `sidebar.workspaces.session.menu.item` is the legacy menu seat used as the hoverless fallback.
- The session log accepts only DSH's known event types unless an experimental ignorable record is used. This plugin must not write plugin-owned event types into the log.
- Local DSH plugins in this workspace use a manifest bundle plus a Client module loaded through `window.__ModuleLoader__`, with no build step and no third-party runtime dependency.

## Goals / Non-Goals

**Goals:**

- Keep both user-visible states independently persistent per conversation and visible without activating a conversation.
- Give the agent and the UI one shared operation layer for Continue-doings, while keeping the in-progress flag strictly user-controlled.
- Use only native slots, theme tokens, locale copy, and existing interaction patterns.
- Degrade safely on corrupt or missing data and surface failed UI mutations.

**Non-Goals:**

- No automatic semantic scanning of transcripts, no reminders or due dates, no ordering behavior, and no session-log schema changes.
- No new third-party dependency and no build pipeline for this first version.
- No independent management page, creation form, or multi-select UI.

## Decisions

### 1. Bundle and module layout

Use package name `dsh-continue-doings`, row id `open-items`, with a package-root Host entry (`index.js` plus `lib/`) and a single Client module (`client.js`). Locale metadata, icon, and a one-image detail document are package resources. This mirrors the installed local-plugin pattern, avoids a toolchain, and makes the bundle directly installable from its directory.

Alternative: compile a TypeScript/React bundle with DSH Client tooling. Rejected because the first version is small and raw JS plus `React.createElement` already has verified local precedent; adding build tooling would add unneeded dependencies and steps.

### 2. Plugin-owned storage and state model

Store state in `$DSH_HOME/storages/open-items/state.v1.json` (overridable through plugin config `stateFile` for tests only). Shape:

- `version: 1`
- `meta: { revision, nextOrder }`
- `sessions: { [sessionId]: { openItems: OpenItem[], inProgress: boolean, updatedAt } }`
- `OpenItem: { id, summary, kind: 'decision' | 'action' | 'waiting', createdAt, updatedAt, order }`

`order` is a monotonic per-store sequence so "most recently registered or updated" is deterministic even when timestamps collide. Reads expose items sorted by `order` descending. A new/updated item receives the next sequence number. Sessions with no items and `inProgress: false` are removed from the state.

All mutations go through a serialized clone → mutate → atomic file replace → publish queue. A malformed/unreadable file is backed up as `state.v1.json.corrupt-<timestamp>` and replaced by an empty state; startup never throws. Limits: 140 characters per summary, 50 open items per conversation; invalid records are dropped on load and rejected on write.

Alternative: store items as a Session projection. Rejected because the projection needs durable session events, and adding a plugin event type would risk making sessions unreadable by DSH or other versions.

Alternative: reuse `ctx.storage` KV. The current Host exposes a generic hub with no mounted form documented for this use, while the installed local-plugin precedent uses the `storages/` directory. The file is plugin-owned, versioned, and never edits the user's profile.

### 3. One service for tool and UI operations

`OpenItemsService` implements `list`, `open`, `update`, `close`, `setInProgress`, `getUiState`, and `init`. It is the only code that mutates storage.

- The Host registers the `open_items` agent tool. `action` is `list | open | update | complete | cancel`; `open` requires a summary and defaults `kind` to `action`; `update` accepts `id` and optional summary/kind; `complete`/`cancel` require `id`. The current session id comes from the tool execution's `agent.session.id`; the agent cannot pass another session id.
- A short system-prompt section at order 3300 tells the agent to open an item when it stops for a user decision/action or an external result, close it when the user confirms or the dependency is resolved, and not mark ordinary progress updates or tool approvals.
- The HTTP API exposes `GET /open-items/api/state`, `POST /open-items/api/items/close`, and `POST /open-items/api/in-progress`. It calls the same service methods and returns a sanitized UI state. The handler depends on DSH's existing Web server authentication; no new route bypasses it.
- The in-progress setter is not available through the agent tool, keeping that state user-only as required.

### 4. Client state distribution

One module-level Client store holds the sanitized all-session state from `/state`. One polling loop runs only while the plugin is active and `document.visibilityState === 'visible'`; it refreshes immediately on focus/visibility changes and polls every 2.5 seconds. The loop pauses while hidden. Every row reads its own `sessionId` from the shared store through `useSyncExternalStore`, so hundreds of rows do not create hundreds of requests. Mutation responses replace the shared snapshot, and a failed mutation triggers one immediate refresh plus a localized toast.

Alternative: one fetch per row/component. Rejected because of request amplification. Alternative: introduce a DSH Remote stream. Rejected as more API surface and generated wiring than this small, low-write dataset needs.

### 5. Native slot composition

Client registrations:

| Slot | Id / order | Purpose |
|---|---|---|
| `sidebar.session.row.leading` | `open-items-mark`, order 20 | Persistent Continue-doings ring; host handles idle-only mounting and priority. |
| `sidebar.session.row.hover` | `open-items-hover`, order 20 | Latest item, extra count, complete/cancel controls in the native black card. |
| `sidebar.workspaces.session.row.action` | `open-items-toggle`, order 150 | Clickable lamp between `archive` (100) and `pin` (200); pin remains rightmost. |
| `sidebar.session.row.trailing` | `open-items-active`, order 20 | Lit lamp before the host's pin marker. |
| `sidebar.workspaces.session.menu.item` | `open-items-menu-actions`, order 540 | Keyboard/assistive/touch fallback: “完成待办 / 取消待办” for the latest item, sharing the close API; dismisses through the supplied menu state. |
| `sidebar.workspaces.session.menu.item` | `open-items-toggle-menu`, order 550 | Hoverless/touch menu fallback for the manual in-progress toggle; dismisses through the supplied menu state. |
| `shell.overlay` | `open-items-toast`, order 70 | Localized action failure notice; no permanent screen real estate. |

Each component addresses state by `sessionId` only and never retains or activates a Session. The hover section returns `null` when there are no open items, so it contributes no empty gap. Row buttons stop propagation only where needed; the action strip already owns click containment.

### 6. Visual and accessibility system

- Continue-doings mark: a small open-loop/ring glyph in DSH's business blue (`--dsw-alias-state-business-primary`), distinct from the status dot and readable in both themes; the row hover summary uses the host's hover-card palette and typography tokens, with blue accents on the dark card.
- In-progress lamp: custom flame SVG. Unlit is a quiet outline in the row action color; lit uses DSH's violet `--dsw-alias-state-done-primary` with a soft, token-derived halo/glow, visually distinct from blue Continue-doings, amber approvals, and the neutral pin glyph. UI copy qualifies the feature as “手动进行中” / “manual In progress” so it is not confused with DSH's native agent-activity footer. The accessible name, `aria-pressed`, and `title` describe current state and next action. The lit marker includes an accessible label and stops row activation. Reduced motion turns off transitions; no flashing is required.
- Action controls mirror host geometry: 24px target, compensated margin, 24px transparent background, compact icon, host focus-ring offset. Text labels and aria text come from the Client locale namespace `open-items` (zh/en at minimum).
- The toast uses `role="alert"`, theme surface/label/border tokens, and a localized close control; it auto-dismisses after a short interval.
- The detail page (`locale/*.json` → `docs/DETAIL.*.md`) explains functionality, usage, limitations, and the memory/attention-bandwidth benefit in the user's language.

## Risks / Trade-offs

- **The native hover card may close while moving from row to card.** → It is a hit-testable portalled card with the host's pointer-grace bridge, so the section keeps native behavior; verify by real pointer interaction. If a theme/version changes that, fall back to the native row menu for completion while keeping hover reading.
- **Polling delay for agent-created items.** → The all-session snapshot is small and polled at 2.5s; local UI mutations update immediately. Acceptable for a list-level reminder and avoids an event-stream dependency.
- **Agent may over-mark routine questions.** → Prompt guidance limits registration to a real user-blocking step or external wait, and the tool description says not to mark tool approvals or ordinary progress. The user can always cancel an item; P2 should inspect real usage for noise.
- **Storage file and plugin state can diverge if the write fails.** → The store publishes only after the atomic replace succeeds; failed UI mutations show a toast and refresh. Corrupt state is backed up and reset without blocking startup.
- **Extra action button could crowd a narrow row.** → Use the host's compensated 24px target footprint and verify at the narrowest sidebar; the title keeps its native ellipsis and the action strip remains within the row.
- **Client module uses raw JS and could drift from typed slot changes.** → Keep the slot ids/props pinned by live inspection and add contract tests/static checks; no Client package imports.

## Migration Plan

1. Install the workspace bundle through Plugin Manager `install_bundle` (or **Plugins → Add plugin** if installing manually).
2. Enable the bundle; no data migration is needed for a fresh install.
3. Rollback by disabling or uninstalling the bundle in Plugin Manager; the data file remains under `$DSH_HOME/storages/open-items/` and is ignored while disabled. Deleting that file resets all items and lamps.

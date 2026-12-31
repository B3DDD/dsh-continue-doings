# Proposal

## Why

DSH's unread and pending-approval colors tell the user that a conversation has new activity now, but they clear once the conversation is opened. A user who leaves a long conversation for a day or two — waiting for an external approval, a third-party reply, or a decision — loses the only list-level reminder that work is still unfinished. They must rely on memory to find the conversation again, and cannot see which conversations they deliberately intend to keep working on.

Continue-doings adds a persistent, user-controlled layer to the session list: it remembers what still waits for the user and lets the user light up the lines they are actively pushing forward, without replacing unread or approval state.

## What Changes

- Add the `Continue-doings` plugin bundle with a Host half and a native Web Client half.
- Register pending user decisions/actions from conversations through the `open_items` agent tool; show a persistent leading marker once the row's own higher-priority status is quiet.
- Reuse the native Session-row hover card to show the latest open item, its type, and the remaining count.
- Let the user complete or cancel an item from the hover card; the agent closes items through the same service.
- Add a user-only “In progress” toggle beside the Session pin button; its lit state persists as a trailing marker before the pin marker and does not change ordering or pin state.
- Persist both kinds of state per session in plugin-owned storage, and provide Chinese/English copy, theme-token styling, and accessible controls.
- Document the attention-bandwidth and memory benefit of the plugin on its plugin detail page.

## Capabilities

### New Capabilities

- `session-open-items`: Agent-registered pending user decisions/actions, their persistent row marker, hover-card summary, explicit completion/cancellation, and persistence.
- `session-in-progress`: A user-toggled per-session “In progress” lamp beside the pin action, its persistent lit marker, persistence, and non-interference with pin/order/agent state.

### Modified Capabilities

None.

## Impact

- Adds a self-contained bundle in `open-items/`; no change to DSH core, session log format, or shipped packages.
- Adds one Host tool (`open_items`) and a short tool guidance section to sessions while the bundle is enabled.
- Adds a same-origin HTTP API under `/open-items/api` for Client state reads and UI closes/toggles.
- Stores plugin-owned data in `$DSH_HOME/storages/open-items/state.v1.json`; no third-party dependencies.
- Registers native Session-row slots `sidebar.session.row.leading`, `sidebar.session.row.trailing`, `sidebar.session.row.hover`, `sidebar.workspaces.session.row.action`, and `sidebar.workspaces.session.menu.item`.

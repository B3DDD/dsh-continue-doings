# Proposal

## Why

The native hover card already shows active automation tasks, and Continue-doings now adds explicitly registered pending actions. The user still loses the most common signal: the closing paragraph of the latest assistant answer often says “下一步…”, waits for a confirmation, or names an external result, while conversations whose answers are complete say so and need no follow-up. Requiring the user to hover or remember every recent conversation defeats the attention-bandwidth value.

## What Changes

- Add a background, in-memory next-step scanner over top-level conversations active in the last 7 days.
- Extract the current surface's latest assistant answer and inspect its closing section.
- Show an independent, non-interactive “Next step from the latest answer / 最新回答的下一步” block in the native hover card when the closing section states an action, waiting dependency, or user decision.
- Exclude completed / no-further-action / courtesy-only answers; a pending user message hides the old answer's suggestion until a new answer arrives.
- Expose automatic suggestions with a separate `suggestionsRevision` so they can update without changing persisted Continue-doings state.
- Keep manual Continue-doings unchanged, add no extra row marker for automatic suggestions, and bump the plugin to 0.2.0.

## Capabilities

### New Capabilities

- `session-next-step-suggestions`: Automatic, local detection of the latest answer's closing next step for recent top-level conversations, displayed read-only in the native hover card.

### Modified Capabilities

None; manual Continue-doings and the in-progress lamp retain their existing contracts.

## Impact

- Adds `lib/next-step.js`, a `sessionQuery` injection, and a background scanner owned by the Host plugin; read-only over session logs, with observations cached by persistence revision.
- Extends the same-origin UI state response with `suggestions` and `suggestionsRevision`.
- Extends the Client hover slot with an automatic section and its own derived state; no new interactive control, storage write, dependency, or row marker.

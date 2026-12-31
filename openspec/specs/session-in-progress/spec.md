# session-in-progress Specification

## Purpose

Lets a user deliberately light up a conversation they are actively pushing forward, without changing its order or borrowing the meaning of pin, unread, or agent activity.

## Requirements

### Requirement: User-controlled in-progress toggle beside pin
Each non-archived conversation row SHALL offer an In progress toggle immediately to the left of its pin button in the hover action strip. The toggle SHALL be user-only: the agent SHALL NOT set or clear it, and the conversation's agent-running state SHALL NOT change it. Activating the toggle SHALL light or extinguish that conversation's in-progress state.

#### Scenario: Light the lamp
- **WHEN** the user activates the In progress toggle on a conversation row that is not marked
- **THEN** the conversation becomes marked in progress and the toggle shows its lit state

#### Scenario: Extinguish the lamp
- **WHEN** the user activates the lit toggle again
- **THEN** the in-progress state is cleared and the persistent lit marker disappears

#### Scenario: Pin action remains in place
- **WHEN** the In progress toggle is present in the hover action strip
- **THEN** it sits between the archive and pin actions, adjacent to the pin button's left side, and the pin button remains the rightmost action

#### Scenario: Agent activity is independent
- **WHEN** an agent starts or stops running in a conversation
- **THEN** the conversation's user-controlled in-progress state does not change

### Requirement: Persistent lit marker near pin
When a conversation's in-progress state is on, its sidebar row SHALL show a non-interactive lit marker before the pin marker so the state remains visible without hovering. When the state is off, no persistent in-progress marker SHALL be shown. Hovering a row on a hover-capable device may replace resting icons with action controls; the lit state SHALL remain when the pointer leaves.

#### Scenario: Resting lit marker
- **WHEN** a conversation is marked in progress and the row is not hovered
- **THEN** the conversation row shows the lit in-progress marker before its pin marker

#### Scenario: Unlit state leaves no resting marker
- **WHEN** a conversation is not marked in progress
- **THEN** its row shows no in-progress marker while at rest

#### Scenario: Lit state survives pointer leave
- **WHEN** the user lights the marker while hovering and then moves the pointer away
- **THEN** the row keeps showing the lit marker

### Requirement: Independent from pin, order, and open items
Turning the in-progress state on or off SHALL NOT pin, unpin, reorder, archive, or unarchive the conversation, and SHALL NOT create, complete, or cancel any Open Item. Pin, unread, pending-interaction, live-activity, and Continue-doings states SHALL remain independently representable and SHALL NOT be changed by the in-progress toggle.

#### Scenario: No reordering
- **WHEN** the user lights a conversation that is not pinned
- **THEN** the conversation keeps its pin membership and list position

#### Scenario: Continue-doings unaffected
- **WHEN** a conversation has open items and the user lights or extinguishes the in-progress lamp
- **THEN** the open items and the Continue-doings marker remain unchanged

#### Scenario: Both signals coexist
- **WHEN** a quiet conversation has an open item and is also marked in progress
- **THEN** the row shows both the leading Continue-doings marker and the lit in-progress marker before the pin position

### Requirement: Touch and keyboard access
On devices without hover, the same in-progress state SHALL be toggleable from the conversation's "…" menu. The hover toggle, its lit state, and the menu action SHALL have localized accessible names; the menu action SHALL dismiss the menu after toggling and return focus according to the host menu contract. Keyboard users SHALL be able to reach and activate the toggle when the row's action strip is visible.

#### Scenario: Touch fallback menu
- **WHEN** a hoverless-device user opens a conversation's menu and chooses the in-progress action
- **THEN** the in-progress state flips and the menu closes

#### Scenario: Accessible pressed state
- **WHEN** the in-progress toggle is unlit or lit
- **THEN** its accessible name and pressed state describe the current state and the action that activation will perform

#### Scenario: Keyboard activation
- **WHEN** a keyboard user focuses the row action strip and activates the in-progress toggle
- **THEN** the state flips and visible focus feedback is retained

### Requirement: Durable per-conversation recovery
The in-progress state SHALL persist per conversation in plugin-owned durable storage across browser refresh and application restart. Archived conversations SHALL hide row markers according to host behavior while retaining the state; unarchiving SHALL restore it. Missing or unreadable plugin data SHALL degrade to no lit marker without blocking the sidebar or opening conversations.

#### Scenario: Restart restores lit state
- **WHEN** DSH restarts and the stored data is valid
- **THEN** every conversation marked in progress still shows its lit marker

#### Scenario: Archive and unarchive
- **WHEN** a marked conversation is archived and later unarchived
- **THEN** its lit marker is hidden while archived and returns after unarchiving

#### Scenario: Unreadable plugin data
- **WHEN** the plugin's stored data cannot be read or parsed
- **THEN** the sidebar and conversation opening still work and no lit marker is shown from that unreadable data

### Requirement: Distinguishable visual states
The toggle SHALL have visibly distinct unlit and lit appearances: the unlit state reads as a restrained outline, and the lit state uses the theme accent color with a soft glow while remaining visually distinct from the pin glyph. State SHALL NOT be conveyed by color alone.

#### Scenario: Light and dark themes
- **WHEN** the user switches between light and dark themes
- **THEN** both unlit and lit in-progress states remain distinguishable from each other and from the pin glyph

### Requirement: Localized and motion-safe states
Labels SHALL follow the active DSH language (at least Simplified Chinese and English) and use theme-appropriate colors. Under reduced-motion preferences the state change SHALL NOT depend on continuous animation or flashing.

#### Scenario: Language switch
- **WHEN** the user switches between Simplified Chinese and English
- **THEN** the toggle's accessible labels and menu text follow the active language without reinstalling the plugin

#### Scenario: Reduced motion
- **WHEN** the user has enabled reduced-motion preferences
- **THEN** lighting or extinguishing the marker still provides an immediate visible state change without relying on continuous animation or flashing

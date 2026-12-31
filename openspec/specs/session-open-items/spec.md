# session-open-items Specification

## Purpose

Keeps a conversation visibly marked when it still waits for a user decision or action, so the user can find it again and see what to do next without relying on memory.

## Requirements

### Requirement: Explicit open-item registration
The system SHALL provide an agent-callable operation that explicitly registers an open item for the current conversation with a user-action summary and a kind of decision, action, or waiting for an external result. The operation SHALL also list, update, complete, and cancel items. Mere unread messages, pending tool approvals, or ordinary turn completion SHALL NOT create items without such an explicit call.

#### Scenario: Register a waiting item
- **WHEN** an agent calls the open-items operation for the current conversation with summary "拿到法务审批后回来告知" and kind "waiting"
- **THEN** the conversation has one open item with that summary and kind

#### Scenario: Update without duplication
- **WHEN** an agent updates the summary or kind of an existing open item by its identifier
- **THEN** the same item is changed and no additional item is created

#### Scenario: Ordinary completion creates nothing
- **WHEN** an agent finishes an ordinary turn without calling the operation to register a user-blocking step
- **THEN** no open item is added to that conversation

### Requirement: Persistent conversation marker
While a conversation has at least one open item and its own higher-priority status is quiet, the sidebar SHALL show an Continue-doings marker in the leading status position before the conversation title. Unread, pending-interaction, and live-activity states SHALL retain priority. The marker SHALL NOT be removed by opening or reading the conversation.

#### Scenario: Marker follows the quiet row
- **WHEN** a conversation has an open item and no unread, pending-interaction, or live-activity state
- **THEN** its sidebar row shows the Continue-doings marker in the leading status position

#### Scenario: Native status keeps priority
- **WHEN** a conversation has an open item and also has an unread, pending-interaction, or live-activity state
- **THEN** the native state indication remains visible and the Continue-doings marker does not replace it

#### Scenario: Reading does not clear the marker
- **WHEN** the user opens and reads a marked conversation and then returns the row to a quiet state
- **THEN** the conversation still has its open item and the Continue-doings marker is still shown

### Requirement: Hover-card summary without a custom overlay
When the user hovers a marked conversation row, the automatic hover card SHALL show an Continue-doings section between the row's relative time and trailing status line. It SHALL show the most recently registered or updated open item's kind and action summary, and when more than one item is open, the number of additional items. Native title, path, time, and status content SHALL remain intact. Without open items, the section SHALL be absent and leave no empty gap.

#### Scenario: Latest item appears in the native card
- **WHEN** the user hovers a row with two open items, the newer being "决定是否采用方案 B" of kind "decision"
- **THEN** the native hover card shows that summary and kind, and indicates that one more item is also open

#### Scenario: Host content is preserved
- **WHEN** the Continue-doings section is shown in a hover card
- **THEN** the conversation title, workspace path, relative time, and trailing status line remain present and unchanged

#### Scenario: No empty section
- **WHEN** the user hovers a conversation with no open items
- **THEN** the hover card contains no Continue-doings section and no extra empty space for it

### Requirement: Explicit completion and cancellation
An open item SHALL leave the active list only after an explicit completion or cancellation, either chosen by the user in the hover card or requested through the agent operation. When the last open item leaves, the persistent marker SHALL disappear promptly. Opening, reading, refreshing, or restarting SHALL NOT complete or cancel an item.

#### Scenario: User completes the last item
- **WHEN** the user activates the complete control for the only open item
- **THEN** the item leaves the active list and the Continue-doings marker disappears

#### Scenario: Agent closes an item
- **WHEN** the user reports that the pending approval has arrived and the agent cancels or completes that item by identifier
- **THEN** the item leaves the active list as if the user closed it in the hover card

#### Scenario: Read and refresh preserve items
- **WHEN** the conversation is opened, refreshed, or restarted without a completion or cancellation action
- **THEN** every previously open item remains open

### Requirement: Durable per-conversation recovery
Open items SHALL be stored per conversation in plugin-owned durable storage and restored after a browser refresh or application restart. Archived conversations SHALL follow the host's hiding behavior while retaining their open items; unarchiving SHALL restore the items and marker. Missing or unreadable plugin data SHALL degrade to no Continue-doings marker without blocking the sidebar or opening conversations.

#### Scenario: Restart restores items
- **WHEN** DSH restarts and the stored data is valid
- **THEN** each conversation's open items and its Continue-doings marker are restored

#### Scenario: Archive and unarchive
- **WHEN** a conversation with open items is archived and later unarchived
- **THEN** its row marker is hidden while archived and returns with the items after unarchiving

#### Scenario: Unreadable plugin data
- **WHEN** the plugin's stored data cannot be read or parsed
- **THEN** the sidebar and conversation opening still work and no Continue-doings marker is shown from that unreadable data

### Requirement: Localized and accessible Continue-doings UI
The Continue-doings marker, hover section, kind labels, and completion/cancellation controls SHALL follow the active DSH language (at least Simplified Chinese and English), use theme-appropriate colors, have accessible names, and be operable by keyboard or assistive technology when the hover card is open. They SHALL NOT make a narrow sidebar's conversation title unreadable or create horizontal scrolling.

#### Scenario: Language and theme switch
- **WHEN** the user switches between Simplified Chinese and English or between light and dark themes
- **THEN** Continue-doings text and markers remain readable and correctly labeled without reinstalling the plugin

#### Scenario: Keyboard or assistive use
- **WHEN** the hover card is open for a conversation with an open item
- **THEN** its close control has an accessible name and can be activated without a pointer, with visible feedback

#### Scenario: Narrow sidebar
- **WHEN** the sidebar is at its narrow supported width and a row shows the Continue-doings marker
- **THEN** the title is still readable with its normal truncation and no horizontal scrollbar is introduced by the marker

# session-next-step-suggestions Specification

## Purpose

Shows the actionable next step from the latest answer of recently used conversations inside DSH's native hover card, so the user can see what is still waiting without manually registering every thread or relying on memory.

## Requirements

### Requirement: Recent top-level conversation scope
The scanner SHALL inspect top-level conversations whose latest activity falls within the last seven days. It SHALL skip subagent-origin and side-origin conversations and migration-required sessions. It SHALL read the current conversation surface rather than shadowed or replaced history.

#### Scenario: Recent top-level conversation is eligible
- **WHEN** a top-level conversation has surface activity within the last seven days and its latest conversational message is an assistant answer
- **THEN** the scanner evaluates that answer's closing section

#### Scenario: Old, subagent, or side conversation is skipped
- **WHEN** a conversation's latest activity is older than seven days, or its origin is subagent or side
- **THEN** it produces no automatic suggestion

### Requirement: Pending user message suppresses the stale answer
An automatic suggestion SHALL be derived only when the latest assistant answer is the most recent visible conversational message. If a newer user message exists without a following assistant answer, the old answer's suggestion SHALL be omitted until a new answer is committed.

#### Scenario: User has just sent a follow-up
- **WHEN** a conversation's surface ends with a user message after an earlier actionable assistant answer
- **THEN** no automatic suggestion is shown for that conversation

#### Scenario: A new assistant answer arrives
- **WHEN** the assistant subsequently commits a new answer
- **THEN** the scanner evaluates the new answer's closing section

### Requirement: Actionable closing sections are detected
The detector SHALL return a suggestion only when the closing section of the latest answer contains an explicit next-action, waiting-dependency, or user-decision signal, such as a next-step heading, a request for user confirmation, an external wait, or a user-directed choice question. It SHALL preserve the primary heading when present and a concise summary of the first steps.

#### Scenario: WorkBuddy-style closing section
- **WHEN** the latest answer ends with “下一步（接 WorkBuddy，需要时我继续）” followed by numbered actions and a closing choice question
- **THEN** the suggestion keeps that heading and a bounded summary of the numbered actions

#### Scenario: Direct decision question
- **WHEN** the latest answer ends by asking which of two options the user prefers, with no other action heading
- **THEN** the closing question is recognized as a user-decision suggestion

### Requirement: Non-actionable answers are excluded
The detector SHALL omit answers whose closing section asserts completion or no further action, or contains only courtesy offers such as “如需帮助请告诉我” / “let me know if you need anything”, and SHALL conservatively omit ambiguous closings without an action or decision signal.

#### Scenario: Completed answer
- **WHEN** the latest answer ends with “全部完成，无需进一步操作” or “I have finished; no further action is needed”
- **THEN** no automatic suggestion is shown

#### Scenario: Courtesy-only close
- **WHEN** the latest answer ends with only “如果需要，我可以继续优化。随时告诉我。”
- **THEN** no automatic suggestion is shown

#### Scenario: Negated request
- **WHEN** the latest answer says “目前没有需要你确认的事情”
- **THEN** no automatic suggestion is shown

### Requirement: Read-only hover-card section
The automatic suggestion SHALL appear as its own section inside DSH's native hover card with a localized title and an automatic badge. It SHALL show the primary heading when present and a bounded summary, without replacing the host's title, path, time, status line, or the manual Continue-doings section. It SHALL add no persistent row marker, no interactive controls, and no empty section when absent.

#### Scenario: Automatic suggestion on a quiet conversation
- **WHEN** a hovered conversation has an automatic suggestion and no manual open item
- **THEN** the native hover card shows the automatic section in addition to the host's original information

#### Scenario: Manual and automatic sections coexist
- **WHEN** a hovered conversation has both a manual Open Item and an automatic suggestion
- **THEN** both sections are shown, with manual Continue-doings first and automatic next step after it

#### Scenario: No suggestion
- **WHEN** a hovered conversation has no automatic suggestion and no manual open item
- **THEN** the Continue-doings slot contributes no content or empty gap

### Requirement: Background refresh without changing manual state
The Host SHALL run a background scan at startup and refresh incrementally afterward, using persistence revision/event-count caching where available. Automatic suggestions SHALL be derived state, surfaced with a separate `suggestionsRevision`, and SHALL NOT create, update, complete, persist, or add row markers for manual Continue-doings. Suggestions SHALL disappear when the conversation leaves the seven-day window or when the latest answer is no longer actionable.

#### Scenario: Answer changes
- **WHEN** a conversation's latest answer changes from completed text to a next-step message
- **THEN** the next scan adds its automatic suggestion and increments only the derived suggestions revision

#### Scenario: Conversation ages out
- **WHEN** a conversation's last activity moves outside the seven-day window
- **THEN** its automatic suggestion disappears on the next scan

#### Scenario: Manual Continue-doings remain untouched
- **WHEN** automatic scanning runs or an automatic suggestion exists
- **THEN** the manual Continue-doings list, manual markers, and the user-controlled in-progress state remain unchanged

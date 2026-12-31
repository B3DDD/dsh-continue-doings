export const NEXT_STEP_WINDOW_MS = 7 * 24 * 60 * 60 * 1000
export const DEFAULT_SCAN_INTERVAL_MS = 15_000
export const AUTO_TITLE_LIMIT = 70
export const AUTO_SUMMARY_LIMIT = 150

/** Extract visible text from a DSH message content value. */
export function contentToText(content) {
  if (typeof content === 'string') return content.trim()
  if (!Array.isArray(content)) return ''
  const parts = []
  for (const block of content) {
    if (!block || typeof block !== 'object') continue
    if ((block.type === 'text' || block.type === 'output_text' || block.type === 'input_text')
      && typeof block.text === 'string') {
      const text = block.text.trim()
      if (text !== '') parts.push(text)
    }
  }
  return parts.join('\n').trim()
}

function clip(value, limit, suffix = '…') {
  const text = String(value ?? '').trim()
  const chars = Array.from(text)
  return chars.length > limit ? chars.slice(0, limit).join('') + suffix : text
}

function plainInline(value) {
  return String(value ?? '')
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/[*_~]+/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

function normalizeBlocks(raw) {
  return String(raw ?? '')
    .replace(/\r\n?/g, '\n')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .split(/\n\s*\n+/)
    .map((block) => block.split('\n').map((line) => line.replace(/\s+$/u, '')).join('\n').trim())
    .filter(Boolean)
}

const COURTESY_PATTERNS = [
  /(?:如果|如需|若)(?:你)?(?:还)?(?:需要|有(?:任何)?问题|想)[^。！？!?\n]{0,42}(?:随时|告诉|联系|找我|让我知道)[^。！？!?\n]{0,12}[。！？!?]?/giu,
  /\bif you(?:'d| would)? (?:like|need|want)[^.!?\n]{0,90}[.!?]?/giu,
  /\blet me know if[^.!?\n]{0,90}[.!?]?/giu,
  /\bfeel free to[^.!?\n]{0,90}[.!?]?/giu,
]

function stripCourtesy(value) {
  let text = String(value ?? '')
  for (const pattern of COURTESY_PATTERNS) text = text.replace(pattern, ' ')
  return text.replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim()
}

const NEXT_STEP_HEADING_PATTERNS = [
  /^(?:#{1,6}\s*)?(?:下一步|接下来|后续(?:步骤|行动|安排|事项)?|待办(?:事项)?|待处理(?:事项)?|行动项)(?=$|[\s（(：:，,。.;；!！?？])/u,
  /^(?:#{1,6}\s*)?(?:next steps?|next up|follow[- ]?ups?|to[- ]?dos?|remaining(?: work)?|action items?)(?=$|[\s:：—–-])/iu,
]

function isNextStepHeading(line) {
  const value = String(line ?? '').trim().replace(/^[*_`>\s]+/u, '').trim()
  return value.length > 0 && value.length <= AUTO_TITLE_LIMIT && NEXT_STEP_HEADING_PATTERNS.some((pattern) => pattern.test(value))
}

const ACTION_CUE_PATTERNS = [
  /下一步/u,
  /接下来/u,
  /后续(?:步骤|安排|行动|需要|要|请|由|你)/u,
  /待办|待处理|待你|待确认|待审批|待回复|待选择/u,
  /等你(?:确认|决定|处理|回复|回来|提供|选择|审批|回复)?/u,
  /(?<![不无])需要你(?:确认|决定|提供|处理|审批|选择|回复|检查|看一下|判断|批准)?/u,
  /请你(?:确认|决定|提供|处理|选择|回复|检查|看一下|审批)/u,
  /由你(?:决定|确认|选择)/u,
  /(?:尚未|还没|还未)(?:完成|处理|结束|确认|决定)/u,
  /(?:还需|仍需)(?:要)?(?:你|确认|决定|处理)|仍需/u,
  /等待(?:你|外部|审批|回复|确认|结果)/u,
  /(?<![不无])(?:要我|需要我|是否要我|要不要我)[^。！？!?\n]{0,24}[吗？?]/u,
  /(?:你希望|你打算|你想|你选|你决定)[^。！？!?\n]{0,36}[？?]/u,
  /要不要(?:我|继续|先)/u,
  /是否(?:继续|需要|采用|先)/u,
  /\bnext steps?\b/i,
  /\bnext up\b/i,
  /\bfollow[- ]?ups?\b/i,
  /\bto[- ]?dos?\b/i,
  /\baction items?\b/i,
  /\bremaining\b/i,
  /\bpending\b/i,
  /\bwaiting (?:for|on)\b/i,
  /\bawaiting\b/i,
  /\bneed(?:s)? your\b/i,
  /\byou(?:'ll| will)? (?:still )?need to\b/i,
  /\bplease (?:confirm|decide|choose|review|provide|send|reply)\b/i,
  /\b(?:would you like me to|do you want me to|should I)\b/i,
  /\b(?:do you want|would you prefer|do you prefer|which (?:option|approach|one)|are you okay with)\b[^?\n]{0,80}\?/i,
  /\bcan you (?:confirm|decide|choose|provide|review)\b/i,
  /\bawait(?:ing)? (?:your|the)\b/i,
]

const STRONG_NO_ACTION_PATTERNS = [
  /无需(?:再|进一步|继续)/u,
  /不需要(?:再|进一步|继续)/u,
  /不需要你(?:再|做|进行|继续|进一步)/u,
  /不用(?:再|进一步|继续)/u,
  /无需你(?:再|做|进行|继续|进一步)/u,
  /没有(?:下一步|后续|其他(?:需要|待办|行动))/u,
  /(?:没有|没|无)(?:任何|什么)?需要你/u,
  /无后续/u,
  /\bno further(?: action| steps?)?\b/i,
  /\bnothing else (?:is )?(?:needed|required|to do)\b/i,
  /\bno next steps?\b/i,
  /\bno follow[- ]?ups?\b/i,
  /\bnothing (?:else )?(?:needs|requires) your\b/i,
]

function hasActionCue(text) {
  const value = stripCourtesy(text)
  if (value === '') return false
  return ACTION_CUE_PATTERNS.some((pattern) => pattern.test(value))
}

function hasStrongNoActionResult(text) {
  return STRONG_NO_ACTION_PATTERNS.some((pattern) => pattern.test(text))
}

function extractListItems(blocks) {
  for (const block of blocks) {
    const items = []
    let current = null
    for (const line of block.split('\n')) {
      const match = line.match(/^\s*(?:[-*+•]|\d+[.)、])\s+(.+)$/u)
      if (match) {
        current = match[1].trim()
        items.push(current)
      } else if (current && line.trim() !== '' && !/^\s*(?:#{1,6}\s|[>|])/u.test(line)) {
        items[items.length - 1] += ' ' + line.trim()
      } else if (line.trim() === '' || /^\s*(?:#{1,6}\s|[>|])/u.test(line)) {
        current = null
      } else {
        current = null
      }
    }
    if (items.length > 0) return items
  }
  return []
}

function hasChinese(text) {
  return /[\u3400-\u9fff]/u.test(text)
}

/**
 * Analyze only the latest assistant answer. Returns a suggested next step when
 * the closing section states an action, waiting dependency, or decision for the
 * user; completed / no-further-action answers return null.
 */
export function extractNextStep(rawText) {
  if (typeof rawText !== 'string') return null
  const blocks = normalizeBlocks(rawText)
  if (blocks.length === 0) return null

  // A next-step heading in the last few blocks outranks a courtesy-only close.
  const tail = blocks.slice(-3)
  let start = -1
  for (let index = 0; index < tail.length; index += 1) {
    if (tail[index].split('\n').some((line) => isNextStepHeading(line))) {
      start = index
      break
    }
  }

  let candidateBlocks
  if (start >= 0) {
    candidateBlocks = tail.slice(start)
  } else {
    const last = tail[tail.length - 1]
    if (hasActionCue(last)) {
      candidateBlocks = [last]
    } else if (tail.length >= 2 && hasActionCue(tail[tail.length - 2])) {
      candidateBlocks = [tail[tail.length - 2], last]
    } else {
      return null
    }
  }

  const candidate = candidateBlocks.join('\n\n').trim()
  if (candidate === '' || !hasActionCue(candidate) || hasStrongNoActionResult(stripCourtesy(candidate))) {
    return null
  }

  const bodyBlocks = [...candidateBlocks]
  let title = ''
  const firstBlock = bodyBlocks[0]
  const firstLines = firstBlock.split('\n')
  const firstLine = firstLines[0].trim()
  if (isNextStepHeading(firstLine)) {
    title = clip(plainInline(firstLine.replace(/^#{1,6}\s*/, '')), AUTO_TITLE_LIMIT)
    const rest = firstLines.slice(1).join('\n').trim()
    if (rest !== '') bodyBlocks[0] = rest
    else bodyBlocks.shift()
  }

  let summary = ''
  const listItems = extractListItems(bodyBlocks)
  if (listItems.length > 0) {
    const selected = []
    const separator = hasChinese(candidate) ? '；' : '; '
    for (const item of listItems) {
      const piece = plainInline(item).replace(/[；;，,、\s]+$/u, '')
      if (piece === '') continue
      const next = selected.length === 0 ? piece : selected.join(separator) + separator + piece
      if (selected.length > 0 && Array.from(next).length + 10 > AUTO_SUMMARY_LIMIT) break
      selected.push(piece)
    }
    summary = selected.join(separator)
    if (selected.length < listItems.length) {
      summary += hasChinese(candidate)
        ? `；…（共 ${listItems.length} 步）`
        : `; … (${listItems.length} steps total)`
    }
  } else {
    const body = bodyBlocks.join('\n').trim()
    summary = plainInline(stripCourtesy(body))
  }

  if (summary === '') summary = title
  if (summary === '') return null
  return {
    title,
    summary: clip(summary, AUTO_SUMMARY_LIMIT + (title === '' ? 0 : 12)),
  }
}

/**
 * Read the current surface of a Session and return its activity timestamp and
 * the latest assistant answer only when that answer is the most recent visible
 * conversational message. A pending user message without an answer suppresses
 * the old answer's suggestion.
 */
export function analyzeSurfaceEvents(events, fallbackTime = 0) {
  let updatedAt = 0
  let lastConversationRole = null
  let lastAssistantText = null
  for (const event of Array.isArray(events) ? events : []) {
    if (!event || typeof event !== 'object') continue
    const time = Number(event.time)
    if (Number.isFinite(time) && time > updatedAt) updatedAt = time
    if (event.type === 'user/message') {
      lastConversationRole = 'user'
      lastAssistantText = null
    } else if (event.type === 'assistant/message') {
      lastConversationRole = 'assistant'
      lastAssistantText = contentToText(event.data?.message?.content ?? event.data?.content)
    }
  }
  return {
    updatedAt: updatedAt || Number(fallbackTime) || 0,
    lastAssistantText: lastConversationRole === 'assistant' ? lastAssistantText : null,
  }
}

function disposeObservation(observation) {
  if (!observation) return
  try {
    if (typeof observation[Symbol.dispose] === 'function') observation[Symbol.dispose]()
    else if (typeof observation.dispose === 'function') observation.dispose()
  } catch { /* lease cleanup is best effort */ }
}

/**
 * Background, in-memory scanner over recent top-level conversations. Per-Session
 * observations are cached by persistence revision/event count so later scans
 * only reread changed or live Sessions.
 */
export class NextStepScanner {
  constructor(options = {}) {
    if (!options.sessionQuery) throw new TypeError('NextStepScanner requires sessionQuery.')
    this.sessionQuery = options.sessionQuery
    this.sessionPersistence = options.sessionPersistence || null
    this.logger = options.logger || null
    this.now = options.now || (() => Date.now())
    this.intervalMs = Number.isFinite(options.intervalMs) && options.intervalMs > 0
      ? options.intervalMs : DEFAULT_SCAN_INTERVAL_MS
    this.windowMs = Number.isFinite(options.windowMs) && options.windowMs > 0
      ? options.windowMs : NEXT_STEP_WINDOW_MS
    this.concurrency = Number.isInteger(options.concurrency) && options.concurrency > 0
      ? options.concurrency : 4
    this.suggestions = {}
    this.revision = 0
    this.cache = new Map()
    this.timer = null
    this.scanPromise = null
    this.started = false
    this.lastError = null
  }

  snapshot() {
    return {
      suggestions: structuredClone(this.suggestions),
      revision: this.revision,
    }
  }

  start() {
    if (this.started) return
    this.started = true
    void this.scan()
    this.timer = setInterval(() => { void this.scan() }, this.intervalMs)
    if (typeof this.timer.unref === 'function') this.timer.unref()
  }

  stop() {
    this.started = false
    if (this.timer !== null) clearInterval(this.timer)
    this.timer = null
  }

  async scan() {
    if (this.scanPromise) return this.scanPromise
    this.scanPromise = this.#runScan().catch((error) => {
      this.lastError = String(error?.message || error)
      try { this.logger?.warn?.('[open-items] next-step scan failed:', error) } catch { /* logging is best effort */ }
    }).finally(() => { this.scanPromise = null })
    return this.scanPromise
  }

  async #readSurface(sessionId) {
    if (typeof this.sessionQuery.readSurface === 'function') {
      const surface = await this.sessionQuery.readSurface(sessionId)
      if (surface && Array.isArray(surface.events)) return { events: surface.events }
    }
    if (typeof this.sessionQuery.observeSession === 'function') {
      const observation = await this.sessionQuery.observeSession(sessionId, { projectionMode: 'none' })
      try {
        return { events: Array.isArray(observation?.events) ? observation.events : [] }
      } finally {
        disposeObservation(observation)
      }
    }
    return { events: [] }
  }

  async #persistenceRevisions() {
    const snapshots = new Map()
    try {
      if (this.sessionPersistence && typeof this.sessionPersistence.list === 'function') {
        for (const snapshot of await this.sessionPersistence.list()) {
          const id = snapshot?.header?.id
          if (id !== undefined) snapshots.set(String(id), snapshot)
        }
      }
    } catch { /* revisions are only an optimization */ }
    return snapshots
  }

  async #runScan() {
    const records = await this.sessionQuery.listSessions()
    const snapshots = await this.#persistenceRevisions()
    const now = this.now()
    const cutoff = now - this.windowMs
    const nextCache = new Map()
    const nextSuggestions = {}
    const candidates = (Array.isArray(records) ? records : []).filter((record) =>
      record?.header && typeof record.header.id === 'string'
      && record.header.origin !== 'subagent' && record.header.origin !== 'side'
      && record.formatStatus !== 'migration-required')

    let cursor = 0
    const worker = async () => {
      while (true) {
        const index = cursor
        cursor += 1
        if (index >= candidates.length) return
        const record = candidates[index]
        const id = String(record.header.id)
        const snapshot = snapshots.get(id)
        const revision = snapshot?.revision !== undefined ? String(snapshot.revision) : undefined
        const eventCount = snapshot?.eventCount !== undefined ? Number(snapshot.eventCount) : undefined
        const cached = this.cache.get(id)
        let entry
        const reusable = cached && revision !== undefined && !record.live
          && cached.revision === revision && (eventCount === undefined || cached.eventCount === eventCount)
        if (reusable) {
          entry = cached
        } else {
          try {
            const surface = await this.#readSurface(id)
            const analysis = analyzeSurfaceEvents(surface.events, Number(record.header.createdAt) || 0)
            entry = {
              revision,
              eventCount,
              updatedAt: analysis.updatedAt,
              suggestion: analysis.lastAssistantText === null ? null : extractNextStep(analysis.lastAssistantText),
            }
          } catch (error) {
            if (cached) entry = cached
            else {
              try { this.logger?.warn?.(`[open-items] next-step read failed for ${id}:`, error) } catch { /* best effort */ }
              continue
            }
          }
        }
        nextCache.set(id, entry)
      }
    }

    const workers = Array.from({ length: Math.min(this.concurrency, Math.max(1, candidates.length)) }, () => worker())
    await Promise.all(workers)

    for (const [id, entry] of nextCache) {
      if (entry.updatedAt >= cutoff && entry.suggestion) nextSuggestions[id] = entry.suggestion
    }
    const sorted = {}
    for (const id of Object.keys(nextSuggestions).sort()) sorted[id] = nextSuggestions[id]
    this.cache = nextCache
    if (JSON.stringify(sorted) !== JSON.stringify(this.suggestions)) {
      this.suggestions = sorted
      this.revision += 1
    }
    this.lastError = null
  }
}

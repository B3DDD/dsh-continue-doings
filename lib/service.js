import { randomUUID } from 'node:crypto'
import {
  MAX_OPEN_ITEMS, OpenItemsError, isRecord, normalizeItemId, normalizeKind,
  normalizeResolution, normalizeSessionId, normalizeSummary,
} from './model.js'

function emptySession(now) {
  return { openItems: [], inProgress: false, updatedAt: now }
}

function ensureSession(draft, sessionId, now) {
  const session = draft.sessions[sessionId]
  if (isRecord(session) && Array.isArray(session.openItems)) {
    if (typeof session.inProgress !== 'boolean') session.inProgress = false
    return session
  }
  draft.sessions[sessionId] = emptySession(now)
  return draft.sessions[sessionId]
}

function cleanupSession(draft, sessionId) {
  const session = draft.sessions[sessionId]
  if (session && session.openItems.length === 0 && session.inProgress !== true) {
    delete draft.sessions[sessionId]
  }
}

function publicItem(item) {
  return {
    id: item.id,
    summary: item.summary,
    kind: item.kind,
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
  }
}

function orderedItems(session) {
  if (!session || !Array.isArray(session.openItems)) return []
  return [...session.openItems]
    .sort((a, b) => (b.order - a.order) || (b.updatedAt - a.updatedAt) || a.id.localeCompare(b.id))
    .map(publicItem)
}

function nextOrder(draft) {
  const current = Number.isSafeInteger(draft.meta.nextOrder) && draft.meta.nextOrder > 0
    ? draft.meta.nextOrder : 1
  draft.meta.nextOrder = current + 1
  return current
}

/**
 * The single owner of Continue-doings and in-progress state operations. Agent tools
 * and the same-origin Client API both call this service.
 */
export class OpenItemsService {
  constructor(options = {}) {
    if (!options.store) throw new TypeError('OpenItemsService requires a store.')
    this.store = options.store
    this.now = options.now || (() => Date.now())
    this.newId = options.newId || (() => randomUUID())
    this.bootId = options.bootId || randomUUID()
    this.ready = null
  }

  /** Load persisted state; corrupt files degrade to an empty state inside the store. */
  async init() {
    if (!this.ready) this.ready = this.store.load().then(() => this)
    return this.ready
  }

  async #loadedStore() {
    await this.init()
    return this.store
  }

  async list(sessionId) {
    const sid = normalizeSessionId(sessionId)
    const store = await this.#loadedStore()
    const session = store.state.sessions[sid]
    return {
      sessionId: sid,
      items: orderedItems(session),
      inProgress: session?.inProgress === true,
    }
  }

  async getUiState() {
    const store = await this.#loadedStore()
    const sessions = {}
    for (const [sessionId, session] of Object.entries(store.state.sessions)) {
      const items = orderedItems(session)
      if (items.length === 0 && session.inProgress !== true) continue
      sessions[sessionId] = {
        openItems: items,
        inProgress: session.inProgress === true,
        updatedAt: session.updatedAt ?? 0,
      }
    }
    return {
      bootId: this.bootId,
      revision: store.state.meta.revision,
      sessions,
    }
  }

  async open(sessionId, input = {}) {
    const sid = normalizeSessionId(sessionId)
    if (!isRecord(input)) throw new OpenItemsError(400, 'invalid_request', 'Request body must be an object.')
    const summary = normalizeSummary(input.summary)
    const kind = normalizeKind(input.kind, 'action')
    const store = await this.#loadedStore()
    const now = this.now()
    const outcome = await store.mutate((draft) => {
      const session = ensureSession(draft, sid, now)
      const matching = session.openItems.find((item) => item.summary.toLowerCase() === summary.toLowerCase())
      if (matching) {
        matching.summary = summary
        matching.kind = kind
        matching.updatedAt = now
        matching.order = nextOrder(draft)
        session.updatedAt = now
        return { created: false, item: matching }
      }
      if (session.openItems.length >= MAX_OPEN_ITEMS) {
        throw new OpenItemsError(409, 'too_many_items', `A conversation can have at most ${MAX_OPEN_ITEMS} open items.`)
      }
      const item = {
        id: this.newId(),
        summary,
        kind,
        createdAt: now,
        updatedAt: now,
        order: nextOrder(draft),
      }
      session.openItems.push(item)
      session.updatedAt = now
      return { created: true, item }
    })
    const list = await this.list(sid)
    return {
      created: outcome.created,
      item: publicItem(outcome.item),
      items: list.items,
    }
  }

  async update(sessionId, input = {}) {
    const sid = normalizeSessionId(sessionId)
    if (!isRecord(input)) throw new OpenItemsError(400, 'invalid_request', 'Request body must be an object.')
    const id = normalizeItemId(input.id)
    if (input.summary === undefined && input.kind === undefined) {
      throw new OpenItemsError(400, 'invalid_request', 'Provide summary or kind to update an item.')
    }
    const summary = input.summary === undefined ? undefined : normalizeSummary(input.summary)
    const kind = input.kind === undefined ? undefined : normalizeKind(input.kind)
    const store = await this.#loadedStore()
    const now = this.now()
    const item = await store.mutate((draft) => {
      const session = draft.sessions[sid]
      const current = session?.openItems?.find((candidate) => candidate.id === id)
      if (!current) throw new OpenItemsError(404, 'open_item_not_found', 'Open item not found.')
      if (summary !== undefined) current.summary = summary
      if (kind !== undefined) current.kind = kind
      current.updatedAt = now
      current.order = nextOrder(draft)
      session.updatedAt = now
      return current
    })
    const list = await this.list(sid)
    return { item: publicItem(item), items: list.items }
  }

  async close(sessionId, input = {}) {
    const sid = normalizeSessionId(sessionId)
    if (!isRecord(input)) throw new OpenItemsError(400, 'invalid_request', 'Request body must be an object.')
    const id = normalizeItemId(input.id)
    const resolution = normalizeResolution(input.resolution)
    const store = await this.#loadedStore()
    const now = this.now()
    await store.mutate((draft) => {
      const session = draft.sessions[sid]
      const index = session?.openItems?.findIndex((candidate) => candidate.id === id) ?? -1
      if (index < 0) throw new OpenItemsError(404, 'open_item_not_found', 'Open item not found.')
      session.openItems.splice(index, 1)
      session.updatedAt = now
      cleanupSession(draft, sid)
    })
    const list = await this.list(sid)
    return { closed: { id, resolution }, items: list.items, inProgress: list.inProgress }
  }

  /** User-only in-progress toggle; intentionally absent from the agent tool. */
  async setInProgress(sessionId, inProgress) {
    const sid = normalizeSessionId(sessionId)
    if (typeof inProgress !== 'boolean') {
      throw new OpenItemsError(400, 'invalid_in_progress', 'inProgress must be a boolean.')
    }
    const store = await this.#loadedStore()
    const now = this.now()
    const value = await store.mutate((draft) => {
      if (inProgress) {
        const session = ensureSession(draft, sid, now)
        session.inProgress = true
        session.updatedAt = now
      } else if (draft.sessions[sid]) {
        draft.sessions[sid].inProgress = false
        draft.sessions[sid].updatedAt = now
        cleanupSession(draft, sid)
      }
      return draft.sessions[sid]?.inProgress === true
    })
    const list = await this.list(sid)
    return { inProgress: value, items: list.items }
  }
}

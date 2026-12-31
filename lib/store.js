import { mkdir, readFile, rename, unlink, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import {
  ITEM_KINDS, MAX_OPEN_ITEMS, MAX_SUMMARY_LENGTH, isRecord,
} from './model.js'

export const STATE_VERSION = 1

/** Plugin-owned state file; tests may pass another file through config. */
export function defaultStateFile(env = process.env) {
  const home = env.DSH_HOME || path.join(os.homedir(), '.dsh')
  return path.join(home, 'storages', 'open-items', 'state.v1.json')
}

export function emptyState(now = 0) {
  return {
    version: STATE_VERSION,
    meta: { revision: 0, nextOrder: 1, updatedAt: now },
    sessions: {},
  }
}

function safeTimestamp(value, fallback = 0) {
  return Number.isFinite(Number(value)) && Number(value) >= 0 ? Number(value) : fallback
}

function safeOrder(value) {
  return Number.isSafeInteger(value) && value > 0 ? value : null
}

/**
 * Normalize persisted state. Invalid item/session rows are dropped individually;
 * an unknown top-level version is rejected so the caller can back it up safely.
 */
export function normalizeLoadedState(raw, now = 0) {
  if (!isRecord(raw) || raw.version !== STATE_VERSION) {
    throw new Error('Unsupported Continue-doings state version.')
  }
  if (!isRecord(raw.meta) || !isRecord(raw.sessions)) {
    throw new Error('Continue-doings state has an invalid shape.')
  }

  const state = emptyState(now)
  state.meta.revision = Number.isSafeInteger(raw.meta.revision) && raw.meta.revision >= 0
    ? raw.meta.revision : 0
  state.meta.updatedAt = safeTimestamp(raw.meta.updatedAt, now)
  let maxOrder = 0

  for (const [sessionId, rawSession] of Object.entries(raw.sessions)) {
    if (typeof sessionId !== 'string' || sessionId.length === 0 || !isRecord(rawSession)) continue
    const seenIds = new Set()
    const openItems = []
    const rawItems = Array.isArray(rawSession.openItems) ? rawSession.openItems : []
    for (const rawItem of rawItems) {
      if (openItems.length >= MAX_OPEN_ITEMS) break
      if (!isRecord(rawItem)) continue
      if (typeof rawItem.id !== 'string' || rawItem.id.length === 0 || seenIds.has(rawItem.id)) continue
      if (typeof rawItem.summary !== 'string') continue
      const summary = rawItem.summary.replace(/\s+/g, ' ').trim().slice(0, MAX_SUMMARY_LENGTH)
      if (summary.length === 0) continue
      const kind = ITEM_KINDS.includes(rawItem.kind) ? rawItem.kind : 'action'
      const createdAt = safeTimestamp(rawItem.createdAt, now)
      const updatedAt = safeTimestamp(rawItem.updatedAt, createdAt)
      const explicitOrder = safeOrder(rawItem.order)
      const order = explicitOrder ?? (maxOrder + 1)
      maxOrder = Math.max(maxOrder, order)
      seenIds.add(rawItem.id)
      openItems.push({ id: rawItem.id, summary, kind, createdAt, updatedAt, order })
    }
    const inProgress = rawSession.inProgress === true
    if (openItems.length === 0 && !inProgress) continue
    state.sessions[sessionId] = {
      openItems,
      inProgress,
      updatedAt: safeTimestamp(rawSession.updatedAt, now),
    }
  }

  const persistedNext = Number.isSafeInteger(raw.meta.nextOrder) && raw.meta.nextOrder > 0
    ? raw.meta.nextOrder : 1
  state.meta.nextOrder = Math.max(persistedNext, maxOrder + 1)
  return state
}

/**
 * A serialized, clone-mutate-save-publish store. A failed write never replaces
 * the authoritative in-memory state, and a bad file never prevents startup.
 */
export class OpenItemsStore {
  constructor(options = {}) {
    this.file = options.file || defaultStateFile(options.env)
    this.now = options.now || (() => Date.now())
    this.state = emptyState(this.now())
    this.loaded = false
    this.loadError = null
    this.writeError = null
    this._queue = Promise.resolve()
    this._tmpSeq = 0
  }

  async load() {
    if (this.loaded) return this.state
    try {
      const text = await readFile(this.file, 'utf8')
      this.state = normalizeLoadedState(JSON.parse(text), this.now())
      this.loaded = true
      return this.state
    } catch (error) {
      if (error?.code === 'ENOENT') {
        this.state = emptyState(this.now())
        this.loaded = true
        return this.state
      }
      this.loadError = String(error?.message || error)
      await this.#backupCorrupt()
      this.state = emptyState(this.now())
      this.loaded = true
      try {
        await this.#save(this.state)
      } catch (saveError) {
        this.writeError = String(saveError?.message || saveError)
      }
      return this.state
    }
  }

  async #backupCorrupt() {
    const backup = `${this.file}.corrupt-${this.now()}`
    try {
      await mkdir(path.dirname(this.file), { recursive: true })
      await rename(this.file, backup)
      return backup
    } catch {
      return null
    }
  }

  async #save(state) {
    const temp = `${this.file}.${process.pid}.${++this._tmpSeq}.tmp`
    try {
      await mkdir(path.dirname(this.file), { recursive: true })
      await writeFile(temp, JSON.stringify(state, null, 2), 'utf8')
      try {
        await rename(temp, this.file)
      } catch {
        try { await unlink(this.file) } catch { /* absent is fine */ }
        await rename(temp, this.file)
      }
      this.writeError = null
    } catch (error) {
      this.writeError = String(error?.message || error)
      try { await unlink(temp) } catch { /* best effort */ }
      throw error
    }
  }

  /**
   * Clone → mutate → persist → publish. Mutations execute one at a time.
   * @template T
   * @param {(draft: any) => T | Promise<T>} mutator
   * @returns {Promise<T>}
   */
  mutate(mutator) {
    const run = async () => {
      if (!this.loaded) await this.load()
      const draft = structuredClone(this.state)
      const result = await mutator(draft)
      draft.meta.revision = Number.isSafeInteger(draft.meta.revision) ? draft.meta.revision + 1 : 1
      draft.meta.updatedAt = this.now()
      await this.#save(draft)
      this.state = draft
      return result
    }
    const next = this._queue.then(run, run)
    this._queue = next.then(() => undefined, () => undefined)
    return next
  }
}

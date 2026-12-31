import assert from 'node:assert/strict'
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import test from 'node:test'
import { emptyState, normalizeLoadedState, OpenItemsStore, STATE_VERSION } from '../lib/store.js'
import { tempStateFile } from './helpers.mjs'

test('missing state file loads as an empty store', async (t) => {
  const file = await tempStateFile(t)
  const store = new OpenItemsStore({ file, now: () => 50 })
  const state = await store.load()
  assert.equal(state.version, STATE_VERSION)
  assert.equal(state.meta.revision, 0)
  assert.deepEqual(state.sessions, {})
  assert.equal(store.loadError, null)
})

test('mutations persist and a new store restores them with the next order', async (t) => {
  const file = await tempStateFile(t)
  const first = new OpenItemsStore({ file, now: () => 100 })
  await first.mutate((draft) => {
    draft.sessions.s1 = {
      openItems: [{ id: 'a', summary: 'wait', kind: 'waiting', createdAt: 1, updatedAt: 2, order: 4 }],
      inProgress: true,
      updatedAt: 2,
    }
    draft.meta.nextOrder = 5
  })
  assert.equal(first.state.meta.revision, 1)
  const second = new OpenItemsStore({ file, now: () => 200 })
  const loaded = await second.load()
  assert.equal(loaded.meta.revision, 1)
  assert.equal(loaded.meta.nextOrder, 5)
  assert.deepEqual(loaded.sessions.s1.openItems[0], {
    id: 'a', summary: 'wait', kind: 'waiting', createdAt: 1, updatedAt: 2, order: 4,
  })
  assert.equal(loaded.sessions.s1.inProgress, true)
  const raw = JSON.parse(await readFile(file, 'utf8'))
  assert.equal(raw.sessionCount, undefined)
  assert.equal(raw.meta.revision, 1)
})

test('corrupt files are backed up, reset safely, and never block loading', async (t) => {
  const file = await tempStateFile(t)
  await mkdir(path.dirname(file), { recursive: true })
  await writeFile(file, '{ not valid json', 'utf8')
  const store = new OpenItemsStore({ file, now: () => 777 })
  const state = await store.load()
  assert.deepEqual(state.sessions, {})
  assert.equal(state.meta.revision, 0)
  assert.ok(store.loadError)
  const names = await readdir(path.dirname(file))
  assert.ok(names.some((name) => name.startsWith('state.v1.json.corrupt-777')))
  const replacement = JSON.parse(await readFile(file, 'utf8'))
  assert.equal(replacement.version, STATE_VERSION)
})

test('unsupported versions are treated as corrupt instead of guessed', async (t) => {
  const file = await tempStateFile(t)
  await mkdir(path.dirname(file), { recursive: true })
  await writeFile(file, JSON.stringify({ ...emptyState(1), version: 99, sessions: { s: { inProgress: true } } }), 'utf8')
  const store = new OpenItemsStore({ file, now: () => 9 })
  const state = await store.load()
  assert.deepEqual(state.sessions, {})
  assert.ok(store.loadError)
  const names = await readdir(path.dirname(file))
  assert.ok(names.some((name) => name.includes('.corrupt-9')))
})

test('loaded-state normalization drops invalid rows and keeps valid state', () => {
  const now = 500
  const normalized = normalizeLoadedState({
    version: 1,
    meta: { revision: 7, nextOrder: 2, updatedAt: 11 },
    sessions: {
      good: {
        inProgress: true,
        updatedAt: 12,
        openItems: [
          { id: 'one', summary: '  Keep   me  ', kind: 'decision', createdAt: 1, updatedAt: 2, order: 3 },
          { id: 'one', summary: 'duplicate', kind: 'action', order: 9 },
          { id: '', summary: 'missing id', kind: 'action' },
          { id: 'bad', summary: '   ', kind: 'waiting' },
          { id: 'ok', summary: 'x'.repeat(300), kind: 'nope', order: 'bad' },
        ],
      },
      onlyInProgress: { inProgress: true, openItems: [] },
      empty: { inProgress: false, openItems: [] },
      broken: 'nope',
    },
  }, now)
  assert.equal(normalized.meta.revision, 7)
  assert.equal(normalized.meta.nextOrder, 5)
  assert.equal(normalized.sessions.good.openItems.length, 2)
  assert.equal(normalized.sessions.good.openItems[0].summary, 'Keep me')
  assert.equal(normalized.sessions.good.openItems[1].summary.length, 140)
  assert.equal(normalized.sessions.good.openItems[1].kind, 'action')
  assert.equal(normalized.sessions.good.openItems[1].order, 4)
  assert.equal(normalized.sessions.onlyInProgress.inProgress, true)
  assert.equal(normalized.sessions.empty, undefined)
  assert.throws(
    () => normalizeLoadedState({ version: 99, meta: {}, sessions: {} }),
    /Unsupported Continue-doings state version/,
  )
})

test('concurrent mutations serialize without losing either change', async (t) => {
  const file = await tempStateFile(t)
  const store = new OpenItemsStore({ file, now: () => 10 })
  await Promise.all([
    store.mutate(async (draft) => {
      await new Promise((resolve) => setTimeout(resolve, 20))
      draft.sessions.a = { openItems: [], inProgress: true, updatedAt: 1 }
    }),
    store.mutate((draft) => {
      draft.sessions.b = { openItems: [], inProgress: true, updatedAt: 1 }
    }),
  ])
  assert.deepEqual(Object.keys(store.state.sessions).sort(), ['a', 'b'])
  assert.equal(store.state.meta.revision, 2)
})

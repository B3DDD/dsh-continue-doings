import assert from 'node:assert/strict'
import test from 'node:test'
import { createOpenItemsApi } from '../lib/http.js'
import { OpenItemsService } from '../lib/service.js'
import { OpenItemsStore } from '../lib/store.js'
import { clock, invoke, tempStateFile } from './helpers.mjs'

async function fixture(t) {
  const file = await tempStateFile(t)
  const service = new OpenItemsService({
    store: new OpenItemsStore({ file, now: clock(500) }),
    now: clock(500),
    newId: () => 'item-1',
    bootId: 'boot-a',
  })
  const handler = createOpenItemsApi(service, { logger: { error() {} } })
  return { service, handler }
}

test('state read returns boot id, revision, and active sessions only', async (t) => {
  const { service, handler } = await fixture(t)
  await service.open('s1', { summary: '等审批', kind: 'waiting' })
  await service.setInProgress('s2', true)
  const res = await invoke(handler, { url: '/open-items/api/state' })
  assert.equal(res.statusCode, 200)
  assert.equal(res.headers['cache-control'], 'no-store')
  const json = res.json()
  assert.equal(json.ok, true)
  assert.equal(json.bootId, 'boot-a')
  assert.equal(json.revision, 2)
  assert.equal(json.sessions.s1.openItems[0].summary, '等审批')
  assert.equal(json.sessions.s1.inProgress, false)
  assert.equal(json.sessions.s2.inProgress, true)
  assert.equal(json.sessions.s2.openItems.length, 0)
})

test('in-progress and close writes are shared with later UI state', async (t) => {
  const { service, handler } = await fixture(t)
  await service.open('s1', { summary: '决定方案', kind: 'decision' })

  const toggled = await invoke(handler, {
    method: 'POST', url: '/open-items/api/in-progress', body: { sessionId: 's1', inProgress: true },
  })
  assert.equal(toggled.statusCode, 200)
  assert.equal(toggled.json().sessions.s1.inProgress, true)

  const closed = await invoke(handler, {
    method: 'POST', url: '/open-items/api/items/close', body: { sessionId: 's1', id: 'item-1', resolution: 'completed' },
  })
  assert.equal(closed.statusCode, 200)
  const state = closed.json().sessions.s1
  assert.deepEqual(state.openItems, [])
  assert.equal(state.inProgress, true)

  const stale = await invoke(handler, {
    method: 'POST', url: '/open-items/api/items/close', body: { sessionId: 's1', id: 'item-1', resolution: 'cancelled' },
  })
  assert.equal(stale.statusCode, 404)
  assert.equal(stale.json().error.code, 'open_item_not_found')
})

test('routes, methods, malformed bodies, and oversize bodies fail explicitly', async (t) => {
  const { handler } = await fixture(t)
  const unknown = await invoke(handler, { url: '/open-items/api/nope' })
  assert.equal(unknown.statusCode, 404)
  assert.equal(unknown.json().error.code, 'not_found')

  const wrongMethod = await invoke(handler, { method: 'POST', url: '/open-items/api/state', body: {} })
  assert.equal(wrongMethod.statusCode, 405)
  assert.equal(wrongMethod.headers.allow, 'GET')

  const malformed = await invoke(handler, {
    method: 'POST', url: '/open-items/api/in-progress', body: '{broken',
  })
  assert.equal(malformed.statusCode, 400)
  assert.equal(malformed.json().error.code, 'invalid_request')

  const missingBoolean = await invoke(handler, {
    method: 'POST', url: '/open-items/api/in-progress', body: { sessionId: 's1' },
  })
  assert.equal(missingBoolean.statusCode, 400)
  assert.equal(missingBoolean.json().error.code, 'invalid_in_progress')

  const tooLarge = await invoke(handler, {
    method: 'POST', url: '/open-items/api/in-progress', body: 'x'.repeat(17_000),
  })
  assert.equal(tooLarge.statusCode, 413)
  assert.equal(tooLarge.json().error.code, 'payload_too_large')
})

test('UI state carries automatic next-step suggestions and their separate revision', async (t) => {
  const { service } = await fixture(t)
  await service.open('s1', { summary: '手动事项' })
  const handler = createOpenItemsApi(service, {
    logger: { error() {} },
    suggestions: () => ({
      suggestions: { s9: { title: '下一步', summary: '等你确认合同编号' } },
      revision: 4,
    }),
  })
  const res = await invoke(handler, { url: '/open-items/api/state' })
  assert.equal(res.statusCode, 200)
  assert.equal(res.json().suggestionsRevision, 4)
  assert.deepEqual(res.json().suggestions.s9, { title: '下一步', summary: '等你确认合同编号' })
  assert.equal(res.json().sessions.s1.openItems[0].summary, '手动事项')
})

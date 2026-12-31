import assert from 'node:assert/strict'
import test from 'node:test'
import { createOpenItemsApi } from '../lib/http.js'
import { OpenItemsService } from '../lib/service.js'
import { OpenItemsStore } from '../lib/store.js'
import { createOpenItemsTool } from '../lib/tool.js'
import { clock, invoke, tempStateFile } from './helpers.mjs'

test('agent tool, UI API, and a fresh Host instance share one durable state', async (t) => {
  const file = await tempStateFile(t)
  const now = clock(3000)
  let next = 0
  const makeService = (bootId) => new OpenItemsService({
    store: new OpenItemsStore({ file, now }),
    now,
    newId: () => `item-${++next}`,
    bootId,
  })

  const first = makeService('boot-a')
  const handler = createOpenItemsApi(first, { logger: { error() {} } })
  const tool = createOpenItemsTool(first)
  const exec = { agent: { session: { id: 's1' } } }

  await tool.execute({ action: 'open', summary: '等外部审批结果', kind: 'waiting' }, exec)
  await tool.execute({ action: 'open', summary: '决定是否采用方案 B', kind: 'decision' }, exec)
  const read = await invoke(handler, { url: '/open-items/api/state' })
  assert.equal(read.statusCode, 200)
  assert.deepEqual(read.json().sessions.s1.openItems.map((item) => item.summary), [
    '决定是否采用方案 B',
    '等外部审批结果',
  ])

  const closed = await invoke(handler, {
    method: 'POST',
    url: '/open-items/api/items/close',
    body: { sessionId: 's1', id: read.json().sessions.s1.openItems[0].id, resolution: 'cancelled' },
  })
  assert.equal(closed.statusCode, 200)
  assert.deepEqual(closed.json().sessions.s1.openItems.map((item) => item.summary), ['等外部审批结果'])

  const lit = await invoke(handler, {
    method: 'POST',
    url: '/open-items/api/in-progress',
    body: { sessionId: 's2', inProgress: true },
  })
  assert.equal(lit.statusCode, 200)
  assert.equal(lit.json().sessions.s2.inProgress, true)

  // A fresh service over the same file represents a Host restart.
  const restarted = makeService('boot-b')
  const afterRestart = await restarted.getUiState()
  assert.equal(afterRestart.bootId, 'boot-b')
  assert.equal(afterRestart.revision, closed.json().revision + 1)
  assert.deepEqual(afterRestart.sessions.s1.openItems.map((item) => item.summary), ['等外部审批结果'])
  assert.equal(afterRestart.sessions.s1.inProgress, false)
  assert.equal(afterRestart.sessions.s2.inProgress, true)

  // Closing the last item through the tool removes an otherwise empty conversation row.
  const restartedTool = createOpenItemsTool(restarted)
  const remaining = await restarted.list('s1')
  await restartedTool.execute({ action: 'complete', id: remaining.items[0].id }, exec)
  assert.equal((await restarted.getUiState()).sessions.s1, undefined)
})

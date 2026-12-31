import assert from 'node:assert/strict'
import test from 'node:test'
import { OPEN_ITEMS_GUIDANCE, createOpenItemsTool, runOpenItemsAction } from '../lib/tool.js'
import { OpenItemsService } from '../lib/service.js'
import { OpenItemsStore } from '../lib/store.js'
import { clock, tempStateFile } from './helpers.mjs'

async function fixture(t) {
  const file = await tempStateFile(t)
  let id = 0
  const now = clock(900)
  const service = new OpenItemsService({
    store: new OpenItemsStore({ file, now }),
    now,
    newId: () => `item-${++id}`,
    bootId: 'boot-a',
  })
  const tool = createOpenItemsTool(service)
  const exec = { agent: { session: { id: 's1' } } }
  return { service, tool, exec }
}

test('the agent tool opens, lists, updates, and completes items in the current session', async (t) => {
  const { service, tool, exec } = await fixture(t)
  const opened = await tool.execute({ action: 'open', summary: '等审批', kind: 'waiting' }, exec)
  assert.equal(opened.ok, true)
  assert.equal(opened.created, true)
  assert.equal(opened.item.id, 'item-1')

  const second = await tool.execute({ action: 'open', summary: '决定方案', kind: 'decision' }, exec)
  assert.equal(second.total, 2)

  const list = await tool.execute({ action: 'list' }, exec)
  assert.deepEqual(list.items.map((item) => item.summary), ['决定方案', '等审批'])

  const updated = await tool.execute({ action: 'update', id: 'item-1', summary: '审批通过后回来告知' }, exec)
  assert.equal(updated.item.summary, '审批通过后回来告知')
  assert.equal(updated.item.kind, 'waiting')
  assert.equal(updated.items[0].id, 'item-1')

  const completed = await tool.execute({ action: 'complete', id: 'item-1' }, exec)
  assert.deepEqual(completed.closed, { id: 'item-1', resolution: 'completed' })
  assert.deepEqual(completed.items.map((item) => item.id), ['item-2'])

  const ui = await service.getUiState()
  assert.deepEqual(ui.sessions.s1.openItems.map((item) => item.id), ['item-2'])
  assert.equal(ui.sessions.s1.inProgress, false)
})

test('the agent tool requires a real active session and rejects unknown actions', async (t) => {
  const { tool, service } = await fixture(t)
  await assert.rejects(() => tool.execute({ action: 'list' }, {}), (error) => {
    assert.equal(error.code, 'no_active_session')
    return true
  })
  await assert.rejects(() => runOpenItemsAction(service, 's1', { action: 'in-progress' }), (error) => {
    assert.equal(error.code, 'invalid_action')
    return true
  })
  await assert.rejects(() => runOpenItemsAction(service, 's1', { action: 'open', summary: '' }), /summary must contain/)
})

test('agent paths cannot set the user-only in-progress flag', async (t) => {
  const { tool, exec, service } = await fixture(t)
  await tool.execute({ action: 'open', summary: 'one' }, exec)
  await assert.rejects(() => tool.execute({ action: 'setInProgress', inProgress: true }, exec), (error) => {
    assert.equal(error.code, 'invalid_action')
    return true
  })
  const ui = await service.getUiState()
  assert.equal(ui.sessions.s1.inProgress, false)
})

test('guidance explains when to open and close without duplicating tool docs', () => {
  assert.match(OPEN_ITEMS_GUIDANCE, /external event/)
  assert.match(OPEN_ITEMS_GUIDANCE, /open_items action "open"/)
  assert.match(OPEN_ITEMS_GUIDANCE, /action "complete" or "cancel"/)
  assert.match(OPEN_ITEMS_GUIDANCE, /pending tool approvals/)
})

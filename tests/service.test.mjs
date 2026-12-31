import assert from 'node:assert/strict'
import test from 'node:test'
import { MAX_OPEN_ITEMS } from '../lib/model.js'
import { OpenItemsService } from '../lib/service.js'
import { OpenItemsStore } from '../lib/store.js'
import { clock, tempStateFile } from './helpers.mjs'

async function fixture(t, overrides = {}) {
  const file = await tempStateFile(t)
  let id = 0
  const now = clock(1000)
  const make = () => {
    const store = new OpenItemsStore({ file, now })
    return new OpenItemsService({
      store,
      now,
      newId: () => `item-${++id}`,
      bootId: overrides.bootId || 'boot-a',
    })
  }
  return { file, make, service: make() }
}

test('open/list/update return one item and deterministic latest order', async (t) => {
  const { service } = await fixture(t)
  const first = await service.open('s1', { summary: '等法务审批结果', kind: 'waiting' })
  assert.equal(first.created, true)
  assert.equal(first.item.id, 'item-1')
  assert.equal(first.item.kind, 'waiting')
  assert.equal(first.items.length, 1)

  const second = await service.open('s1', { summary: '决定是否采用方案 B', kind: 'decision' })
  assert.equal(second.created, true)
  assert.deepEqual(second.items.map((item) => item.id), ['item-2', 'item-1'])
  await service.update('s1', { id: 'item-1', summary: '法务审批通过后回来告知' })
  const after = await service.list('s1')
  assert.deepEqual(after.items.map((item) => item.id), ['item-1', 'item-2'])
  assert.equal(after.items[0].summary, '法务审批通过后回来告知')
  assert.equal(after.items[0].kind, 'waiting')
})

test('re-opening the same summary updates instead of duplicating', async (t) => {
  const { service } = await fixture(t)
  await service.open('s1', { summary: '决定方案', kind: 'decision' })
  const again = await service.open('s1', { summary: '  决定方案  ', kind: 'action' })
  assert.equal(again.created, false)
  assert.equal(again.items.length, 1)
  assert.equal(again.item.kind, 'action')
})

test('close requires an explicit resolution and removes only that item', async (t) => {
  const { service } = await fixture(t)
  await service.open('s1', { summary: 'one' })
  await service.open('s1', { summary: 'two' })
  const cancelled = await service.close('s1', { id: 'item-1', resolution: 'cancelled' })
  assert.deepEqual(cancelled.closed, { id: 'item-1', resolution: 'cancelled' })
  assert.deepEqual(cancelled.items.map((item) => item.id), ['item-2'])
  await assert.rejects(() => service.close('s1', { id: 'item-1', resolution: 'completed' }), (error) => {
    assert.equal(error.code, 'open_item_not_found')
    assert.equal(error.status, 404)
    return true
  })
  await assert.rejects(() => service.close('s1', { id: 'item-2', resolution: 'done' }), /resolution must be/)
  assert.equal((await service.list('s1')).items.length, 1)
})

test('in-progress is independent from open items and requires booleans', async (t) => {
  const { service } = await fixture(t)
  await service.open('s1', { summary: 'one' })
  const lit = await service.setInProgress('s1', true)
  assert.equal(lit.inProgress, true)
  assert.equal(lit.items.length, 1)

  await service.close('s1', { id: 'item-1', resolution: 'completed' })
  assert.equal((await service.getUiState()).sessions.s1.inProgress, true)
  assert.deepEqual((await service.getUiState()).sessions.s1.openItems, [])

  const unlit = await service.setInProgress('s1', false)
  assert.equal(unlit.inProgress, false)
  assert.equal((await service.getUiState()).sessions.s1, undefined)
  await assert.rejects(() => service.setInProgress('s1', 'yes'), /inProgress must be a boolean/)

  await service.setInProgress('s2', true)
  const closed = await service.close('s2', { id: 'missing', resolution: 'completed' }).catch((error) => error)
  assert.equal(closed.code, 'open_item_not_found')
  assert.equal((await service.getUiState()).sessions.s2.inProgress, true)
})

test('validation bounds summaries and item counts', async (t) => {
  const { service } = await fixture(t)
  await assert.rejects(() => service.open('s1', { summary: '   ' }), /summary must contain/)
  await assert.rejects(() => service.open('s1', { summary: 'x'.repeat(141) }), /summary must contain/)
  await assert.rejects(() => service.open('s1', { summary: 'ok', kind: 'later' }), /kind must be/)
  await assert.rejects(() => service.update('s1', { id: 'missing', summary: 'x' }), /Open item not found/)
  await assert.rejects(() => service.update('s1', { id: 'missing' }), /Provide summary or kind/)
  await assert.rejects(() => service.close('s1', { id: 'x', resolution: 'nope' }), /resolution must be/)

  for (let index = 0; index < MAX_OPEN_ITEMS; index += 1) {
    await service.open('full', { summary: `item ${index}` })
  }
  await assert.rejects(() => service.open('full', { summary: 'one too many' }), (error) => {
    assert.equal(error.code, 'too_many_items')
    return true
  })
})

test('state survives restart and archived-equivalent data remains until closed', async (t) => {
  const { make } = await fixture(t)
  const first = make()
  await first.open('s1', { summary: '等待外部结果', kind: 'waiting' })
  await first.setInProgress('s1', true)
  const firstRevision = (await first.getUiState()).revision

  const second = make()
  const ui = await second.getUiState()
  assert.equal(ui.revision, firstRevision)
  assert.equal(ui.sessions.s1.openItems[0].summary, '等待外部结果')
  assert.equal(ui.sessions.s1.inProgress, true)

  const next = await second.open('s1', { summary: '新的一步' })
  assert.equal(next.items.length, 2)
  assert.equal((await second.getUiState()).sessions.s1.inProgress, true)
})

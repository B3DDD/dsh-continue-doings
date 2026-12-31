import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const client = await readFile(path.join(root, 'client.js'), 'utf8')
const pkg = JSON.parse(await readFile(path.join(root, 'package.json'), 'utf8'))

test('Client module registers under the package id with the baseline locale and no Harness Client imports', () => {
  assert.match(client, new RegExp(`id: '${pkg.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}'`))
  assert.match(client, /window\.__ModuleLoader__\.load\(/)
  assert.doesNotMatch(client, /require\(['"]@deepseek-ai\/|from ['"]@deepseek-ai\/|import .*@deepseek-ai\//)
  assert.match(client, /inject: \['slots', 'locale'\]/)
  assert.match(client, /ctx\.locale\.register\(NS, DICTIONARIES\)/)
  assert.match(client, /\bzh: \{/)
  assert.match(client, /\ben: \{/)
})

test('required slots are registered with the agreed ids and orders', () => {
  const expected = [
    ['sidebar.session.row.leading', 'open-items-mark', 20],
    ['sidebar.session.row.hover', 'open-items-hover', 20],
    ['sidebar.workspaces.session.row.action', 'open-items-toggle', 150],
    ['sidebar.session.row.trailing', 'open-items-active', 20],
    ['sidebar.workspaces.session.menu.item', 'open-items-menu-actions', 540],
    ['sidebar.workspaces.session.menu.item', 'open-items-toggle-menu', 550],
    ['shell.overlay', 'open-items-toast', 70],
  ]
  for (const [name, id, order] of expected) {
    const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const pattern = new RegExp(`name: '${escaped}'[\\s\\S]{0,120}?id: '${id}'[\\s\\S]{0,80}?order: ${order}`)
    assert.match(client, pattern, `expected ${name} / ${id} / ${order}`)
  }
  assert.match(client, /ctx\.slots\.inject\('sidebar\.session\.row\.leading'/)
  assert.match(client, /ctx\.slots\.inject\('sidebar\.workspaces\.session\.row\.action'/)
  assert.match(client, /ctx\.slots\.inject\('sidebar\.session\.row\.trailing'/)
})

test('state polling is visibility-aware, incremental, and cleaned up', () => {
  assert.match(client, /const POLL_MS = 2500/)
  assert.match(client, /document\.visibilityState === 'hidden'/)
  assert.match(client, /document\.addEventListener\('visibilitychange'/)
  assert.match(client, /window\.addEventListener\('focus'/)
  assert.match(client, /removeEventListener\('visibilitychange'/)
  assert.match(client, /removeEventListener\('focus'/)
  assert.match(client, /clearInterval\(pollTimer\)/)
  assert.match(client, /ctx\.effect\(\(\) => \{\s*startPolling\(\)\s*return stopPolling/)
  assert.match(client, /useSyncExternalStore\(subscribe, getSnapshot, getSnapshot\)/)
  assert.match(client, /payload\.revision < snapshot\.revision/)
  assert.match(client, /suggestionsRevision/)
  assert.match(client, /sanitizeSuggestions/)
  assert.match(client, /data-open-items-stack/)
  assert.match(client, /data-open-items-auto/)
})

test('UI uses native hover-card tokens, accessible states, and no literal CSS colors', () => {
  assert.match(client, /--dsw-alias-hovercard-label-primary/)
  assert.match(client, /--dsw-alias-hovercard-label-secondary/)
  assert.match(client, /--dsw-alias-state-business-primary/)
  assert.match(client, /--dsw-alias-state-done-primary/)
  assert.doesNotMatch(client, /--dsw-alias-state-warn-primary/)
  assert.doesNotMatch(client, /--dsw-alias-brand-primary\b/)
  assert.match(client, /aria-pressed/)
  assert.match(client, /aria-label/)
  assert.match(client, /role: 'img'/)
  assert.match(client, /prefers-reduced-motion: reduce/)
  assert.doesNotMatch(client, /--dsw-alias-interactive-bg-hover|#[0-9a-fA-F]{3,8}\b/)
  assert.match(client, /oi-leading-mark/)
  assert.match(client, /oi-trailing-mark/)
  assert.match(client, /oi-icon-button/)
  assert.match(client, /data-open-items-mark/)
  assert.match(client, /data-open-items-active/)
  assert.match(client, /data-open-items-toggle/)
  assert.match(client, /data-open-items-hover/)
  assert.match(client, /min-height: 28px/)
  assert.match(client, /\.oi-hover-actions \{ display: flex; align-items: center; gap: 8px; \}/)
  assert.match(client, /OpenItemsMenuActions/)
  assert.match(client, /oi-menu-item/)
  assert.match(client, /oi-hover-stack/)
  assert.match(client, /oi-auto/)
})

test('both UI labels required for safe operation are present in both dictionaries', () => {
  for (const key of [
    "'hover.complete': '完成'", "'hover.cancel': '取消事项'",
    "'hover.complete': 'Done'", "'hover.cancel': 'Cancel item'",
    "'row.mark': '点亮「手动进行中」小灯'", "'row.mark': 'Light the manual In progress lamp'",
    "'menu.complete': '完成待办：{summary}'", "'menu.cancel': '取消待办：{summary}'",
    "'menu.complete': 'Complete item: {summary}'", "'menu.cancel': 'Cancel item: {summary}'",
    "'auto.title': '最新回答的下一步'", "'auto.badge': '自动'",
    "'auto.title': 'Next step from the latest answer'", "'auto.badge': 'Auto'",
  ]) {
    assert.ok(client.includes(key), `missing dictionary entry ${key}`)
  }
})

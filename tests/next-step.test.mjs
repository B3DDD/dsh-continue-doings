import assert from 'node:assert/strict'
import test from 'node:test'
import {
  analyzeSurfaceEvents, extractNextStep, NextStepScanner, NEXT_STEP_WINDOW_MS,
} from '../lib/next-step.js'

const WORKBUDDY_EXAMPLE = [
  '已完成当前资料核对。',
  '',
  '下一步（接 WorkBuddy，需要时我继续）',
  '',
  '1. 用 `@modelcontextprotocol/sdk` 把 `lookup.mjs` 的 4 个函数包成真正的 MCP server——这是上架的硬前提；',
  '2. 补齐官方码表（关区代码 / 海关国别码 / 全量 HS 税则）；',
  '3. 加 API 网关鉴权 + 计量（给 SkillPay 按次计费发数）；',
  '4. 写配套 `SKILL.md`（触发词：HS 编码、归类、口岸、关区、币制、监管方式、报关）。',
  '',
  '要我现在就把第 1 步（真正的 MCP server 壳）也搭出来吗？还是你先看看这批 schema 和数据，把字段/别名/工具粒度对齐了再往下走。',
].join('\n')

test('detects the WorkBuddy-style closing next-step section and keeps its heading and first actions', () => {
  const result = extractNextStep(WORKBUDDY_EXAMPLE)
  assert.ok(result)
  assert.equal(result.title, '下一步（接 WorkBuddy，需要时我继续）')
  assert.match(result.summary, /@modelcontextprotocol\/sdk/)
  assert.match(result.summary, /补齐官方码表/)
  assert.match(result.summary, /共 4 步/)
  assert.doesNotMatch(result.summary, /；；|;;/)
  assert.ok(Array.from(result.summary).length <= 165)
})

test('detects a direct user decision question and English next steps', () => {
  const decision = extractNextStep('对比已经完成。\n\n你希望采用方案 A 还是方案 B？')
  assert.ok(decision)
  assert.match(decision.summary, /你希望采用方案 A 还是方案 B/)

  const english = extractNextStep([
    'The draft is ready.',
    '',
    'Next steps:',
    '',
    '- Confirm the budget',
    '- Send the signed form',
    '',
    'Would you like me to continue?',
  ].join('\n'))
  assert.ok(english)
  assert.equal(english.title, 'Next steps:')
  assert.match(english.summary, /Confirm the budget/)
  assert.match(english.summary, /Send the signed form/)
})

test('completed, no-further-action, and courtesy-only answers are excluded', () => {
  for (const text of [
    '已完成最终验证。\n\n全部完成，无需进一步操作。',
    '已修复并提交，不需要你再操作。',
    '搞定啦，没有下一步了。',
    'All done. No further action is needed.',
    'I have finished the report. Let me know if you need anything else.',
    '如果需要，我可以继续优化。随时告诉我。',
    '证据已经归档，目前没有需要你确认的事情。',
    '答案就是 42。',
  ]) {
    assert.equal(extractNextStep(text), null, `expected no suggestion for: ${text}`)
  }
})

test('a pending user message suppresses the old assistant suggestion', () => {
  const base = [
    { type: 'user/message', time: 100, data: { content: 'hi' } },
    { type: 'assistant/message', time: 200, data: { message: { content: [{ type: 'text', text: '下一步：等你确认。' }] } } },
  ]
  let analysis = analyzeSurfaceEvents(base, 1)
  assert.equal(analysis.updatedAt, 200)
  assert.match(analysis.lastAssistantText, /等你确认/)
  analysis = analyzeSurfaceEvents([
    ...base,
    { type: 'user/message', time: 300, data: { content: '继续' } },
  ], 1)
  assert.equal(analysis.updatedAt, 300)
  assert.equal(analysis.lastAssistantText, null)
})

test('a pending user message with the next assistant reply becomes eligible again', () => {
  const analysis = analyzeSurfaceEvents([
    { type: 'user/message', time: 100, data: { content: 'hi' } },
    { type: 'assistant/message', time: 200, data: { message: { content: [{ type: 'text', text: '下一步：等你确认。' }] } } },
    { type: 'user/message', time: 300, data: { content: '继续' } },
    { type: 'assistant/message', time: 400, data: { message: { content: [{ type: 'text', text: '已完成，无需进一步操作。' }] } } },
  ], 0)
  assert.equal(analysis.updatedAt, 400)
  assert.equal(extractNextStep(analysis.lastAssistantText), null)
})

function surfaceFor(assistantText, time) {
  return {
    events: [
      { type: 'user/message', time: time - 10, data: { content: 'go' } },
      { type: 'assistant/message', time, data: { message: { content: [{ type: 'text', text: assistantText }] } } },
    ],
  }
}

test('scanner only surfaces recent top-level actionable answers and caches unchanged sessions', async () => {
  const now = 1_800_000_000_000
  const fixtures = {
    recentActionable: { assistant: '下一步：等你确认预算。', time: now - 60_000, origin: undefined, live: false, revision: 'r1' },
    recentDone: { assistant: '全部完成，无需进一步操作。', time: now - 30_000, origin: undefined, live: false, revision: 'd1' },
    oldActionable: { assistant: '下一步：等你确认。', time: now - NEXT_STEP_WINDOW_MS - 10_000, origin: undefined, live: false, revision: 'o1' },
    subagent: { assistant: '下一步：等你确认。', time: now - 10_000, origin: 'subagent', live: false, revision: 's1' },
    pendingUser: {
      events: [
        { type: 'user/message', time: now - 20_000, data: { content: '开始' } },
        { type: 'assistant/message', time: now - 15_000, data: { message: { content: [{ type: 'text', text: '下一步：等你确认。' }] } } },
        { type: 'user/message', time: now - 5_000, data: { content: '继续' } },
      ],
      origin: undefined, live: false, revision: 'u1',
    },
  }
  const reads = new Map()
  let listCalls = 0
  const query = {
    async listSessions() {
      listCalls += 1
      return Object.entries(fixtures).map(([id, fixture]) => ({
        header: { id, origin: fixture.origin, createdAt: 1, cwd: '/tmp' },
        live: fixture.live,
        persisted: true,
        formatStatus: 'current',
      }))
    },
    async readSurface(id) {
      reads.set(id, (reads.get(id) || 0) + 1)
      const fixture = fixtures[id]
      if (fixture.events) return { events: fixture.events }
      return surfaceFor(fixture.assistant, fixture.time)
    },
    async observeSession() { throw new Error('readSurface should be enough') },
  }
  const persistence = {
    async list() {
      return Object.entries(fixtures).map(([id, fixture]) => ({
        header: { id },
        revision: fixture.revision,
        eventCount: 2,
      }))
    },
  }
  const scanner = new NextStepScanner({ sessionQuery: query, sessionPersistence: persistence, now: () => now })
  await scanner.scan()
  let snap = scanner.snapshot()
  assert.deepEqual(Object.keys(snap.suggestions), ['recentActionable'])
  assert.match(snap.suggestions.recentActionable.summary, /等你确认预算/)
  assert.equal(snap.revision, 1)
  assert.equal(scanner.lastError, null)
  const readsAfterFirst = JSON.stringify([...reads.entries()].sort())
  assert.equal(listCalls, 1)

  // Unchanged persisted sessions are served from cache; no snapshot change.
  await scanner.scan()
  assert.equal(JSON.stringify([...reads.entries()].sort()), readsAfterFirst)
  assert.equal(scanner.snapshot().revision, 1)

  // A changed completion answer becomes a new suggestion, bumping only the auto revision.
  fixtures.recentDone.assistant = '下一步：等你确认合同编号。'
  fixtures.recentDone.revision = 'd2'
  await scanner.scan()
  snap = scanner.snapshot()
  assert.deepEqual(Object.keys(snap.suggestions), ['recentActionable', 'recentDone'])
  assert.equal(snap.revision, 2)
  assert.equal(reads.get('recentDone'), 2)
  assert.equal(reads.get('recentActionable'), 1)

  // A session that falls out of the seven-day window disappears.
  fixtures.recentActionable.time = now - NEXT_STEP_WINDOW_MS - 1
  fixtures.recentActionable.revision = 'r2'
  await scanner.scan()
  assert.deepEqual(Object.keys(scanner.snapshot().suggestions), ['recentDone'])
  assert.equal(scanner.snapshot().revision, 3)
})

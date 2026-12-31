import { createOpenItemsApi, API_PREFIX } from './lib/http.js'
import { OpenItemsService } from './lib/service.js'
import { OpenItemsStore } from './lib/store.js'
import { OPEN_ITEMS_GUIDANCE, createOpenItemsTool } from './lib/tool.js'
import { NextStepScanner } from './lib/next-step.js'

export const name = 'open-items'
export const inject = ['tools', 'systemPrompt', 'sessionQuery']

/**
 * Host half of Continue-doings.
 * @param {any} ctx
 * @param {{stateFile?: string}} [config]
 */
export function apply(ctx, config = {}) {
  const store = new OpenItemsStore({ file: config?.stateFile || undefined })
  const service = new OpenItemsService({ store })
  const scanner = new NextStepScanner({
    sessionQuery: ctx.sessionQuery,
    sessionPersistence: ctx.get('sessionPersistence'),
    logger: ctx.logger,
  })
  service.init().catch((error) => {
    try { ctx.logger?.warn?.('[open-items] state load failed:', error) } catch { /* logging is best effort */ }
  })
  ctx.effect(() => {
    scanner.start()
    return () => scanner.stop()
  }, 'open-items: automatic next-step scanner')

  ctx.effect(() => {
    const disposeSection = ctx.systemPrompt.section({
      name: 'tool:open_items',
      order: 3300,
      text: OPEN_ITEMS_GUIDANCE,
      retirement: 'The Continue-doings tool is no longer available. Its guidance no longer applies.',
    })
    const disposeTool = ctx.tools.register(createOpenItemsTool(service))
    return () => {
      try { disposeTool?.() } catch { /* already disposed */ }
      try { disposeSection?.() } catch { /* already disposed */ }
    }
  }, 'open-items: agent tool and guidance')

  ctx.inject(['webServer'], (webCtx) => {
    webCtx.effect(
      () => webCtx.webServer.register({
        kind: 'prefix',
        path: API_PREFIX,
        handler: createOpenItemsApi(service, {
          logger: ctx.logger,
          suggestions: () => scanner.snapshot(),
        }),
      }),
      'open-items: same-origin JSON API',
    )
  })
}

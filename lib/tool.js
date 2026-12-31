import { OpenItemsError, isRecord } from './model.js'

export const TOOL_NAME = 'open_items'

export const OPEN_ITEMS_GUIDANCE = [
  'Continue-doings is available for this conversation.',
  'When a turn stops because the user must decide, act, or return after an external event (for example, waiting for someone else\'s approval), record the user\'s next step with open_items action "open" before ending the turn.',
  'Use a short summary of what the user must do and kind decision, action, or waiting.',
  'When the user confirms that a step is complete or no longer needed, close the matching item with open_items action "complete" or "cancel". Use action "list" to read ids and action "update" to revise them.',
  'Do not create items for ordinary progress updates, pending tool approvals, or routine conversational follow-up offers that are not real user-blocking steps.',
].join(' ')

const PARAMETERS = {
  type: 'object',
  additionalProperties: false,
  required: ['action'],
  properties: {
    action: {
      type: 'string',
      enum: ['list', 'open', 'update', 'complete', 'cancel'],
      description: 'list shows current items; open registers a user-blocking step; update edits its summary/kind; complete or cancel closes it.',
    },
    id: {
      type: 'string',
      description: 'Item id returned by open or list. Required for update, complete, and cancel.',
    },
    summary: {
      type: 'string',
      description: 'For open (required) or update: one concise sentence saying what the user must decide or do. 1-140 characters.',
    },
    kind: {
      type: 'string',
      enum: ['decision', 'action', 'waiting'],
      description: 'For open (defaults to action) or update: decision, action, or waiting for an external result.',
    },
  },
}

/** Perform one tool action for an explicit conversation; used by the tool and tests. */
export async function runOpenItemsAction(service, sessionId, args = {}) {
  if (!isRecord(args)) throw new OpenItemsError(400, 'invalid_request', 'Arguments must be an object.')
  switch (args.action) {
    case 'list': {
      const result = await service.list(sessionId)
      return { ok: true, action: 'list', items: result.items, total: result.items.length }
    }
    case 'open': {
      const result = await service.open(sessionId, { summary: args.summary, kind: args.kind })
      return {
        ok: true,
        action: 'open',
        created: result.created,
        item: result.item,
        items: result.items,
        total: result.items.length,
      }
    }
    case 'update': {
      const result = await service.update(sessionId, {
        id: args.id,
        ...(args.summary === undefined ? {} : { summary: args.summary }),
        ...(args.kind === undefined ? {} : { kind: args.kind }),
      })
      return { ok: true, action: 'update', item: result.item, items: result.items, total: result.items.length }
    }
    case 'complete':
    case 'cancel': {
      const resolution = args.action === 'complete' ? 'completed' : 'cancelled'
      const result = await service.close(sessionId, { id: args.id, resolution })
      return {
        ok: true,
        action: args.action,
        closed: result.closed,
        items: result.items,
        total: result.items.length,
      }
    }
    default:
      throw new OpenItemsError(400, 'invalid_action', 'action must be list, open, update, complete, or cancel.')
  }
}

/** Build the raw ToolDefinition registered through ctx.tools.register(). */
export function createOpenItemsTool(service) {
  return {
    name: TOOL_NAME,
    description: 'Manage Continue-doings for the current conversation: pending user decisions or actions that keep the conversation open. Use action=open when the user must decide, act, or return after an external event; list/update/complete/cancel manage existing items by id. Do not use for unread state or pending tool approvals.',
    parameters: PARAMETERS,
    output: {
      schema: { type: 'object' },
      render: (_args, value) => [{ type: 'text', text: JSON.stringify(value) }],
    },
    presentCall: (args = {}) => ({
      card: 'generic',
      title: `Continue-doings: ${String(args.action || 'manage')}`,
      kind: 'other',
      rawInput: args,
    }),
    async execute(args = {}, exec = {}) {
      const sessionId = exec?.agent?.session?.id ?? exec?.agent?.id
      if (typeof sessionId !== 'string' || sessionId.length === 0) {
        throw new OpenItemsError(400, 'no_active_session', 'open_items requires an active conversation.')
      }
      return runOpenItemsAction(service, sessionId, args)
    },
  }
}

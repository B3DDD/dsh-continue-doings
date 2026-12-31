import { OpenItemsError, isRecord } from './model.js'

export const API_PREFIX = '/open-items/api'
const MAX_BODY_BYTES = 16_384

class HttpError extends Error {
  constructor(status, code, message) {
    super(message)
    this.status = status
    this.code = code
  }
}

function sendJson(res, status, body) {
  const text = JSON.stringify(body)
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'x-content-type-options': 'nosniff',
    'content-length': String(Buffer.byteLength(text)),
  })
  res.end(text)
}

function sendError(res, status, code, message) {
  sendJson(res, status, { ok: false, error: { code, message } })
}

function methodNotAllowed(res, allowed) {
  res.setHeader('allow', allowed.join(', '))
  sendError(res, 405, 'method_not_allowed', `Only ${allowed.join(', ')} is allowed.`)
}

function readJson(req, maxBytes = MAX_BODY_BYTES) {
  return new Promise((resolve, reject) => {
    let size = 0
    const chunks = []
    let settled = false
    const fail = (error) => {
      if (settled) return
      settled = true
      reject(error)
    }
    req.on('data', (chunk) => {
      if (settled) return
      const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)
      size += buffer.length
      if (size > maxBytes) {
        fail(new HttpError(413, 'payload_too_large', 'Request body is too large.'))
        return
      }
      chunks.push(buffer)
    })
    req.on('end', () => {
      if (settled) return
      settled = true
      const text = Buffer.concat(chunks).toString('utf8').trim()
      if (text === '') {
        resolve({})
        return
      }
      try {
        const parsed = JSON.parse(text)
        if (!isRecord(parsed)) {
          reject(new HttpError(400, 'invalid_request', 'Request JSON must be an object.'))
          return
        }
        resolve(parsed)
      } catch {
        reject(new HttpError(400, 'invalid_request', 'Request JSON could not be parsed.'))
      }
    })
    req.on('error', () => fail(new HttpError(400, 'invalid_request', 'Request body could not be read.')))
  })
}

/**
 * Same-origin JSON API for the Client half. Authentication remains owned by
 * DSH's Web server; this handler adds no anonymous access route.
 */
export function createOpenItemsApi(service, options = {}) {
  const logger = options.logger || console
  const suggestions = options.suggestions
  async function readUiState() {
    const ui = await service.getUiState()
    let auto = {}
    try {
      if (typeof suggestions === 'function') auto = suggestions() || {}
    } catch { /* suggestions are optional derived state */ }
    return {
      ok: true,
      ...ui,
      suggestions: auto?.suggestions && typeof auto.suggestions === 'object' && !Array.isArray(auto.suggestions)
        ? auto.suggestions : {},
      suggestionsRevision: Number.isFinite(auto?.revision) ? auto.revision : 0,
    }
  }
  return async function handler(req, res) {
    try {
      const url = new URL(req.url || '/', 'http://localhost')
      const pathname = url.pathname.replace(/\/+$/, '') || '/'
      if (!pathname.startsWith(API_PREFIX)) {
        return sendError(res, 404, 'not_found', 'API route not found.')
      }
      const sub = pathname.slice(API_PREFIX.length) || '/'
      const method = String(req.method || 'GET').toUpperCase()

      if (sub === '/state') {
        if (method !== 'GET') return methodNotAllowed(res, ['GET'])
        return sendJson(res, 200, await readUiState())
      }

      if (sub === '/in-progress') {
        if (method !== 'POST') return methodNotAllowed(res, ['POST'])
        const body = await readJson(req)
        await service.setInProgress(body.sessionId, body.inProgress)
        return sendJson(res, 200, await readUiState())
      }

      if (sub === '/items/close') {
        if (method !== 'POST') return methodNotAllowed(res, ['POST'])
        const body = await readJson(req)
        await service.close(body.sessionId, { id: body.id, resolution: body.resolution })
        return sendJson(res, 200, await readUiState())
      }

      return sendError(res, 404, 'not_found', 'API route not found.')
    } catch (error) {
      if (error instanceof HttpError) return sendError(res, error.status, error.code, error.message)
      if (error instanceof OpenItemsError) return sendError(res, error.status, error.code, error.message)
      try { logger.error?.('[open-items] API error:', error) } catch { /* logging is best effort */ }
      return sendError(res, 500, 'internal_error', 'Continue-doings could not complete that operation.')
    }
  }
}

export const __test__ = { HttpError, readJson, sendJson }

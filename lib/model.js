export const ITEM_KINDS = Object.freeze(['decision', 'action', 'waiting'])
export const RESOLUTIONS = Object.freeze(['completed', 'cancelled'])
export const MAX_SUMMARY_LENGTH = 140
export const MAX_OPEN_ITEMS = 50
export const MAX_SESSION_ID_LENGTH = 200

/** Error carrying an HTTP status and a stable machine-readable code. */
export class OpenItemsError extends Error {
  constructor(status, code, message) {
    super(message)
    this.name = 'OpenItemsError'
    this.status = status
    this.code = code
  }
}

/** True for a non-null, non-array object. */
export function isRecord(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

/** Validate and normalize a conversation id without changing its value. */
export function normalizeSessionId(value) {
  if (typeof value !== 'string') {
    throw new OpenItemsError(400, 'invalid_session', 'sessionId must be a string.')
  }
  if (value.length === 0 || value.length > MAX_SESSION_ID_LENGTH || value.trim() !== value) {
    throw new OpenItemsError(400, 'invalid_session', 'sessionId is not valid.')
  }
  return value
}

/** Validate and normalize the user-facing next-action sentence. */
export function normalizeSummary(value) {
  if (typeof value !== 'string') {
    throw new OpenItemsError(400, 'invalid_summary', 'summary must be a string.')
  }
  const normalized = value.replace(/\s+/g, ' ').trim()
  if (normalized.length === 0 || normalized.length > MAX_SUMMARY_LENGTH) {
    throw new OpenItemsError(400, 'invalid_summary', `summary must contain 1-${MAX_SUMMARY_LENGTH} characters.`)
  }
  return normalized
}

/** Validate a kind, optionally falling back when the value is omitted. */
export function normalizeKind(value, fallback) {
  if (value === undefined || value === null || value === '') {
    if (fallback !== undefined) return fallback
    throw new OpenItemsError(400, 'invalid_kind', 'kind must be decision, action, or waiting.')
  }
  if (!ITEM_KINDS.includes(value)) {
    throw new OpenItemsError(400, 'invalid_kind', 'kind must be decision, action, or waiting.')
  }
  return value
}

/** Validate an item identifier for update/close operations. */
export function normalizeItemId(value) {
  if (typeof value !== 'string' || value.length === 0 || value.length > 100) {
    throw new OpenItemsError(400, 'invalid_item_id', 'id is required.')
  }
  return value
}

/** Validate an explicit completion/cancellation choice. */
export function normalizeResolution(value) {
  if (!RESOLUTIONS.includes(value)) {
    throw new OpenItemsError(400, 'invalid_resolution', 'resolution must be completed or cancelled.')
  }
  return value
}

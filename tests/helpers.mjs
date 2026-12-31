import { mkdtemp, rm } from 'node:fs/promises'
import { Readable } from 'node:stream'
import os from 'node:os'
import path from 'node:path'

export async function tempStateFile(t) {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'open-items-test-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  return path.join(dir, 'state.v1.json')
}

export function clock(start = 1000) {
  let value = start
  return () => ++value
}

class MockRequest extends Readable {
  constructor(body) {
    super()
    this.body = body
    this.sent = false
  }

  _read() {
    if (this.sent) return
    this.sent = true
    if (this.body !== undefined) this.push(Buffer.from(typeof this.body === 'string' ? this.body : JSON.stringify(this.body)))
    this.push(null)
  }
}

class MockResponse {
  constructor() {
    this.statusCode = 0
    this.headers = {}
    this.chunks = []
    this.done = new Promise((resolve) => { this._resolve = resolve })
  }

  writeHead(status, headers = {}) {
    this.statusCode = status
    for (const [key, value] of Object.entries(headers)) this.headers[key.toLowerCase()] = value
    return this
  }

  setHeader(key, value) {
    this.headers[key.toLowerCase()] = value
  }

  end(chunk) {
    if (chunk !== undefined) this.chunks.push(Buffer.from(chunk))
    this._resolve()
  }

  text() {
    return Buffer.concat(this.chunks).toString('utf8')
  }

  json() {
    return JSON.parse(this.text())
  }
}

export async function invoke(handler, { method = 'GET', url = '/', body, headers = {} } = {}) {
  const req = new MockRequest(body)
  req.method = method
  req.url = url
  req.headers = headers
  const res = new MockResponse()
  await handler(req, res)
  await res.done
  return res
}

import assert from 'node:assert/strict'
import { readFile, stat } from 'node:fs/promises'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const read = (relative) => readFile(path.join(root, relative), 'utf8')
const json = async (relative) => JSON.parse(await read(relative))

test('package manifest exports the Host, Client, locale, icon, and bundle patch', async () => {
  const pkg = await json('package.json')
  assert.equal(pkg.name, 'dsh-continue-doings')
  assert.equal(pkg.type, 'module')
  assert.equal(pkg.exports['.'], './index.js')
  assert.equal(pkg.exports['./client'], './client.js')
  assert.equal(pkg.exports['./icon'], './icon.svg')
  assert.equal(pkg.exports['./locale/*.json'], './locale/*.json')
  assert.equal(pkg.dsh.bundle.patch, './cordis.patch.yml')
  assert.equal(pkg.dsh.client.platform, 'web')
  assert.equal(pkg.dsh.client.immediately, true)
  assert.ok(pkg.dsh.client.inject.includes('@deepseek-ai/dsh-client-ui-workspace'))
  for (const required of ['index.js', 'lib', 'client.js', 'cordis.patch.yml', 'locale/*.json', 'docs', 'icon.svg', 'README.md']) {
    assert.ok(pkg.files.includes(required), `files should include ${required}`)
  }
  assert.match(await read('cordis.patch.yml'), /id: open-items[\s\S]*name: dsh-continue-doings/)
  assert.match(await read('index.js'), /export function apply\(ctx, config = \{\}\)/)
  assert.match(await read('index.js'), /export const inject = \['tools', 'systemPrompt', 'sessionQuery'\]/)
})

test('locale metadata carries the product promise and attention/memory benefit', async () => {
  const en = await json('locale/en.json')
  const zh = await json('locale/zh.json')
  assert.equal(en.meta.title, 'Continue-doings')
  assert.equal(zh.meta.title, 'Continue-doings')
  assert.match(en.meta.description, /attention bandwidth/i)
  assert.match(en.meta.description, /memory/i)
  assert.match(en.meta.description, /not uploaded|not.*network|locally/i)
  assert.match(en.meta.description, /unread or approval/i)
  assert.match(zh.meta.description, /注意力带宽/)
  assert.match(zh.meta.description, /记忆/)
  assert.match(zh.meta.description, /不上传/)
  assert.match(zh.meta.description, /不替代未读或审批/)
  assert.match(await read('README.md'), /注意力带宽/)
  assert.match(await read('README.md'), /记忆/)
})

test('detail documents contain exactly one local image and both images exist', async () => {
  for (const [localeFile, detail] of [['locale/en.json', 'docs/DETAIL.md'], ['locale/zh.json', 'docs/DETAIL.zh.md']]) {
    const meta = await json(localeFile)
    assert.equal(meta.meta.detail, detail)
    const text = (await read(detail)).trim().split(/\r?\n/)
    assert.equal(text.length, 1)
    const match = text[0].match(/^!\[([^\]]+)\]\(([^)]+)\)$/)
    assert.ok(match, 'detail document must contain one Markdown image with alt text')
    assert.ok(match[1].length > 8, 'image alt text must be meaningful')
    assert.ok(!/^(?:[a-z]+:)?\/\//i.test(match[2]), 'image must stay local to the package')
    const assetPath = path.join(root, 'docs', match[2])
    const asset = await stat(assetPath)
    assert.ok(asset.isFile() && asset.size > 0)
  }
})

test('icon and preview artwork are self-contained and safe', async () => {
  const icon = await read('icon.svg')
  assert.match(icon, /viewBox="0 0 36 36"/)
  assert.ok((await stat(path.join(root, 'icon.svg'))).size <= 256 * 1024)
  const preview = await read('docs/preview.svg')
  assert.match(preview, /width="640" height="360" viewBox="0 0 640 360"/)
  for (const svg of [icon, preview]) {
    assert.doesNotMatch(svg, /<script\b|<foreignObject\b|<text\b|<style\b|\son[a-z]+\s*=|xlink:href|(?:href|src)\s*=\s*["']https?:\/\//i)
  }
  assert.doesNotMatch(preview, /<image\b/)
})

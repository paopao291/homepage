import { test } from 'node:test'
import assert from 'node:assert/strict'
import { unstable_dev } from 'wrangler'

test('private notes, attachments, comments and authenticated MCP share one notebook', async t => {
  const key = crypto.randomUUID()
  const app = await unstable_dev('worker/index.ts', {
    config: 'wrangler.notes.jsonc', local: true, persist: false, port: 0, vars: { NOTES_KEY: key }, logLevel: 'error',
    experimental: { disableExperimentalWarning: true, disableDevRegistry: true, watch: false },
  })
  t.after(() => app.stop())
  const url = 'http://127.0.0.1:' + app.port + '/api/notes'
  const token = { authorization: 'Bearer ' + key }
  const call = (path, method = 'GET', data, headers = {}) =>
    fetch(url + path, { method, headers, body: data && JSON.stringify(data) })
  const rpc = (method, params) => call('/mcp', 'POST', { jsonrpc: '2.0', id: 1, method, params }, token).then(r => r.json())
  const tool = async (name, args) => (await rpc('tools/call', { name, arguments: args })).result.content
  assert.equal((await call('')).status, 401)
  assert.equal((await call('/session', 'POST', null, token)).status, 403)
  const session = await call('/session', 'POST', null, { ...token, 'x-dev-notes': '1' })
  assert.equal(session.status, 200)
  const cookie = session.headers.get('set-cookie').split(';')[0]
  const auth = { cookie, 'x-dev-notes': '1' }
  assert.equal((await call('/mcp', 'POST', {}, auth)).status, 401)
  assert.equal((await call('', 'GET', null, { cookie: cookie + 'x' })).status, 401)
  assert.equal((await call('', 'GET', null, auth)).headers.get('cache-control'), 'private, no-store')
  const note = { name: 'tester', text: '動作確認', place: 'テスト', context: 'flat' }
  assert.equal((await call('', 'POST', note, { ...auth, origin: 'https://example.org' })).status, 403)
  assert.equal((await call('', 'POST', { ...note, text: ' ' }, auth)).status, 400)
  assert.equal((await call('', 'POST', { ...note, image: 'invalid' }, auth)).status, 400)
  const bytes = Buffer.from([255, 216, 255, 224, 255, 217]).toString('base64')
  const { id } = await (await call('', 'POST', { ...note, image: 'data:image/jpeg;base64,' + bytes }, auth)).json()
  assert.ok(id)
  const path = '/' + id
  assert.equal((await call(path + '/image')).status, 401)
  assert.equal((await call(path, 'PATCH', { status: 'done' }, auth)).status, 200)
  assert.equal((await rpc('tools/list')).result.tools.length, 5)
  const thread = await tool('get_note', { id, image: true })
  assert.equal(thread[1].data, bytes)
  assert.equal(JSON.parse(thread[0].text).note.status, 'done')
  await tool('comment_note', { id, name: 'tester', text: '追記' })
  const detail = await (await call(path, 'GET', null, auth)).json()
  assert.equal(detail.note.status, 'open')
  assert.equal(detail.comments[0].text, '追記')
  await tool('set_note_status', { id, status: 'done' })
  assert.equal(JSON.parse((await tool('list_notes', { status: 'open' }))[0].text).notes.length, 0)
  const other = JSON.parse((await tool('create_note', note))[0].text)
  assert.ok(other.id && other.id !== id)
  const all = await (await call('', 'GET', null, auth)).json()
  assert.equal(all.notes.length, 2)
  assert.equal(all.notes[0].id, other.id)
  assert.equal(all.notes[1].comments, 1)
})

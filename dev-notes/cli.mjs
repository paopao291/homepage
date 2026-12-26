import { readFile, writeFile } from 'node:fs/promises'
import { parseEnv } from 'node:util'

const staging = process.argv[2] === '--staging'
const [command = 'list', arg, value, text] = process.argv.slice(staging ? 3 : 2)
const origin = new URL(staging
  ? 'https://wii-portfolio-staging.pigmentarchives26.workers.dev'
  : process.env.NOTES_URL || 'http://127.0.0.1:5173')
if (!staging && !['localhost', '127.0.0.1', '[::1]'].includes(origin.hostname)) {
  throw new Error('ステージングには npm run notes:staging を使ってください。')
}
const variable = staging ? 'STAGING_NOTES_KEY' : 'NOTES_KEY'
const file = staging ? '.dev.vars.staging' : '.dev.vars'
const key = process.env[variable] || parseEnv(await readFile(file, 'utf8')).NOTES_KEY
if (!key) throw new Error(variable + ' is required')

async function call(name, args) {
  const res = await fetch(new URL('/api/notes/mcp', origin), {
    method: 'POST', redirect: 'error',
    headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } }),
  })
  if (!res.ok) throw new Error('HTTP ' + res.status)
  const { result, error } = await res.json()
  if (error || result.isError) throw new Error(error?.message ?? result.content[0].text)
  const [info, image] = result.content
  if (image && value) await writeFile(value, Buffer.from(image.data, 'base64'), { mode: 0o600, flag: 'wx' })
  return JSON.parse(info.text)
}

switch (command) {
  case 'list': {
    if (arg && !['open', 'done', 'all'].includes(arg)) throw new Error('list [open|done|all] [before]')
    console.log(JSON.stringify(await call('list_notes', { status: arg === 'all' ? undefined : arg, before: Number(value) || undefined }), null, 2))
    break
  }
  case 'get': console.log(JSON.stringify(await call('get_note', { id: arg, image: !!value }), null, 2)); break
  case 'comment': console.log(await call('comment_note', { id: arg, name: value, text })); break
  case 'open':
  case 'done': console.log(await call('set_note_status', { id: arg, status: command })); break
  default: throw new Error('list [open|done|all] [before] | get ID [image.jpg] | comment ID NAME TEXT | open ID | done ID')
}

import { mcp } from './mcp'
import { DurableObject } from 'cloudflare:workers'

const root = '/api/notes'
const cookie = 'dev_notes'
const lifetime = 7 * 86400
const headers = { 'cache-control': 'private, no-store', 'x-content-type-options': 'nosniff' }
const encoder = new TextEncoder()

function json(data: unknown, status = 200, extra: Record<string, string> = {}) {
  return Response.json(data, { status, headers: { ...headers, ...extra } })
}

function error(message: string, status = 400) {
  return json({ error: message }, status)
}

function matches(a: string, b: string) {
  const left = encoder.encode(a)
  const right = encoder.encode(b)
  return left.length === right.length && crypto.subtle.timingSafeEqual(left, right)
}

async function session(key: string, project: string, expires: number) {
  const hmac = await crypto.subtle.importKey('raw', encoder.encode(key), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const sig = await crypto.subtle.sign('HMAC', hmac, encoder.encode(project + ':' + expires))
  return expires + '.' + btoa(String.fromCharCode(...new Uint8Array(sig)))
}

export async function handleNotes(request: Request, env: Pick<Env, 'NOTES_KEY' | 'DEV_NOTES'>, project: string) {
  const url = new URL(request.url)
  const path = url.pathname
  if (path !== root && !path.startsWith(root + '/')) return null
  const key = env.NOTES_KEY
  if (!key || key.length < 24) return error('開発メモのアクセスキーが未設定です。', 503)
  const auth = request.headers.get('authorization')
  if (path === root + '/mcp') {
    if (!auth || !matches(auth, 'Bearer ' + key)) return error('Unauthorized', 401)
    return mcp(request, env.DEV_NOTES.getByName(project), project)
  }
  const origin = request.headers.get('origin')
  if ((origin && origin !== url.origin) || (request.method !== 'GET' && request.headers.get('x-dev-notes') !== '1')) {
    return error('このリクエストは許可されていません。', 403)
  }
  const token = request.headers.get('cookie')?.split(/;\s*/).find(v => v.startsWith(cookie + '='))?.slice(cookie.length + 1) ?? ''
  const expires = Number(token.split('.')[0])
  const authorized = auth ? matches(auth, 'Bearer ' + key)
    : expires > Date.now() && matches(token, await session(key, project, expires))
  if (path === root + '/session') {
    const setCookie = (value: string, age: number) => json({ ok: true }, 200, {
      'set-cookie': cookie + '=' + value + '; Path=' + root + '; HttpOnly; SameSite=Strict; Max-Age=' + age
        + (url.protocol === 'https:' ? '; Secure' : ''),
    })
    if (request.method === 'DELETE') return setCookie('', 0)
    if (authorized && request.method === 'GET') return json({ ok: true })
    if (authorized && auth && request.method === 'POST') {
      return setCookie(await session(key, project, Date.now() + lifetime * 1000), lifetime)
    }
    return error('アクセスキーを確認してください。', 401)
  }
  if (!authorized) return error('開発メモにログインしてください。', 401)
  return env.DEV_NOTES.getByName(project).fetch(request)
}

function field(value: unknown, max: number) {
  return typeof value === 'string' && value.length <= max ? value.trim() : ''
}

function jpeg(data: unknown) {
  if (typeof data !== 'string' || !data.startsWith('data:image/jpeg;base64,')) return null
  try {
    const binary = atob(data.slice(23))
    if (binary.length > 900_000 || !binary.startsWith('\xff\xd8\xff') || !binary.endsWith('\xff\xd9')) return null
    const bytes = new Uint8Array(binary.length)
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
    return bytes.buffer
  } catch { return null }
}

const columns = 'id, at, name, text, place, context, status, image IS NOT NULL AS hasImage'
export class DevNotes extends DurableObject {
  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env)
    ctx.storage.sql.exec(`
      CREATE TABLE IF NOT EXISTS notes (
        id TEXT PRIMARY KEY, at INTEGER NOT NULL, name TEXT NOT NULL, text TEXT NOT NULL,
        place TEXT NOT NULL, context TEXT NOT NULL, image BLOB, status TEXT NOT NULL DEFAULT 'open'
      );
      CREATE TABLE IF NOT EXISTS replies (
        note TEXT NOT NULL REFERENCES notes(id), at INTEGER NOT NULL, name TEXT NOT NULL, text TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS replies_by_note ON replies(note, at);
    `)
  }

  async fetch(request: Request) {
    const url = new URL(request.url)
    const route = /^\/api\/notes(?:\/([a-f0-9-]{36})(?:\/(image|comments))?)?$/.exec(url.pathname)
    if (!route) return error('メモが見つかりません。', 404)
    const [, id, sub] = route
    const sql = this.ctx.storage.sql
    if (request.method === 'GET' && !id) {
      // Page by insertion order. Images are fetched separately, including on the list.
      const cursor = Number(url.searchParams.get('before')) || Number.MAX_SAFE_INTEGER
      const limit = url.searchParams.get('limit') === '30' ? 30 : 100
      const status = url.searchParams.get('status')
      const notes = sql.exec(`SELECT rowid AS cursor, ${columns},
        (SELECT count(*) FROM replies WHERE note = notes.id) AS comments
        FROM notes WHERE rowid < ? AND (? IS NULL OR status = ?) ORDER BY rowid DESC LIMIT ?`, cursor, status, status, limit).toArray()
      return json({ notes })
    }
    if (id && !sql.exec('SELECT 1 FROM notes WHERE id = ?', id).toArray().length) return error('メモが見つかりません。', 404)
    if (request.method === 'GET' && sub === 'image') {
      const { image } = sql.exec<{ image: ArrayBuffer | null }>('SELECT image FROM notes WHERE id = ?', id).one()
      if (!image) return error('画像がありません。', 404)
      return new Response(image, { headers: { ...headers, 'content-type': 'image/jpeg', 'cross-origin-resource-policy': 'same-origin' } })
    }
    if (request.method === 'GET' && !sub) {
      const note = sql.exec('SELECT ' + columns + ' FROM notes WHERE id = ?', id).one()
      const comments = sql.exec('SELECT at, name, text FROM replies WHERE note = ? ORDER BY at, rowid', id).toArray()
      return json({ note, comments })
    }
    if (request.method !== 'POST' && request.method !== 'PATCH') return error('操作が無効です。', 405)
    const size = Number(request.headers.get('content-length'))
    if (!size || size > (id ? 8192 : 1_250_000)) return error('データサイズを確認してください。', 413)
    const body = await request.json<Record<string, unknown>>().catch(() => null)
    if (!body) return error('入力内容を確認してください。')
    if (request.method === 'PATCH' && id && !sub && (body.status === 'open' || body.status === 'done')) {
      sql.exec('UPDATE notes SET status = ? WHERE id = ?', body.status, id)
      return json({ id })
    }
    if (request.method !== 'POST' || (id && sub !== 'comments')) return error('操作が無効です。', 405)
    const name = field(body.name, 24)
    const text = field(body.text, 1000)
    if (!name || !text) return error('名前と本文を入力してください。')
    if (id) {
      this.ctx.storage.transactionSync(() => {
        sql.exec('INSERT INTO replies VALUES (?, ?, ?, ?)', id, Date.now(), name, text)
        sql.exec("UPDATE notes SET status = 'open' WHERE id = ?", id)
      })
      return json({ id }, 201)
    }
    const place = field(body.place, 80)
    const context = field(body.context, 320)
    if (!place) return error('場所を入力してください。')
    const image = jpeg(body.image)
    if (body.image && !image) return error('画像は900KB以下のJPEGで添付してください。')
    const noteId = crypto.randomUUID()
    sql.exec('INSERT INTO notes (id, at, name, text, place, context, image) VALUES (?, ?, ?, ?, ?, ?, ?)',
      noteId, Date.now(), name, text, place, context, image)
    return json({ id: noteId }, 201)
  }
}

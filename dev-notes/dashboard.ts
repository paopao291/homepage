import './dashboard.css'
import { api, ApiError, enabledKey, failure, nameKey, root } from './client'

type Reply = { name: string; at: number; text: string }
type Note = Reply & {
  id: string; place: string; context: string; status: 'open' | 'done'
  hasImage: number; comments: number; cursor: number
}
const main = document.querySelector('main')!
const home = main.dataset.home!
const project = main.dataset.project!
const date = new Intl.DateTimeFormat('ja-JP', { dateStyle: 'medium', timeStyle: 'short' })
const labels = { all: 'すべて', open: '未対応', done: '対応済み' }
let status: keyof typeof labels = 'all'
let place = ''
let author = ''
let version = 0

function el<K extends keyof HTMLElementTagNameMap>(tag: K, text?: string, className?: string) {
  const node = document.createElement(tag)
  if (text) node.textContent = text
  if (className) node.className = className
  return node
}
function link(title: string, href: string) {
  const node = el('a', title)
  node.href = href
  return node
}
function action(title: string, run: () => void) {
  const button = el('button', title)
  button.type = 'button'
  button.onclick = run
  return button
}
function login() {
  localStorage.removeItem(enabledKey)
  main.innerHTML = `<form class="login">
    <small></small><h1>開発メモ</h1>
    <label>アクセスキー<input type="password" name="key" required autocomplete="current-password"></label>
    <p role="alert"></p><button class="primary">ログイン</button>
  </form>`
  const form = main.querySelector('form')!
  form.querySelector('small')!.textContent = project
  form.append(link('← ' + home, '/'))
  form.onsubmit = async e => {
    e.preventDefault()
    const submit = form.querySelector('button')!
    submit.disabled = true
    try {
      await api('/session', 'POST', undefined, form.querySelector('input')!.value.trim())
      void load()
    } catch (err) {
      form.querySelector('p')!.textContent = failure(err)
    } finally { submit.disabled = false }
  }
}
function header() {
  const row = el('header')
  const logout = action('ログアウト', async () => {
    try {
      await api('/session', 'DELETE')
      localStorage.removeItem(nameKey)
      version++
      login()
    } catch (err) { window.alert(failure(err)) }
  })
  row.append(link('← ' + home, '/'), el('span', project), logout)
  main.replaceChildren(row)
}

function entry(note: Note, full = false) {
  const card = full ? el('article') : link('', '#' + note.id)
  card.className = full ? 'detail' : 'row'
  const body = el('div')
  const meta = el('div', '', 'meta')
  meta.append(el('span', labels[note.status], note.status), el('strong', note.place))
  const byline = el('small', '', 'byline')
  byline.append(el('span', note.name), el('span', date.format(note.at)))
  if (note.comments) byline.append(el('span', note.comments + '件のコメント'))
  body.append(meta, el('p', note.text), byline)
  if (note.context) body.append(el('small', note.context))
  card.append(body)
  if (note.hasImage) {
    const img = el('img')
    img.alt = note.place + 'の投稿時の画面'
    img.src = root + '/' + note.id + '/image'
    img.loading = 'lazy'
    if (full) {
      const zoom = link('', img.src)
      zoom.target = '_blank'
      zoom.rel = 'noopener'
      zoom.append(img)
      card.append(zoom)
    } else card.append(img)
  }
  return card
}

function filter(label: string, values: string[], selected: string, change: (value: string) => void) {
  const select = el('select')
  select.setAttribute('aria-label', label)
  select.add(new Option('すべての' + label, ''))
  for (const value of new Set(values)) select.add(new Option(value, value))
  select.value = selected
  select.onchange = () => change(select.value)
  return select
}
function list(notes: Note[]) {
  const filters = el('div', '', 'filters')
  const tabs = el('div', '', 'tabs')
  const rows = el('section')
  function render() {
    const subset = notes.filter(n => (!place || n.place === place) && (!author || n.name === author))
    const visible = subset.filter(n => status === 'all' || n.status === status)
    for (const [i, [key, title]] of Object.entries(labels).entries()) {
      tabs.children[i].textContent = title + ' ' + subset.filter(n => key === 'all' || n.status === key).length
      tabs.children[i].setAttribute('aria-pressed', String(status === key))
    }
    rows.replaceChildren(...visible.map(n => entry(n)))
    if (!visible.length) {
      const empty = el('div', '', 'empty')
      empty.append(el('h2', notes.length ? '該当するメモはありません' : 'まだメモはありません'))
      if (notes.length) empty.append(action('絞り込みを解除', () => {
        place = author = ''
        status = 'all'
        header()
        list(notes)
      }))
      else empty.append(el('p', 'サイトを開いて M キーを押すか、鉛筆ボタンをタップしてください。'), link(home + ' を開く →', '/'))
      rows.append(empty)
    }
  }
  for (const key of Object.keys(labels) as (keyof typeof labels)[]) {
    tabs.append(action(labels[key], () => { status = key; render() }))
  }
  filters.append(filter('場所', notes.map(n => n.place), place, v => { place = v; render() }),
    filter('投稿者', notes.map(n => n.name), author, v => { author = v; render() }),
    action('更新', load))
  main.append(el('h1', '開発メモ'), tabs, filters, rows)
  render()
}
function detail(note: Note, comments: Reply[]) {
  const row = el('div', '', 'toolbar')
  const path = '/' + note.id
  const error = el('p')
  error.role = 'alert'
  const done = note.status === 'done'
  const toggle = action(done ? '未対応に戻す' : '対応済みにする', () =>
    change(api(path, 'PATCH', { status: done ? 'open' : 'done' })))
  toggle.className = 'primary'
  row.append(link('← 一覧へ', '#'), toggle)
  main.append(row, error, entry(note, true), el('h2', 'コメント ' + comments.length))
  for (const reply of comments) {
    const item = el('article')
    item.append(el('small', reply.name + '　' + date.format(reply.at)), el('p', reply.text))
    main.append(item)
  }
  const form = el('form')
  form.innerHTML = `<input aria-label="名前" name="name" placeholder="名前" maxlength="24" required>
    <textarea aria-label="コメント" placeholder="コメントを書く" maxlength="1000" rows="3" required></textarea>
    <p role="alert"></p><button class="primary">コメントする</button>`
  const name = form.querySelector('input')!
  const submit = form.querySelector('button')!
  name.value = localStorage.getItem(nameKey) ?? ''
  if (done) form.prepend(el('small', 'コメントすると未対応に戻ります。'))
  form.onsubmit = e => {
    e.preventDefault()
    const text = form.querySelector('textarea')!.value
    void change(api(path + '/comments', 'POST', { name: name.value, text }), true)
  }
  main.append(form)
  async function change(request: Promise<unknown>, reply = false) {
    toggle.disabled = submit.disabled = true
    try {
      await request
      if (reply) localStorage.setItem(nameKey, name.value.trim())
      if (row.isConnected) await load()
    } catch (err) {
      const target = reply ? form.querySelector('p')! : error
      target.textContent = failure(err)
    } finally { toggle.disabled = submit.disabled = false }
  }
}

async function load() {
  const current = ++version
  const id = location.hash.slice(1)
  main.replaceChildren(el('p', '読み込み中…'))
  try {
    if (/^[a-f0-9-]{36}$/.test(id)) {
      const { note, comments } = await api<{ note: Note; comments: Reply[] }>('/' + id)
      if (version !== current) return
      header()
      detail(note, comments)
    } else {
      const all: Note[] = []
      let path = ''
      while (true) {
        const { notes } = await api<{ notes: Note[] }>(path)
        if (version !== current) return
        all.push(...notes)
        if (notes.length < 100) break
        path = '?before=' + notes.at(-1)!.cursor
      }
      header()
      list(all)
    }
    localStorage.setItem(enabledKey, '1')
  } catch (err) {
    if (version !== current) return
    if (err instanceof ApiError && err.status === 401) return login()
    main.replaceChildren(el('p', failure(err)), action('再試行', load), link('一覧に戻る', '#'))
  }
}
window.addEventListener('hashchange', load)
window.addEventListener('storage', event => { if (event.key === enabledKey && !event.newValue) { version++; login() } })
if (localStorage.getItem(enabledKey)) void load()
else login()

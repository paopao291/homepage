import { domToJpeg } from 'modern-screenshot'
import { api, failure, nameKey } from './client'
import type { Adapter } from './enable'
import styles from './composer.css?inline'

async function screenshot() {
  const result = await domToJpeg(document.body, {
    width: innerWidth, height: innerHeight, scale: Math.min(1, 1440 / Math.max(innerWidth, innerHeight)),
    quality: 0.82, timeout: 3000, font: false,
    style: { marginTop: -scrollY + 'px', marginLeft: -scrollX + 'px' },
    // A cloned <dialog> loses the browser's top layer and its backdrop.
    onCloneNode(clone) {
      if (!(clone instanceof HTMLElement)) return
      const modal = clone.querySelector<HTMLDialogElement>('dialog[open]')
      if (modal) {
        modal.style.zIndex = '2147483647'
        modal.style.boxShadow = '0 0 0 100vmax #05071077'
      }
    },
    filter: node => !(node instanceof Element && node.matches(
      'video, iframe, script, [data-notes-private], input, textarea, .mouse-cursor, .hand-pointer-root',
    )),
  })
  if (!result.startsWith('data:image/jpeg;base64,') || result.length > 1_200_023) throw new Error()
  return result
}

export function mount(adapter: Adapter) {
  const host = document.createElement('div')
  host.dataset.notesPrivate = ''
  const shadow = host.attachShadow({ mode: 'open' })
  shadow.innerHTML = `<style>${styles}</style>
    <button class="write" aria-label="開発メモを書く" title="開発メモを書く (M)">
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true">
        <path d="m4 16-1 5 5-1L21 7l-4-4zM14 6l4 4"/>
      </svg>
    </button>
    <dialog lang="ja" aria-labelledby="notes-title">
      <form>
        <header><h2 id="notes-title">開発メモ</h2><button type="button" class="close" aria-label="閉じる">×</button></header>
        <div class="location"></div>
        <div class="capture"><img hidden alt="添付する画面"><span role="status"></span>
          <label hidden><input type="checkbox" checked> 画面を添付</label>
        </div>
        <input type="text" name="name" aria-label="名前" placeholder="名前" autocomplete="off" maxlength="24" required>
        <textarea name="text" aria-label="メモ" placeholder="気づいたことを書いてください" maxlength="1000" rows="4" required></textarea>
        <div role="alert"></div>
        <footer><a href="/notes/" target="_blank" rel="noopener">メモ一覧 ↗</a><button type="submit">投稿する</button></footer>
      </form>
    </dialog>
    <output role="status" hidden>メモを投稿しました</output>`
  const dialog = shadow.querySelector('dialog')!
  const form = shadow.querySelector('form')!
  const name = shadow.querySelector<HTMLInputElement>('[name=name]')!
  const text = shadow.querySelector('textarea')!
  const send = shadow.querySelector<HTMLButtonElement>('[type=submit]')!
  const attach = shadow.querySelector('label')!
  const check = shadow.querySelector('input')!
  const preview = shadow.querySelector('img')!
  const status = shadow.querySelector('span')!
  const alert = shadow.querySelector('[role=alert]')!
  const toast = shadow.querySelector('output')!
  let generation = 0
  let sending = false
  let timer = 0

  // A native modal (e.g. a cart) makes its siblings inert. Keep the launcher inside it.
  function placeLauncher() {
    const parent = document.querySelector('dialog:modal') ?? document.body
    if (host.parentElement !== parent && !dialog.open) parent.append(host)
  }
  placeLauncher()
  const observer = new MutationObserver(placeLauncher)
  observer.observe(document.body, { subtree: true, attributes: true, attributeFilter: ['open'], childList: true })

  function write() {
    if (dialog.open) return
    const current = ++generation
    toast.hidden = attach.hidden = preview.hidden = true
    const { place, context } = adapter.describe()
    const info = [context, innerWidth + ' × ' + innerHeight].filter(Boolean).join(' · ')
    shadow.querySelector('.location')!.textContent = place + '  /  ' + info
    name.value = localStorage.getItem(nameKey) ?? ''
    text.value = ''
    alert.textContent = ''
    check.checked = true
    send.disabled = true
    status.textContent = '画面を撮影中…'
    const capture = (adapter.capture ?? screenshot)()
    dialog.showModal()
    const first = name.value ? text : name
    first.focus()
    let image = ''
    const timeout = AbortSignal.timeout(8000)
    Promise.race([capture, new Promise<never>((_, reject) => timeout.onabort = reject)])
      .then(url => {
        if (current !== generation) return
        image = preview.src = url
        attach.hidden = preview.hidden = false
        status.textContent = ''
      }).catch(() => {
        if (current === generation) status.textContent = '画面を取得できませんでした。本文だけで投稿できます。'
      }).finally(() => { if (current === generation) send.disabled = false })

    form.onsubmit = async event => {
      event.preventDefault()
      if (send.disabled) return
      sending = send.disabled = true
      alert.textContent = ''
      try {
        await api('', 'POST', { name: name.value, text: text.value, place, context: info, image: check.checked ? image : '' })
        localStorage.setItem(nameKey, name.value.trim())
        dialog.close()
        toast.hidden = false
        clearTimeout(timer)
        timer = window.setTimeout(() => { toast.hidden = true }, 2400)
      } catch (e) {
        alert.textContent = failure(e)
      } finally { sending = send.disabled = false }
    }
  }
  dialog.oncancel = event => { if (sending) event.preventDefault() }
  dialog.onclose = () => { generation++; placeLauncher() }
  shadow.querySelector<HTMLButtonElement>('.close')!.onclick = () => { if (!sending) dialog.close() }
  shadow.querySelector<HTMLButtonElement>('.write')!.onclick = write
  function handleKey(event: KeyboardEvent) {
    if (dialog.open) { event.stopImmediatePropagation(); return }
    if (event.key.toLowerCase() !== 'm' || event.metaKey || event.ctrlKey || event.altKey || event.repeat || event.isComposing) return
    if (event.target instanceof Element && event.target.closest('input,textarea,select,[contenteditable]')) return
    event.preventDefault()
    event.stopImmediatePropagation()
    write()
  }
  window.addEventListener('keydown', handleKey, true)
  adapter.onReady?.(write)
  return () => {
    observer.disconnect()
    window.removeEventListener('keydown', handleKey, true)
    adapter.onReady?.()
    host.remove()
  }
}

import { api, enabledKey } from './client'

export type Snapshot = { place: string; context: string }
export type Adapter = {
  describe: () => Snapshot
  capture?: () => Promise<string>
  onReady?: (write?: () => void) => void
}

// A marker avoids an API request or loading the capture code on public visits.
// The Worker authorizes every request independently of this hint.
export function enableNotes(adapter: Adapter) {
  let unmount: (() => void) | undefined
  let version = 0
  async function sync() {
    const current = ++version
    try {
      if (!localStorage.getItem(enabledKey)) {
        unmount?.()
        unmount = undefined
        return
      }
      if (unmount) return
      await api('/session')
      const { mount } = await import('./composer')
      if (current === version) unmount = mount(adapter)
    } catch { /* The public page also works without storage or a notes API. */ }
  }
  window.addEventListener('storage', event => { if (event.key === enabledKey) void sync() })
  window.addEventListener('pageshow', event => { if (event.persisted) void sync() })
  void sync()
}

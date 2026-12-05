import { isHandPointerSupported } from './handPointerSupport'
import type { HandPointerStatus } from './handPointer'

export { isHandPointerSupported }
export type { HandPointerStatus }

type HandPointerModule = typeof import('./handPointer')

let mod: HandPointerModule | null = null
let loadPromise: Promise<HandPointerModule> | null = null
const listeners = new Set<() => void>()

async function ensureModule(): Promise<HandPointerModule> {
  if (mod) return mod
  if (!loadPromise) {
    loadPromise = import('./handPointer').then((m) => {
      mod = m
      for (const cb of listeners) m.onHandPointerChange(cb)
      return m
    })
  }
  return loadPromise
}

export function getHandPointerStatus(): HandPointerStatus {
  return mod?.getHandPointerStatus() ?? 'off'
}

export function isHandPointerEnabled(): boolean {
  return mod?.isHandPointerEnabled() ?? false
}

export function hasWebcamStream(): boolean {
  return mod?.hasWebcamStream() ?? false
}

export function getHandPointerError(): string | null {
  return mod?.getHandPointerError() ?? null
}

export function parkWebcamPreview(): void {
  mod?.parkWebcamPreview()
}

export function syncWebcamSlot(): void {
  mod?.syncWebcamSlot()
}

export function onHandPointerChange(cb: () => void): () => void {
  listeners.add(cb)
  mod?.onHandPointerChange(cb)
  return () => {
    listeners.delete(cb)
  }
}

export async function setHandPointerEnabled(value: boolean): Promise<void> {
  if (value && !isHandPointerSupported()) return
  if (!value && !mod) return
  const m = await ensureModule()
  await m.setHandPointerEnabled(value)
}

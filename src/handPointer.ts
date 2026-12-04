import { playHover } from './audio'

export type HandPointerStatus = 'off' | 'loading' | 'active' | 'error'

type HandLandmarkerLike = {
  detectForVideo: (
    video: HTMLVideoElement,
    timestamp: number,
  ) => {
    landmarks: Array<Array<{ x: number; y: number; z: number }>>
  }
  close: () => void
}

const MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task'
const WASM_URL = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.3.0/wasm'

const INDEX_TIP = 8
const THUMB_TIP = 4
const PINCH_CLOSE = 0.055
const PINCH_OPEN = 0.085
const CURSOR_HOTSPOT_X = 24
const CURSOR_HOTSPOT_Y = 6
const SMOOTHING = 0.38

const INTERACTIVE_SEL =
  '[data-channel-id], [data-action], [data-jump-channel], .wii-orb-btn, .sd-card-btn, .wii-pill-btn, .page-arrow, .stage-arrow, .sd-chip, .warning-skip, a'

let enabled = false
let status: HandPointerStatus = 'off'
let lastError: string | null = null
let listeners = new Set<() => void>()

let landmarker: HandLandmarkerLike | null = null
let stream: MediaStream | null = null
let rafId = 0
let lastVideoTime = -1
let generation = 0

let rootEl: HTMLDivElement | null = null
let videoEl: HTMLVideoElement | null = null
let cursorEl: HTMLImageElement | null = null

let cursorX = window.innerWidth / 2
let cursorY = window.innerHeight / 2
let hasCursor = false
let pinched = false
let hoveredKey: string | null = null

function notify() {
  listeners.forEach((cb) => cb())
}

function setStatus(next: HandPointerStatus, error: string | null = null) {
  status = next
  lastError = error
  document.documentElement.classList.toggle('is-hand-pointer', next === 'active')
  notify()
}

function ensureDom() {
  if (rootEl) return

  rootEl = document.createElement('div')
  rootEl.className = 'hand-pointer-root'
  rootEl.setAttribute('aria-hidden', 'true')

  const preview = document.createElement('div')
  preview.className = 'hand-pointer-preview'

  videoEl = document.createElement('video')
  videoEl.className = 'hand-pointer-video'
  videoEl.playsInline = true
  videoEl.muted = true
  videoEl.autoplay = true

  preview.appendChild(videoEl)

  cursorEl = document.createElement('img')
  cursorEl.className = 'hand-pointer-cursor'
  cursorEl.src = '/cursors/pointer.png'
  cursorEl.alt = ''
  cursorEl.draggable = false

  rootEl.appendChild(preview)
  rootEl.appendChild(cursorEl)
  document.body.appendChild(rootEl)
}

function teardownDom() {
  rootEl?.remove()
  rootEl = null
  videoEl = null
  cursorEl = null
}

function stopCamera() {
  stream?.getTracks().forEach((t) => t.stop())
  stream = null
  if (videoEl) videoEl.srcObject = null
}

function stopLoop() {
  if (rafId) {
    cancelAnimationFrame(rafId)
    rafId = 0
  }
}

function interactiveKey(el: HTMLElement): string {
  return (
    el.dataset.channelId ??
    el.dataset.jumpChannel ??
    el.dataset.action ??
    el.className
  )
}

function hitTest(x: number, y: number): HTMLElement | null {
  const prev = cursorEl?.style.visibility
  if (cursorEl) cursorEl.style.visibility = 'hidden'
  const el = document.elementFromPoint(x, y) as HTMLElement | null
  if (cursorEl) cursorEl.style.visibility = prev ?? ''
  if (!el) return null
  return el.closest<HTMLElement>(INTERACTIVE_SEL)
}

function updateHover(x: number, y: number) {
  const target = hitTest(x, y)
  const key = target ? interactiveKey(target) : null
  if (key && key !== hoveredKey) {
    hoveredKey = key
    playHover()
  } else if (!key) {
    hoveredKey = null
  }

  document.documentElement.classList.toggle('is-hand-hovering', Boolean(target))
}

function fireClick(x: number, y: number) {
  const target = hitTest(x, y)
  if (!target) return
  if (target instanceof HTMLButtonElement && target.disabled) return
  target.click()
}

function updateCursorVisual(pinching: boolean) {
  if (!cursorEl) return
  cursorEl.src = pinching ? '/cursors/pointer-grab.png' : '/cursors/pointer.png'
  cursorEl.classList.toggle('is-pinching', pinching)
  cursorEl.style.transform = `translate3d(${cursorX - CURSOR_HOTSPOT_X}px, ${cursorY - CURSOR_HOTSPOT_Y}px, 0)`
  cursorEl.classList.toggle('is-visible', hasCursor)
}

function processFrame() {
  if (!enabled || !landmarker || !videoEl) return

  const now = performance.now()
  if (videoEl.currentTime !== lastVideoTime && videoEl.readyState >= 2) {
    lastVideoTime = videoEl.currentTime
    const result = landmarker.detectForVideo(videoEl, now)
    const hand = result.landmarks[0]

    if (hand) {
      const tip = hand[INDEX_TIP]!
      const thumb = hand[THUMB_TIP]!
      const targetX = (1 - tip.x) * window.innerWidth
      const targetY = tip.y * window.innerHeight

      if (!hasCursor) {
        cursorX = targetX
        cursorY = targetY
        hasCursor = true
      } else {
        cursorX += (targetX - cursorX) * SMOOTHING
        cursorY += (targetY - cursorY) * SMOOTHING
      }

      const dist = Math.hypot(tip.x - thumb.x, tip.y - thumb.y)
      let nextPinched = pinched
      if (!pinched && dist < PINCH_CLOSE) nextPinched = true
      if (pinched && dist > PINCH_OPEN) nextPinched = false

      if (nextPinched && !pinched) {
        fireClick(cursorX, cursorY)
      }
      pinched = nextPinched

      updateHover(cursorX, cursorY)
      updateCursorVisual(pinched)
    } else {
      hasCursor = false
      pinched = false
      hoveredKey = null
      updateCursorVisual(false)
    }
  }

  rafId = requestAnimationFrame(processFrame)
}

async function startHandPointer(gen: number): Promise<void> {
  ensureDom()
  setStatus('loading')

  const visionMod = await import('@mediapipe/tasks-vision')
  if (gen !== generation) return

  const vision = await visionMod.FilesetResolver.forVisionTasks(WASM_URL)
  if (gen !== generation) return

  const created = await visionMod.HandLandmarker.createFromOptions(vision, {
    baseOptions: {
      modelAssetPath: MODEL_URL,
      delegate: 'GPU',
    },
    runningMode: 'VIDEO',
    numHands: 1,
  })
  if (gen !== generation) {
    created.close()
    return
  }
  landmarker = created

  stream = await navigator.mediaDevices.getUserMedia({
    video: {
      facingMode: 'user',
      width: { ideal: 640 },
      height: { ideal: 480 },
    },
    audio: false,
  })
  if (gen !== generation) {
    stopCamera()
    landmarker.close()
    landmarker = null
    return
  }

  if (!videoEl) throw new Error('Preview video missing')
  videoEl.srcObject = stream
  await videoEl.play()
  if (gen !== generation) return

  hasCursor = false
  pinched = false
  hoveredKey = null
  lastVideoTime = -1
  setStatus('active')
  stopLoop()
  rafId = requestAnimationFrame(processFrame)
}

async function stopHandPointer() {
  generation += 1
  enabled = false
  stopLoop()
  stopCamera()
  landmarker?.close()
  landmarker = null
  hasCursor = false
  pinched = false
  hoveredKey = null
  document.documentElement.classList.remove('is-hand-hovering')
  teardownDom()
  setStatus('off')
}

export function isHandPointerEnabled() {
  return enabled
}

export function getHandPointerStatus(): HandPointerStatus {
  return status
}

export function getHandPointerError() {
  return lastError
}

export function onHandPointerChange(cb: () => void) {
  listeners.add(cb)
  return () => listeners.delete(cb)
}

export async function setHandPointerEnabled(value: boolean): Promise<void> {
  if (value === enabled && (value ? status === 'active' : status === 'off')) {
    return
  }

  if (!value) {
    await stopHandPointer()
    return
  }

  if (!navigator.mediaDevices?.getUserMedia) {
    enabled = false
    setStatus('error', 'Camera is not available in this browser.')
    return
  }

  generation += 1
  const gen = generation
  enabled = true

  try {
    await startHandPointer(gen)
  } catch (err) {
    if (gen !== generation) return
    enabled = false
    stopLoop()
    stopCamera()
    landmarker?.close()
    landmarker = null
    teardownDom()
    const message =
      err instanceof DOMException && err.name === 'NotAllowedError'
        ? 'Camera permission was denied.'
        : err instanceof Error
          ? err.message
          : 'Failed to start finger pointer.'
    setStatus('error', message)
  }
}

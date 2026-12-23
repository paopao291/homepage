import { playHover } from './audio'
import { isHandPointerSupported } from './handPointerSupport'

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

type Landmark = { x: number; y: number; z: number }

type TrackedHand = {
  slot: 0 | 1
  x: number
  y: number
  pinched: boolean
  smoothPinchRatio: number | null
  pinchCloseSinceMs: number | null
  pinchOpenSinceMs: number | null
  pinchAnchorX: number
  pinchAnchorY: number
  lastClickMs: number
  hoveredKey: string | null
  hoveredEl: HTMLElement | null
  visible: boolean
  seenSinceMs: number | null
  lastSeenMs: number
  el: HTMLImageElement
}

const MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task'
const WASM_URL = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.3.0/wasm'

/** Mouse stays P1; finger slots are P2 / P3 */
const MAX_HANDS = 2
const WRIST = 0
const THUMB_TIP = 4
const INDEX_MCP = 5
const INDEX_TIP = 8
const MIDDLE_MCP = 9
const PINKY_MCP = 17
// Distances are fractions of max(palmWidth, palmHeight) so tilted hands stay stable.
const PINCH_CLOSE = 0.26
const PINCH_OPEN = 0.40
const PINCH_RATIO_SMOOTHING = 0.45
const PINCH_CLOSE_HOLD_MS = 65
const PINCH_OPEN_HOLD_MS = 50
const CLICK_COOLDOWN_MS = 260
/** Same hotspot as CSS `cursor: url('/cursors/pointer.png') 24 6` */
const CURSOR_HOTSPOT_X = 24
const CURSOR_HOTSPOT_Y = 6
const SMOOTHING = 0.38
const SMOOTHING_PINCHING = 0.14
const SPAWN_HOLD_MS = 80
const LOST_GRACE_IDLE_MS = 120
const LOST_GRACE_PINCH_MS = 350

/** Official PrimmR Wii pointers: P2 red / P3 green (mouse stays P1) */
const PLAYER_CURSOR = ['/cursors/pointer-p2.png', '/cursors/pointer-p3.png'] as const
const PLAYER_GRAB = ['/cursors/pointer-grab-p2.png', '/cursors/pointer-grab-p3.png'] as const

const INTERACTIVE_SEL =
  '[data-channel-id], [data-action], [data-jump-channel], .wii-orb-btn, .sd-card-btn, .wii-pill-btn, .page-arrow, .stage-arrow, .sd-chip, .warning-skip, a'
const PADDED_HIT_SEL =
  '.wii-pill-btn, .stage-arrow, .page-arrow, .wii-orb-btn, .sd-card-btn, .sd-chip'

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
let videoHoldEl: HTMLDivElement | null = null
let videoEl: HTMLVideoElement | null = null
let tracks: TrackedHand[] = []

function notify() {
  listeners.forEach((cb) => cb())
}

function clearWebcamLiveClass() {
  document.querySelectorAll('.is-webcam-live').forEach((el) => {
    el.classList.remove('is-webcam-live')
  })
}

/**
 * Move the preview off any stage/tile before DOM that contains it is wiped
 * (e.g. panel.innerHTML). Stream / MediaPipe keep running.
 */
export function parkWebcamPreview() {
  clearWebcamLiveClass()
  if (videoEl && videoHoldEl) videoHoldEl.appendChild(videoEl)
}

/**
 * Prefer the Camera Channel detail stage, then the menu tile while camera/finger mode is on.
 * Otherwise park the video off-screen.
 *
 * Channel detail uses `display: contents` on .channel-view so the menu tile preview
 * is not covered by a full-screen layer (which would paint <video> black).
 */
export function syncWebcamSlot() {
  clearWebcamLiveClass()
  if (!videoEl || !videoHoldEl) return

  const hasStream = Boolean(stream)
  const stage = document.querySelector<HTMLElement>('[data-webcam-stage]')
  const tileScreen = document.querySelector<HTMLElement>('[data-webcam-slot] .channel-screen')
  const handLive = status === 'loading' || status === 'active'

  if (hasStream && stage) {
    stage.appendChild(videoEl)
    stage.classList.add('is-webcam-live')
    return
  }

  if (hasStream && tileScreen && handLive) {
    tileScreen.appendChild(videoEl)
    tileScreen.closest('.channel')?.classList.add('is-webcam-live')
    return
  }

  videoHoldEl.appendChild(videoEl)
}

async function acquireCameraStream(): Promise<void> {
  if (stream) return
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new Error('Camera is not available in this browser.')
  }
  stream = await navigator.mediaDevices.getUserMedia({
    video: {
      facingMode: 'user',
      width: { ideal: 640 },
      height: { ideal: 480 },
    },
    audio: false,
  })
  if (!videoEl) throw new Error('Preview video missing')
  videoEl.srcObject = stream
  await videoEl.play()
}

function setStatus(next: HandPointerStatus, error: string | null = null) {
  status = next
  lastError = error
  document.documentElement.classList.toggle('is-hand-pointer', next === 'active')
  syncWebcamSlot()
  notify()
}

function createCursorEl(slot: 0 | 1): HTMLImageElement {
  const el = document.createElement('img')
  el.className = `hand-pointer-cursor is-p${slot + 2}`
  el.src = PLAYER_CURSOR[slot]
  el.alt = ''
  el.draggable = false
  el.dataset.player = String(slot + 2)
  return el
}

function ensureDom() {
  if (rootEl) return

  rootEl = document.createElement('div')
  rootEl.className = 'hand-pointer-root'
  rootEl.setAttribute('aria-hidden', 'true')

  videoHoldEl = document.createElement('div')
  videoHoldEl.className = 'hand-pointer-video-hold'

  videoEl = document.createElement('video')
  videoEl.className = 'hand-pointer-video'
  videoEl.playsInline = true
  videoEl.muted = true
  videoEl.autoplay = true
  videoHoldEl.appendChild(videoEl)
  rootEl.appendChild(videoHoldEl)

  tracks = ([0, 1] as const).map((slot) => {
    const el = createCursorEl(slot)
    rootEl!.appendChild(el)
    const initialX = window.innerWidth * (0.4 + slot * 0.2)
    const initialY = window.innerHeight * 0.5
    return {
      slot,
      x: initialX,
      y: initialY,
      pinched: false,
      smoothPinchRatio: null,
      pinchCloseSinceMs: null,
      pinchOpenSinceMs: null,
      pinchAnchorX: initialX,
      pinchAnchorY: initialY,
      lastClickMs: 0,
      hoveredKey: null,
      hoveredEl: null,
      visible: false,
      seenSinceMs: null,
      lastSeenMs: 0,
      el,
    }
  })

  document.body.appendChild(rootEl)
}

function teardownDom() {
  for (const track of tracks) setHoveredEl(track, null)
  clearWebcamLiveClass()
  rootEl?.remove()
  rootEl = null
  videoHoldEl = null
  videoEl = null
  tracks = []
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
    el.dataset.styleChoice ??
    el.dataset.action ??
    el.className
  )
}

function isDisabledControl(el: HTMLElement): boolean {
  return (el instanceof HTMLButtonElement && el.disabled) ||
    !!el.closest('[inert]') || getComputedStyle(el).visibility === 'hidden'
}

function getActiveHitScope(): ParentNode {
  return (
    document.querySelector('.dialog-overlay.is-open') ??
    // Prefer the CRT frame: .channel-view is display:contents (no box).
    document.querySelector('.channel-crt-frame') ??
    document.querySelector('.channel-view.is-open') ??
    document
  )
}

function hitTestPadded(x: number, y: number): HTMLElement | null {
  const scope = getActiveHitScope()
  const candidates = scope.querySelectorAll<HTMLElement>(PADDED_HIT_SEL)
  let best: HTMLElement | null = null
  let bestDist = Infinity

  for (const el of candidates) {
    if (isDisabledControl(el)) continue
    const rect = el.getBoundingClientRect()
    if (rect.width <= 0 || rect.height <= 0) continue

    const isDockPill =
      el.classList.contains('wii-pill-btn') && el.closest('.channel-dock') !== null
    const isPill = el.classList.contains('wii-pill-btn')
    const isArrow =
      el.classList.contains('stage-arrow') || el.classList.contains('page-arrow')
    // Arrows are small side targets — give them a wider magnet than generic controls.
    const padX = isDockPill ? 32 : isPill ? 24 : isArrow ? 36 : 18
    const padTop = isDockPill ? 28 : isPill ? 20 : isArrow ? 32 : 18
    const padBottom = isDockPill ? 44 : isPill ? 24 : isArrow ? 32 : 18

    if (
      x < rect.left - padX ||
      x > rect.right + padX ||
      y < rect.top - padTop ||
      y > rect.bottom + padBottom
    ) {
      continue
    }

    const dx = Math.max(rect.left - x, 0, x - rect.right)
    const dy = Math.max(rect.top - y, 0, y - rect.bottom)
    const dist = Math.hypot(dx, dy)
    if (dist < bestDist) {
      bestDist = dist
      best = el
    }
  }

  return best
}

function hitTest(x: number, y: number): HTMLElement | null {
  const hidden: HTMLImageElement[] = []
  for (const track of tracks) {
    if (track.el.style.visibility !== 'hidden') {
      track.el.style.visibility = 'hidden'
      hidden.push(track.el)
    }
  }
  const el = document.elementFromPoint(x, y) as HTMLElement | null
  for (const node of hidden) node.style.visibility = ''
  const direct = el?.closest<HTMLElement>(INTERACTIVE_SEL) ?? null
  if (direct && !isDisabledControl(direct)) return direct
  return hitTestPadded(x, y)
}

function setHoveredEl(track: TrackedHand, next: HTMLElement | null) {
  if (track.hoveredEl === next) return
  const prev = track.hoveredEl
  track.hoveredEl = next
  if (prev && !tracks.some((t) => t.hoveredEl === prev)) {
    prev.classList.remove('is-hand-hover')
  }
  if (next) {
    next.classList.add('is-hand-hover')
  }
}

function updateHover(track: TrackedHand) {
  const target = hitTest(track.x, track.y)
  setHoveredEl(track, target)
  const key = target ? interactiveKey(target) : null
  if (key && key !== track.hoveredKey) {
    track.hoveredKey = key
    playHover()
  } else if (!key) {
    track.hoveredKey = null
  }
}

function fireClick(x: number, y: number) {
  const target = hitTest(x, y)
  if (!target || isDisabledControl(target)) return
  target.click()
}

function updateCursorVisual(track: TrackedHand) {
  const { el, slot, pinched, visible, x, y } = track
  el.src = pinched ? PLAYER_GRAB[slot] : PLAYER_CURSOR[slot]
  el.classList.toggle('is-pinching', pinched)
  el.classList.toggle('is-visible', visible)
  el.style.transform = `translate3d(${x - CURSOR_HOTSPOT_X}px, ${y - CURSOR_HOTSPOT_Y}px, 0)`
}

function resetTracks() {
  for (const track of tracks) {
    setHoveredEl(track, null)
    track.visible = false
    track.seenSinceMs = null
    track.pinched = false
    track.smoothPinchRatio = null
    track.pinchCloseSinceMs = null
    track.pinchOpenSinceMs = null
    track.lastClickMs = 0
    track.hoveredKey = null
    track.lastSeenMs = 0
    updateCursorVisual(track)
  }
}

type Detection = { x: number; y: number; pinchRatio: number | null }

function imageDistance(a: Landmark, b: Landmark, aspectRatio: number): number {
  return Math.hypot((a.x - b.x) * aspectRatio, a.y - b.y)
}

function detectionsFromLandmarks(
  landmarks: Array<Array<Landmark>>,
  aspectRatio: number,
): Detection[] {
  return landmarks.slice(0, MAX_HANDS).map((hand) => {
    const tip = hand[INDEX_TIP]!
    const thumb = hand[THUMB_TIP]!
    const palmWidth = imageDistance(hand[INDEX_MCP]!, hand[PINKY_MCP]!, aspectRatio)
    const palmHeight = imageDistance(hand[WRIST]!, hand[MIDDLE_MCP]!, aspectRatio)
    const palmScale = Math.max(palmWidth, palmHeight)
    const pinchRatio =
      palmScale > 1e-4 ? imageDistance(tip, thumb, aspectRatio) / palmScale : null
    return {
      pinchRatio: pinchRatio !== null && Number.isFinite(pinchRatio) ? pinchRatio : null,
      x: (1 - tip.x) * window.innerWidth,
      y: tip.y * window.innerHeight,
    }
  })
}

/** Keep P2/P3 slots stable without dropping fast-moving hands to a second slot */
function matchDetections(detections: Detection[]): Array<Detection | null> {
  const assigned: Array<Detection | null> = [null, null]
  if (detections.length === 0) return assigned

  const activeIndices = tracks
    .map((t, i) => (t.visible || t.seenSinceMs !== null ? i : -1))
    .filter((i) => i >= 0)

  // Single active track + single detection: always keep the same slot regardless of speed.
  if (activeIndices.length === 1 && detections.length === 1) {
    assigned[activeIndices[0]!] = detections[0]!
    return assigned
  }

  // Two active tracks + two detections: optimal minimum-distance pairing.
  if (activeIndices.length === 2 && detections.length === 2) {
    const t0 = tracks[0]!
    const t1 = tracks[1]!
    const d0 = detections[0]!
    const d1 = detections[1]!
    const direct =
      Math.hypot(d0.x - t0.x, d0.y - t0.y) + Math.hypot(d1.x - t1.x, d1.y - t1.y)
    const swapped =
      Math.hypot(d1.x - t0.x, d1.y - t0.y) + Math.hypot(d0.x - t1.x, d0.y - t1.y)
    if (direct <= swapped) {
      assigned[0] = d0
      assigned[1] = d1
    } else {
      assigned[0] = d1
      assigned[1] = d0
    }
    return assigned
  }

  const used = new Set<number>()
  for (const i of activeIndices) {
    const t = tracks[i]!
    let best = -1
    let bestDist = Infinity
    detections.forEach((det, di) => {
      if (used.has(di)) return
      const dist = Math.hypot(det.x - t.x, det.y - t.y)
      if (dist < bestDist) {
        bestDist = dist
        best = di
      }
    })
    if (best >= 0) {
      assigned[i] = detections[best]!
      used.add(best)
    }
  }

  detections.forEach((det, di) => {
    if (used.has(di)) return
    const free = assigned.findIndex((slot) => slot == null)
    if (free >= 0) {
      assigned[free] = det
      used.add(di)
    }
  })

  return assigned
}

function applyDetection(track: TrackedHand, det: Detection, now: number) {
  const { pinchRatio } = det
  if (pinchRatio !== null) {
    track.smoothPinchRatio =
      track.smoothPinchRatio === null
        ? pinchRatio
        : track.smoothPinchRatio +
          (pinchRatio - track.smoothPinchRatio) * PINCH_RATIO_SMOOTHING
  }

  track.lastSeenMs = now

  // Require brief continuous presence before showing a newly detected hand to filter motion-blur ghosts.
  if (!track.visible) {
    track.x = det.x
    track.y = det.y
    if (track.seenSinceMs === null) {
      track.seenSinceMs = now
      updateCursorVisual(track)
      return
    }
    if (now - track.seenSinceMs < SPAWN_HOLD_MS) {
      updateCursorVisual(track)
      return
    }
    track.visible = true
  } else {
    const ratio = track.smoothPinchRatio
    const isNearPinch = track.pinched || (ratio !== null && ratio < PINCH_OPEN)
    // Damp cursor movement while closing/holding a pinch so index dip doesn't miss targets.
    const alpha = isNearPinch ? SMOOTHING_PINCHING : SMOOTHING
    track.x += (det.x - track.x) * alpha
    track.y += (det.y - track.y) * alpha
  }

  const ratio = track.smoothPinchRatio

  if (track.pinched) {
    track.pinchCloseSinceMs = null
    if (ratio !== null && ratio > PINCH_OPEN) {
      if (track.pinchOpenSinceMs === null) {
        track.pinchOpenSinceMs = now
      } else if (now - track.pinchOpenSinceMs >= PINCH_OPEN_HOLD_MS) {
        track.pinched = false
        track.pinchOpenSinceMs = null
      }
    } else {
      track.pinchOpenSinceMs = null
    }
  } else if (ratio !== null && ratio < PINCH_CLOSE) {
    track.pinchOpenSinceMs = null
    if (track.pinchCloseSinceMs === null) {
      track.pinchCloseSinceMs = now
      track.pinchAnchorX = track.x
      track.pinchAnchorY = track.y
    } else if (now - track.pinchCloseSinceMs >= PINCH_CLOSE_HOLD_MS) {
      track.pinchCloseSinceMs = null
      track.pinched = true
      if (now - track.lastClickMs >= CLICK_COOLDOWN_MS) {
        track.lastClickMs = now
        fireClick(track.pinchAnchorX, track.pinchAnchorY)
      }
    }
  } else {
    track.pinchCloseSinceMs = null
  }

  updateHover(track)
  updateCursorVisual(track)
}

function missTrack(track: TrackedHand, now: number) {
  track.pinchCloseSinceMs = null
  track.pinchOpenSinceMs = null
  if (!track.visible) {
    track.seenSinceMs = null
    track.smoothPinchRatio = null
    return
  }
  const graceMs = track.pinched ? LOST_GRACE_PINCH_MS : LOST_GRACE_IDLE_MS
  if (now - track.lastSeenMs > graceMs) {
    setHoveredEl(track, null)
    track.visible = false
    track.seenSinceMs = null
    track.pinched = false
    track.smoothPinchRatio = null
    track.hoveredKey = null
  }
  updateCursorVisual(track)
}

function processFrame() {
  if (!enabled || !landmarker || !videoEl) return

  const now = performance.now()
  if (
    videoEl.currentTime !== lastVideoTime &&
    videoEl.readyState >= 2 &&
    videoEl.videoWidth > 0 &&
    videoEl.videoHeight > 0
  ) {
    lastVideoTime = videoEl.currentTime
    const result = landmarker.detectForVideo(videoEl, now)
    const aspectRatio = videoEl.videoWidth / videoEl.videoHeight
    const detections = detectionsFromLandmarks(result.landmarks, aspectRatio)
    const matched = matchDetections(detections)

    matched.forEach((det, i) => {
      const track = tracks[i]
      if (!track) return
      if (det) applyDetection(track, det, now)
      else missTrack(track, now)
    })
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
    numHands: MAX_HANDS,
    minHandDetectionConfidence: 0.6,
    minHandPresenceConfidence: 0.6,
    minTrackingConfidence: 0.6,
  })
  if (gen !== generation) {
    created.close()
    return
  }
  landmarker = created

  try {
    await acquireCameraStream()
  } catch (err) {
    landmarker.close()
    landmarker = null
    throw err
  }
  if (gen !== generation) {
    stopCamera()
    landmarker.close()
    landmarker = null
    return
  }

  resetTracks()
  lastVideoTime = -1
  setStatus('active')
  stopLoop()
  rafId = requestAnimationFrame(processFrame)
}

async function stopHandPointer() {
  generation += 1
  enabled = false
  stopLoop()
  landmarker?.close()
  landmarker = null
  if (tracks.length) resetTracks()
  stopCamera()
  teardownDom()
  setStatus('off')
}

export function isHandPointerEnabled() {
  return enabled
}

export function hasWebcamStream() {
  return Boolean(stream)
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

  if (!isHandPointerSupported()) {
    enabled = false
    setStatus('error', 'Finger pointer is available on desktop with a webcam.')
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
    landmarker?.close()
    landmarker = null
    stopCamera()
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

import { photoZoomClipShape } from './banners'
import type { Channel } from './data'
import './photos.css'

type Rgb = [number, number, number]

const imageCache = new Map<string, Promise<HTMLImageElement>>()
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)')

// Keep the colour underneath even when the thumbnail is missing or still loading.
export function renderPhotoTile(channel: Channel) {
  return `
    <span class="banner banner-solid photo-tile" aria-hidden="true"
          style="--photo:url('/photos/${channel.id}-sm.webp')"
          data-photo-src="/photos/${channel.id}-sm.webp"
          ${channel.photo?.lightInk ? 'data-dense' : ''}>
      <canvas class="photo-heat"></canvas>
      <span class="photo-color"></span>
    </span>
  `
}

function photoSlide(channel: Channel, offset: number) {
  const photo = channel.photo!
  const [x, y] = (photo.focus ?? '50% 50%').split(' ').map(value => parseFloat(value) / 100)
  const webcamOverlay =
    channel.kind === 'camera'
      ? `<div class="camera-stage-feed"${offset === 0 ? ' data-webcam-stage' : ''}></div>`
      : ''
  return `
    <figure data-photo="${channel.id}" data-offset="${offset}"
            style="--fx:${x}; --fy:${y}; --preview:url('/photos/${channel.id}-sm.webp')"
            aria-hidden="${offset !== 0}">
      <div class="photo-print">
        <img src="/photos/${channel.id}.webp" fetchpriority="${offset === 0 ? 'high' : 'low'}"
             decoding="async" width="1536" height="1024" draggable="false" lang="ja" alt="${photo.alt}" />
      </div>
      ${webcamOverlay}
    </figure>
  `
}

function nearbyPhotos(channels: Channel[], current: Channel) {
  const index = channels.indexOf(current)
  return [-1, 0, 1].flatMap(offset => {
    const channel = channels[(index + offset + channels.length) % channels.length]
    return channel?.photo ? [{ channel, offset }] : []
  })
}

export function renderPhotoStage(channels: Channel[], current: Channel, started: boolean) {
  const slides = nearbyPhotos(channels, current)
    .map(({ channel, offset }) => photoSlide(channel, offset)).join('')
  return `<div class="photo-stage${started ? ' is-original' : ''}">
    <div class="photo-window"><div class="photo-strip">${slides}</div></div>
  </div>`
}

// Keep the thumbnail painted until the full-size image can actually be drawn.
// Capture load on the menu so this also covers slides inserted during a swipe.
export function bindPhotoLoading(root: HTMLElement) {
  root.addEventListener('load', async event => {
    const image = event.target
    if (!(image instanceof HTMLImageElement) || !image.matches('.photo-print > img')) return
    try {
      await image.decode()
    } catch {
      if (!image.naturalWidth) return
    }
    if (image.isConnected) image.classList.add('is-decoded')
  }, true)
}

// Keep the two photos visible during the swipe mounted and decoded. Only the
// newly adjacent slide needs to load, outside the viewport.
export function syncPhotoStrip(strip: HTMLElement, channels: Channel[], current: Channel) {
  const remaining = new Set(strip.querySelectorAll<HTMLElement>('[data-photo]'))
  for (const { channel, offset } of nearbyPhotos(channels, current)) {
    const slide = strip.querySelector<HTMLElement>(`[data-photo="${channel.id}"]`)
    if (!slide) {
      strip.insertAdjacentHTML('beforeend', photoSlide(channel, offset))
      continue
    }
    remaining.delete(slide)
    slide.dataset.offset = String(offset)
    slide.setAttribute('aria-hidden', String(offset !== 0))
    const webcamFeed = slide.querySelector<HTMLElement>('.camera-stage-feed')
    if (webcamFeed) {
      if (offset === 0) webcamFeed.setAttribute('data-webcam-stage', '')
      else webcamFeed.removeAttribute('data-webcam-stage')
    }
    if (!offset) slide.querySelector('img')!.fetchPriority = 'high'
  }
  for (const slide of remaining) slide.remove()
}

// The stage clips the top left and the window clips the bottom right. Moving
// those two corners independently keeps the image at its natural aspect ratio.
export function syncPhotoOrigin(frame: HTMLElement, tile: {
  width: number
  height: number
  originX: number
  originY: number
}) {
  const stage = frame.querySelector<HTMLElement>('.photo-stage')!
  const w = stage.offsetWidth
  const h = stage.offsetHeight
  const { width, height, originX, originY } = tile
  // One pixel of bleed on each side covers fractional tile edges.
  const scale = Math.max(width + 2, (height + 2) * 1.5) / Math.max(w, h * 1.5)
  frame.style.setProperty('--photo-left', `${originX - width / 2}px`)
  frame.style.setProperty('--photo-top', `${originY - height / 2}px`)
  frame.style.setProperty('--photo-dx', `${width - w}px`)
  frame.style.setProperty('--photo-dy', `${height - h}px`)
  frame.style.setProperty('--photo-scale', String(scale))
  frame.style.setProperty('--photo-clip-open', photoZoomClipShape(1, 1, true))
  frame.style.setProperty(
    '--photo-clip-tile',
    photoZoomClipShape(w > 0 ? width / w : 1, h > 0 ? height / h : 1),
  )
}

function clamp(value: number, min = 0, max = 1) {
  return Math.min(max, Math.max(min, value))
}

function parseRgb(value: string): Rgb {
  const probe = document.createElement('canvas')
  probe.width = 1
  probe.height = 1
  const ctx = probe.getContext('2d')
  if (!ctx) return [255, 16, 240]
  ctx.fillStyle = '#ff10f0'
  ctx.fillStyle = value
  ctx.fillRect(0, 0, 1, 1)
  const pixel = ctx.getImageData(0, 0, 1, 1).data
  return [pixel[0]!, pixel[1]!, pixel[2]!]
}

function rgbToHsl([r, g, b]: Rgb): Rgb {
  r /= 255
  g /= 255
  b /= 255
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const l = (max + min) / 2
  if (max === min) return [0, 0, l]
  const d = max - min
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
  let h = 0
  if (max === r) h = (g - b) / d + (g < b ? 6 : 0)
  else if (max === g) h = (b - r) / d + 2
  else h = (r - g) / d + 4
  return [h / 6, s, l]
}

function hueToRgb(p: number, q: number, t: number) {
  let tone = t
  if (tone < 0) tone += 1
  if (tone > 1) tone -= 1
  if (tone < 1 / 6) return p + (q - p) * 6 * tone
  if (tone < 1 / 2) return q
  if (tone < 2 / 3) return p + (q - p) * (2 / 3 - tone) * 6
  return p
}

function hslToRgb(h: number, s: number, l: number): Rgb {
  if (s === 0) {
    const v = Math.round(l * 255)
    return [v, v, v]
  }
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s
  const p = 2 * l - q
  return [
    Math.round(hueToRgb(p, q, h + 1 / 3) * 255),
    Math.round(hueToRgb(p, q, h) * 255),
    Math.round(hueToRgb(p, q, h - 1 / 3) * 255),
  ]
}

function heatStops(base: Rgb, dense: boolean): Rgb[] {
  const [h, s] = rgbToHsl(base)
  const sat = clamp(Math.max(s, 0.78))
  // Bright areas keep the swatch. Shadows take the false-color shift.
  const span = dense ? 0.72 : 1
  return [
    hslToRgb((h - 0.18 * span + 1) % 1, sat, dense ? 0.3 : 0.24),
    hslToRgb((h - 0.1 * span + 1) % 1, sat, 0.38),
    hslToRgb((h - 0.04 * span + 1) % 1, sat, 0.48),
    hslToRgb(h, sat, 0.54),
    hslToRgb((h + 0.03 * span) % 1, sat, 0.58),
    hslToRgb((h + 0.06 * span) % 1, clamp(sat + 0.02), 0.64),
    hslToRgb(h, 0.55, 0.68),
    hslToRgb(h, 0.38, 0.82),
  ]
}

function contourRgb(base: Rgb, t: number, dense: boolean): Rgb {
  const [h, s] = rgbToHsl(base)
  const sat = clamp(Math.max(s, 0.8))
  return hslToRgb((h + (dense ? 0.26 : 0.32)) % 1, sat, 0.42 + t * 0.26)
}

function blurField(src: Float32Array, width: number, height: number, radius: number) {
  const tmp = new Float32Array(src.length)
  const out = new Float32Array(src.length)
  const span = radius * 2 + 1
  for (let y = 0; y < height; y++) {
    let sum = 0
    for (let x = -radius; x <= radius; x++) sum += src[y * width + clamp(x, 0, width - 1)]!
    for (let x = 0; x < width; x++) {
      tmp[y * width + x] = sum / span
      const leave = src[y * width + clamp(x - radius, 0, width - 1)]!
      const enter = src[y * width + clamp(x + radius + 1, 0, width - 1)]!
      sum += enter - leave
    }
  }
  for (let x = 0; x < width; x++) {
    let sum = 0
    for (let y = -radius; y <= radius; y++) sum += tmp[clamp(y, 0, height - 1) * width + x]!
    for (let y = 0; y < height; y++) {
      out[y * width + x] = sum / span
      const leave = tmp[clamp(y - radius, 0, height - 1) * width + x]!
      const enter = tmp[clamp(y + radius + 1, 0, height - 1) * width + x]!
      sum += enter - leave
    }
  }
  return out
}

function grain(x: number, y: number) {
  const n = Math.imul(x, 374761393) + Math.imul(y, 668265263)
  return ((n >>> 0) % 1000) / 1000 - 0.5
}

function sampleStops(stops: Rgb[], t: number): Rgb {
  const x = clamp(t) * (stops.length - 1)
  const i = Math.min(stops.length - 2, Math.floor(x))
  const f = x - i
  const a = stops[i]!
  const b = stops[i + 1]!
  return [
    Math.round(a[0] + (b[0] - a[0]) * f),
    Math.round(a[1] + (b[1] - a[1]) * f),
    Math.round(a[2] + (b[2] - a[2]) * f),
  ]
}

function loadImage(src: string) {
  const cached = imageCache.get(src)
  if (cached) return cached
  const pending = new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image()
    image.decoding = 'async'
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error(`Failed to load ${src}`))
    image.src = src
  })
  imageCache.set(src, pending)
  return pending
}

function paintHeat(tile: HTMLElement, image: HTMLImageElement) {
  const canvas = tile.querySelector<HTMLCanvasElement>('.photo-heat')
  if (!canvas) return
  // The heat is blurred on the tile, so paint below thumbnail resolution.
  const scale = Math.min(1, 240 / image.naturalWidth)
  const width = Math.max(1, Math.round(image.naturalWidth * scale))
  const height = Math.max(1, Math.round(image.naturalHeight * scale))
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) return
  ctx.drawImage(image, 0, 0, width, height)
  const frame = ctx.getImageData(0, 0, width, height)
  const pixels = frame.data
  const lum = new Float32Array(width * height)
  for (let i = 0, p = 0; i < pixels.length; i += 4, p++) {
    lum[p] = (0.2126 * pixels[i]! + 0.7152 * pixels[i + 1]! + 0.0722 * pixels[i + 2]!) / 255
  }
  const dense = tile.hasAttribute('data-dense')
  const soft = blurField(lum, width, height, dense ? 2 : 3)
  let min = 1
  let max = 0
  for (let i = 0; i < soft.length; i++) {
    const value = soft[i]!
    if (value < min) min = value
    if (value > max) max = value
  }
  const span = Math.max(0.22, max - min)
  const tone = new Float32Array(soft.length)
  for (let i = 0; i < soft.length; i++) {
    const normalized = clamp((soft[i]! - min) / span)
    const mild = clamp((soft[i]! - 0.4) * 1.35 + 0.5)
    tone[i] = (mild * 0.62 + normalized * 0.38) * 0.9
  }
  const base = parseRgb(getComputedStyle(tile).backgroundColor)
  const stops = heatStops(base, dense)
  const steps = dense ? 5 : 6
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const p = y * width + x
      const stretched = tone[p]!
      const band = Math.min(steps - 1, Math.floor(stretched * steps))
      const mapped = stretched * 0.58 + (band / (steps - 1)) * 0.42
      let [r, g, b] = sampleStops(stops, mapped)
      const left = tone[y * width + Math.max(0, x - 1)]!
      const right = tone[y * width + Math.min(width - 1, x + 1)]!
      const up = tone[Math.max(0, y - 1) * width + x]!
      const down = tone[Math.min(height - 1, y + 1) * width + x]!
      const edge = clamp(Math.hypot(right - left, down - up) * 5.4)
      const bandEdge = [left, right, up, down].some(value => (
        Math.min(steps - 1, Math.floor(value * steps)) !== band
      ))
      const rim = Math.max(edge, bandEdge ? 0.48 : 0)
      if (rim > 0.12) {
        const outline = contourRgb(base, mapped, dense)
        const mix = rim * (dense ? 0.34 : 0.5)
        r = Math.round(r + (outline[0] - r) * mix)
        g = Math.round(g + (outline[1] - g) * mix)
        b = Math.round(b + (outline[2] - b) * mix)
      }
      if (mapped > 0.86) {
        const glow = (mapped - 0.86) / 0.14
        r = Math.round(r + (255 - r) * glow * 0.18)
        g = Math.round(g + (255 - g) * glow * 0.18)
        b = Math.round(b + (255 - b) * glow * 0.18)
      }
      const noise = grain(x, y) * (dense ? 16 : 26)
      const i = p * 4
      pixels[i] = clamp(r + noise, 0, 255)
      pixels[i + 1] = clamp(g + noise, 0, 255)
      pixels[i + 2] = clamp(b + noise, 0, 255)
    }
  }
  ctx.putImageData(frame, 0, 0)
  tile.classList.add('is-heat-ready')
}

function heatEnabled() {
  return document.documentElement.dataset.style !== 'classic'
}

function settleDevelop(channel: HTMLElement) {
  channel.classList.remove('is-photo-wake', 'is-photo-page')
}

function armDevelop(channel: HTMLElement, kind: 'wake' | 'page') {
  if (reduceMotion.matches || !heatEnabled()) {
    settleDevelop(channel)
    return
  }
  channel.classList.add(kind === 'wake' ? 'is-photo-wake' : 'is-photo-page')
  const target = channel.querySelector('.photo-color, .disc-spin-wrap')
  if (!target) return
  const onEnd = (event: Event) => {
    if (event.target !== target) return
    target.removeEventListener('animationend', onEnd)
    settleDevelop(channel)
  }
  target.addEventListener('animationend', onEnd)
}

export async function syncPhotoHeats(scope: ParentNode) {
  const tiles = [...scope.querySelectorAll<HTMLElement>('.photo-tile')]
  if (!heatEnabled()) {
    tiles.forEach(tile => tile.classList.remove('is-heat-ready'))
    scope.querySelectorAll<HTMLElement>('.channel.is-photo-wake, .channel.is-photo-page')
      .forEach(settleDevelop)
    return
  }
  await Promise.all(tiles.map(async tile => {
    const src = tile.dataset.photoSrc
    if (!src) return
    try {
      paintHeat(tile, await loadImage(src))
    } catch {
      tile.classList.remove('is-heat-ready')
      const channel = tile.closest<HTMLElement>('.channel')
      if (channel) settleDevelop(channel)
    }
  }))
}

export function wakePhotoTiles(scope: ParentNode) {
  if (reduceMotion.matches || !heatEnabled()) return
  scope.querySelectorAll<HTMLElement>(
    '.channel-page.is-initial-page .channel:has(.photo-tile, .banner-disc), .channel-col.is-initial-peek .channel:has(.photo-tile, .banner-disc)',
  ).forEach(channel => armDevelop(channel, 'wake'))
}

export function developPagedPhotos(rail: HTMLElement, previouslyOffpage: Set<string>) {
  if (reduceMotion.matches || !heatEnabled()) return
  rail.querySelectorAll<HTMLElement>('.channel-col').forEach(col => {
    const index = col.dataset.colIndex
    if (!index || !previouslyOffpage.has(index) || col.classList.contains('is-offpage')) return
    col.querySelectorAll<HTMLElement>('.channel:has(.photo-tile, .banner-disc)').forEach(channel => {
      armDevelop(channel, 'page')
    })
  })
}

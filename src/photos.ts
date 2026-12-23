import type { Channel } from './data'
import './photos.css'

// When tabbing with a stationary mouse, tint only the keyboard target.
const root = document.documentElement
window.addEventListener('keydown', event => {
  if (event.key === 'Tab') root.classList.add('photo-keyboard')
})
window.addEventListener('pointermove', () => {
  root.classList.remove('photo-keyboard')
}, { passive: true })

// Keep the colour underneath even when the thumbnail is missing or still loading.
export function renderPhotoTile(channel: Channel) {
  return `
    <span class="banner banner-solid photo-tile" aria-hidden="true"
          style="--photo:url('/photos/${channel.id}-sm.webp')">
      <span class="photo-ink${channel.photo?.lightInk ? ' is-light' : ''}"></span>
      <span class="photo-color"></span>
    </span>
  `
}

function photoSlide(channel: Channel, offset: number) {
  const photo = channel.photo!
  const [x, y] = (photo.focus ?? '50% 50%').split(' ').map(value => parseFloat(value) / 100)
  return `
    <figure data-photo="${channel.id}" data-offset="${offset}"
            style="--fx:${x}; --fy:${y}; --preview:url('/photos/${channel.id}-sm.webp')"
            aria-hidden="${offset !== 0}">
      <div class="photo-print">
        <img src="/photos/${channel.id}.webp" fetchpriority="${offset === 0 ? 'high' : 'low'}"
             decoding="async" width="1536" height="1024" draggable="false" lang="ja" alt="${photo.alt}" />
      </div>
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
  if (started) {
    return `<div class="photo-original">
      <img src="/photos/${current.id}.webp" draggable="false" lang="ja" alt="${current.photo!.alt}" />
    </div>`
  }
  const slides = nearbyPhotos(channels, current)
    .map(({ channel, offset }) => photoSlide(channel, offset)).join('')
  return `<div class="photo-stage">
    <div class="photo-window"><div class="photo-strip">${slides}</div></div>
  </div>`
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
}

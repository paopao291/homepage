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
  return `
    <figure data-photo="${channel.id}" data-offset="${offset}"
            style="--focus:${photo.focus ?? 'center'}; --preview:url('/photos/${channel.id}-sm.webp')"
            aria-hidden="${offset !== 0}">
      <img src="/photos/${channel.id}.webp" fetchpriority="${offset === 0 ? 'high' : 'low'}"
           width="1536" height="1024" draggable="false" lang="ja" alt="${photo.alt}" />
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
  return `<div class="photo-stage"><div class="photo-strip">${slides}</div></div>`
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

// Preserve the current fade at the tile end of the reversible zoom.
export function syncPhotoOrigin(frame: HTMLElement, tile: HTMLElement | null) {
  frame.querySelector(':scope > .photo-tile')?.remove()
  const source = tile?.querySelector<HTMLElement>('.photo-tile')
  if (!source) return
  const copy = source.cloneNode(true) as HTMLElement
  const color = source.querySelector<HTMLElement>('.photo-color')!
  copy.querySelector<HTMLElement>('.photo-color')!.style.opacity = getComputedStyle(color).opacity
  frame.appendChild(copy)
}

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

export function renderPhotoStage(channel: Channel, started: boolean) {
  const src = `/photos/${channel.id}.webp`
  const image = `<img src="${src}" width="1536" height="1024" draggable="false" lang="ja" alt="${started ? '' : channel.photo?.alt}" />`
  if (started) {
    return `
      <article class="channel-app-sheet photo-notes">
        <div class="channel-app-header">
          <span class="channel-app-dot" style="--dot:${channel.accent}"></span>
          <h3>${channel.title}</h3>
          <span class="mock-badge">${channel.genre}</span>
        </div>
        ${image}
        <p class="channel-app-lead" lang="ja">${channel.photo?.alt}</p>
      </article>
    `
  }

  return `
    <div class="stage-fullbleed photo-stage">
      <figure>
        ${image}
        <figcaption>${channel.title}<span>${channel.genre}</span></figcaption>
      </figure>
    </div>
  `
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

/**
 * 7-segment LCD digit renderer matched to the authentic Wii Menu Clock Numbers sheet
 * (upright hexagonal segments, hooked '7', circular colon dots).
 */
const DIGIT_MAP: Record<string, string> = {
  '0': 'abcdef',
  '1': 'bc',
  '2': 'abdeg',
  '3': 'abcdg',
  '4': 'bcfg',
  '5': 'acdfg',
  '6': 'acdefg',
  '7': 'abcf',
  '8': 'abcdefg',
  '9': 'abcdfg',
}

function renderSevenSegDigit(digit: string): string {
  const on = DIGIT_MAP[digit] ?? ''
  const cls = (seg: string) => (on.includes(seg) ? 'seg is-on' : 'seg')
  // Authentic Wii Clock Numbers geometry (28x44 upright, plump 45-deg mitered hexagonal bars)
  return `
    <svg class="lcd-digit" viewBox="0 0 28 44" aria-hidden="true">
      <polygon class="${cls('a')}" points="7.5,1.5 20.5,1.5 23,4 20.5,6.5 7.5,6.5 5,4" />
      <polygon class="${cls('b')}" points="24,5.2 26.5,7.7 26.5,18.3 24,20.8 21.5,18.3 21.5,7.7" />
      <polygon class="${cls('c')}" points="24,23.2 26.5,25.7 26.5,36.3 24,38.8 21.5,36.3 21.5,25.7" />
      <polygon class="${cls('d')}" points="7.5,37.5 20.5,37.5 23,40 20.5,42.5 7.5,42.5 5,40" />
      <polygon class="${cls('e')}" points="4,23.2 6.5,25.7 6.5,36.3 4,38.8 1.5,36.3 1.5,25.7" />
      <polygon class="${cls('f')}" points="4,5.2 6.5,7.7 6.5,18.3 4,20.8 1.5,18.3 1.5,7.7" />
      <polygon class="${cls('g')}" points="7.5,19.5 20.5,19.5 23,22 20.5,24.5 7.5,24.5 5,22" />
    </svg>
  `
}

export function renderSevenSegClock(hours: string, minutes: string): string {
  const h0 = hours[0] ?? '0'
  const h1 = hours[1] ?? '0'
  const m0 = minutes[0] ?? '0'
  const m1 = minutes[1] ?? '0'
  return `
    <span class="lcd-group">${renderSevenSegDigit(h0)}${renderSevenSegDigit(h1)}</span>
    <span class="lcd-colon" aria-hidden="true"><i></i><i></i></span>
    <span class="lcd-group">${renderSevenSegDigit(m0)}${renderSevenSegDigit(m1)}</span>
  `
}

/**
 * Wii Menu page arrow — cropped from Spriters Resource "Buttons & Miscellaneous"
 * (https://www.spriters-resource.com/wii/wiimenu/asset/68370/), ~33×52 ice-blue kite.
 */
export function renderWiiArrow(dir: 'prev' | 'next'): string {
  const src = dir === 'prev' ? '/ui/arrow-prev.png' : '/ui/arrow-next.png'
  return `<img class="wii-arrow-img" src="${src}" alt="" draggable="false" />`
}

/**
 * Glossy Wii SD Card button — high-res remaster of real Wii Menu bottom-left SD icon
 */
export const sdCardSvg = `
  <img class="sd-svg" src="/ui/sd-card.png" alt="" draggable="false" />
`

/**
 * Shared normalized CRT pillow-curve coordinates for Wii Menu channel thumbnails.
 * Tuned to match the subtle convex bow and balanced corner radius of real Wii tiles.
 */
const TILE_CURVE_SEGMENTS: Array<[number, number, number, number, number, number]> = [
  // Top-right quadrant
  [0.74, 0.008, 0.885, 0.011, 0.938, 0.028],
  [0.972, 0.042, 0.985, 0.095, 0.99, 0.2],
  [0.993, 0.295, 0.994, 0.398, 0.994, 0.5],
  // Bottom-right quadrant
  [0.994, 0.602, 0.993, 0.705, 0.99, 0.8],
  [0.985, 0.905, 0.972, 0.958, 0.938, 0.972],
  [0.885, 0.989, 0.74, 0.992, 0.5, 0.992],
  // Bottom-left quadrant
  [0.26, 0.992, 0.115, 0.989, 0.062, 0.972],
  [0.028, 0.958, 0.015, 0.905, 0.01, 0.8],
  [0.007, 0.705, 0.006, 0.602, 0.006, 0.5],
  // Top-left quadrant
  [0.006, 0.398, 0.007, 0.295, 0.01, 0.2],
  [0.015, 0.095, 0.028, 0.042, 0.062, 0.028],
  [0.115, 0.011, 0.26, 0.008, 0.5, 0.008],
]

/**
 * Authentic 16:9 Wii Channel Border aperture traced from the original sprite,
 * then expanded toward the edges so the settled black rim stays thin
 * (~0.6% inset; ref capture reads ~0.4%, raw sprite trace was ~1.4%).
 */
const CHANNEL_CURVE_SEGMENTS: Array<[number, number, number, number, number, number]> = [
  // Top-right quadrant
  [0.7162, 0.006, 0.8624, 0.0095, 0.9273, 0.0173],
  [0.9692, 0.023, 0.987, 0.0647, 0.9908, 0.1785],
  [0.9934, 0.28, 0.994, 0.3928, 0.994, 0.5],
  // Bottom-right quadrant
  [0.994, 0.6072, 0.9934, 0.72, 0.9908, 0.8215],
  [0.987, 0.9353, 0.9692, 0.977, 0.9273, 0.9827],
  [0.8624, 0.9905, 0.7162, 0.994, 0.5, 0.994],
  // Bottom-left quadrant
  [0.2838, 0.994, 0.1376, 0.9905, 0.0727, 0.9827],
  [0.0308, 0.977, 0.013, 0.9353, 0.0092, 0.8215],
  [0.0066, 0.72, 0.006, 0.6072, 0.006, 0.5],
  // Top-left quadrant
  [0.006, 0.3928, 0.0066, 0.28, 0.0092, 0.1785],
  [0.013, 0.0647, 0.0308, 0.023, 0.0727, 0.0173],
  [0.1376, 0.0095, 0.2838, 0.006, 0.5, 0.006],
]

function buildNormalizedPath(
  startY: number,
  segments: Array<[number, number, number, number, number, number]>,
  scaleX: number,
  scaleY: number,
): string {
  const fmt = (n: number) => Number(n.toFixed(4))
  const start = `M ${fmt(0.5 * scaleX)},${fmt(startY * scaleY)}`
  const curves = segments
    .map(
      ([x1, y1, x2, y2, x, y]) =>
        `C ${fmt(x1 * scaleX)},${fmt(y1 * scaleY)} ${fmt(x2 * scaleX)},${fmt(y2 * scaleY)} ${fmt(x * scaleX)},${fmt(y * scaleY)}`,
    )
    .join(' ')
  return `${start} ${curves} Z`
}

const TILE_CLIP_D = buildNormalizedPath(0.008, TILE_CURVE_SEGMENTS, 1, 1)
const CHANNEL_CLIP_D = buildNormalizedPath(0.006, CHANNEL_CURVE_SEGMENTS, 1, 1)

/** Global hidden SVG defs providing the Wii tile & channel CRT pillow clipPaths */
export const wiiTileDefsSvg = `
  <svg class="svg-defs" width="0" height="0" aria-hidden="true">
    <defs>
      <clipPath id="wiiTileClip" clipPathUnits="objectBoundingBox">
        <path d="${TILE_CLIP_D}" />
      </clipPath>
      <clipPath id="wiiChannelClip" clipPathUnits="objectBoundingBox">
        <path d="${CHANNEL_CLIP_D}" />
      </clipPath>
    </defs>
  </svg>
`

const TILE_FRAME_D = buildNormalizedPath(0.008, TILE_CURVE_SEGMENTS, 280, 189)

/**
 * Crisp vector CRT pillow rim matching the Wii Menu reference (transparent corners, subtle silver border).
 */
export const wiiTileFrameSvg = `
  <svg class="tile-frame-img" viewBox="0 0 280 189" preserveAspectRatio="none" aria-hidden="true">
    <path
      d="${TILE_FRAME_D}"
      fill="none"
      stroke="var(--tile-frame-hi, rgba(255, 255, 255, 0.72))"
      stroke-width="3.2"
    />
    <path
      d="${TILE_FRAME_D}"
      fill="none"
      stroke="var(--tile-frame-rim, #98a2ab)"
      stroke-width="2.8"
    />
  </svg>
`

/**
 * Clean flat-grey envelope silhouette matching the real Wii Menu bottom-right Message Board orb.
 */
export const mailOrbSvg = `
  <svg class="orb-mail-svg" viewBox="0 0 58 40" aria-hidden="true">
    <defs>
      <mask id="wiiMailCutout">
        <rect x="0" y="0" width="58" height="40" fill="#ffffff"/>
        <path
          d="M-1 2 L29 22.5 L59 2"
          fill="none"
          stroke="#000000"
          stroke-width="4.2"
          stroke-linejoin="miter"
          stroke-linecap="square"
        />
      </mask>
    </defs>
    <rect x="2" y="2" width="54" height="36" rx="1.6" fill="var(--orb-icon-fill, #8c939a)" mask="url(#wiiMailCutout)"/>
  </svg>
`

/**
 * Full-bleed Wii Channel Tile Artwork.
 * Slot 1 is the authentic Disc Channel; other slots are mock game channels.
 */
export function renderChannelBanner(id: string): string {
  switch (id) {
    case 'disc':
      // Metallic silver empty disc matching the Wii Menu reference
      return `
        <div class="banner banner-disc">
          <div class="disc-spin-wrap">
            <img class="mini-wii-disc" src="/ui/wii-silver-disc.png" alt="" draggable="false" />
          </div>
        </div>
      `

    case 'game-01':
      return `
        <div class="banner banner-starlight">
          <div class="sl-sky" aria-hidden="true">
            <i class="sl-star s1"></i><i class="sl-star s2"></i><i class="sl-star s3"></i>
            <i class="sl-star s4"></i><i class="sl-star s5"></i><i class="sl-star s6"></i>
            <i class="sl-star s7"></i><i class="sl-star s8"></i>
            <span class="sl-moon"></span>
            <span class="sl-island a"></span>
            <span class="sl-island b"></span>
            <span class="sl-runner"></span>
          </div>
          <div class="sl-title">
            <span class="sl-title-main">STARLIGHT</span>
            <span class="sl-title-sub">RUN</span>
          </div>
        </div>
      `

    case 'game-02':
      return `
        <div class="banner banner-photo">
          <div class="photo-title">PAPER GARDEN</div>
          <div class="photo-cards" aria-hidden="true">
            <div class="polaroid p1"><span class="pol-art art-ink">01</span></div>
            <div class="polaroid p2"><span class="pol-art art-rose">02</span></div>
            <div class="polaroid p3"><span class="pol-art art-gold">03</span></div>
          </div>
        </div>
      `

    case 'game-03':
      return `
        <div class="banner banner-homebrew">
          <svg class="hb-wave hb-wave-back" viewBox="0 0 240 40" preserveAspectRatio="none" aria-hidden="true">
            <path d="M0,18 Q30,4 60,18 T120,18 T180,18 T240,18 L240,40 L0,40 Z" fill="rgba(255,255,255,0.22)"/>
          </svg>
          <svg class="hb-wave hb-wave-front" viewBox="0 0 240 40" preserveAspectRatio="none" aria-hidden="true">
            <path d="M0,22 Q30,8 60,22 T120,22 T180,22 T240,22 L240,40 L0,40 Z" fill="rgba(16,115,152,0.55)"/>
          </svg>
          <div class="hb-bubbles" aria-hidden="true">
            <i></i><i></i><i></i><i></i><i></i>
          </div>
          <div class="hb-copy">
            <span class="hb-small">the</span>
            <span class="hb-big">DEEP WAVE</span>
            <span class="hb-sub">channel</span>
          </div>
        </div>
      `

    case 'game-04':
      return `
        <div class="banner banner-news">
          <div class="news-grid-bg" aria-hidden="true"></div>
          <div class="news-title">VERDANT QUEST</div>
          <div class="news-ticker" aria-hidden="true">STAGE 01 · WORLD MAP</div>
        </div>
      `

    case 'game-05':
      return `
        <div class="banner banner-game">
          <div class="game-ring" aria-hidden="true"></div>
          <svg class="game-pad" viewBox="0 0 96 56" aria-hidden="true">
            <rect x="8" y="10" width="80" height="36" rx="18" fill="rgba(255,255,255,0.92)" stroke="#a31d36" stroke-width="2.5"/>
            <path d="M27 28h-8m4-4v8" stroke="#c82946" stroke-width="3.5" stroke-linecap="round"/>
            <circle cx="65" cy="24" r="3.5" fill="#e53e5b"/>
            <circle cx="74" cy="31" r="3.5" fill="#49bce9"/>
            <circle cx="48" cy="28" r="2.2" fill="#9aa5ad"/>
          </svg>
          <div class="game-title">CRIMSON ARCADE</div>
        </div>
      `

    case 'game-06':
      return `
        <div class="banner banner-shop">
          <div class="shop-icon-wrap" aria-hidden="true">
            <svg viewBox="0 0 72 64">
              <defs>
                <linearGradient id="shopBlue" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stop-color="#4cc8fa"/>
                  <stop offset="100%" stop-color="#0f95d6"/>
                </linearGradient>
              </defs>
              <path d="M24 20 C24 10 48 10 48 20" fill="none" stroke="#1698d8" stroke-width="4" stroke-linecap="round"/>
              <rect x="14" y="18" width="44" height="38" rx="6" fill="url(#shopBlue)"/>
              <text x="36" y="42" text-anchor="middle" font-family="'Nunito', sans-serif" font-weight="800" font-size="14" fill="#ffffff">SKY</text>
            </svg>
          </div>
          <div class="shop-title">SKY SHOP</div>
        </div>
      `

    case 'game-07':
      return `
        <div class="banner banner-github">
          <div class="gh-emblem">
            <svg viewBox="0 0 64 64" aria-hidden="true">
              <rect x="8" y="8" width="22" height="22" rx="5" fill="#545bc4"/>
              <rect x="34" y="8" width="22" height="22" rx="5" fill="#8289e6"/>
              <rect x="8" y="34" width="22" height="22" rx="5" fill="#8289e6"/>
              <rect x="34" y="34" width="22" height="22" rx="5" fill="#545bc4" opacity="0.45"/>
            </svg>
          </div>
          <div class="gh-label">MONO BLOCKS</div>
        </div>
      `

    case 'game-08':
      return `
        <div class="banner banner-sun">
          <div class="sun-orb" aria-hidden="true"></div>
          <div class="sun-title">SUNNY DROP</div>
        </div>
      `

    case 'game-09':
      return `
        <div class="banner banner-tokio">
          <div class="tokio-skyline" aria-hidden="true">
            <i></i><i></i><i></i><i></i><i></i><i></i><i></i>
          </div>
          <div class="tokio-title">NIGHT METRO</div>
        </div>
      `

    case 'game-10':
      return `
        <div class="banner banner-cat">
          <svg class="cat-face" viewBox="0 0 90 72" aria-hidden="true">
            <path d="M18 58 C18 32 28 22 45 22 C62 22 72 32 72 58 Z" fill="#fff6eb" stroke="#b37846" stroke-width="3"/>
            <path d="M22 30 L16 10 L35 22 Z" fill="#fff6eb" stroke="#b37846" stroke-width="3" stroke-linejoin="round"/>
            <path d="M68 30 L74 10 L55 22 Z" fill="#fff6eb" stroke="#b37846" stroke-width="3" stroke-linejoin="round"/>
            <circle cx="35" cy="40" r="3.5" fill="#5e3d24"/>
            <circle cx="55" cy="40" r="3.5" fill="#5e3d24"/>
            <path d="M41 47 Q45 51 49 47" fill="none" stroke="#5e3d24" stroke-width="2.6" stroke-linecap="round"/>
          </svg>
          <div class="cat-title">NEKO ROOM</div>
        </div>
      `

    case 'camera':
      return `
        <div class="banner banner-camera">
          <div class="cam-art" aria-hidden="true">
            <span class="cam-glow"></span>
            <span class="cam-pointer p2"></span>
            <span class="cam-pointer p3"></span>
            <span class="cam-mini-lens"><i></i></span>
          </div>
          <div class="cam-copy">
            <span class="cam-kicker">SYSTEM</span>
            <span class="cam-title">CAMERA</span>
            <span class="cam-sub">Finger Pointer</span>
          </div>
        </div>
      `

    default:
      return `<div class="banner banner-default"></div>`
  }
}

/**
 * Rich Hero Visual inside the Channel Preview Stage (with reflective floor mirror).
 */
export function renderChannelHeroVisual(id: string, accent: string): string {
  if (id === 'disc') {
    // Authentic Disc Channel hero: large Wii Disc + smaller GameCube Disc side-by-side
    return `
      <div class="hero-discs">
        <span class="hero-disc-slot is-wii">
          <img class="hero-wii-disc" src="/ui/wii-disc.png" alt="" draggable="false" />
        </span>
        <span class="hero-disc-slot is-gc">
          <img class="hero-gc-disc" src="/ui/gc-disc.png" alt="" draggable="false" />
        </span>
      </div>
    `
  }

  return `
    <div class="hero-card-showcase" style="--accent:${accent}">
      ${renderChannelBanner(id)}
    </div>
  `
}

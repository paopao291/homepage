/**
 * 7-segment LCD digit renderer for the authentic Wii Menu clock (e.g. "19 52").
 */
const DIGIT_MAP: Record<string, string> = {
  '0': 'abcdef',
  '1': 'bc',
  '2': 'abdeg',
  '3': 'abcdg',
  '4': 'bcfg',
  '5': 'acdfg',
  '6': 'acdefg',
  '7': 'abc',
  '8': 'abcdefg',
  '9': 'abcdfg',
}

function renderSevenSegDigit(digit: string): string {
  const on = DIGIT_MAP[digit] ?? ''
  const cls = (seg: string) => (on.includes(seg) ? 'seg is-on' : 'seg')
  // Authentic Wii LCD geometry: sleek vertical proportions with crisp mitered gaps
  return `
    <svg class="lcd-digit" viewBox="0 0 28 50" aria-hidden="true">
      <polygon class="${cls('a')}" points="6,2.5 22,2.5 19,7.5 9,7.5" />
      <polygon class="${cls('b')}" points="24,4.5 26.5,7 25,22.5 22.5,24 20.2,21.5 21.4,8.8" />
      <polygon class="${cls('c')}" points="22.5,26 24.8,27.5 23.2,43 20.8,45.5 18.4,41.2 19.8,28.5" />
      <polygon class="${cls('d')}" points="4.5,47.5 19.5,47.5 17,42.5 7.5,42.5" />
      <polygon class="${cls('e')}" points="5.2,26 7.8,28.5 6.6,41.2 3.8,45.5 1.8,43 3.2,27.5" />
      <polygon class="${cls('f')}" points="5.8,4.5 8.8,8.8 7.6,21.5 5,24 2.8,22.5 4.2,7" />
      <polygon class="${cls('g')}" points="6.8,25 9.2,22.2 19.2,22.2 21.2,25 18.8,27.8 8.8,27.8" />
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
 * Glossy Wii-style ice-blue page/channel navigation arrow
 */
export function renderWiiArrow(dir: 'prev' | 'next'): string {
  const gradId = `wiiArrowGrad-${dir}`
  const shineId = `wiiArrowShine-${dir}`
  if (dir === 'prev') {
    return `
      <svg class="wii-arrow-svg" viewBox="0 0 38 64" aria-hidden="true">
        <defs>
          <linearGradient id="${gradId}" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#e8f9ff"/>
            <stop offset="44%" stop-color="#a2e3ff"/>
            <stop offset="52%" stop-color="#5ccaf6"/>
            <stop offset="100%" stop-color="#b4ebff"/>
          </linearGradient>
          <linearGradient id="${shineId}" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="rgba(255,255,255,0.9)"/>
            <stop offset="100%" stop-color="rgba(255,255,255,0.08)"/>
          </linearGradient>
        </defs>
        <path
          d="M32 6 L7 32 L32 58 L26.5 32 Z"
          fill="url(#${gradId})"
          stroke="#185d94"
          stroke-width="2.4"
          stroke-linejoin="round"
        />
        <path
          d="M28.5 11.5 L11 32 L24 32 L26.5 21 Z"
          fill="url(#${shineId})"
        />
      </svg>
    `
  }
  return `
    <svg class="wii-arrow-svg" viewBox="0 0 38 64" aria-hidden="true">
      <defs>
        <linearGradient id="${gradId}" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#e8f9ff"/>
          <stop offset="44%" stop-color="#a2e3ff"/>
          <stop offset="52%" stop-color="#5ccaf6"/>
          <stop offset="100%" stop-color="#b4ebff"/>
        </linearGradient>
        <linearGradient id="${shineId}" x1="1" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="rgba(255,255,255,0.9)"/>
          <stop offset="100%" stop-color="rgba(255,255,255,0.08)"/>
        </linearGradient>
      </defs>
      <path
        d="M6 6 L31 32 L6 58 L11.5 32 Z"
        fill="url(#${gradId})"
        stroke="#185d94"
        stroke-width="2.4"
        stroke-linejoin="round"
      />
      <path
        d="M9.5 11.5 L27 32 L14 32 L11.5 21 Z"
        fill="url(#${shineId})"
      />
    </svg>
  `
}

/**
 * Glossy Wii SD Card button SVG — faithful to real Wii Menu bottom-left SD icon
 */
export const sdCardSvg = `
  <svg class="sd-svg" viewBox="0 0 42 54" aria-hidden="true">
    <defs>
      <linearGradient id="sdBody" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#ffffff"/>
        <stop offset="48%" stop-color="#eef5fa"/>
        <stop offset="100%" stop-color="#d4e4ef"/>
      </linearGradient>
      <linearGradient id="sdTopGloss" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="rgba(255,255,255,0.95)"/>
        <stop offset="100%" stop-color="rgba(255,255,255,0.1)"/>
      </linearGradient>
    </defs>
    <path
      d="M14 5 H35 C37.2 5 39 6.8 39 9 V47 C39 49.2 37.2 51 35 51 H9 C6.8 51 5 49.2 5 47 V16 L14 5 Z"
      fill="rgba(75, 110, 135, 0.22)"
      transform="translate(1.2, 1.8)"
    />
    <path
      d="M13 3.5 H35 C37.2 3.5 39 5.3 39 7.5 V46.5 C39 48.7 37.2 50.5 35 50.5 H8 C5.8 50.5 4 48.7 4 46.5 V15 L13 3.5 Z"
      fill="url(#sdBody)"
      stroke="#49bce9"
      stroke-width="2.4"
      stroke-linejoin="round"
    />
    <path
      d="M13.5 5.5 H34.5 C35.8 5.5 37 6.7 37 8 V22 H6 V15.5 L13.5 5.5 Z"
      fill="url(#sdTopGloss)"
    />
    <rect x="8.5" y="19" width="25" height="23" rx="2.5" fill="#2aa3dc" opacity="0.12"/>
    <text x="21" y="34.5" text-anchor="middle" font-family="'Nunito', sans-serif" font-weight="800" font-size="13.5" fill="#1d93cf" letter-spacing="-0.6">SD</text>
    <path d="M16.5 8.5 V13.5 M21.5 8.5 V13.5 M26.5 8.5 V13.5 M31.5 8.5 V13.5" stroke="#8ecde8" stroke-width="1.8" stroke-linecap="round"/>
  </svg>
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

function buildTilePath(scaleX: number, scaleY: number): string {
  const fmt = (n: number) => Number(n.toFixed(4))
  const start = `M ${fmt(0.5 * scaleX)},${fmt(0.008 * scaleY)}`
  const curves = TILE_CURVE_SEGMENTS.map(
    ([x1, y1, x2, y2, x, y]) =>
      `C ${fmt(x1 * scaleX)},${fmt(y1 * scaleY)} ${fmt(x2 * scaleX)},${fmt(y2 * scaleY)} ${fmt(x * scaleX)},${fmt(y * scaleY)}`,
  ).join(' ')
  return `${start} ${curves} Z`
}

const TILE_CLIP_D = buildTilePath(1, 1)
const TILE_STROKE_D = buildTilePath(240, 162)

/** Global hidden SVG defs providing the CRT pillow clipPath & bevel gradients */
export const wiiTileDefsSvg = `
  <svg class="svg-defs" width="0" height="0" aria-hidden="true">
    <defs>
      <clipPath id="wiiTileClip" clipPathUnits="objectBoundingBox">
        <path d="${TILE_CLIP_D}" />
      </clipPath>
      <linearGradient id="wiiBezelIdle" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#8f989f"/>
        <stop offset="50%" stop-color="#a5aeb5"/>
        <stop offset="100%" stop-color="#c3cbd1"/>
      </linearGradient>
      <linearGradient id="wiiBezelHover" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#6dd6ff"/>
        <stop offset="50%" stop-color="#2bb5f4"/>
        <stop offset="100%" stop-color="#58ceff"/>
      </linearGradient>
    </defs>
  </svg>
`

/** Vector bezel overlay matching the exact CRT pillow silhouette of each tile */
export const wiiTileFrameSvg = `
  <svg class="tile-frame-svg" viewBox="0 0 240 162" preserveAspectRatio="none" aria-hidden="true">
    <path class="tile-rim-inner" d="${TILE_STROKE_D}" fill="none" />
    <path class="tile-rim-outer" d="${TILE_STROKE_D}" fill="none" />
  </svg>
`

/**
 * Authentic 16:9 Wii Channel Preview CRT barrel-curved black bezel mask.
 * All 4 edges bow gently outward and sweep smoothly into deep organic CRT corners,
 * with a soft feathered inner rim shadow matching real Wii hardware output.
 */
const CRT_APERTURE_D = `
  M 800,10
  C 1190,10 1455,13 1524,26
  C 1564,35 1580,72 1586,146
  C 1590,226 1591,338 1591,450
  C 1591,562 1590,674 1586,754
  C 1580,828 1564,865 1524,874
  C 1455,887 1190,890 800,890
  C 410,890 145,887 76,874
  C 36,865 20,828 14,754
  C 10,674 9,562 9,450
  C 9,338 10,226 14,146
  C 20,72 36,35 76,26
  C 145,13 410,10 800,10 Z
`

export const crtFrameMaskSvg = `
  <svg class="crt-mask-overlay" viewBox="0 0 1600 900" preserveAspectRatio="none" aria-hidden="true">
    <defs>
      <filter id="crtRimFeather" x="-4%" y="-4%" width="108%" height="108%">
        <feGaussianBlur stdDeviation="4.5" />
      </filter>
    </defs>
    <path
      fill="none"
      stroke="rgba(0,0,0,0.42)"
      stroke-width="11"
      filter="url(#crtRimFeather)"
      d="${CRT_APERTURE_D}"
    />
    <path
      fill="#000000"
      fill-rule="evenodd"
      d="M -8,-8 H 1608 V 908 H -8 Z ${CRT_APERTURE_D}"
    />
    <path
      fill="none"
      stroke="rgba(0,0,0,0.75)"
      stroke-width="2.5"
      d="${CRT_APERTURE_D}"
    />
  </svg>
`

/**
 * Envelope icon for the right Wii Message Board orb
 */
export const mailOrbSvg = `
  <svg class="orb-mail-svg" viewBox="0 0 56 42" aria-hidden="true">
    <rect x="4" y="4" width="48" height="34" rx="4" fill="#8b959c"/>
    <path d="M6 7 L28 24 L50 7" fill="none" stroke="#eef3f6" stroke-width="3.6" stroke-linejoin="round" stroke-linecap="round"/>
    <path d="M6 36 L21 22 M50 36 L35 22" stroke="#eef3f6" stroke-width="2.4" stroke-linecap="round" opacity="0.65"/>
  </svg>
`

/**
 * Full-bleed Wii Channel Tile Artwork.
 * Slot 1 is the authentic Disc Channel; other slots are mock game channels.
 */
export function renderChannelBanner(id: string): string {
  switch (id) {
    case 'disc':
      return `
        <div class="banner banner-disc">
          <div class="disc-spin-wrap">
            <div class="mini-wii-disc">
              <div class="mini-disc-ring"></div>
              <div class="mini-disc-hole"></div>
            </div>
          </div>
        </div>
      `

    case 'game-01':
      return `
        <div class="banner banner-works">
          <div class="works-crowd" aria-hidden="true">
            <span class="mii-card c1"><i></i><b></b></span>
            <span class="mii-card c2"><i></i><b></b></span>
            <span class="mii-card c3"><i></i><b></b></span>
            <span class="mii-card c4"><i></i><b></b></span>
            <span class="mii-card c5"><i></i><b></b></span>
            <span class="mii-card c6"><i></i><b></b></span>
          </div>
          <div class="banner-pill-title">STARLIGHT RUN</div>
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

    default:
      return `<div class="banner banner-default"></div>`
  }
}

/**
 * Rich Hero Visual inside the Channel Preview Stage (with reflective floor mirror).
 */
export function renderChannelHeroVisual(id: string, accent: string): string {
  if (id === 'disc') {
    return `
      <div class="hero-discs">
        <div class="hero-wii-disc">
          <div class="disc-gloss"></div>
          <span class="disc-logo-wii">Wii</span>
          <span class="disc-logo-sub">Nintendo</span>
          <div class="disc-center-ring"><div class="disc-center-hole"></div></div>
        </div>
        <div class="hero-gc-disc">
          <div class="disc-gloss"></div>
          <div class="gc-bottom-band">GAMECUBE</div>
          <div class="disc-center-ring is-sm"><div class="disc-center-hole"></div></div>
        </div>
      </div>
    `
  }

  return `
    <div class="hero-card-showcase" style="--accent:${accent}">
      ${renderChannelBanner(id)}
    </div>
  `
}

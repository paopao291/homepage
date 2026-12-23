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
 * Glossy Wii SD Card button — high-res remaster of real Wii Menu bottom-left SD icon,
 * paired with a borderless flat SVG counterpart for Flat design mode.
 */
export const sdCardSvg = `
  <img class="sd-svg is-classic" src="/ui/sd-card.png" alt="" draggable="false" />
  <svg class="sd-svg is-flat" viewBox="0 0 168 214" aria-hidden="true">
    <path
      class="sd-flat-body"
      d="M42 6 H154 Q162 6 162 14 V200 Q162 208 154 208 H14 Q6 208 6 200 V42 Q6 36 10 32 L32 10 Q36 6 42 6 Z"
    />
    <rect class="sd-flat-pin" x="62" y="18" width="11" height="28" rx="2" />
    <rect class="sd-flat-pin" x="84" y="18" width="11" height="28" rx="2" />
    <rect class="sd-flat-pin" x="106" y="18" width="11" height="28" rx="2" />
    <rect class="sd-flat-pin" x="128" y="18" width="11" height="28" rx="2" />
    <rect class="sd-flat-plate" x="26" y="116" width="116" height="72" rx="14" />
    <text
      class="sd-flat-label"
      x="84"
      y="169"
      text-anchor="middle"
      font-family="'Nunito', system-ui, sans-serif"
      font-weight="800"
      font-size="52"
      letter-spacing="1"
    >SD</text>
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

// CSS can interpolate matching shape() commands, whereas switching SVG
// clip-path URLs is discrete. Use the same cubic curves as the actual tiles.
function clipShape(startY: number, segments: typeof TILE_CURVE_SEGMENTS, width = 1, height = 1) {
  const pct = (n: number) => `${Number((n * 100).toFixed(4))}%`
  const point = (x: number, y: number) =>
    `${pct(0.5 + (x - 0.5) * width)} ${pct(0.5 + (y - 0.5) * height)}`
  const curves = segments.map(([x1, y1, x2, y2, x, y]) =>
    `curve to ${point(x, y)} with ${point(x1, y1)} / ${point(x2, y2)}`,
  )
  return `shape(from ${point(0.5, startY)}, ${curves.join(', ')}, close)`
}

// In a fixed-size frame the tile occupies only the centre of the scaled viewport.
export function tileClipShape(width = 1, height = 1) {
  return clipShape(0.008, TILE_CURVE_SEGMENTS, width, height)
}

// Snap the controls to corners and edge midpoints for the portrait rectangle.
const squareEdges = TILE_CURVE_SEGMENTS.map(segment =>
  segment.map(n => Math.round(n * 2) / 2) as CubicSeg,
)

export const channelClipStyles = `
  --tile-clip: ${tileClipShape()};
  --wide-clip: ${clipShape(0.006, CHANNEL_CURVE_SEGMENTS)};
  --portrait-clip: ${clipShape(0, squareEdges)};
`

/** Channel tile aspect — used so OBB circles read round on screen. */
const TILE_ASPECT = 16 / 10.8

function screenAngle(x: number, y: number): number {
  return Math.atan2(y - 0.5, (x - 0.5) * TILE_ASPECT)
}

function visualCirclePoint(angle: number, radiusY: number): [number, number] {
  return [
    0.5 + (radiusY * Math.cos(angle)) / TILE_ASPECT,
    0.5 + radiusY * Math.sin(angle),
  ]
}

type CubicSeg = [number, number, number, number, number, number]

interface NormalizedPathData {
  startX: number
  startY: number
  segments: CubicSeg[]
}

function formatNormalizedPath(data: NormalizedPathData): string {
  const fmt = (n: number) => Number(n.toFixed(4))
  const start = `M ${fmt(data.startX)},${fmt(data.startY)}`
  const curves = data.segments
    .map(
      ([x1, y1, x2, y2, x, y]) =>
        `C ${fmt(x1)},${fmt(y1)} ${fmt(x2)},${fmt(y2)} ${fmt(x)},${fmt(y)}`,
    )
    .join(' ')
  return `${start} ${curves} Z`
}

/**
 * True screen-space circle using the pillow's endpoint angles (radial correspondence)
 * and proper cubic arc handles — avoids the faceted look of projecting CPs.
 */
function buildTopologyMatchedCircleData(radiusY: number): NormalizedPathData {
  const endAngles = [
    screenAngle(0.5, 0.008),
    ...TILE_CURVE_SEGMENTS.map(([, , , , x, y]) => screenAngle(x, y)),
  ]
  // Keep angles strictly increasing around the loop (atan2 wrap).
  for (let i = 1; i < endAngles.length; i++) {
    while (endAngles[i]! < endAngles[i - 1]!) endAngles[i]! += Math.PI * 2
  }

  const [sx, sy] = visualCirclePoint(endAngles[0]!, radiusY)
  const segments: CubicSeg[] = []
  for (let i = 0; i < TILE_CURVE_SEGMENTS.length; i++) {
    const a0 = endAngles[i]!
    const a1 = endAngles[i + 1]!
    const step = a1 - a0
    const handle = (4 / 3) * Math.tan(step / 4)
    const cp1 = visualCirclePoint(a0, radiusY)
    // Tangent handle in screen space → convert back to OBB deltas
    const t1x = (-radiusY * Math.sin(a0) * handle) / TILE_ASPECT
    const t1y = radiusY * Math.cos(a0) * handle
    const t2x = (radiusY * Math.sin(a1) * handle) / TILE_ASPECT
    const t2y = -radiusY * Math.cos(a1) * handle
    const [ex, ey] = visualCirclePoint(a1, radiusY)
    segments.push([cp1[0] + t1x, cp1[1] + t1y, ex + t2x, ey + t2y, ex, ey])
  }
  return { startX: sx, startY: sy, segments }
}

/**
 * Inscribed circle matching the pillow's vertical bounds (0.5 ± 0.492).
 * Staying strictly inside [0, 1] × [0, 1] ensures the morph never clips flat
 * against the tile box edges or snaps inward from an oversized circumcircle.
 */
const INSCRIBED_CIRCLE_DATA = buildTopologyMatchedCircleData(0.492)
const PILLOW_PATH_DATA: NormalizedPathData = {
  startX: 0.5,
  startY: 0.008,
  segments: TILE_CURVE_SEGMENTS,
}

function buildBloomMorphPath(scale: number, morph: number): string {
  const lerp = (a: number, b: number, t: number) => a + (b - a) * t
  const pt = (cx: number, cy: number, px: number, py: number): [number, number] => [
    0.5 + scale * (lerp(cx, px, morph) - 0.5),
    0.5 + scale * (lerp(cy, py, morph) - 0.5),
  ]

  const [startX, startY] = pt(
    INSCRIBED_CIRCLE_DATA.startX,
    INSCRIBED_CIRCLE_DATA.startY,
    PILLOW_PATH_DATA.startX,
    PILLOW_PATH_DATA.startY,
  )
  const segments: CubicSeg[] = INSCRIBED_CIRCLE_DATA.segments.map((cSeg, i) => {
    const pSeg = PILLOW_PATH_DATA.segments[i]!
    const [x1, y1] = pt(cSeg[0], cSeg[1], pSeg[0], pSeg[1])
    const [x2, y2] = pt(cSeg[2], cSeg[3], pSeg[2], pSeg[3])
    const [x, y] = pt(cSeg[4], cSeg[5], pSeg[4], pSeg[5])
    return [x1, y1, x2, y2, x, y]
  })
  return formatNormalizedPath({ startX, startY, segments })
}

/**
 * Sampled single-curve keyframes (used with `linear` timing) so the tile blooms
 * continuously from a tiny center circle into the CRT pillow without mid-keyframe
 * stalls, overshoot clipping, or inward contraction.
 */
const BLOOM_KEYFRAME_PERCENTS = [0, 5, 10, 16, 22, 28, 35, 42, 50, 60, 72, 85, 100] as const

export const FLAT_BLOOM_KEYFRAMES: ReadonlyArray<{ pct: number; d: string }> =
  BLOOM_KEYFRAME_PERCENTS.map((pct) => {
    const t = pct / 100
    const eased = 1 - Math.pow(1 - t, 3.4)
    const scale = 0.002 + 0.998 * eased
    const u = Math.max(0, Math.min(1, (eased - 0.45) / 0.55))
    const morph = u * u * (3 - 2 * u)
    return {
      pct,
      d: pct === 100 ? TILE_CLIP_D : buildBloomMorphPath(scale, morph),
    }
  })

export const TILE_BLOOM_CLIP_D = TILE_CLIP_D

/** Per-tile objectBoundingBox clipPath for Flat bloom morph. */
export function renderFlatBloomClip(id: string): string {
  return `
    <svg class="flat-bloom-svg" width="0" height="0" aria-hidden="true">
      <defs>
        <clipPath id="${id}" clipPathUnits="objectBoundingBox">
          <path class="flat-bloom-path" d="${TILE_BLOOM_CLIP_D}" />
        </clipPath>
      </defs>
    </svg>
  `
}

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
 * Disc keeps the silver disc art; every other channel is a solid neon fill via --accent.
 */
export function renderChannelBanner(id: string): string {
  if (id === 'disc') {
    return `
      <div class="banner banner-disc">
        <div class="disc-spin-wrap">
          <img class="mini-wii-disc" src="/ui/wii-silver-disc.png" alt="" draggable="false" />
        </div>
      </div>
    `
  }

  return `<div class="banner banner-solid"></div>`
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

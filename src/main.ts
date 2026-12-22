import './style.css'
import { renderPhotoStage, renderPhotoTile, syncPhotoOrigin } from './photos'
import { pages, type Channel } from './data'
import {
  FLAT_BLOOM_KEYFRAMES,
  channelClipStyles,
  mailOrbSvg,
  renderChannelBanner,
  renderChannelHeroVisual,
  renderFlatBloomClip,
  renderSevenSegClock,
  renderWiiArrow,
  sdCardSvg,
  TILE_BLOOM_CLIP_D,
  wiiTileDefsSvg,
  wiiTileFrameSvg,
} from './banners'
import {
  isBgmEnabled,
  isMuted,
  playBack,
  playBoot,
  playChannelOpen,
  playHover,
  playPon,
  playSelect,
  playSelectUnlessRecent,
  playSwipe,
  preloadEntrance,
  preloadSamples,
  setBgmEnabled,
  setMuted,
  startBgm,
} from './audio'
import {
  getHandPointerStatus,
  hasWebcamStream,
  isHandPointerEnabled,
  isHandPointerSupported,
  onHandPointerChange,
  parkWebcamPreview,
  setHandPointerEnabled,
  syncWebcamSlot,
} from './handPointerFacade'
import { initMouseCursor } from './mouseCursor'
import EmblaCarousel, {
  type EmblaCarouselType,
  type EmblaOptionsType,
} from 'embla-carousel'

type View = 'warning' | 'menu'
type DialogKind = 'options' | 'sd' | 'board' | null
type ThemeMode = 'system' | 'light' | 'dark'
type ResolvedTheme = 'light' | 'dark'
type StyleMode = 'classic' | 'flat'

const THEME_STORAGE_KEY = 'wii-menu-theme-mode'
const STYLE_STORAGE_KEY = 'wii-menu-style-mode'
const darkMediaQuery = window.matchMedia('(prefers-color-scheme: dark)')

function loadThemeMode(): ThemeMode {
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY)
    if (saved === 'light' || saved === 'dark') return saved
  } catch {
    /* ignore storage errors */
  }
  return 'system'
}

function loadStyleMode(): StyleMode {
  try {
    const saved = window.localStorage.getItem(STYLE_STORAGE_KEY)
    if (saved === 'flat' || saved === 'classic') return saved
  } catch {
    /* ignore storage errors */
  }
  return 'classic'
}

let themeMode: ThemeMode = loadThemeMode()
let styleMode: StyleMode = loadStyleMode()

function resolveTheme(mode: ThemeMode): ResolvedTheme {
  if (mode === 'system') return darkMediaQuery.matches ? 'dark' : 'light'
  return mode
}

function syncTheme() {
  document.documentElement.dataset.theme = resolveTheme(themeMode)
}

function syncStyle() {
  document.documentElement.dataset.style = styleMode
}

function setThemeMode(next: ThemeMode) {
  themeMode = next
  syncTheme()
  try {
    if (next === 'system') window.localStorage.removeItem(THEME_STORAGE_KEY)
    else window.localStorage.setItem(THEME_STORAGE_KEY, next)
  } catch {
    /* ignore storage errors */
  }
}

function ensureFlatBloomKeyframes() {
  const id = 'flat-bloom-keyframes'
  let style = document.getElementById(id) as HTMLStyleElement | null
  if (!style) {
    style = document.createElement('style')
    style.id = id
    document.head.appendChild(style)
  }
  // Continuous single-curve bloom: tiny circle → smooth monotonic morph into the CRT pillow.
  const stops = FLAT_BLOOM_KEYFRAMES.map(
    ({ pct, d }) => `  ${pct}% { d: path("${d}"); }`,
  ).join('\n')
  style.textContent = `
@keyframes flatBloomMorph {
${stops}
}
@media (prefers-reduced-motion: reduce) {
  :root[data-style='flat'] .flat-bloom-path {
    animation: none !important;
    d: path("${TILE_BLOOM_CLIP_D}");
  }
}
`
}

function setStyleMode(next: StyleMode) {
  styleMode = next
  syncStyle()
  try {
    if (next === 'classic') window.localStorage.removeItem(STYLE_STORAGE_KEY)
    else window.localStorage.setItem(STYLE_STORAGE_KEY, next)
  } catch {
    /* ignore storage errors */
  }
  if (next === 'flat') ensureFlatBloomKeyframes()
  if (view === 'menu') rebuildMenuRail()
  if (openDialog === 'options') renderOverlays()
}

function getThemeLabel(mode: ThemeMode): string {
  if (mode === 'light') return 'Light'
  if (mode === 'dark') return 'Dark'
  return 'Auto'
}

syncTheme()
syncStyle()
darkMediaQuery.addEventListener('change', () => {
  if (themeMode !== 'system') return
  syncTheme()
  if (openDialog === 'options') renderOverlays()
})

const appEl = document.querySelector<HTMLDivElement>('#app')
if (!appEl) throw new Error('#app not found')
const app = appEl

let view: View = 'warning'
let activeChannel: Channel | null = null
let channelStarted = false
let openDialog: DialogKind = null
let hoveredId: string | null = null
let channelSwitching = false
let channelSwitchTimer = 0
let channelClosing = false
let menuPage = 0
let menuColsPerPage = 4
let menuRowsPerPage = 3
let menuTotalCols = 0
/** Side inset used by Embla `align` so active pages keep Wii peek margins. */
let menuSideMargin = 0
let menuEmbla: EmblaCarouselType | null = null
/** Skip swipe SFX/bloom when we initiated the scroll ourselves. */
let menuEmblaQuiet = false
let lastClockKey = ''

const menuGridObserver = new ResizeObserver(() => {
  if (view !== 'menu') return
  const stage = app.querySelector<HTMLElement>('.stage')
  const board = app.querySelector<HTMLElement>('[data-channel-board]')
  if (!stage || !board) return
  const nextGrid = estimateMenuGrid(board.clientWidth, stage.clientHeight)
  if (nextGrid.cols !== menuColsPerPage || nextGrid.rows !== menuRowsPerPage) {
    rebuildMenuRail()
  } else {
    syncMenuCarousel(false)
  }
  // A breakpoint can replace the source button, even during a reversal.
  if (activeChannel) {
    const frame = app.querySelector<HTMLElement>('.channel-crt-frame')
    if (frame && (channelClosing || channelZoom(frame))) positionChannel(frame, activeChannel.id)
  }
})

/** Keeps the Disc Channel ribbon edge as one SVG path across band / S-curve / tab. */
let ribbonEdgeObserver: ResizeObserver | null = null

function syncRibbonEdge() {
  const ribbon = app.querySelector<HTMLElement>('[data-channel-ribbon]')
  const curve = app.querySelector<SVGSVGElement>('[data-ribbon-curve]')
  const floor = app.querySelector<SVGSVGElement>('[data-ribbon-floor]')
  const edge = app.querySelector<SVGSVGElement>('[data-ribbon-edge]')
  const fill = floor?.querySelector<SVGPathElement>('.ribbon-floor-fill')
  const hi = edge?.querySelector<SVGPathElement>('.ribbon-edge-hi')
  const line = edge?.querySelector<SVGPathElement>('.ribbon-edge-line')
  if (!ribbon || !curve || !floor || !edge || !fill || !hi || !line || ribbon.hidden) return

  // Layout box for viewBox (ignores CRT zoom transform). Piece X positions use
  // getBoundingClientRect deltas scaled back into layout space so zoom cancels out.
  const w = ribbon.clientWidth
  const h = ribbon.clientHeight
  if (w < 2 || h < 2) return

  const vb = `0 0 ${w} ${h}`
  floor.setAttribute('viewBox', vb)
  edge.setAttribute('viewBox', vb)

  const rr = ribbon.getBoundingClientRect()
  const cr = curve.getBoundingClientRect()
  const inv = w / Math.max(rr.width, 1)
  const xCurve0 = (cr.left - rr.left) * inv
  const xCurve1 = (cr.right - rr.left) * inv

  // Original curve viewBox 0 0 130 104: y=26 (25%) → y=90 (86.5385%)
  const sy = h / 104
  const y0 = 26 * sy
  const y1 = 90 * sy
  const sx = (xCurve1 - xCurve0) / 130
  const c1x = xCurve0 + 64 * sx
  const c2x = xCurve0 + 78 * sx

  const edgeD = `M0,${y0} L${xCurve0},${y0} C${c1x},${y0} ${c2x},${y1} ${xCurve1},${y1} L${w},${y1}`
  line.setAttribute('d', edgeD)
  // Match the old .ribbon-curve-hi translateY(-2.3px) gloss offset
  hi.setAttribute(
    'd',
    `M0,${y0 - 2.3} L${xCurve0},${y0 - 2.3} C${c1x},${y0 - 2.3} ${c2x},${y1 - 2.3} ${xCurve1},${y1 - 2.3} L${w},${y1 - 2.3}`,
  )
  // One white floor under the whole edge — no band/curve/tab seams
  fill.setAttribute('d', `${edgeD} L${w},${h + 2} L0,${h + 2} Z`)
}

function bindRibbonEdge() {
  ribbonEdgeObserver?.disconnect()
  ribbonEdgeObserver = null
  const ribbon = app.querySelector<HTMLElement>('[data-channel-ribbon]')
  if (!ribbon || ribbon.hidden) return
  ribbonEdgeObserver = new ResizeObserver(() => syncRibbonEdge())
  ribbonEdgeObserver.observe(ribbon)
  const tab = ribbon.querySelector<HTMLElement>('[data-ribbon-tab]')
  if (tab) ribbonEdgeObserver.observe(tab)
  requestAnimationFrame(() => syncRibbonEdge())
}

/** Channel-detail stage swipe only — menu paging is Embla. */
type SwipeState = {
  pointerId: number
  pointerType: string
  gestureId: number
  startX: number
  startY: number
  dx: number
  dy: number
  tracking: boolean
  dragging: boolean
  captureEl: HTMLElement
}

let swipe: SwipeState | null = null
/** Monotonic id per press; click suppress is tied to a gesture so it cannot stick. */
let pointerGestureId = 0
/** When set, ignore the click that belongs to this gesture (committed swipe only). */
let suppressClickGestureId = 0
const SWIPE_THRESHOLD = 56
/** Mouse can lock earlier; touch needs more slop so taps are not treated as drags. */
const SWIPE_AXIS_LOCK_MOUSE = 18
const SWIPE_AXIS_LOCK_TOUCH = 32

function axisLockFor(pointerType: string) {
  return pointerType === 'touch' ? SWIPE_AXIS_LOCK_TOUCH : SWIPE_AXIS_LOCK_MOUSE
}

const weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const
const allActiveChannels: Channel[] = pages
  .flat()
  .filter((c) => c.kind !== 'empty')

/*
 * Flat mode swaps the per-channel neon accents for one fixed 6-color cycle:
 * a mix of pastel and primary tones at similar weight reads calmer than full-
 * saturation neon. Assigned by order so neighbours never repeat. Disc is skipped.
 */
const FLAT_SWATCHES = ['#A785FE', '#EAA9CB', '#D5EF72', '#00B65C', '#F8311C', '#537CDE'] as const
const flatSwatchIds = allActiveChannels.filter((c) => c.kind !== 'disc').map((c) => c.id)

function flatSwatch(channel: Channel): string | null {
  const i = flatSwatchIds.indexOf(channel.id)
  return i < 0 ? null : FLAT_SWATCHES[i % FLAT_SWATCHES.length]!
}

function flatSwatchVars(channel: Channel): string {
  const sw = flatSwatch(channel)
  return sw ? `--flat-main:${sw};` : ''
}

function pad(n: number) {
  return n.toString().padStart(2, '0')
}

function getClockParts(date: Date) {
  return {
    hours: pad(date.getHours()),
    minutes: pad(date.getMinutes()),
    dateStr: `${weekdays[date.getDay()]} ${pad(date.getDate())}/${pad(date.getMonth() + 1)}`,
  }
}

function renderChannelTile(channel: Channel, index: number, bloomKey: string): string {
  const bloomId = `flat-bloom-${bloomKey}`
  const flatBloom = styleMode === 'flat' ? renderFlatBloomClip(bloomId) : ''
  const bezelClip =
    styleMode === 'flat'
      ? ` style="clip-path:url(#${bloomId});-webkit-clip-path:url(#${bloomId})"`
      : ''

  if (channel.kind === 'empty') {
    return `
      <div class="channel is-empty" aria-hidden="true" style="--i:${index}">
        ${flatBloom}
        <div class="channel-bezel"${bezelClip}>
          <div class="channel-screen">
            <span class="empty-watermark">Wii</span>
          </div>
          ${wiiTileFrameSvg}
        </div>
      </div>
    `
  }

  const webcamSlot = channel.kind === 'camera'
  const touchLabel =
    channel.kind !== 'disc'
      ? `<span class="channel-touch-label" aria-hidden="true">${channel.title}</span>`
      : ''

  return `
    <button
      class="channel${webcamSlot ? ' is-camera-channel' : ''}"
      type="button"
      data-channel-id="${channel.id}"
      aria-label="${channel.title}"
      style="--accent:${channel.accent}; ${flatSwatchVars(channel)} --i:${index}"
      ${webcamSlot ? 'data-webcam-slot' : ''}
    >
      ${flatBloom}
      <span class="channel-bezel"${bezelClip}>
        <span class="channel-screen">
          ${channel.photo ? renderPhotoTile(channel) : renderChannelBanner(channel.id)}
          ${touchLabel}
          <span class="channel-gloss" aria-hidden="true"></span>
        </span>
        ${wiiTileFrameSvg}
      </span>
      <span class="channel-tooltip">${channel.title}</span>
    </button>
  `
}

function renderStagePanel(channel: Channel): string {
  if (channel.photo) return renderPhotoStage(channel, channelStarted)

  const isDisc = channel.kind === 'disc'
  const isCamera = channel.kind === 'camera'
  const notes =
    channel.notes?.map((n) => `<p>${n}</p>`).join('') ?? ''

  if (isCamera) {
    return `
      <div class="stage-fullbleed camera-stage-panel">
        <div class="camera-stage-feed" data-webcam-stage>
          <div class="camera-stage-idle">${renderChannelBanner('camera')}</div>
        </div>
      </div>
    `
  }

  if (channelStarted && !isDisc) {
    return `
      <div class="channel-app-sheet">
        <div class="channel-app-header">
          <span class="channel-app-dot" style="--dot:${channel.accent}"></span>
          <h3>${channel.title}</h3>
          ${channel.subtitle ? `<span class="mock-badge">${channel.subtitle}</span>` : ''}
        </div>
        <div class="mock-meta-row">
          ${channel.genre ? `<span>Genre: <strong>${channel.genre}</strong></span>` : ''}
          ${channel.players ? `<span>Players: <strong>${channel.players}</strong></span>` : ''}
          ${channel.year ? `<span>Release: <strong>${channel.year}</strong></span>` : ''}
        </div>
        <div class="mock-screen-frame" style="--accent:${channel.accent}">
          <div class="mock-screen-banner">${renderChannelBanner(channel.id)}</div>
          <span class="mock-screen-tag">MOCK PREVIEW</span>
        </div>
        ${channel.description ? `<p class="channel-app-lead">${channel.description}</p>` : ''}
        <div class="channel-app-paragraphs">${notes}</div>
      </div>
    `
  }

  if (isDisc) {
    const heroHtml = renderChannelHeroVisual(channel.id, channel.accent)
    return `
      <div class="stage-showcase">
        <div class="stage-visual-stack">
          <div class="stage-visual-main">${heroHtml}</div>
          <div class="stage-visual-reflection" aria-hidden="true">${heroHtml}</div>
        </div>
        <p class="stage-caption is-disc-msg">Please insert a disc.</p>
      </div>
    `
  }

  return `
    <div class="stage-fullbleed">
      ${renderChannelBanner(channel.id)}
    </div>
  `
}

function renderChannelPreview(channel: Channel): string {
  const isDisc = channel.kind === 'disc'
  const isCamera = channel.kind === 'camera'
  const handStatus = getHandPointerStatus()
  const handOn = isHandPointerEnabled() && handStatus === 'active'
  const handLoading = handStatus === 'loading'
  const fingerOk = isHandPointerSupported()
  // Start stays in the dock (disabled when not applicable) so Wii Menu keeps its real-Wii balance.
  const canStart =
    (channel.kind === 'game' && !channelStarted) ||
    (isCamera && fingerOk && !handLoading)
  const canSwitch = allActiveChannels.length > 1 && (isCamera || !channelStarted)
  const stageFullbleed = isCamera || (!isDisc && !channelStarted)
  const backAction = isCamera || !channelStarted ? 'close-detail' : 'back-to-banner'
  const backLabel = isCamera || !channelStarted ? 'Wii Menu' : 'Back'
  const startLabel = isCamera ? (handOn ? 'Stop' : handLoading ? '…' : 'Start') : 'Start'
  return `
    <div class="channel-view is-open" data-channel-view style="${channelClipStyles}">
      <div class="channel-crt-frame ${isDisc ? 'is-disc-view' : 'is-game-view'}${isCamera ? ' is-camera-view' : ''}" role="dialog" tabindex="-1" aria-modal="true" aria-label="${channel.title}" style="--accent:${channel.accent};${flatSwatchVars(channel)}">
        <div class="channel-layout">
        <header
          class="channel-top-ribbon${isDisc ? '' : ' is-spacer'}"
          data-channel-ribbon
          ${isDisc ? '' : 'hidden aria-hidden="true"'}
        >
          <!-- Continuous white floor (behind title); path filled by syncRibbonEdge() -->
          <svg class="ribbon-floor" data-ribbon-floor aria-hidden="true">
            <path class="ribbon-floor-fill" />
          </svg>
          <span class="ribbon-band" data-ribbon-band aria-hidden="true"></span>
          <!-- Width spacer for the S-curve; fill lives on .ribbon-floor -->
          <svg class="ribbon-curve" data-ribbon-curve viewBox="0 0 130 104" aria-hidden="true"></svg>
          <div class="ribbon-tab" data-ribbon-tab>
            <h2 class="ribbon-title" data-ribbon-title>${channel.title}</h2>
          </div>
          <!-- Continuous band→curve→tab edge stroke; path coords filled by syncRibbonEdge() -->
          <svg class="ribbon-edge" data-ribbon-edge aria-hidden="true">
            <path class="ribbon-edge-hi" fill="none" />
            <path class="ribbon-edge-line" fill="none" />
          </svg>
        </header>

        <div class="channel-stage ${channelStarted && !isCamera ? 'is-started' : ''} ${stageFullbleed ? 'is-fullbleed' : ''}" data-channel-stage>
          ${
            canSwitch
              ? `<button class="stage-arrow is-prev" type="button" data-action="prev-channel" aria-label="Previous Channel">
                   ${renderWiiArrow('prev')}
                 </button>`
              : ''
          }

          <div class="stage-panel" data-stage-panel>
            ${renderStagePanel(channel)}
          </div>

          ${
            canSwitch
              ? `<button class="stage-arrow is-next" type="button" data-action="next-channel" aria-label="Next Channel">
                   ${renderWiiArrow('next')}
                 </button>`
              : ''
          }
        </div>

        <footer class="channel-dock">
          <button class="wii-pill-btn" type="button" data-action="${backAction}" data-dock-back>
            <span>${backLabel}</span>
          </button>
          <button
            class="wii-pill-btn"
            type="button"
            data-action="start-channel"
            data-dock-start
            ${canStart ? '' : 'disabled'}
          >
            <span>${startLabel}</span>
          </button>
        </footer>
        </div>
        ${styleMode === 'classic' ? `<span class="channel-gloss" aria-hidden="true"></span>${wiiTileFrameSvg}` : ''}
      </div>
    </div>
  `
}

function renderDialog(): string {
  if (!openDialog) return ''

  if (openDialog === 'sd') {
    const games = allActiveChannels.filter((c) => c.kind === 'game')
    return `
      <div class="dialog-overlay is-open" data-dialog-backdrop>
        <div class="wii-dialog" role="dialog" aria-modal="true" aria-label="SD Card Menu">
          <header class="wii-dialog-head">SD Card Menu</header>
          <div class="wii-dialog-body">
            <p class="sd-lead"><strong>Saved Channels</strong></p>
            <p class="sd-sub">${games.length} works across ${pages.length} pages.</p>
            <div class="sd-quick-list">
              ${games
                .map(
                  (c) =>
                    `<button type="button" class="sd-chip" data-jump-channel="${c.id}">${c.title}</button>`,
                )
                .join('')}
            </div>
          </div>
          <div class="wii-dialog-actions">
            <button class="wii-pill-btn is-sm" type="button" data-action="close-dialog"><span>Wii Menu</span></button>
          </div>
        </div>
      </div>
    `
  }

  if (openDialog === 'board') {
    const clock = getClockParts(new Date())
    return `
      <div class="dialog-overlay is-open" data-dialog-backdrop>
        <div class="wii-dialog" role="dialog" aria-modal="true" aria-label="Wii Message Board">
          <header class="wii-dialog-head">Wii Message Board</header>
          <div class="wii-dialog-body">
            <p class="sd-lead"><strong>${clock.dateStr}</strong></p>
            <div class="memo-card">
              <div class="memo-pin" aria-hidden="true"></div>
              <p class="memo-title">Today's Play History</p>
              <p class="memo-text">
                Choose a photograph from the Wii Menu. Press Start to see its details.
              </p>
            </div>
          </div>
          <div class="wii-dialog-actions">
            <button class="wii-pill-btn is-sm" type="button" data-action="close-dialog"><span>Back</span></button>
          </div>
        </div>
      </div>
    `
  }

  return `
    <div class="dialog-overlay is-open" data-dialog-backdrop>
      <div class="wii-dialog" role="dialog" aria-modal="true" aria-label="Wii Options">
        <header class="wii-dialog-head">Wii Options</header>
        <div class="wii-dialog-body">
          <p class="opt-name"><strong>Wii Settings</strong></p>
          <p class="opt-tagline">Adjust system audio, theme, and visual style.</p>
          <div class="opt-toggles">
            <button class="wii-pill-btn is-sm" type="button" data-action="toggle-theme">
              <span>Theme: ${getThemeLabel(themeMode)}</span>
            </button>
            <button class="wii-pill-btn is-sm" type="button" data-action="toggle-style">
              <span>Style: ${styleMode === 'flat' ? 'Flat' : 'Classic'}</span>
            </button>
            <button class="wii-pill-btn is-sm" type="button" data-action="toggle-mute">
              <span>Sound: ${isMuted() ? 'OFF' : 'ON'}</span>
            </button>
            <button class="wii-pill-btn is-sm" type="button" data-action="toggle-bgm">
              <span>Menu BGM: ${isBgmEnabled() && !isMuted() ? 'ON' : 'OFF'}</span>
            </button>
          </div>
          <p class="credit">
            Pointer cursors by
            <a href="https://primmr.dev/projects/wii-pointer-cursors/" target="_blank" rel="noreferrer">PrimmR</a>
          </p>
        </div>
        <div class="wii-dialog-actions">
          <button class="wii-pill-btn is-sm" type="button" data-action="close-dialog"><span>Wii Menu</span></button>
        </div>
      </div>
    </div>
  `
}

function renderWarning(): string {
  return `
    <section class="screen warning" data-view="warning">
      <div class="warning-inner">
        <div class="warning-copy">
          <div class="warning-badge">
            <svg class="warning-icon" viewBox="0 0 36 32" aria-hidden="true" focusable="false">
              <path fill="#f0d000" d="M18 2.2 34.2 30H1.8L18 2.2z" />
              <path fill="#111" d="M16.6 11h2.8l-.4 11.2h-2z" />
              <circle fill="#111" cx="18" cy="25.8" r="1.55" />
            </svg>
            <span>WARNING—HEALTH AND SAFETY</span>
          </div>
          <p class="warning-lead">
            BEFORE PLAYING, READ YOUR OPERATIONS<br />
            MANUAL FOR IMPORTANT INFORMATION<br />
            ABOUT YOUR HEALTH AND SAFETY.
          </p>
          <p class="warning-online">Also online at</p>
          <p class="warning-url">www.nintendo.com/healthsafety/</p>
        </div>
        <button class="warning-skip" type="button" data-action="enter-menu" aria-label="Press A to continue">
          <span class="warning-cta">
            <span>Press</span>
            <span class="a-button" aria-hidden="true">A</span>
            <span>to continue.</span>
          </span>
        </button>
      </div>
    </section>
  `
}

function makeEmptySlot(id: string): Channel {
  return { id, title: '', kind: 'empty', accent: '' }
}

function padChannelsToRectangle(channels: Channel[], cols: number, rows: number, pageIndex: number): Channel[] {
  const needed = cols * rows
  const list = channels.slice(0, needed)
  while (list.length < needed) {
    list.push(makeEmptySlot(`grid-pad-${pageIndex}-${list.length}`))
  }
  return list
}

function estimateMenuGrid(boardWidth: number, stageHeight: number): { cols: number; rows: number } {
  if (boardWidth >= 1100) {
    return { cols: 5, rows: stageHeight > 0 && stageHeight < 440 ? 2 : 3 }
  }
  if (boardWidth >= 720) {
    return { cols: 4, rows: stageHeight > 0 && stageHeight < 420 ? 2 : 3 }
  }
  if (boardWidth >= 520) {
    const rows =
      stageHeight > 0 && stageHeight < 370
        ? 2
        : stageHeight > boardWidth * 1.15
          ? 4
          : 3
    return { cols: 3, rows }
  }
  const rows =
    stageHeight > 0 && stageHeight < 340
      ? 2
      : stageHeight >= 460
        ? 4
        : 3
  return { cols: 2, rows }
}

function getMenuPageCount(): number {
  if (menuColsPerPage <= 0) return 1
  return Math.max(1, Math.ceil(menuTotalCols / menuColsPerPage))
}

/** Row-major page data → vertical columns for a continuous horizontal rail */
function buildMenuColumns(colsPerPage: number, rowsPerPage: number): Channel[][] {
  const columns: Channel[][] = []
  const perPage = colsPerPage * rowsPerPage

  // Preserve original page layout on desktop (>= 12 slots per page),
  // and reflow all active channels seamlessly on smaller grids so none are dropped.
  const logicalPages: Channel[][] =
    perPage >= 12
      ? pages.map((page, pageIndex) =>
          padChannelsToRectangle(page, colsPerPage, rowsPerPage, pageIndex),
        )
      : (() => {
          const active = pages.flat().filter((c) => c.kind !== 'empty')
          const pageCount = Math.max(1, Math.ceil(active.length / perPage))
          const chunked: Channel[][] = []
          for (let p = 0; p < pageCount; p++) {
            const slice = active.slice(p * perPage, (p + 1) * perPage)
            chunked.push(padChannelsToRectangle(slice, colsPerPage, rowsPerPage, p))
          }
          return chunked
        })()

  logicalPages.forEach((cells) => {
    for (let c = 0; c < colsPerPage; c++) {
      const col: Channel[] = []
      for (let r = 0; r < rowsPerPage; r++) {
        col.push(cells[r * colsPerPage + c]!)
      }
      columns.push(col)
    }
  })
  return columns
}

function renderChannelColumn(col: Channel[], colIndex: number): string {
  // Page-local stagger index so page-2+ tiles don't wait on a huge --i delay.
  const localCol = colIndex % Math.max(1, menuColsPerPage)
  return `
    <div class="channel-col" data-col-index="${colIndex}">
      ${col
        .map((channel, row) =>
          renderChannelTile(channel, localCol * menuRowsPerPage + row, `${colIndex}-${row}`),
        )
        .join('')}
    </div>
  `
}

function updateMenuPageArrows() {
  const prev = app.querySelector<HTMLButtonElement>('[data-action="prev-page"]')
  const next = app.querySelector<HTMLButtonElement>('[data-action="next-page"]')
  const dots = app.querySelector<HTMLElement>('[data-menu-dots]')
  const pageCount = getMenuPageCount()
  if (prev) prev.disabled = menuPage <= 0
  if (next) next.disabled = menuPage >= pageCount - 1
  if (dots) {
    if (pageCount <= 1) {
      dots.hidden = true
      dots.innerHTML = ''
    } else {
      dots.hidden = false
      dots.innerHTML = Array.from({ length: pageCount }, (_, i) => {
        const active = i === menuPage
        return `<button class="menu-page-dot${active ? ' is-active' : ''}" type="button" data-action="goto-page" data-page-index="${i}" aria-label="Page ${i + 1}" aria-current="${active ? 'page' : 'false'}"></button>`
      }).join('')
    }
  }
}

function getMenuColGap(rail: HTMLElement): number {
  const sample =
    rail.querySelector<HTMLElement>('.channel-page') ?? rail
  const raw = getComputedStyle(sample).columnGap || getComputedStyle(sample).gap
  const value = Number.parseFloat(raw)
  return Number.isFinite(value) ? value : 12
}

function updateMenuOffpageClasses(rail?: HTMLElement | null) {
  const root = rail ?? app.querySelector<HTMLElement>('[data-channel-rail]')
  if (!root) return
  const colsPerPage = Math.max(1, menuColsPerPage)
  const firstVisible = menuPage * colsPerPage
  const lastVisible = firstVisible + colsPerPage - 1
  const peekCols = 1
  root.querySelectorAll<HTMLElement>('.channel-col').forEach((colEl, index) => {
    const offpage =
      index < firstVisible - peekCols || index > lastVisible + peekCols
    colEl.classList.toggle('is-offpage', offpage)
  })
}

function menuEmblaOptions(): EmblaOptionsType {
  return {
    // Snap only to pages; peek spacers are siblings but not snap targets.
    slides: '.channel-page',
    // Inset every page by the Wii side margin (spacers make scroll target 0 valid).
    align: () => menuSideMargin,
    containScroll: false,
    dragFree: false,
    skipSnaps: false,
    duration: 28,
    startIndex: menuPage,
    watchDrag: () => view === 'menu' && !activeChannel && !openDialog,
  }
}

function destroyMenuEmbla() {
  menuEmbla?.destroy()
  menuEmbla = null
  menuEmblaQuiet = false
}

function onMenuEmblaSelect() {
  if (!menuEmbla) return
  const index = menuEmbla.selectedScrollSnap()
  const quiet = menuEmblaQuiet
  menuEmblaQuiet = false
  if (index === menuPage) {
    updateMenuOffpageClasses()
    updateMenuPageArrows()
    return
  }
  const direction = index > menuPage ? 'next' : 'prev'
  menuPage = index
  updateMenuOffpageClasses()
  updateMenuPageArrows()
  if (!quiet) {
    playSwipe()
    replayFlatChannelBloom(direction)
  }
}

function ensureMenuEmbla() {
  const board = app.querySelector<HTMLElement>('[data-channel-board]')
  if (!board) return

  if (menuEmbla) {
    menuEmbla.reInit(menuEmblaOptions())
    const current = menuEmbla.selectedScrollSnap()
    if (current !== menuPage) {
      menuEmblaQuiet = true
      menuEmbla.scrollTo(menuPage, true)
    }
    return
  }

  menuEmbla = EmblaCarousel(board, menuEmblaOptions())
  menuEmbla.on('select', onMenuEmblaSelect)
  menuEmbla.on('scroll', followChannelTile).on('settle', followChannelTile)
  menuEmbla.on('reInit', () => {
    followChannelTile()
    updateMenuOffpageClasses()
    updateMenuPageArrows()
  })
}

function syncMenuCarousel(_animate = true) {
  if (view !== 'menu') return
  const stage = app.querySelector<HTMLElement>('.stage')
  const board = app.querySelector<HTMLElement>('[data-channel-board]')
  const rail = app.querySelector<HTMLElement>('[data-channel-rail]')
  if (!stage || !board || !rail) return

  const gap = getMenuColGap(rail)
  const colsPerPage = menuColsPerPage
  const rowsPerPage = menuRowsPerPage
  const pageCount = getMenuPageCount()
  menuPage = Math.max(0, Math.min(pageCount - 1, menuPage))

  // Responsive side margins: generous on desktop for Wii peek, tighter on mobile for larger tiles.
  const baseSideMargin =
    board.clientWidth < 520
      ? Math.round(Math.max(20, board.clientWidth * 0.058))
      : board.clientWidth < 760
        ? Math.round(Math.max(36, board.clientWidth * 0.07))
        : Math.round(Math.min(116, Math.max(56, board.clientWidth * 0.085)))

  const maxPageWidth = Math.max(0, board.clientWidth - baseSideMargin * 2)
  const colWidthByWidth = (maxPageWidth - Math.max(0, colsPerPage - 1) * gap) / colsPerPage

  // Also constrain by available stage height so tiles fit cleanly without vertical clipping.
  const stageStyle = getComputedStyle(stage)
  const boardStyle = getComputedStyle(board)
  const stagePadV =
    (Number.parseFloat(stageStyle.paddingTop) || 0) +
    (Number.parseFloat(stageStyle.paddingBottom) || 0)
  const boardPadV =
    (Number.parseFloat(boardStyle.paddingTop) || 0) +
    (Number.parseFloat(boardStyle.paddingBottom) || 0)
  const availHeight = Math.max(0, stage.clientHeight - stagePadV - boardPadV)
  const tileAspect = 16 / 10.8
  const maxTileHeight =
    availHeight > 0 ? (availHeight - Math.max(0, rowsPerPage - 1) * gap) / rowsPerPage : 0
  const colWidthByHeight = maxTileHeight > 0 ? maxTileHeight * tileAspect : colWidthByWidth

  const colWidth = Math.max(76, Math.min(colWidthByWidth, colWidthByHeight))
  const actualPageWidth = colsPerPage * colWidth + Math.max(0, colsPerPage - 1) * gap
  menuSideMargin = Math.max(baseSideMargin, (board.clientWidth - actualPageWidth) / 2)

  rail.querySelectorAll<HTMLElement>('.channel-peek-spacer').forEach((spacer) => {
    spacer.style.flexBasis = `${menuSideMargin}px`
    spacer.style.width = `${menuSideMargin}px`
  })

  rail.querySelectorAll<HTMLElement>('.channel-page').forEach((pageEl) => {
    const colsInPage = pageEl.querySelectorAll('.channel-col').length
    const pageWidth =
      colsInPage === colsPerPage
        ? actualPageWidth
        : colsInPage * colWidth + Math.max(0, colsInPage - 1) * gap
    pageEl.style.flexBasis = `${pageWidth}px`
    pageEl.style.width = `${pageWidth}px`
  })

  rail.querySelectorAll<HTMLElement>('.channel-col').forEach((colEl) => {
    colEl.style.flexBasis = `${colWidth}px`
    colEl.style.width = `${colWidth}px`
  })

  ensureMenuEmbla()
  updateMenuOffpageClasses(rail)
  updateMenuPageArrows()
}

function renderChannelPage(pageCols: Channel[][], pageIndex: number): string {
  const colsPerPage = Math.max(1, menuColsPerPage)
  return `
    <div class="channel-page" data-menu-page="${pageIndex}">
      ${pageCols
        .map((col, localCol) =>
          renderChannelColumn(col, pageIndex * colsPerPage + localCol),
        )
        .join('')}
    </div>
  `
}

function rebuildMenuRail() {
  if (view !== 'menu') return
  const stage = app.querySelector<HTMLElement>('.stage')
  const board = app.querySelector<HTMLElement>('[data-channel-board]')
  const rail = app.querySelector('[data-channel-rail]')
  if (!stage || !board || !rail) return

  destroyMenuEmbla()

  if (styleMode === 'flat') ensureFlatBloomKeyframes()
  const nextGrid = estimateMenuGrid(board.clientWidth, stage.clientHeight)
  menuColsPerPage = nextGrid.cols
  menuRowsPerPage = nextGrid.rows
  const columns = buildMenuColumns(menuColsPerPage, menuRowsPerPage)
  menuTotalCols = columns.length
  if (activeChannel) {
    const id = activeChannel.id
    const column = columns.findIndex(items => items.some(item => item.id === id))
    if (column >= 0) menuPage = Math.floor(column / menuColsPerPage)
  }
  const pageCount = getMenuPageCount()
  menuPage = Math.max(0, Math.min(pageCount - 1, menuPage))

  const pagesHtml: string[] = []
  for (let p = 0; p < pageCount; p++) {
    const start = p * menuColsPerPage
    pagesHtml.push(renderChannelPage(columns.slice(start, start + menuColsPerPage), p))
  }
  // Spacers are not snap targets (see slides: '.channel-page') but reserve Wii peek room.
  rail.innerHTML =
    `<div class="channel-peek-spacer" aria-hidden="true"></div>` +
    pagesHtml.join('') +
    `<div class="channel-peek-spacer" aria-hidden="true"></div>`
  syncMenuCarousel(false)
  syncWebcamSlot()
}

function bindMenuGrid() {
  menuGridObserver.disconnect()
  destroyMenuEmbla()
  const stage = app.querySelector<HTMLElement>('.stage')
  const board = app.querySelector('[data-channel-board]')
  if (!stage || !board) return
  menuGridObserver.observe(stage)
  rebuildMenuRail()
}

/**
 * Flat-only: replay circle→pillow bloom on the active page's tiles.
 * `next` staggers left → right; `prev` (left arrow) staggers right → left.
 */
function replayFlatChannelBloom(direction: 'next' | 'prev' = 'next') {
  if (styleMode !== 'flat' || view !== 'menu') return
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

  ensureFlatBloomKeyframes()
  const rail = app.querySelector<HTMLElement>('[data-channel-rail]')
  if (!rail) return

  const colsPerPage = Math.max(1, menuColsPerPage)
  const first = menuPage * colsPerPage
  const last = first + colsPerPage - 1
  const maxLocalCol = colsPerPage - 1
  const paths: SVGPathElement[] = []

  rail.querySelectorAll<HTMLElement>('.channel-col').forEach((col, index) => {
    if (index < first || index > last) return
    const localCol = index - first
    const staggerCol = direction === 'prev' ? maxLocalCol - localCol : localCol
    col.querySelectorAll<HTMLElement>('.channel').forEach((channel, row) => {
      channel.style.setProperty('--i', String(staggerCol * menuRowsPerPage + row))
      const path = channel.querySelector<SVGPathElement>('.flat-bloom-path')
      if (path) paths.push(path)
    })
  })

  if (!paths.length) return

  paths.forEach((el) => {
    el.style.animation = 'none'
  })
  void rail.offsetWidth
  paths.forEach((el) => {
    el.style.removeProperty('animation')
  })
}

function setMenuPage(next: number, animate = true) {
  const pageCount = getMenuPageCount()
  const clamped = Math.max(0, Math.min(pageCount - 1, next))
  if (clamped === menuPage) return
  const direction = clamped > menuPage ? 'next' : 'prev'
  menuPage = clamped
  if (animate) playSwipe()
  if (menuEmbla) {
    menuEmblaQuiet = true
    menuEmbla.scrollTo(clamped, !animate)
    updateMenuOffpageClasses()
    updateMenuPageArrows()
  } else {
    syncMenuCarousel(animate)
  }
  if (animate) replayFlatChannelBloom(direction)
}

function renderMenu(): string {
  const clock = getClockParts(new Date())
  lastClockKey = `${clock.hours}:${clock.minutes}|${clock.dateStr}`
  const pageCount = getMenuPageCount()
  const canPrev = menuPage > 0
  const canNext = menuPage < pageCount - 1

  return `
    <section class="screen menu is-visible" data-view="menu">
      ${wiiTileDefsSvg}
      <div class="menu-scene${activeChannel && !channelClosing ? ' is-channel-open' : ''}" data-menu-scene>
        <main class="stage">
          <button
            class="page-arrow is-prev"
            type="button"
            data-action="prev-page"
            aria-label="Previous Page"
            ${canPrev ? '' : 'disabled'}
          >
            ${renderWiiArrow('prev')}
          </button>
          <div class="channel-board" data-channel-board>
            <div class="channel-rail" data-channel-rail></div>
          </div>
          <nav class="menu-page-dots" data-menu-dots aria-label="Menu Pages" hidden></nav>
          <button
            class="page-arrow is-next"
            type="button"
            data-action="next-page"
            aria-label="Next Page"
            ${canNext ? '' : 'disabled'}
          >
            ${renderWiiArrow('next')}
          </button>
        </main>

        <footer class="wii-footer">
        <svg class="footer-wave-svg" viewBox="0 0 1200 200" preserveAspectRatio="none" aria-hidden="true">
          <defs>
            <linearGradient id="footerMetal" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" style="stop-color: var(--footer-metal-0, #e3e7ea)"/>
              <stop offset="38%" style="stop-color: var(--footer-metal-1, #d7dce0)"/>
              <stop offset="100%" style="stop-color: var(--footer-metal-2, #c8cfd5)"/>
            </linearGradient>
            <linearGradient id="cyanRimGrad" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stop-color="#48c2f3"/>
              <stop offset="25%" stop-color="#2bb4ee"/>
              <stop offset="50%" stop-color="#44c3f4"/>
              <stop offset="75%" stop-color="#2bb4ee"/>
              <stop offset="100%" stop-color="#48c2f3"/>
            </linearGradient>
          </defs>
          <!-- Smooth matte silver dock body -->
          <path
            d="M0,18 L212,18 C288,18 320,122 406,122 L794,122 C880,122 912,18 988,18 L1200,18 L1200,200 L0,200 Z"
            fill="url(#footerMetal)"
          />
          <!-- Crisp signature Wii cyan S-curve rim -->
          <path
            class="footer-wave-rim"
            d="M0,18 L212,18 C288,18 320,122 406,122 L794,122 C880,122 912,18 988,18 L1200,18"
            fill="none"
            stroke="url(#cyanRimGrad)"
            stroke-width="2.8"
          />
        </svg>

        <div class="footer-content">
          <div class="footer-left">
            <div class="orb-groove is-left">
              <button class="wii-orb-btn" type="button" data-action="open-options" aria-label="Wii Options">
                <span class="orb-label">Wii</span>
              </button>
            </div>
            <button class="sd-card-btn" type="button" data-action="open-sd" aria-label="SD Card Menu">
              ${sdCardSvg}
            </button>
          </div>

          <div class="footer-center">
            <div class="lcd-clock" data-clock-time aria-label="Current Time">
              ${renderSevenSegClock(clock.hours, clock.minutes)}
            </div>
            <div class="clock-date" data-clock-date>${clock.dateStr}</div>
          </div>

          <div class="footer-right">
            <div class="orb-groove is-right">
              <button class="wii-orb-btn" type="button" data-action="open-board" aria-label="Wii Message Board">
                ${mailOrbSvg}
              </button>
            </div>
          </div>
        </div>
      </footer>
      </div>

      <div data-overlay-root>
        ${activeChannel ? renderChannelPreview(activeChannel) : ''}
        ${renderDialog()}
      </div>
    </section>
  `
}

function renderFull() {
  app.innerHTML = view === 'warning' ? renderWarning() : renderMenu()
  if (view === 'menu') bindMenuGrid()
  if (view === 'menu' && activeChannel?.kind === 'disc') bindRibbonEdge()
  else {
    ribbonEdgeObserver?.disconnect()
    ribbonEdgeObserver = null
  }
}

function renderOverlays() {
  const root = app.querySelector('[data-overlay-root]')
  if (!root) {
    renderFull()
    return
  }
  const scene = app.querySelector<HTMLElement>('[data-menu-scene]')
  if (scene) scene.inert = !!activeChannel
  root.innerHTML = `
    ${activeChannel ? renderChannelPreview(activeChannel) : ''}
    ${renderDialog()}
  `
  if (activeChannel?.kind === 'disc') bindRibbonEdge()
  else {
    ribbonEdgeObserver?.disconnect()
    ribbonEdgeObserver = null
  }
}

/** Update Camera Channel Start/Stop without remounting the CRT detail (avoids a close flash). */
function patchCameraDockUi() {
  if (activeChannel?.kind !== 'camera') return
  if (!isHandPointerSupported()) return

  const startBtn = app.querySelector<HTMLButtonElement>('[data-dock-start]')
  if (!startBtn) return

  const handStatus = getHandPointerStatus()
  const handOn = isHandPointerEnabled() && handStatus === 'active'
  const handLoading = handStatus === 'loading'
  startBtn.disabled = handLoading
  const label = startBtn.querySelector('span')
  if (label) {
    label.textContent = handOn ? 'Stop' : handLoading ? '…' : 'Start'
  }
}

function findChannel(id: string): Channel | undefined {
  for (const page of pages) {
    const found = page.find((c) => c.id === id)
    if (found) return found
  }
  return undefined
}

function channelZoom(frame: HTMLElement) {
  return frame.getAnimations().find(
    motion => motion instanceof CSSTransition && motion.transitionProperty === '--channel-open',
  )
}

// Embla's selected page changes before its rail stops. Follow the live centre
// through the last scroll/settle event, keeping the lift-off size on Escape.
let trackTile: (() => void) | null = null

function followChannelTile() {
  trackTile?.()
}

function positionChannel(frame: HTMLElement, id: string) {
  const scene = app.querySelector<HTMLElement>('[data-menu-scene]')!
  const tile = scene.querySelector<HTMLElement>(`[data-channel-id="${id}"]`)!
  const page = tile.closest<HTMLElement>('[data-menu-page]')!
  setMenuPage(Number(page.dataset.menuPage), false)

  // Finish the incoming tile's reveal so it cannot resume half clipped at handoff.
  for (const el of [tile, tile.querySelector('.flat-bloom-path')]) {
    el?.getAnimations().forEach(motion => {
      if (motion instanceof CSSAnimation && ['channelWake', 'flatBloomMorph'].includes(motion.animationName)) {
        motion.finish()
      }
    })
  }
  const w = scene.offsetWidth
  const h = scene.offsetHeight
  const bounds = scene.getBoundingClientRect()
  const box = tile.getBoundingClientRect()
  const scale = bounds.width / w
  const width = box.width / scale
  const height = box.height / scale
  const originY = (box.top + box.height / 2 - bounds.top) / scale
  const setX = (menu: DOMRect, button: DOMRect) => {
    const x = (button.left + button.width / 2 - menu.left) * w / menu.width
    scene.style.setProperty('--menu-origin-x', `${x}px`)
    frame.style.setProperty('--anchor-x', String((x - width / 2) / Math.max(1, w - width)))
  }
  scene.style.setProperty('--menu-origin-y', `${originY}px`)
  // Cover the tile with the full layout. Only the excess on the long axis
  // is cropped. The frame opens that crop independently of the uniform zoom.
  const cover = Math.max(width / w, height / h)
  frame.style.setProperty('--zoom-scale', String(cover))
  frame.style.setProperty('--crop-x', `${w - width / cover}px`)
  frame.style.setProperty('--crop-y', `${h - height / cover}px`)
  frame.style.setProperty('--gap-x', `${w - width}px`)
  frame.style.setProperty('--gap-y', `${h - height}px`)
  frame.style.setProperty('--anchor-y', String((originY - height / 2) / Math.max(1, h - height)))

  // The opaque frame replaces its source, even when returning to another page.
  const previous = scene.querySelector('.is-zoom-source')
  if (previous !== tile) {
    previous?.classList.remove('is-zoom-source')
    tile.classList.add('is-zoom-source')
  }

  const tileScale = String(width / parseFloat(getComputedStyle(tile).width))
  scene.style.setProperty('--source-scale', tileScale)
  trackTile = () => setX(scene.getBoundingClientRect(), tile.getBoundingClientRect())
  trackTile()

  // Bring the original icon or touch caption to the tile endpoint.
  syncPhotoOrigin(frame, tile)
  frame.querySelector('.tile-art')?.remove()
  const art = tile.querySelector<HTMLElement>('.disc-spin-wrap, .channel-touch-label')
  if (!art || tile.classList.contains('is-webcam-live')) return
  const copy = art.cloneNode(true) as HTMLElement
  copy.classList.add('tile-art')
  copy.setAttribute('aria-hidden', 'true')
  copy.style.setProperty('--art-scale', tileScale)
  const image = art.querySelector('img')
  if (image) copy.querySelector('img')!.style.transform = getComputedStyle(image).transform
  frame.appendChild(copy)
}

function openChannel(channel: Channel) {
  if (activeChannel || channel.kind === 'empty') return
  playChannelOpen()
  activeChannel = channel
  channelStarted = false
  openDialog = null
  renderOverlays()

  const frame = app.querySelector<HTMLElement>('.channel-crt-frame')!
  const scene = app.querySelector<HTMLElement>('[data-menu-scene]')!
  frame.classList.add('is-at-tile')
  positionChannel(frame, channel.id)
  syncWebcamSlot()
  // Resolve the measured start before launching both halves of the zoom.
  void frame.offsetWidth
  scene.classList.add('is-channel-open')
  frame.classList.remove('is-at-tile')
  frame.focus({ preventScroll: true })
}

function clearStagePanelInlineStyles() {
  const panel = app.querySelector<HTMLElement>('[data-stage-panel]')
  if (!panel) return
  panel.style.transition = ''
  panel.style.transform = ''
  panel.style.opacity = ''
}

function applyChannelChrome(channel: Channel) {
  const isDisc = channel.kind === 'disc'
  const isCamera = channel.kind === 'camera'
  const handStatus = getHandPointerStatus()
  const handOn = isHandPointerEnabled() && handStatus === 'active'
  const handLoading = handStatus === 'loading'
  const frame = app.querySelector<HTMLElement>('.channel-crt-frame')
  const ribbon = app.querySelector<HTMLElement>('[data-channel-ribbon]')
  const stage = app.querySelector<HTMLElement>('[data-channel-stage]')
  const title = app.querySelector<HTMLElement>('[data-ribbon-title]')
  const panel = app.querySelector<HTMLElement>('[data-stage-panel]')
  const startBtn = app.querySelector<HTMLButtonElement>('[data-dock-start]')
  const backBtn = app.querySelector<HTMLButtonElement>('[data-dock-back]')

  if (frame) {
    frame.style.setProperty('--accent', channel.accent)
    const sw = flatSwatch(channel)
    if (sw) frame.style.setProperty('--flat-main', sw)
    else frame.style.removeProperty('--flat-main')
    frame.setAttribute('aria-label', channel.title)
    frame.classList.toggle('is-disc-view', isDisc)
    frame.classList.toggle('is-game-view', !isDisc)
    frame.classList.toggle('is-camera-view', isCamera)
  }
  if (ribbon) {
    ribbon.hidden = !isDisc
    ribbon.classList.toggle('is-spacer', !isDisc)
    ribbon.setAttribute('aria-hidden', isDisc ? 'false' : 'true')
    if (isDisc) requestAnimationFrame(() => syncRibbonEdge())
  }
  if (stage) {
    stage.classList.toggle('is-fullbleed', isCamera || (!isDisc && !channelStarted))
    stage.classList.toggle('is-started', channelStarted && !isCamera)
  }
  if (title) title.textContent = channel.title
  if (panel) {
    panel.style.transition = 'none'
    panel.style.transform = ''
    panel.style.opacity = ''
    // Don't let innerHTML destroy a live <video> mid-stage (black flash).
    if (hasWebcamStream()) parkWebcamPreview()
    panel.innerHTML = renderStagePanel(channel)
  }
  if (startBtn) {
    const fingerOk = isHandPointerSupported()
    const canStart =
      (channel.kind === 'game' && !channelStarted) ||
      (isCamera && fingerOk && !handLoading)
    startBtn.disabled = !canStart
    const label = startBtn.querySelector('span')
    if (label) {
      label.textContent = isCamera
        ? handOn
          ? 'Stop'
          : handLoading
            ? '…'
            : 'Start'
        : 'Start'
    }
  }
  if (backBtn) {
    const backAction = isCamera || !channelStarted ? 'close-detail' : 'back-to-banner'
    backBtn.dataset.action = backAction
    const label = backBtn.querySelector('span')
    if (label) label.textContent = isCamera || !channelStarted ? 'Wii Menu' : 'Back'
  }

  syncWebcamSlot()
}

function endSwipe(event: PointerEvent) {
  if (!swipe || swipe.pointerId !== event.pointerId) return

  const { dx, dragging: wasDragging, pointerId, pointerType, gestureId, captureEl } = swipe
  swipe = null
  captureEl.classList.remove('is-swiping')
  document.documentElement.classList.remove('is-grabbing')

  if (wasDragging && pointerType !== 'touch') {
    try {
      captureEl.releasePointerCapture(pointerId)
    } catch {
      /* already released */
    }
  }

  const committed = wasDragging && Math.abs(dx) >= SWIPE_THRESHOLD
  // Only kill the synthetic click for a real channel swipe — not for tap slop.
  if (event.type === 'pointerup' && committed) {
    suppressClickGestureId = gestureId
  }

  if (!wasDragging) {
    clearStagePanelInlineStyles()
    return
  }

  if (committed && activeChannel && !channelStarted) {
    clearStagePanelInlineStyles()
    switchActiveChannel(dx < 0 ? 1 : -1)
    return
  }

  const panel = app.querySelector<HTMLElement>('[data-stage-panel]')
  if (panel) {
    panel.style.transition = 'transform 0.18s ease, opacity 0.18s ease'
    panel.style.transform = 'translateX(0)'
    panel.style.opacity = '1'
    window.setTimeout(() => clearStagePanelInlineStyles(), 200)
  }
}

async function switchActiveChannel(delta: number) {
  if (!activeChannel || channelClosing || channelSwitching || channelStarted) return
  const idx = allActiveChannels.findIndex((c) => c.id === activeChannel?.id)
  if (idx === -1) return
  const nextIdx = (idx + delta + allActiveChannels.length) % allActiveChannels.length
  if (nextIdx === idx) return

  const dir = delta > 0 ? 'next' : 'prev'
  const panel = app.querySelector<HTMLElement>('[data-stage-panel]')
  const title = app.querySelector<HTMLElement>('[data-ribbon-title]')
  const stage = app.querySelector<HTMLElement>('[data-channel-stage]')

  channelSwitching = true
  window.clearTimeout(channelSwitchTimer)
  const nextChannel = allActiveChannels[nextIdx]
  const frame = stage?.closest<HTMLElement>('.channel-crt-frame')
  const opening = frame && channelZoom(frame)
  if (opening) {
    await Promise.allSettled([opening.finished])
    if (channelClosing || !stage?.isConnected) return
  }

  frame?.focus({ preventScroll: true })
  playSwipe()
  if (!panel || !stage) {
    activeChannel = nextChannel
    channelStarted = false
    channelSwitching = false
    renderOverlays()
    return
  }

  stage.dataset.switch = `exit-${dir}`
  title?.setAttribute('data-switch', `exit-${dir}`)

  channelSwitchTimer = window.setTimeout(() => {
    activeChannel = nextChannel
    channelStarted = false
    applyChannelChrome(nextChannel)

    stage.dataset.switch = `enter-${dir}`
    title?.setAttribute('data-switch', `enter-${dir}`)

    requestAnimationFrame(() => {
      if (channelClosing) return
      stage.dataset.switch = `enter-${dir}-active`
      title?.setAttribute('data-switch', `enter-${dir}-active`)
    })

    channelSwitchTimer = window.setTimeout(() => {
      stage.removeAttribute('data-switch')
      title?.removeAttribute('data-switch')
      channelSwitching = false
    }, 220)
  }, 140)
}

async function closeDetail() {
  if (!activeChannel || channelClosing) return
  playBack()
  channelClosing = true
  window.clearTimeout(channelSwitchTimer)
  channelSwitching = false

  const id = activeChannel.id
  const frame = app.querySelector<HTMLElement>('.channel-crt-frame')!
  const scene = app.querySelector<HTMLElement>('[data-menu-scene]')!
  frame.querySelectorAll('[data-switch]').forEach(el => el.removeAttribute('data-switch'))
  clearStagePanelInlineStyles()

  // An in-flight opening already tracks its source. Remeasuring a hidden
  // button here would drop its hover scale and move the reversal point.
  if (!channelZoom(frame)) positionChannel(frame, id)
  frame.focus({ preventScroll: true })
  frame.querySelector<HTMLElement>('.channel-layout')!.inert = true
  frame.classList.add('is-at-tile')
  scene.classList.remove('is-channel-open')
  await Promise.allSettled(frame.getAnimations().map(motion => motion.finished))

  trackTile = null
  scene.querySelector('.is-zoom-source')?.classList.remove('is-zoom-source')
  scene.style.removeProperty('--source-scale')
  if (hasWebcamStream()) parkWebcamPreview()
  activeChannel = null
  channelStarted = false
  channelClosing = false
  renderOverlays()
  syncWebcamSlot()
  scene.querySelector<HTMLElement>(`[data-channel-id="${id}"]`)?.focus({ preventScroll: true })
}

function showGame(started: boolean) {
  channelStarted = started
  renderOverlays()
  const target = started ? '[data-dock-back]' : '[data-dock-start]'
  app.querySelector<HTMLElement>(target)?.focus({ preventScroll: true })
}

function keepChannelFocus(event: KeyboardEvent) {
  const frame = app.querySelector<HTMLElement>('.channel-crt-frame')!
  const items = Array.from(frame.querySelectorAll<HTMLElement>('button:enabled, a[href], [tabindex="0"]'))
    .filter(el => getComputedStyle(el).visibility === 'visible')
  const end = event.shiftKey ? items[0] : items.at(-1)
  if (channelClosing || document.activeElement === frame || document.activeElement === end || !frame.contains(document.activeElement)) {
    event.preventDefault()
    const next = event.shiftKey ? items.at(-1) : items[0]
    if (!channelClosing) next?.focus({ preventScroll: true })
  }
}

const MENU_FONTS_HREF =
  'https://fonts.googleapis.com/css2?family=M+PLUS+Rounded+1c:wght@400;500;700&family=Nunito:wght@400;600;700;800&display=swap'

function ensureMenuFonts() {
  if (document.getElementById('menu-fonts')) return
  const preconnectGstatic = document.createElement('link')
  preconnectGstatic.rel = 'preconnect'
  preconnectGstatic.href = 'https://fonts.gstatic.com'
  preconnectGstatic.crossOrigin = ''
  document.head.appendChild(preconnectGstatic)

  const link = document.createElement('link')
  link.id = 'menu-fonts'
  link.rel = 'stylesheet'
  link.href = MENU_FONTS_HREF
  document.head.appendChild(link)
}

function enterMenu() {
  playBoot()
  view = 'menu'
  ensureMenuFonts()
  lastClockKey = ''
  renderFull()
  startBgm()
}

function tickClock() {
  if (view !== 'menu') return
  const timeEl = app.querySelector('[data-clock-time]')
  const dateEl = app.querySelector('[data-clock-date]')
  if (!timeEl || !dateEl) return
  const clock = getClockParts(new Date())
  const key = `${clock.hours}:${clock.minutes}|${clock.dateStr}`
  if (key === lastClockKey) return
  lastClockKey = key
  timeEl.innerHTML = renderSevenSegClock(clock.hours, clock.minutes)
  dateEl.textContent = clock.dateStr
}

app.addEventListener('click', (event) => {
  if (event.detail > 0 && suppressClickGestureId !== 0 && suppressClickGestureId === pointerGestureId) {
    event.preventDefault()
    event.stopPropagation()
    suppressClickGestureId = 0
    return
  }

  const target = (event.target as HTMLElement).closest<HTMLElement>(
    '[data-action], [data-channel-id], [data-jump-channel], [data-dialog-backdrop]',
  )
  if (!target) return

  const jumpId = target.dataset.jumpChannel
  if (jumpId) {
    const ch = findChannel(jumpId)
    if (ch) openChannel(ch)
    return
  }

  const action = target.dataset.action
  if (action === 'enter-menu') {
    enterMenu()
    return
  }
  if (action === 'open-options') {
    playSelectUnlessRecent()
    openDialog = 'options'
    renderOverlays()
    return
  }
  if (action === 'open-sd') {
    playSelectUnlessRecent()
    openDialog = 'sd'
    renderOverlays()
    return
  }
  if (action === 'open-board') {
    playSelectUnlessRecent()
    openDialog = 'board'
    renderOverlays()
    return
  }
  if (action === 'close-dialog') {
    playBack()
    openDialog = null
    renderOverlays()
    return
  }
  if (action === 'toggle-theme') {
    const next: ThemeMode =
      themeMode === 'system' ? 'light' : themeMode === 'light' ? 'dark' : 'system'
    setThemeMode(next)
    playSelectUnlessRecent()
    renderOverlays()
    return
  }
  if (action === 'toggle-style') {
    setStyleMode(styleMode === 'flat' ? 'classic' : 'flat')
    playSelectUnlessRecent()
    renderOverlays()
    return
  }
  if (action === 'toggle-mute') {
    setMuted(!isMuted())
    if (!isMuted()) playSelectUnlessRecent()
    renderOverlays()
    return
  }
  if (action === 'toggle-bgm') {
    setBgmEnabled(!isBgmEnabled())
    playSelectUnlessRecent()
    renderOverlays()
    return
  }
  if (action === 'close-detail') {
    closeDetail()
    return
  }
  if (action === 'back-to-banner') {
    playBack()
    showGame(false)
    return
  }
  if (action === 'start-channel' && activeChannel) {
    if (channelSwitching || channelClosing) return
    if (activeChannel.kind === 'camera') {
      if (!isHandPointerSupported()) return
      playSelectUnlessRecent()
      const next = !(isHandPointerEnabled() && getHandPointerStatus() === 'active')
      patchCameraDockUi()
      void setHandPointerEnabled(next).then(() => {
        patchCameraDockUi()
        syncWebcamSlot()
      })
      return
    }
    if (activeChannel.kind === 'game') {
      playSelectUnlessRecent()
      showGame(true)
    }
    return
  }
  if (action === 'prev-channel') {
    switchActiveChannel(-1)
    return
  }
  if (action === 'next-channel') {
    switchActiveChannel(1)
    return
  }
  if (action === 'prev-page') {
    setMenuPage(menuPage - 1)
    return
  }
  if (action === 'next-page') {
    setMenuPage(menuPage + 1)
    return
  }
  if (action === 'goto-page') {
    const idx = Number.parseInt(target.dataset.pageIndex ?? '', 10)
    if (Number.isFinite(idx)) setMenuPage(idx)
    return
  }

  const channelId = target.dataset.channelId
  if (channelId) {
    const channel = findChannel(channelId)
    if (channel) openChannel(channel)
    return
  }

  if (target.matches('[data-dialog-backdrop]') && event.target === target) {
    playBack()
    openDialog = null
    renderOverlays()
  }
})

app.addEventListener('pointerdown', (event) => {
  if (event.button !== 0) return

  pointerGestureId += 1

  // Confirm chime on press (not click) so Wii buttons feel immediate.
  // Skip back/close — those keep playBack on the click handler.
  const pressTarget = (event.target as HTMLElement).closest<HTMLElement>(
    '.wii-pill-btn, .wii-orb-btn, .sd-card-btn',
  )
  const pressAction = pressTarget?.dataset.action
  if (
    pressTarget &&
    !(pressTarget instanceof HTMLButtonElement && pressTarget.disabled) &&
    pressAction !== 'close-dialog' &&
    pressAction !== 'close-detail' &&
    pressAction !== 'back-to-banner'
  ) {
    if (pressAction === 'start-channel') playPon()
    else playSelect()
  }

  // Menu paging is Embla. Keep pointer swipes only for channel-detail switching.
  if (view !== 'menu' || openDialog || !activeChannel) return
  if (channelStarted || channelSwitching || channelClosing) return

  const target = event.target as HTMLElement
  const stage = target.closest<HTMLElement>('[data-channel-stage]')
  if (!stage) return
  if (target.closest('.stage-arrow, .channel-dock, .wii-pill-btn, a')) return

  // Don't capture yet — wait until a real horizontal drag starts
  swipe = {
    pointerId: event.pointerId,
    pointerType: event.pointerType,
    gestureId: pointerGestureId,
    startX: event.clientX,
    startY: event.clientY,
    dx: 0,
    dy: 0,
    tracking: true,
    dragging: false,
    captureEl: stage,
  }
})

app.addEventListener('pointermove', (event) => {
  if (!swipe || swipe.pointerId !== event.pointerId || !swipe.tracking) return

  swipe.dx = event.clientX - swipe.startX
  swipe.dy = event.clientY - swipe.startY

  if (!swipe.dragging) {
    const lock = axisLockFor(swipe.pointerType)
    if (Math.abs(swipe.dx) < lock && Math.abs(swipe.dy) < lock) return
    if (Math.abs(swipe.dy) > Math.abs(swipe.dx)) {
      swipe.tracking = false
      clearStagePanelInlineStyles()
      return
    }
    swipe.dragging = true
    swipe.captureEl.classList.add('is-swiping')
    document.documentElement.classList.add('is-grabbing')
    // Touch: skip capture — setPointerCapture often swallows the following click on mobile.
    if (swipe.pointerType !== 'touch') {
      try {
        swipe.captureEl.setPointerCapture(event.pointerId)
      } catch {
        /* ignore */
      }
    }
  }

  const panel = app.querySelector<HTMLElement>('[data-stage-panel]')
  if (!panel) return
  const x = Math.max(-132, Math.min(132, swipe.dx))
  panel.style.transition = 'none'
  panel.style.transform = `translateX(${x}px)`
  panel.style.opacity = String(1 - Math.min(0.28, Math.abs(x) / 320))
})

app.addEventListener('pointerup', endSwipe)
app.addEventListener('pointercancel', endSwipe)

app.addEventListener('pointerover', (event) => {
  const interactive = (event.target as HTMLElement).closest<HTMLElement>(
    '[data-channel-id], .wii-orb-btn, .sd-card-btn, .wii-pill-btn, .page-arrow, .stage-arrow',
  )
  if (!interactive) return
  const key =
    interactive.dataset.channelId ??
    interactive.dataset.action ??
    interactive.className
  if (key === hoveredId) return
  hoveredId = key
  playHover()
})

app.addEventListener('pointerout', (event) => {
  const interactive = (event.target as HTMLElement).closest<HTMLElement>(
    '[data-channel-id], .wii-orb-btn, .sd-card-btn, .wii-pill-btn, .page-arrow, .stage-arrow',
  )
  if (!interactive) return
  const next = event.relatedTarget as HTMLElement | null
  if (next && interactive.contains(next)) return
  hoveredId = null
})

window.addEventListener('keydown', (event) => {
  if (
    view === 'warning' &&
    (event.key === 'a' || event.key === 'A' || event.key === 'Enter' || event.key === ' ')
  ) {
    event.preventDefault()
    enterMenu()
    return
  }

  if (view !== 'menu') return

  if (event.key === 'Tab' && activeChannel) {
    keepChannelFocus(event)
    return
  }

  if (event.key === 'Escape') {
    if (openDialog) {
      playBack()
      openDialog = null
      renderOverlays()
      return
    }
    if (channelStarted) {
      playBack()
      showGame(false)
      return
    }
    if (activeChannel) {
      closeDetail()
    }
    return
  }

  if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
  if (openDialog || channelStarted) return
  event.preventDefault()
  const step = event.key === 'ArrowLeft' ? -1 : 1
  if (activeChannel) {
    switchActiveChannel(step)
    return
  }
  const previous = menuPage
  setMenuPage(menuPage + step)
  if (previous !== menuPage) {
    // Enter during paging should open the incoming page's channel.
    app.querySelector<HTMLElement>(`[data-menu-page="${menuPage}"] [data-channel-id]`)
      ?.focus({ preventScroll: true })
  }
})

onHandPointerChange(() => {
  patchCameraDockUi()
  syncWebcamSlot()
})

initMouseCursor()
preloadEntrance()
preloadSamples()
renderFull()
window.setInterval(tickClock, 1000)

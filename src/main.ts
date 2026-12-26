import './style.css'
import {
  bindPhotoLoading,
  developPagedPhotos,
  renderPhotoStage,
  renderPhotoTile,
  syncPhotoHeats,
  syncPhotoOrigin,
  syncPhotoStrip,
  wakePhotoTiles,
} from './photos'
import { pages, type Channel } from './data'
import {
  channelClipStyles,
  mailOrbSvg,
  optionsOrbSvg,
  renderChannelBanner,
  renderChannelHeroVisual,
  renderSevenSegClock,
  renderFlatPageArrow,
  renderWiiArrow,
  sdCardSvg,
  tileClipShape,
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

declare const __DEV_NOTES__: boolean
declare const __STORE_URL__: string

type View = 'warning' | 'menu'
type DialogKind = 'options' | 'sd' | 'board' | null
type ThemeMode = 'system' | 'light' | 'dark'
type ResolvedTheme = 'light' | 'dark'
type StyleMode = 'classic' | 'flat'

const THEME_STORAGE_KEY = 'wii-menu-theme-mode'
const STYLE_STORAGE_KEY = 'wii-menu-style-mode'
const WARNING_SEEN_KEY = 'wii-warning-seen'
const darkMediaQuery = window.matchMedia('(prefers-color-scheme: dark)')
const touchMenu = window.matchMedia('(hover: none)')

function hasSeenWarning(): boolean {
  try {
    return window.sessionStorage.getItem(WARNING_SEEN_KEY) === '1'
  } catch {
    return false
  }
}

function markWarningSeen() {
  try {
    window.sessionStorage.setItem(WARNING_SEEN_KEY, '1')
  } catch {
    /* ignore storage errors */
  }
}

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
  return 'flat'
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

function refreshPhotoHeats() {
  if (view !== 'menu') return
  void syncPhotoHeats(app)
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
  refreshPhotoHeats()
}

function setStyleMode(next: StyleMode) {
  styleMode = next
  syncStyle()
  try {
    window.localStorage.setItem(STYLE_STORAGE_KEY, next)
  } catch {
    /* ignore storage errors */
  }
  if (view === 'menu') rebuildMenuRail()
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
  refreshPhotoHeats()
  if (openDialog === 'options') renderOverlays()
})

const appEl = document.querySelector<HTMLDivElement>('#app')
if (!appEl) throw new Error('#app not found')
const app = appEl
bindPhotoLoading(app)

let view: View = hasSeenWarning() ? 'menu' : 'warning'
let activeChannel: Channel | null = null
let channelStarted = false
let openDialog: DialogKind = null
let hoveredId: string | null = null
let channelSwitching = false
let channelSwitchTimer = 0
let channelClosing = false
let menuPage = 0
let writeNote: (() => void) | undefined
let menuColsPerPage = 4
let menuRowsPerPage = 3
let menuTotalCols = 0
let menuPageStride = 0
let lastClockKey = ''

type ChannelTransitionOrigin = {
  tile: HTMLElement | null
  width: number
  height: number
  originX: number
  originY: number
}

let lastChannelOrigin: ChannelTransitionOrigin | null = null

const menuGridObserver = new ResizeObserver(() => {
  if (view !== 'menu') return
  const stage = app.querySelector<HTMLElement>('.stage')
  const board = app.querySelector<HTMLElement>('[data-channel-board]')
  if (!stage || !board) return
  const nextGrid = estimateMenuGrid(board.clientWidth, stage.clientHeight)
  if (nextGrid.cols !== menuColsPerPage || nextGrid.rows !== menuRowsPerPage) {
    rebuildMenuRail()
  } else {
    syncMenuCarousel()
  }
  syncStageArrowAnchor()

  // Split-view resizing can replace the tile while the frame is moving.
  // Rebase the endpoints on the new grid without restarting the transition.
  if (activeChannel) {
    const frame = app.querySelector<HTMLElement>('.channel-crt-frame')
    const scene = app.querySelector<HTMLElement>('[data-menu-scene]')
    if (frame && scene && (channelClosing || zoomAnimations(frame).length > 0)) {
      lastChannelOrigin = measureChannelOrigin(activeChannel.id)
      setZoomOrigin(frame, scene, lastChannelOrigin)
    }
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

/** The menu rail and the photo strip use the same interruptible touch motion. */
type SwipeState = {
  pointerId: number
  pointerType: string
  tile: HTMLElement | null
  startX: number
  startY: number
  hasPrev: boolean
  hasNext: boolean
  tracking: boolean
  dragging: boolean
  captureEl: HTMLElement
  track: HTMLElement | null
  offset: number
  startTime: number
}

let swipe: SwipeState | null = null
// Ignore only the compatibility click belonging to the current press.
let suppressPointerClick = false
const TAP_SLOP = 10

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

function renderChannelTile(channel: Channel, index: number): string {
  if (channel.kind === 'empty') {
    return `
      <div class="channel is-empty" aria-hidden="true" style="--i:${index}">
        <div class="channel-bezel">
          <div class="channel-screen">
            <span class="empty-watermark">Wii</span>
          </div>
          ${wiiTileFrameSvg}
        </div>
      </div>
    `
  }

  const webcamSlot = channel.kind === 'camera'

  return `
    <button
      class="channel${webcamSlot ? ' is-camera-channel' : ''}"
      type="button"
      data-channel-id="${channel.id}"
      aria-label="${channel.title}"
      style="--accent:${channel.accent}; ${flatSwatchVars(channel)} --i:${index}"
      ${webcamSlot ? 'data-webcam-slot' : ''}
    >
      <span class="channel-bezel">
        <span class="channel-screen">
          ${channel.photo ? renderPhotoTile(channel) : renderChannelBanner(channel.id)}
          <span class="channel-gloss" aria-hidden="true"></span>
        </span>
        ${wiiTileFrameSvg}
      </span>
      <span class="channel-tooltip">${channel.title}</span>
    </button>
  `
}

function renderStagePanel(channel: Channel): string {
  if (channel.photo) return renderPhotoStage(allActiveChannels, channel, channelStarted)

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
  const isStyle = channel.kind === 'style'
  const handStatus = getHandPointerStatus()
  const handOn = isHandPointerEnabled() && handStatus === 'active'
  const handLoading = handStatus === 'loading'
  const fingerOk = isHandPointerSupported()
  // Start stays in the dock (disabled when not applicable) so Wii Menu keeps its real-Wii balance.
  const canStart =
    (channel.kind === 'game' && !channelStarted) ||
    (isCamera && fingerOk && !handLoading) ||
    isStyle
  const canSwitch = allActiveChannels.length > 1 && (isCamera || isStyle || !channelStarted)
  const stageFullbleed = !!channel.photo || isCamera || isStyle || (!isDisc && !channelStarted)
  const backAction = isCamera || isStyle || !channelStarted ? 'close-detail' : 'back-to-banner'
  const backLabel = isCamera || isStyle || !channelStarted ? 'Wii Menu' : 'Back'
  const startLabel = isCamera
    ? (handOn ? 'Stop' : handLoading ? '…' : 'Start')
    : isStyle
      ? (styleMode === 'classic' ? 'Stop' : 'Start')
      : 'Start'
  return `
    <div class="channel-view is-open" data-channel-view style="${channelClipStyles}">
      <div class="channel-crt-frame ${isDisc ? 'is-disc-view' : 'is-game-view'}${isCamera ? ' is-camera-view' : ''}${channel.photo ? ' is-photo-zoom' : ''}" role="dialog" tabindex="-1" aria-modal="true" aria-label="${channel.title}" style="--accent:${channel.accent};${flatSwatchVars(channel)}">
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

        <div class="channel-stage ${channelStarted && !stageFullbleed ? 'is-started' : ''} ${stageFullbleed ? 'is-fullbleed' : ''}" data-channel-stage ${channelStarted ? 'tabindex="0"' : ''}>
          ${
            canSwitch
              ? `<button class="stage-arrow is-prev" type="button" data-action="prev-channel" aria-label="Previous Channel">
                   ${renderWiiArrow('prev')}
                   ${renderFlatPageArrow('prev')}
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
                   ${renderFlatPageArrow('next')}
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
            <p class="sd-sub">${games.length} works across ${getMenuPageCount()} pages.</p>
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
          <div class="opt-toggles">
            <button class="wii-pill-btn is-sm" type="button" data-action="toggle-theme">
              <span>Theme: ${getThemeLabel(themeMode)}</span>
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
  const colsPerPage = Math.max(1, menuColsPerPage)
  const firstVisible = menuPage * colsPerPage
  const lastVisible = firstVisible + colsPerPage - 1
  const isInitialPeek = colIndex === firstVisible - 1 || colIndex === lastVisible + 1
  // Diagonal wave stagger index (top-left → bottom-right), continuing seamlessly into the peeking edge column.
  const staggerCol =
    colIndex === lastVisible + 1
      ? colsPerPage
      : colIndex === firstVisible - 1
        ? 0
        : colIndex - firstVisible
  return `
    <div class="channel-col${isInitialPeek ? ' is-initial-peek' : ''}" data-col-index="${colIndex}">
      ${col
        .map((channel, row) => renderChannelTile(channel, Math.max(0, staggerCol) + row))
        .join('')}
    </div>
  `
}

function updateMenuPageArrows() {
  const prev = app.querySelector<HTMLButtonElement>('[data-action="prev-page"]')
  const next = app.querySelector<HTMLButtonElement>('[data-action="next-page"]')
  const dots = app.querySelector<HTMLElement>('[data-menu-dots]')
  const pageCount = getMenuPageCount()
  const focused = document.activeElement
  if (prev) prev.disabled = menuPage <= 0
  if (next) next.disabled = menuPage >= pageCount - 1
  if ((focused === prev && prev?.disabled) || (focused === next && next?.disabled)) {
    focusCurrentPage()
  }
  if (dots) {
    dots.hidden = pageCount <= 1
    // Reuse the buttons so selecting a page doesn't remove the focused dot.
    if (dots.childElementCount !== pageCount) {
      dots.innerHTML = Array.from({ length: pageCount }, (_, i) =>
        `<button class="menu-page-dot" type="button" data-action="goto-page" data-page-index="${i}" aria-label="Page ${i + 1}"></button>`,
      ).join('')
      if (focused?.matches('.menu-page-dot')) {
        dots.querySelectorAll('button')[menuPage]?.focus({ preventScroll: true })
      }
    }
    dots.querySelectorAll('button').forEach((dot, i) => {
      dot.classList.toggle('is-active', i === menuPage)
      dot.setAttribute('aria-current', i === menuPage ? 'page' : 'false')
    })
  }
}

function focusCurrentPage() {
  app.querySelector<HTMLElement>(`[data-menu-page="${menuPage}"] [data-channel-id]`)?.focus({ preventScroll: true })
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
  const focusedPage = document.activeElement?.closest<HTMLElement>('[data-menu-page]')
  root.querySelectorAll<HTMLElement>('.channel-col').forEach((colEl, index) => {
    // The sliver of the adjacent page is a paging target, not an openable tile.
    colEl.inert = index < firstVisible || index > lastVisible
    const offpage =
      index < firstVisible - peekCols || index > lastVisible + peekCols
    colEl.classList.toggle('is-offpage', offpage)
  })
  if (focusedPage && Number(focusedPage.dataset.menuPage) !== menuPage) focusCurrentPage()
}

function positionMenuRail(rail: HTMLElement) {
  rail.style.transform = `translate3d(${-menuPage * menuPageStride}px, 0, 0)`
}

function syncMenuCarousel() {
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
  const menuSideMargin = Math.max(baseSideMargin, (board.clientWidth - actualPageWidth) / 2)
  // Short viewports can leave a whole extra column beside the centered grid.
  // Keep the same peek as a width-limited grid, at most half a tile.
  const peek = Math.min(baseSideMargin - gap, colWidth / 2)
  rail.style.setProperty('--page-gap', `${menuSideMargin - peek}px`)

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

  menuPageStride = actualPageWidth + menuSideMargin - peek
  positionMenuRail(rail)
  updateMenuOffpageClasses(rail)
  updateMenuPageArrows()
}

function renderChannelPage(pageCols: Channel[][], pageIndex: number): string {
  const colsPerPage = Math.max(1, menuColsPerPage)
  return `
    <div class="channel-page${pageIndex === menuPage ? ' is-initial-page' : ''}" data-menu-page="${pageIndex}">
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

  const focusedId = document.activeElement?.closest<HTMLElement>('[data-channel-id]')?.dataset.channelId

  const nextGrid = estimateMenuGrid(board.clientWidth, stage.clientHeight)
  menuColsPerPage = nextGrid.cols
  menuRowsPerPage = nextGrid.rows
  const columns = buildMenuColumns(menuColsPerPage, menuRowsPerPage)
  menuTotalCols = columns.length
  const anchor = activeChannel?.id ?? focusedId
  if (anchor) {
    const col = columns.findIndex((column) => column.some((channel) => channel.id === anchor))
    if (col >= 0) menuPage = Math.floor(col / menuColsPerPage)
  }
  const pageCount = getMenuPageCount()
  menuPage = Math.max(0, Math.min(pageCount - 1, menuPage))

  const pagesHtml: string[] = []
  for (let p = 0; p < pageCount; p++) {
    const start = p * menuColsPerPage
    pagesHtml.push(renderChannelPage(columns.slice(start, start + menuColsPerPage), p))
  }
  // Leave room for the adjacent page at either edge.
  rail.innerHTML =
    `<div class="channel-peek-spacer" aria-hidden="true"></div>` +
    pagesHtml.join('') +
    `<div class="channel-peek-spacer" aria-hidden="true"></div>`
  syncMenuCarousel()
  if (focusedId) app.querySelector<HTMLElement>(`[data-channel-id="${focusedId}"]`)?.focus({ preventScroll: true })
  syncWebcamSlot()
  wakePhotoTiles(rail)
  void syncPhotoHeats(rail)
}

function bindMenuGrid() {
  menuGridObserver.disconnect()
  const stage = app.querySelector<HTMLElement>('.stage')
  const board = app.querySelector('[data-channel-board]')
  if (!stage || !board) return
  menuGridObserver.observe(stage)
  rebuildMenuRail()
}

function setMenuPage(next: number, animate = true) {
  const rail = app.querySelector<HTMLElement>('[data-channel-rail]')
  if (!rail) return
  const clamped = Math.max(0, Math.min(getMenuPageCount() - 1, next))
  const delta = clamped - menuPage
  if (!delta) return
  const previouslyOffpage = new Set(
    [...rail.querySelectorAll<HTMLElement>('.channel-col.is-offpage')]
      .map((col) => col.dataset.colIndex ?? ''),
  )
  const offset = takeOffset(rail)
  menuPage = clamped
  if (!animate) rail.classList.add('is-instant-page')
  else {
    const incomingPage = rail.querySelector<HTMLElement>(`[data-menu-page="${menuPage}"]`)
    if (incomingPage) {
      const cols = Array.from(incomingPage.querySelectorAll<HTMLElement>('.channel-col'))
      if (delta < 0) cols.reverse()
      cols.forEach((col, colOrder) => {
        // The entering edge column was already peeking at full scale; start stagger on newly revealed columns.
        const revealCol = Math.max(0, colOrder - 1)
        col.querySelectorAll<HTMLElement>('.channel').forEach((tile, row) => {
          tile.style.setProperty('--enter-order', String(revealCol + row * 0.6))
        })
      })
    }
  }
  positionMenuRail(rail)
  updateMenuOffpageClasses(rail)
  updateMenuPageArrows()
  if (animate) {
    developPagedPhotos(rail, previouslyOffpage)
    settleTrack(rail, offset + delta * menuPageStride)
    playSwipe()
  } else {
    void rail.offsetWidth
    rail.classList.remove('is-instant-page')
  }
}

function showChannelPage(id: string) {
  const tile = app.querySelector(`[data-channel-id="${id}"]`)
  const page = tile?.closest<HTMLElement>('[data-menu-page]')
  if (page) setMenuPage(Number(page.dataset.menuPage), false)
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
            ${renderFlatPageArrow('prev')}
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
            ${renderFlatPageArrow('next')}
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
              <a class="wii-orb-btn" href="${__STORE_URL__}" aria-label="Wii – pig:ment Store" title="pig:ment Store">
                <span class="orb-label">Wii</span>
              </a>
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
            <button class="wii-orb-btn options-btn" type="button" data-action="open-options" aria-label="Wii Options" aria-haspopup="dialog" title="Wii Options">
              ${optionsOrbSvg}
            </button>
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

function syncStageArrowAnchor() {
  const menuStage = app.querySelector<HTMLElement>('.stage')
  const frame = app.querySelector<HTMLElement>('.channel-crt-frame')
  const channelStage = frame?.querySelector<HTMLElement>('.channel-stage')
  if (!menuStage || !frame || !channelStage) return
  // Page arrows sit on the menu stage midpoint. Place detail arrows on that
  // same viewport line, measured from the channel stage.
  let stageTop = 0
  let node: HTMLElement | null = channelStage
  while (node && node !== frame) {
    stageTop += node.offsetTop
    node = node.offsetParent instanceof HTMLElement ? node.offsetParent : null
  }
  frame.style.setProperty('--stage-arrow-top', `${menuStage.offsetHeight / 2 - stageTop}px`)
}

function renderFull() {
  app.innerHTML = view === 'warning' ? renderWarning() : renderMenu()
  if (view === 'menu') bindMenuGrid()
  if (view === 'menu' && activeChannel?.kind === 'disc') bindRibbonEdge()
  else {
    ribbonEdgeObserver?.disconnect()
    ribbonEdgeObserver = null
  }
  syncStageArrowAnchor()
}

function renderOverlays() {
  const root = app.querySelector('[data-overlay-root]')
  if (!root) {
    renderFull()
    return
  }
  const previous = root.querySelector<HTMLElement>(':focus')?.dataset.action
  const scrollTop = root.querySelector('.wii-dialog')?.scrollTop ?? 0
  const scene = app.querySelector<HTMLElement>('[data-menu-scene]')!
  scene.inert = !!(openDialog || activeChannel)
  root.innerHTML = `
    ${activeChannel ? renderChannelPreview(activeChannel) : ''}
    ${renderDialog()}
  `
  if (openDialog) {
    const dialog = root.querySelector<HTMLElement>('.wii-dialog')!
    dialog.scrollTop = scrollTop
    const control = (previous ? dialog.querySelector<HTMLElement>(`[data-action="${previous}"]`) : null)
      ?? dialog.querySelector<HTMLElement>('[aria-pressed="true"]')
      ?? dialog.querySelector('button')
    control?.focus({ preventScroll: true })
  }
  if (activeChannel?.kind === 'disc') bindRibbonEdge()
  else {
    ribbonEdgeObserver?.disconnect()
    ribbonEdgeObserver = null
  }
  syncStageArrowAnchor()
}

function closeDialog() {
  if (!openDialog) return
  const trigger = app.querySelector<HTMLElement>(`[data-action="open-${openDialog}"]`)
  playBack()
  openDialog = null
  renderOverlays()
  trigger?.focus({ preventScroll: true })
}

function setChannelStarted(started: boolean) {
  channelStarted = started
  const photo = app.querySelector<HTMLElement>('.photo-stage')
  if (activeChannel?.photo && photo) {
    // Start and Back change the crop, not the image. Keep the decoded strip
    // mounted and commit the new geometry without replaying the tile zoom.
    const frame = photo.closest<HTMLElement>('.channel-crt-frame')!
    frame.classList.add('is-preparing')
    photo.classList.toggle('is-original', started)
    applyChannelChrome(activeChannel)
    void frame.offsetWidth
    frame.classList.remove('is-preparing')
  } else {
    renderOverlays()
  }
  app.querySelector<HTMLElement>(started ? '[data-dock-back]' : '[data-dock-start]')?.focus({ preventScroll: true })
}

function cycleDialogFocus(event: KeyboardEvent) {
  const dialog = app.querySelector<HTMLElement>('[role="dialog"]')
  if (!dialog) return
  const controls = Array.from(dialog.querySelectorAll<HTMLElement>(
    'button:enabled, a[href], [tabindex="0"]',
  )).filter((el) => getComputedStyle(el).visibility !== 'hidden')
  const first = controls[0]
  const last = controls.at(-1)
  const focused = document.activeElement
  if (focused === dialog || focused === (event.shiftKey ? first : last) || !dialog.contains(focused)) {
    event.preventDefault()
    const next = event.shiftKey ? last : first
    next?.focus()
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

function measureChannelOrigin(
  channelId: string,
  fallback?: ChannelTransitionOrigin | null,
): ChannelTransitionOrigin {
  const scene = app.querySelector<HTMLElement>('[data-menu-scene]')
  const vw = scene?.offsetWidth || window.innerWidth
  const vh = scene?.offsetHeight || window.innerHeight
  const tile = app.querySelector<HTMLElement>(`[data-channel-id="${channelId}"]`)

  if (tile && scene) {
    // Undo the menu zoom so closing can follow a resized grid or a switched channel.
    const bounds = scene.getBoundingClientRect()
    const scale = bounds.width / scene.offsetWidth
    const box = tile.getBoundingClientRect()
    const left = (box.left - bounds.left) / scale
    const top = (box.top - bounds.top) / scale
    const width = box.width / scale
    const height = box.height / scale
    const visible = width > 16 && height > 16 &&
      left < vw && left + width > 0 && top + height > 0 && top < vh
    if (visible) {
      const originX = left + width / 2
      const originY = top + height / 2
      return {
        tile,
        width,
        height,
        originX,
        originY,
      }
    }
  }

  if (fallback) return fallback

  return {
    tile: null,
    width: vw * 0.24,
    height: vh * 0.24,
    originX: vw / 2,
    originY: vh / 2,
  }
}

function zoomAnimations(frame: Element) {
  const layer = frame.querySelector('.photo-stage') ?? frame
  return layer.getAnimations().filter(
    (motion) => motion instanceof CSSTransition &&
      (motion.transitionProperty === '--channel-open' || motion.transitionProperty === 'transform'),
  )
}

function setZoomOrigin(frame: HTMLElement, scene: HTMLElement, origin: ChannelTransitionOrigin) {
  frame.querySelector('.tile-art')?.remove()
  const photo = frame.classList.contains('is-photo-zoom') && !channelStarted
  scene.classList.toggle('is-photo-zoom', photo)
  if (photo) {
    scene.querySelector('.is-zoom-source')?.classList.remove('is-zoom-source')
    syncPhotoOrigin(frame, origin)
    return
  }

  scene.style.setProperty('--menu-origin-x', `${origin.originX}px`)
  scene.style.setProperty('--menu-origin-y', `${origin.originY}px`)

  const { width, height, tile } = origin
  const w = scene.offsetWidth
  const h = scene.offsetHeight
  // Cover the tile with the full layout. Only the excess on the long axis
  // is cropped. The frame opens that crop independently of the uniform zoom.
  const cover = Math.max(width / w, height / h)
  frame.style.setProperty('--zoom-scale', String(cover))
  frame.style.setProperty('--crop-x', `${w - width / cover}px`)
  frame.style.setProperty('--crop-y', `${h - height / cover}px`)
  if (touchMenu.matches) {
    frame.style.setProperty('--tile-x', `${origin.originX - w / 2}px`)
    frame.style.setProperty('--tile-y', `${origin.originY - h / 2}px`)
    // Crossfade directly to the spinning menu disc. No duplicate icon or
    // animated SVG outline is needed for the touch transition.
    if (frame.classList.contains('is-disc-view')) {
      scene.querySelector('.is-zoom-source')?.classList.remove('is-zoom-source')
      return
    }
    frame.style.setProperty('--tile-clip', tileClipShape(width / (w * cover), height / (h * cover)))
  } else {
    frame.style.setProperty('--gap-x', `${w - width}px`)
    frame.style.setProperty('--gap-y', `${h - height}px`)
    frame.style.setProperty('--anchor-x', String((origin.originX - width / 2) / Math.max(1, w - width)))
    frame.style.setProperty('--anchor-y', String((origin.originY - height / 2) / Math.max(1, h - height)))
  }

  // The opaque frame replaces its source, even when returning to another page.
  const previous = scene.querySelector('.is-zoom-source')
  if (previous !== tile) {
    previous?.classList.remove('is-zoom-source')
    tile?.classList.add('is-zoom-source')
  }

  // Bring the original disc icon to the tile endpoint.
  if (!tile) return
  const tileScale = String(width / parseFloat(getComputedStyle(tile).width))
  scene.style.setProperty('--source-scale', tileScale)
  const art = tile.querySelector<HTMLElement>('.disc-spin-wrap')
  if (!art) return
  const copy = art.cloneNode(true) as HTMLElement
  copy.classList.add('tile-art')
  copy.setAttribute('aria-hidden', 'true')
  copy.style.setProperty('--art-scale', tileScale)
  const image = art.querySelector('img')
  if (image) copy.querySelector('img')!.style.transform = getComputedStyle(image).transform
  frame.appendChild(copy)
}

function openChannel(channel: Channel) {
  if (channel.kind === 'empty' || activeChannel) return
  playChannelOpen()
  if (openDialog === 'sd') showChannelPage(channel.id)
  lastChannelOrigin = measureChannelOrigin(channel.id)
  activeChannel = channel
  channelStarted = false
  openDialog = null
  renderOverlays()

  const scene = app.querySelector<HTMLElement>('[data-menu-scene]')!
  const frame = app.querySelector<HTMLElement>('.channel-crt-frame')!
  // Measuring the source can flush styles before the tile crop is ready.
  // Start the transition only once the frame is at the measured endpoint.
  frame.classList.add('is-preparing', 'is-at-tile')
  setZoomOrigin(frame, scene, lastChannelOrigin)
  syncWebcamSlot()
  // Commit the tile geometry before starting both transitions in the same frame.
  void frame.offsetWidth
  scene.classList.add('is-channel-open')
  frame.classList.remove('is-preparing', 'is-at-tile')
  frame.focus({ preventScroll: true })
}

function clearStageDrag(panel = app.querySelector<HTMLElement>('[data-stage-panel]')) {
  panel?.style.removeProperty('--drag-x')
  panel?.style.removeProperty('opacity')
}

function applyChannelChrome(channel: Channel) {
  const isDisc = channel.kind === 'disc'
  const isCamera = channel.kind === 'camera'
  const isStyle = channel.kind === 'style'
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
    if (frame.classList.contains('is-photo-zoom') !== !!channel.photo) {
      frame.classList.toggle('is-photo-zoom', !!channel.photo)
      app.querySelector('[data-menu-scene]')?.classList.toggle('is-photo-zoom', !!channel.photo)
    }
  }
  if (ribbon) {
    ribbon.hidden = !isDisc
    ribbon.classList.toggle('is-spacer', !isDisc)
    ribbon.setAttribute('aria-hidden', isDisc ? 'false' : 'true')
    if (isDisc) requestAnimationFrame(() => syncRibbonEdge())
  }
  if (stage) {
    const fullbleed = !!channel.photo || isCamera || isStyle || (!isDisc && !channelStarted)
    stage.classList.toggle('is-fullbleed', fullbleed)
    stage.classList.toggle('is-started', channelStarted && !fullbleed)
    if (channelStarted) stage.tabIndex = 0
    else stage.removeAttribute('tabindex')
  }
  if (title) title.textContent = channel.title
  if (panel) {
    clearStageDrag(panel)
    // Don't let innerHTML destroy a live <video> mid-stage (black flash).
    if (hasWebcamStream()) parkWebcamPreview()
    const strip = panel.querySelector<HTMLElement>('.photo-strip')
    if (strip && channel.photo) syncPhotoStrip(strip, allActiveChannels, channel)
    else panel.innerHTML = renderStagePanel(channel)
  }
  if (startBtn) {
    const fingerOk = isHandPointerSupported()
    const canStart =
      (channel.kind === 'game' && !channelStarted) ||
      (isCamera && fingerOk && !handLoading) ||
      isStyle
    if (!canStart && document.activeElement === startBtn) backBtn?.focus({ preventScroll: true })
    startBtn.disabled = !canStart
    const label = startBtn.querySelector('span')
    if (label) {
      label.textContent = isCamera
        ? handOn
          ? 'Stop'
          : handLoading
            ? '…'
            : 'Start'
        : isStyle
          ? styleMode === 'classic'
            ? 'Stop'
            : 'Start'
          : 'Start'
    }
  }
  if (backBtn) {
    const backAction = isCamera || isStyle || !channelStarted ? 'close-detail' : 'back-to-banner'
    backBtn.dataset.action = backAction
    const label = backBtn.querySelector('span')
    if (label) label.textContent = isCamera || isStyle || !channelStarted ? 'Wii Menu' : 'Back'
  }

  syncWebcamSlot()
}

// A new press stops the snap under the pointer. Read computed style only
// when interrupting an actual animation, never on the normal drag path.
const snaps = new WeakMap<HTMLElement, Animation>()

function takeOffset(track: HTMLElement) {
  const motion = snaps.get(track)
  let offset = Number.parseFloat(track.style.translate) || 0
  if (motion?.playState === 'running') {
    offset = Number.parseFloat(getComputedStyle(track).translate) || 0
    motion.cancel()
  }
  snaps.delete(track)
  track.style.removeProperty('translate')
  return offset
}

function settleTrack(track: HTMLElement, from: number) {
  track.style.removeProperty('translate')
  if (Math.abs(from) < 1) return
  const isMenuRail = track.matches('[data-channel-rail]')
  // EaseOutQuint completes ~90% of travel within ~0.35s while leaving a smooth tail.
  const duration = isMenuRail
    ? Math.min(640, Math.max(380, 320 + Math.abs(from) * 0.32))
    : Math.min(460, Math.max(260, 220 + Math.abs(from) * 0.25))
  const motion = track.animate([{ translate: `${from}px` }, { translate: '0px' }], {
    duration,
    easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
  })
  snaps.set(track, motion)
}

function endSwipe(event: PointerEvent) {
  if (!swipe || swipe.pointerId !== event.pointerId) return
  const { dragging, tracking, pointerType, tile, captureEl, track, offset, startX, startY, startTime } = swipe
  swipe = null
  app.removeEventListener(swipeMoveEvent, moveSwipe)
  const released = event.type === 'pointerup'
  const dx = event.clientX - startX
  const distance = Math.abs(dx)
  if (!dragging) {
    // A small amount of finger movement is still a tap. Activate the original
    // tile before the browser can retarget a delayed click to a moving page.
    if (released && tracking && tile && pointerType === 'touch' &&
        Math.hypot(dx, event.clientY - startY) < TAP_SLOP) {
      const channel = findChannel(tile.dataset.channelId!)
      if (channel) {
        suppressPointerClick = true
        openChannel(channel)
      }
    }
    if (track && offset) settleTrack(track, offset)
    return
  }

  captureEl.classList.remove('is-swiping')
  document.documentElement.classList.remove('is-grabbing')
  suppressPointerClick = released
  const flick = distance >= 20 && distance / Math.max(1, event.timeStamp - startTime) > 0.45
  const commit = released && (pointerType === 'touch' ? distance >= 44 || flick : distance >= 56)
  const delta = dx < 0 ? 1 : -1
  if (track?.matches('[data-channel-rail]')) {
    const next = menuPage + delta
    if (commit && next >= 0 && next < getMenuPageCount()) setMenuPage(next)
    else settleTrack(track, takeOffset(track))
    return
  }

  if (commit && activeChannel && !channelStarted) {
    switchActiveChannel(delta)
    return
  }
  if (track) settleTrack(track, takeOffset(track))
  clearStageDrag()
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

  const nextChannel = allActiveChannels[nextIdx]
  const strip = panel?.querySelector<HTMLElement>('.photo-strip')
  if (strip && nextChannel.photo) {
    // Advance the logical selection immediately. The two visible images keep
    // their screen positions while the new neighbour loads off screen.
    const from = takeOffset(strip) + delta * strip.offsetWidth
    activeChannel = nextChannel
    applyChannelChrome(nextChannel)
    settleTrack(strip, from)
    playSwipe()
    return
  }

  channelSwitching = true
  window.clearTimeout(channelSwitchTimer)
  // Keep the first arrow/swipe queued during a zoom; Escape still reverses it.
  const frame = stage?.closest('.channel-crt-frame')
  const zoom = frame && zoomAnimations(frame)
  if (zoom?.length) {
    await Promise.allSettled(zoom.map((motion) => motion.finished))
    if (channelClosing || !stage?.isConnected) return
  }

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

  const frame = app.querySelector<HTMLElement>('.channel-crt-frame')!
  const scene = app.querySelector<HTMLElement>('[data-menu-scene]')!
  const id = activeChannel.id
  showChannelPage(id)
  frame.querySelectorAll('[data-switch]').forEach((el) => el.removeAttribute('data-switch'))
  clearStageDrag()
  // During reversal the hidden tile has already lost its hover scale. Keep
  // the original geometry until the opening transition has settled.
  const reversing = lastChannelOrigin?.tile?.dataset.channelId === id && zoomAnimations(frame).length > 0
  if (!reversing) {
    setZoomOrigin(frame, scene, measureChannelOrigin(id, lastChannelOrigin))
    // Establish the hidden state of the new thumbnail and label before closing.
    void frame.offsetWidth
  }
  frame.focus({ preventScroll: true })
  frame.querySelector<HTMLElement>('.channel-layout')!.inert = true
  frame.classList.add('is-at-tile')
  scene.classList.remove('is-channel-open')

  // A quick Escape reverses the in-flight transition and shortens its duration.
  await Promise.allSettled(zoomAnimations(frame).map((motion) => motion.finished))
  if (hasWebcamStream()) parkWebcamPreview()
  activeChannel = null
  channelStarted = false
  channelClosing = false
  lastChannelOrigin = null
  scene.querySelector('.is-zoom-source')?.classList.remove('is-zoom-source')
  scene.style.removeProperty('--source-scale')
  scene.classList.remove('is-photo-zoom')
  renderOverlays()
  syncWebcamSlot()
  app.querySelector<HTMLElement>(`[data-channel-id="${id}"]`)?.focus({ preventScroll: true })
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
  markWarningSeen()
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
  if (event.detail > 0 && suppressPointerClick) {
    event.preventDefault()
    event.stopPropagation()
    suppressPointerClick = false
    return
  }

  const target = (event.target as HTMLElement).closest<HTMLElement>(
    '[data-action], [data-channel-id], [data-menu-page], [data-jump-channel], [data-dialog-backdrop]',
  )
  if (!target) return

  if (target.dataset.menuPage !== undefined) {
    setMenuPage(Number(target.dataset.menuPage))
    return
  }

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
    if (__DEV_NOTES__ && writeNote) {
      writeNote()
      return
    }
    openDialog = 'board'
    renderOverlays()
    return
  }
  if (action === 'close-dialog') {
    closeDialog()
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
    setChannelStarted(false)
    return
  }
  if (action === 'start-channel' && activeChannel) {
    if (channelClosing || channelSwitching) return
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
    if (activeChannel.kind === 'style') {
      const next: StyleMode = styleMode === 'classic' ? 'flat' : 'classic'
      setStyleMode(next)
      playSelectUnlessRecent()
      renderOverlays()
      lastChannelOrigin = measureChannelOrigin(activeChannel.id)
      if (!activeChannel.photo) lastChannelOrigin.tile?.classList.add('is-zoom-source')
      app.querySelector<HTMLElement>('[data-dock-start]')?.focus({ preventScroll: true })
      return
    }
    if (activeChannel.kind === 'game') {
      playSelectUnlessRecent()
      setChannelStarted(true)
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
    closeDialog()
  }
})

app.addEventListener('pointerdown', (event) => {
  if (event.button !== 0) return

  if (event.isPrimary) suppressPointerClick = false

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

  if (view !== 'menu' || openDialog || !event.isPrimary) return
  if (channelStarted || channelSwitching || channelClosing) return

  const target = event.target as HTMLElement
  const menuDrag = !activeChannel
  const stage = target.closest<HTMLElement>(menuDrag ? '.stage' : '[data-channel-stage]')
  if (!stage || target.closest('[data-action], a')) return
  if (menuDrag && getMenuPageCount() < 2) return

  const track = stage.querySelector<HTMLElement>(menuDrag ? '[data-channel-rail]' : '.photo-strip')
  const offset = track ? takeOffset(track) : 0
  if (track && offset) track.style.translate = `${offset}px`
  swipe = {
    pointerId: event.pointerId,
    pointerType: event.pointerType,
    tile: menuDrag ? target.closest<HTMLElement>('[data-channel-id]') : null,
    startX: event.clientX,
    startY: event.clientY,
    hasPrev: menuDrag ? menuPage > 0 : !!track?.querySelector('[data-offset="-1"]'),
    hasNext: menuDrag ? menuPage < getMenuPageCount() - 1 : !!track?.querySelector('[data-offset="1"]'),
    tracking: true,
    dragging: false,
    captureEl: stage,
    track,
    offset,
    startTime: event.timeStamp,
  }
  app.addEventListener(swipeMoveEvent, moveSwipe, { passive: true })
})

function moveSwipe(event: Event) {
  if (!(event instanceof PointerEvent)) return
  if (!swipe || swipe.pointerId !== event.pointerId || !swipe.tracking) return

  const dx = event.clientX - swipe.startX
  const dy = event.clientY - swipe.startY

  if (!swipe.dragging) {
    const lock = swipe.pointerType === 'touch' ? TAP_SLOP : 5
    if (Math.hypot(dx, dy) < lock) return
    if (Math.abs(dy) > Math.abs(dx)) {
      swipe.tracking = false
      return
    }
    swipe.dragging = true
    swipe.captureEl.classList.add('is-swiping')
    // Touch: skip capture — setPointerCapture often swallows the following click on mobile.
    if (swipe.pointerType !== 'touch') {
      document.documentElement.classList.add('is-grabbing')
      try {
        swipe.captureEl.setPointerCapture(event.pointerId)
      } catch {
        /* ignore */
      }
    }
  }

  const { track, offset } = swipe
  if (track) {
    const atEdge = dx > 0 ? !swipe.hasPrev : !swipe.hasNext
    // Only resist at the end of the rail or at a Disc/Camera boundary.
    const x = offset + (atEdge ? dx * 0.18 : dx)
    track.style.translate = `${x}px`
    return
  }
  const panel = swipe.captureEl.querySelector<HTMLElement>('[data-stage-panel]')
  if (!panel) return
  const distance = Math.abs(dx)
  const x = distance <= 132 ? dx : Math.sign(dx) * (132 + (distance - 132) * 0.3)
  panel.style.setProperty('--drag-x', `${x}px`)
  panel.style.opacity = String(1 - Math.min(0.28, Math.abs(x) / 320))
}

// Use the latest hardware sample where supported, without waiting for the
// browser to deliver a coalesced pointermove at the next render.
const swipeMoveEvent = 'onpointerrawupdate' in window ? 'pointerrawupdate' : 'pointermove'
app.addEventListener('pointerup', endSwipe)
app.addEventListener('pointercancel', endSwipe)

app.addEventListener('pointerover', (event) => {
  if (event.pointerType === 'touch' || swipe?.dragging) return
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
  if (event.isComposing || event.altKey || event.ctrlKey || event.metaKey) return
  if (
    view === 'warning' &&
    (event.key === 'a' || event.key === 'A' || event.key === 'Enter' || event.key === ' ')
  ) {
    event.preventDefault()
    enterMenu()
    return
  }

  if (view !== 'menu') return

  if (event.key === 'Tab' && (openDialog || activeChannel)) {
    cycleDialogFocus(event)
    return
  }

  if (event.key === 'Escape') {
    if (openDialog) {
      closeDialog()
      return
    }
    if (channelStarted) {
      playBack()
      setChannelStarted(false)
      return
    }
    if (activeChannel) {
      closeDetail()
    }
    return
  }

  if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
    if (openDialog || channelStarted) return
    event.preventDefault()
    const delta = event.key === 'ArrowRight' ? 1 : -1
    if (activeChannel) switchActiveChannel(delta)
    else {
      setMenuPage(menuPage + delta)
      if (document.activeElement?.matches('.menu-page-dot')) {
        app.querySelector<HTMLElement>('.menu-page-dot.is-active')?.focus({ preventScroll: true })
      } else if (document.activeElement === document.body) focusCurrentPage()
    }
  }
})

onHandPointerChange(() => {
  patchCameraDockUi()
  syncWebcamSlot()
})

initMouseCursor()
if (view === 'menu') {
  ensureMenuFonts()
  const resumeBgmOnce = () => {
    window.removeEventListener('pointerdown', resumeBgmOnce)
    window.removeEventListener('keydown', resumeBgmOnce)
    startBgm()
  }
  window.addEventListener('pointerdown', resumeBgmOnce, { passive: true })
  window.addEventListener('keydown', resumeBgmOnce)
} else {
  preloadEntrance()
}
preloadSamples()
renderFull()
window.setInterval(tickClock, 1000)

if (__DEV_NOTES__) {
  void import('../dev-notes/enable').then(({ enableNotes }) => {
    enableNotes({
      describe: () => ({
        place: openDialog ?? activeChannel?.title ?? (view === 'warning' ? 'Warning' : 'Wii Menu'),
        context: [
          styleMode, resolveTheme(themeMode),
          view === 'menu' && 'p.' + (menuPage + 1),
          activeChannel && (channelStarted ? 'Start' : 'Banner'),
        ].filter(Boolean).join(' · '),
      }),
      onReady: write => { writeNote = write },
    })
  })
}

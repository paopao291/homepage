type CursorKind = 'pointer' | 'hand' | 'grab'

type CursorSpec = {
  src: string
  hotspotX: number
  hotspotY: number
}

const CURSORS: Record<CursorKind, CursorSpec> = {
  pointer: {
    src: '/cursors/pointer.png',
    hotspotX: 24,
    hotspotY: 6,
  },
  hand: {
    src: '/cursors/pointer-hand.png',
    hotspotX: 32,
    hotspotY: 18,
  },
  grab: {
    src: '/cursors/pointer-grab.png',
    hotspotX: 28,
    hotspotY: 24,
  },
}

const POINTER_OVERRIDE_SEL =
  '.stage-arrow, .wii-pill-btn, a, button, [role="button"], .channel, .wii-orb-btn, .sd-card-btn, .page-arrow, .warning-skip, .sd-chip'

let initialized = false

function resolveCursorKind(target: EventTarget | null): CursorKind {
  const el = target instanceof Element ? target : null
  if (
    document.documentElement.classList.contains('is-grabbing') ||
    el?.closest('.channel-stage.is-swiping')
  ) {
    return 'grab'
  }
  if (el?.closest(POINTER_OVERRIDE_SEL)) {
    return 'pointer'
  }
  if (el?.closest('.channel-stage:not(.is-started)')) {
    return 'hand'
  }
  return 'pointer'
}

/**
 * Render the 64×64 Wii mouse cursor in the DOM with `cursor: none`.
 *
 * Browsers (notably Chromium) revert CSS `cursor: url(...)` images larger than
 * 32×32 CSS px back to the OS arrow whenever the cursor approaches a viewport
 * edge (e.g. within 40px of the right edge for a 64px cursor with hotspot 24).
 * A fixed-position DOM cursor preserves the full 64×64 Wii pointer all the way
 * to the viewport edges.
 */
export function initMouseCursor(): void {
  if (initialized) return
  initialized = true

  // Preload cursor assets so state changes (pointer / hand / grab) never flicker.
  Object.values(CURSORS).forEach(({ src }) => {
    const preload = new Image()
    preload.src = src
  })

  const cursorEl = document.createElement('img')
  cursorEl.className = 'mouse-cursor'
  cursorEl.src = CURSORS.pointer.src
  cursorEl.alt = ''
  cursorEl.draggable = false
  cursorEl.setAttribute('aria-hidden', 'true')
  document.body.appendChild(cursorEl)

  let currentKind: CursorKind = 'pointer'
  let visible = false
  let lastX = -999
  let lastY = -999

  function applyVisual(kind: CursorKind) {
    const spec = CURSORS[kind]
    if (kind !== currentKind) {
      currentKind = kind
      cursorEl.src = spec.src
    }
    cursorEl.style.transform = `translate3d(${lastX - spec.hotspotX}px, ${lastY - spec.hotspotY}px, 0)`
    if (!visible) {
      visible = true
      cursorEl.classList.add('is-visible')
    }
  }

  function hide() {
    if (!visible) return
    visible = false
    cursorEl.classList.remove('is-visible')
  }

  function handlePointer(event: PointerEvent) {
    if (event.pointerType !== 'mouse') {
      hide()
      document.documentElement.classList.remove('has-custom-mouse-cursor')
      return
    }

    document.documentElement.classList.add('has-custom-mouse-cursor')
    lastX = event.clientX
    lastY = event.clientY
    applyVisual(resolveCursorKind(event.target))
  }

  window.addEventListener('pointermove', handlePointer, { passive: true })
  window.addEventListener('pointerdown', handlePointer, { passive: true })
  window.addEventListener('pointerup', handlePointer, { passive: true })
  window.addEventListener('pointercancel', handlePointer, { passive: true })

  document.documentElement.addEventListener('mouseleave', hide)
  window.addEventListener('blur', hide)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) hide()
  })

  // Keep cursor state in sync when `is-grabbing` is toggled programmatically.
  const observer = new MutationObserver(() => {
    if (!visible) return
    const under = document.elementFromPoint(lastX, lastY)
    applyVisual(resolveCursorKind(under))
  })
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['class'],
  })
}

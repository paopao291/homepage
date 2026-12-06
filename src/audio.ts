let ctx: AudioContext | null = null
let muted = false
let bgmEnabled = true

/** Master lift for synthesized UI sounds so they sit clearly above the quiet BGM. */
const SFX_GAIN = 1.7

/*
 * Short UI samples made with Audio Studio. The bytes are fetched while the
 * warning screen is showing and decoded as soon as the AudioContext exists, so
 * they play with Web Audio latency. If one isn't ready yet, callers fall back
 * to a synthesized sound.
 */
const SAMPLE_URLS = {
  click: '/audio/ui-click.ogg',
  detailOpen: '/audio/ui-detail-open.ogg',
} as const

/** Gain that puts the click sample back at the level of the original synthesis */
const CLICK_GAIN = 0.115
type SampleName = keyof typeof SAMPLE_URLS

const sampleBytes = new Map<SampleName, Promise<ArrayBuffer>>()
const sampleBuffers = new Map<SampleName, AudioBuffer>()

export function preloadSamples() {
  for (const name of Object.keys(SAMPLE_URLS) as SampleName[]) {
    if (sampleBytes.has(name)) continue
    sampleBytes.set(
      name,
      fetch(SAMPLE_URLS[name]).then((res) => res.arrayBuffer()),
    )
  }
}

async function decodeSamples(audio: AudioContext) {
  preloadSamples()
  for (const [name, bytes] of sampleBytes) {
    try {
      sampleBuffers.set(name, await audio.decodeAudioData(await bytes))
    } catch {
      // Leave it unset; the synthesized fallback is used instead.
    }
  }
}

/**
 * Plays a decoded sample. `rate` changes pitch and length together (0.8 = lower
 * and longer). Returns false when it isn't available yet.
 */
function playSample(name: SampleName, gain: number, rate = 1): boolean {
  const audio = ensureCtx()
  if (!audio) return true // muted: nothing to play, nothing to fall back to
  const buffer = sampleBuffers.get(name)
  if (!buffer) return false
  const src = audio.createBufferSource()
  const out = audio.createGain()
  src.buffer = buffer
  src.playbackRate.value = rate
  out.gain.value = gain * SFX_GAIN
  src.connect(out)
  out.connect(audio.destination)
  src.start()
  return true
}

function ensureCtx(): AudioContext | null {
  if (muted) return null
  if (!ctx) {
    ctx = new AudioContext()
    void decodeSamples(ctx)
  }
  if (ctx.state === 'suspended') {
    void ctx.resume()
  }
  return ctx
}

function playVoice(
  freq: number,
  duration: number,
  type: OscillatorType,
  peakGain: number,
  options?: {
    delay?: number
    slideTo?: number
    attack?: number
  },
) {
  const audio = ensureCtx()
  if (!audio) return

  const start = audio.currentTime + (options?.delay ?? 0)
  const attack = options?.attack ?? 0.008
  const osc = audio.createOscillator()
  const gain = audio.createGain()

  osc.type = type
  osc.frequency.setValueAtTime(freq, start)
  if (options?.slideTo != null) {
    osc.frequency.exponentialRampToValueAtTime(options.slideTo, start + duration)
  }

  gain.gain.setValueAtTime(0.0001, start)
  gain.gain.linearRampToValueAtTime(peakGain * SFX_GAIN, start + attack)
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration)

  osc.connect(gain)
  gain.connect(audio.destination)
  osc.start(start)
  osc.stop(start + duration + 0.03)
}

let noiseBuffer: AudioBuffer | null = null

function getNoiseBuffer(audio: AudioContext): AudioBuffer {
  if (!noiseBuffer || noiseBuffer.sampleRate !== audio.sampleRate) {
    const length = Math.floor(audio.sampleRate * 1)
    noiseBuffer = audio.createBuffer(1, length, audio.sampleRate)
    const data = noiseBuffer.getChannelData(0)
    for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1
  }
  return noiseBuffer
}

/** Filtered noise burst; the filter can sweep from `from` to `to` over the duration. */
function playNoise(options: {
  duration: number
  peak: number
  type: BiquadFilterType
  from: number
  to?: number
  q?: number
  delay?: number
  attack?: number
}) {
  const audio = ensureCtx()
  if (!audio) return
  const start = audio.currentTime + (options.delay ?? 0)
  const attack = options.attack ?? 0.002
  const src = audio.createBufferSource()
  const filter = audio.createBiquadFilter()
  const gain = audio.createGain()

  src.buffer = getNoiseBuffer(audio)
  filter.type = options.type
  filter.Q.value = options.q ?? 1
  filter.frequency.setValueAtTime(options.from, start)
  if (options.to != null) {
    filter.frequency.exponentialRampToValueAtTime(options.to, start + options.duration)
  }

  gain.gain.setValueAtTime(0.0001, start)
  gain.gain.linearRampToValueAtTime(options.peak * SFX_GAIN, start + attack)
  gain.gain.exponentialRampToValueAtTime(0.0001, start + options.duration)

  src.connect(filter)
  filter.connect(gain)
  gain.connect(audio.destination)
  src.start(start, Math.random() * 0.5)
  src.stop(start + options.duration + 0.03)
}

/** Crisp "kachi" tick when hovering: a tiny noise transient plus a short woody ping */
export function playHover() {
  playNoise({ duration: 0.014, peak: 0.03, type: 'highpass', from: 3500, attack: 0.001 })
  playVoice(2600, 0.026, 'triangle', 0.02, { slideTo: 2000, attack: 0.001 })
  playVoice(1300, 0.02, 'sine', 0.012, { attack: 0.001 })
}

/**
 * Press sound, "ka-shu": a sharp click with a faint downward thump for the
 * pressed-in feel, then a short airy zip. No pitched rise or chime, so it
 * never reads as a boing.
 */
export function playSelect() {
  playNoise({ duration: 0.012, peak: 0.05, type: 'highpass', from: 3000, attack: 0.001 })
  playVoice(1800, 0.022, 'triangle', 0.03, { attack: 0.001 })
  playVoice(240, 0.05, 'sine', 0.03, { slideTo: 150, attack: 0.002 })
  playNoise({
    duration: 0.15,
    peak: 0.022,
    type: 'bandpass',
    from: 3000,
    to: 7000,
    q: 1.1,
    delay: 0.01,
    attack: 0.01,
  })
  lastSelectAt = performance.now()
}

let lastSelectAt = 0

/** Play select unless a press already fired it a moment ago (pointerdown → click). */
export function playSelectUnlessRecent(withinMs = 280) {
  if (performance.now() - lastSelectAt < withinMs) return
  playSelect()
}

/**
 * Start button: exactly the thumbnail click (both layers), played higher
 * (1.11x, about 2 semitones up). Same rate for both layers so they stay together.
 */
const START_RATE = 1.11

export function playPon() {
  playSample('click', CLICK_GAIN, START_RATE)
  playSample('detailOpen', 0.1, START_RATE)
  lastSelectAt = performance.now()
}

/**
 * Channel thumbnail click, "a detail opens": the hover tick (same timbre, a bit
 * firmer) for the clickable feel, then a smooth rising sweep that unfolds
 * (public/audio/ui-detail-open.ogg, from Audio Studio).
 */
export function playChannelOpen() {
  // The two-tick click (rendered from the same synthesis, see public/audio/ui-click.ogg)
  playSample('click', CLICK_GAIN)
  // Quiet airy "unfold" under it
  playSample('detailOpen', 0.1)
  lastSelectAt = performance.now()
}

/** Soft descending Wii back bloop */
export function playBack() {
  playVoice(523.25, 0.12, 'sine', 0.04, { slideTo: 349.23 })
  playVoice(349.23, 0.14, 'triangle', 0.025, { delay: 0.04, slideTo: 293.66 })
}

/** Page slide / channel switch swoosh */
export function playSwipe() {
  playVoice(360, 0.14, 'sine', 0.03, { slideTo: 640 })
  playVoice(784, 0.12, 'sine', 0.02, { delay: 0.035, slideTo: 988 })
}

/*
 * Menu entrance: a ~5 s jingle in the same Frutiger Aero timbre as the BGM
 * (public/audio/enter-aero.ogg). It is fetched while the warning screen is
 * showing, so it is ready the moment the user presses Enter.
 */
const ENTRANCE_URL = '/audio/enter-aero.ogg'
const ENTRANCE_VOLUME = 0.5

let entranceEl: HTMLAudioElement | null = null

function getEntranceEl(): HTMLAudioElement {
  if (!entranceEl) {
    entranceEl = new Audio(ENTRANCE_URL)
    entranceEl.preload = 'auto'
    entranceEl.volume = ENTRANCE_VOLUME
  }
  return entranceEl
}

export function preloadEntrance() {
  getEntranceEl().load()
}

export function playBoot() {
  if (muted) return
  // Create the AudioContext now (we're inside the Enter gesture) so the UI
  // samples are already decoded by the time of the first click.
  ensureCtx()
  const el = getEntranceEl()
  el.currentTime = 0
  void el.play().catch(() => {})
}

/*
 * Menu BGM: a pre-rendered Frutiger Aero loop (public/audio/bgm-aero.ogg).
 * Loaded only when the menu is entered, so the warning screen never pays for it.
 */
const BGM_URL = '/audio/bgm-aero.ogg'
const BGM_VOLUME = 0.4
const BGM_FADE_IN_MS = 900
const BGM_FADE_OUT_MS = 300

let bgmEl: HTMLAudioElement | null = null
let fadeTimer: number | null = null

function getBgmEl(): HTMLAudioElement {
  if (!bgmEl) {
    bgmEl = new Audio(BGM_URL)
    bgmEl.loop = true
    bgmEl.preload = 'auto'
    bgmEl.volume = 0
  }
  return bgmEl
}

function fadeBgmTo(target: number, ms: number, onDone?: () => void) {
  const el = getBgmEl()
  if (fadeTimer != null) window.clearInterval(fadeTimer)
  const from = el.volume
  const steps = Math.max(1, Math.round(ms / 50))
  let step = 0
  fadeTimer = window.setInterval(() => {
    step += 1
    el.volume = Math.min(1, Math.max(0, from + (target - from) * (step / steps)))
    if (step >= steps) {
      if (fadeTimer != null) window.clearInterval(fadeTimer)
      fadeTimer = null
      onDone?.()
    }
  }, 50)
}

export function startBgm() {
  if (muted || !bgmEnabled) return
  const el = getBgmEl()
  if (el.paused) void el.play().catch(() => {})
  fadeBgmTo(BGM_VOLUME, BGM_FADE_IN_MS)
}

export function stopBgm() {
  if (!bgmEl) return
  const el = bgmEl
  fadeBgmTo(0, BGM_FADE_OUT_MS, () => el.pause())
}

export function setMuted(value: boolean) {
  muted = value
  if (muted) {
    entranceEl?.pause()
    stopBgm()
  } else if (bgmEnabled) {
    startBgm()
  }
}

export function isMuted() {
  return muted
}

export function setBgmEnabled(value: boolean) {
  bgmEnabled = value
  if (!bgmEnabled) {
    stopBgm()
  } else if (!muted) {
    startBgm()
  }
}

export function isBgmEnabled() {
  return bgmEnabled
}

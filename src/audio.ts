let ctx: AudioContext | null = null
let muted = false
let bgmEnabled = true
let bgmTimer: number | null = null
let bgmStep = 0

function ensureCtx(): AudioContext | null {
  if (muted) return null
  if (!ctx) {
    ctx = new AudioContext()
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
  gain.gain.linearRampToValueAtTime(peakGain, start + attack)
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration)

  osc.connect(gain)
  gain.connect(audio.destination)
  osc.start(start)
  osc.stop(start + duration + 0.03)
}

/** Soft glassy tick when hovering channels/buttons */
export function playHover() {
  playVoice(1046.5, 0.055, 'sine', 0.028, { slideTo: 1174.7 })
  playVoice(2093, 0.04, 'sine', 0.01)
}

/** Crisp two-note Wii select chime */
export function playSelect() {
  playVoice(587.33, 0.14, 'triangle', 0.045, { slideTo: 880 })
  playVoice(1174.66, 0.18, 'sine', 0.032, { delay: 0.04 })
}

/** Channel zoom-in chime */
export function playChannelOpen() {
  playVoice(523.25, 0.18, 'sine', 0.045)
  playVoice(659.25, 0.2, 'sine', 0.04, { delay: 0.05 })
  playVoice(1046.5, 0.32, 'triangle', 0.035, { delay: 0.1 })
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

/** Warm Wii Menu boot swell */
export function playBoot() {
  const chord = [392.0, 493.88, 587.33, 783.99]
  chord.forEach((f, idx) => {
    playVoice(f, 0.75, 'sine', 0.024, { delay: idx * 0.055, attack: 0.06 })
  })
}

/** Gentle, dreamy Wii-inspired ambient electric piano loop */
const BGM_NOTES = [
  [523.25, 659.25], // C5 + E5
  [493.88],         // B4
  [392.0, 587.33],  // G4 + D5
  [440.0],          // A4
  [349.23, 523.25], // F4 + C5
  [392.0],          // G4
  [329.63, 493.88], // E4 + B4
  [392.0],          // G4
]

export function startBgm() {
  if (bgmTimer != null || muted || !bgmEnabled) return
  bgmTimer = window.setInterval(() => {
    if (muted || !bgmEnabled) return
    const notes = BGM_NOTES[bgmStep % BGM_NOTES.length]
    bgmStep += 1
    notes.forEach((freq, i) => {
      playVoice(freq, 1.45, 'sine', 0.011, {
        delay: i * 0.08,
        attack: 0.12,
      })
    })
  }, 1650)
}

export function stopBgm() {
  if (bgmTimer != null) {
    window.clearInterval(bgmTimer)
    bgmTimer = null
  }
}

export function setMuted(value: boolean) {
  muted = value
  if (muted) {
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

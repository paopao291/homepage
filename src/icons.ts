const icons: Record<string, string> = {
  face: `<svg viewBox="0 0 80 80" fill="none" aria-hidden="true">
    <circle cx="40" cy="40" r="28" fill="currentColor" opacity=".18"/>
    <circle cx="40" cy="38" r="22" stroke="currentColor" stroke-width="2.5"/>
    <circle cx="32" cy="35" r="3" fill="currentColor"/>
    <circle cx="48" cy="35" r="3" fill="currentColor"/>
    <path d="M30 48c4 6 16 6 20 0" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/>
  </svg>`,
  grid: `<svg viewBox="0 0 80 80" fill="none" aria-hidden="true">
    <rect x="18" y="18" width="18" height="18" rx="4" fill="currentColor" opacity=".85"/>
    <rect x="44" y="18" width="18" height="18" rx="4" fill="currentColor" opacity=".55"/>
    <rect x="18" y="44" width="18" height="18" rx="4" fill="currentColor" opacity=".55"/>
    <rect x="44" y="44" width="18" height="18" rx="4" fill="currentColor" opacity=".35"/>
  </svg>`,
  book: `<svg viewBox="0 0 80 80" fill="none" aria-hidden="true">
    <path d="M22 20h28a8 8 0 0 1 8 8v34H30a8 8 0 0 0-8 8V20Z" fill="currentColor" opacity=".2"/>
    <path d="M22 20h28a8 8 0 0 1 8 8v34H30a8 8 0 0 0-8 8" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round"/>
    <path d="M30 20v42" stroke="currentColor" stroke-width="2.5"/>
  </svg>`,
  dots: `<svg viewBox="0 0 80 80" fill="none" aria-hidden="true">
    <circle cx="28" cy="28" r="5" fill="currentColor"/>
    <circle cx="52" cy="26" r="3.5" fill="currentColor" opacity=".7"/>
    <circle cx="40" cy="42" r="6" fill="currentColor" opacity=".85"/>
    <circle cx="24" cy="52" r="3" fill="currentColor" opacity=".55"/>
    <circle cx="54" cy="50" r="4.5" fill="currentColor" opacity=".65"/>
  </svg>`,
  game: `<svg viewBox="0 0 80 80" fill="none" aria-hidden="true">
    <rect x="14" y="28" width="52" height="28" rx="12" fill="currentColor" opacity=".2" stroke="currentColor" stroke-width="2.5"/>
    <path d="M28 42h-4m2-2v4" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/>
    <circle cx="50" cy="40" r="2.5" fill="currentColor"/>
    <circle cx="56" cy="46" r="2.5" fill="currentColor"/>
  </svg>`,
  gear: `<svg viewBox="0 0 80 80" fill="none" aria-hidden="true">
    <circle cx="40" cy="40" r="10" stroke="currentColor" stroke-width="2.5"/>
    <path d="M40 18v6M40 56v6M18 40h6M56 40h6M24.5 24.5l4.2 4.2M51.3 51.3l4.2 4.2M55.5 24.5l-4.2 4.2M28.7 51.3l-4.2 4.2" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/>
  </svg>`,
  mail: `<svg viewBox="0 0 80 80" fill="none" aria-hidden="true">
    <rect x="16" y="24" width="48" height="34" rx="6" fill="currentColor" opacity=".18" stroke="currentColor" stroke-width="2.5"/>
    <path d="M18 28l22 16 22-16" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round"/>
  </svg>`,
  code: `<svg viewBox="0 0 80 80" fill="none" aria-hidden="true">
    <path d="M30 26 18 40l12 14M50 26l12 14-12 14M44 24 36 56" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`,
  btn: `<svg viewBox="0 0 80 80" fill="none" aria-hidden="true">
    <rect x="18" y="30" width="44" height="20" rx="10" fill="currentColor" opacity=".2" stroke="currentColor" stroke-width="2.5"/>
    <circle cx="30" cy="40" r="4" fill="currentColor"/>
  </svg>`,
  sun: `<svg viewBox="0 0 80 80" fill="none" aria-hidden="true">
    <circle cx="40" cy="40" r="12" fill="currentColor" opacity=".85"/>
    <path d="M40 18v6M40 56v6M18 40h6M56 40h6M25 25l4 4M51 51l4 4M55 25l-4 4M29 51l-4 4" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/>
  </svg>`,
  city: `<svg viewBox="0 0 80 80" fill="none" aria-hidden="true">
    <path d="M18 58V34l12-8 10 6v26M40 58V28l14-10 8 6v34" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round"/>
    <path d="M24 42h4M24 48h4M46 36h4M46 44h4M54 40h4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
  </svg>`,
  cat: `<svg viewBox="0 0 80 80" fill="none" aria-hidden="true">
    <path d="M24 52c0-14 8-22 16-22s16 8 16 22" fill="currentColor" opacity=".18" stroke="currentColor" stroke-width="2.5"/>
    <path d="M26 34l-6-10 12 6M54 34l6-10-12 6" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round"/>
    <circle cx="34" cy="44" r="2.5" fill="currentColor"/>
    <circle cx="46" cy="44" r="2.5" fill="currentColor"/>
  </svg>`,
}

export function iconSvg(name: string, color: string): string {
  const svg = icons[name] ?? icons.grid
  return `<div class="channel-icon" style="color:${color}">${svg}</div>`
}

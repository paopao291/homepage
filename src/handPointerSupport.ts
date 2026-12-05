/**
 * Finger pointer (MediaPipe + webcam) is a desktop novelty.
 * Touch-primary / narrow viewports already have direct touch — skip the heavy path.
 */
export function isHandPointerSupported(): boolean {
  if (typeof window === 'undefined') return false
  if (!navigator.mediaDevices?.getUserMedia) return false

  const desktopLike = window.matchMedia('(hover: hover) and (pointer: fine)').matches
  if (!desktopLike) return false

  // Phone-sized windows (even with a mouse) are awkward for webcam pointing.
  if (window.matchMedia('(max-width: 640px)').matches) return false

  return true
}

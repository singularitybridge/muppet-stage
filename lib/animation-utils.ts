/**
 * Shared animation utility functions.
 * Used by actor behavior modules for organic motion and smoothing.
 */

/**
 * Layered sine waves at incommensurate frequencies → organic, never-repeating motion.
 * Ratios ~√3 and ~√5.8 ensure the combined signal doesn't repeat for thousands of seconds.
 *
 * @param t - elapsed time in seconds
 * @param freq - base frequency in Hz
 * @param offset - phase offset (different offsets = different motion curves)
 * @returns value in approximately [-1, 1]
 */
export function organic(t: number, freq: number, offset: number = 0): number {
  const w = freq * Math.PI * 2
  return (
    Math.sin(t * w + offset) +
    0.3 * Math.sin(t * w * 1.7321 + offset + 1.3) +
    0.15 * Math.sin(t * w * 2.4142 + offset + 4.7)
  ) / 1.45  // normalize to approx [-1, 1]
}

/**
 * Frame-rate independent exponential smoothing.
 * Smoothly interpolates from current to target value.
 *
 * @param current - current value
 * @param target - target value
 * @param speed - smoothing speed (higher = faster approach)
 * @param dt - delta time in seconds
 * @returns smoothed value
 */
export function expSmooth(current: number, target: number, speed: number, dt: number): number {
  return current + (target - current) * (1 - Math.exp(-speed * dt))
}

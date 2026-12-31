export function pose(angle: number, x: number, y: number, u: number, v: number) {
  const rad = (angle * Math.PI) / 180,
    c = Math.cos(rad),
    s = Math.sin(rad)
  return { c, s, X: c * u - s * v + x, Y: s * u + c * v + y }
}
export function wilson(k: number, n: number, z = 1.96) {
  if (n <= 0 || k < 0 || k > n) throw new RangeError('Invalid trial counts')
  const p = k / n,
    d = 1 + (z * z) / n,
    b = p + (z * z) / (2 * n)
  const a = z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n))
  return [Math.max(0, (b - a) / d), Math.min(1, (b + a) / d)]
}
export function success(rates: number[]) {
  return rates.reduce((p, q) => (p * q) / 100, 1)
}

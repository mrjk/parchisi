import type { PieceIcon } from '../game/playerStyles'

function crownPath(s: number): string {
  return [
    `M ${-s} ${s * 0.35}`,
    `L ${-s} ${-s * 0.15}`,
    `L ${-s * 0.45} ${s * 0.2}`,
    `L 0 ${-s * 0.7}`,
    `L ${s * 0.45} ${s * 0.2}`,
    `L ${s} ${-s * 0.15}`,
    `L ${s} ${s * 0.35}`,
    'Z',
  ].join(' ')
}

function starPath(s: number): string {
  const pts: string[] = []
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? s : s * 0.42
    const a = -Math.PI / 2 + (i * Math.PI) / 5
    pts.push(`${(Math.cos(a) * r).toFixed(4)} ${(Math.sin(a) * r).toFixed(4)}`)
  }
  return `M ${pts.join(' L ')} Z`
}

function heartPath(s: number): string {
  return [
    `M 0 ${s * 0.75}`,
    `C ${-s * 1.1} ${s * 0.05} ${-s * 0.75} ${-s * 0.85} 0 ${-s * 0.3}`,
    `C ${s * 0.75} ${-s * 0.85} ${s * 1.1} ${s * 0.05} 0 ${s * 0.75}`,
    'Z',
  ].join(' ')
}

function diamondPath(s: number): string {
  return `M 0 ${-s * 0.85} L ${s * 0.65} 0 L 0 ${s * 0.85} L ${-s * 0.65} 0 Z`
}

function boltPath(s: number): string {
  return [
    `M ${s * 0.15} ${-s * 0.9}`,
    `L ${-s * 0.55} ${s * 0.12}`,
    `L ${-s * 0.05} ${s * 0.12}`,
    `L ${-s * 0.2} ${s * 0.9}`,
    `L ${s * 0.55} ${-s * 0.15}`,
    `L ${s * 0.05} ${-s * 0.15}`,
    'Z',
  ].join(' ')
}

/**
 * Crescent: outer circle (center 0,0) minus a cutting circle offset up-right.
 * Endpoints are the two circles' intersections; the outer arc goes the long
 * way round the left, the inner arc runs back along the cutting circle.
 */
function moonPath(s: number): string {
  const R = s * 0.9
  const cx = R * 0.5
  const cy = -R * 0.35
  const R2 = R * 0.85
  const d = Math.hypot(cx, cy)
  const a = (R * R - R2 * R2 + d * d) / (2 * d)
  const h = Math.sqrt(R * R - a * a)
  const ux = cx / d
  const uy = cy / d
  const bx = a * ux
  const by = a * uy
  // Top tip, then lower-right tip (screen coords, y down).
  const top = `${(bx - h * -uy).toFixed(4)} ${(by - h * ux).toFixed(4)}`
  const low = `${(bx + h * -uy).toFixed(4)} ${(by + h * ux).toFixed(4)}`
  return [
    `M ${top}`,
    `A ${R} ${R} 0 1 0 ${low}`,
    `A ${R2} ${R2} 0 0 1 ${top}`,
    'Z',
  ].join(' ')
}

/**
 * Icon drawn on a piece, centered at (0, 0), sized for piece radius `r`.
 * Returns null for the plain style.
 */
export default function PieceIconShape({
  icon,
  r,
  className,
  fill = '#FFFFFF',
}: {
  icon: PieceIcon
  r: number
  className?: string
  fill?: string
}) {
  const s = r * 0.55
  switch (icon) {
    case 'none':
      return null
    case 'dot':
      return <circle className={className} r={r * 0.32} fill={fill} />
    case 'crown':
      return <path className={className} d={crownPath(s)} fill={fill} />
    case 'star':
      return <path className={className} d={starPath(s * 1.15)} fill={fill} />
    case 'heart':
      return <path className={className} d={heartPath(s)} fill={fill} />
    case 'diamond':
      return <path className={className} d={diamondPath(s)} fill={fill} />
    case 'bolt':
      return <path className={className} d={boltPath(s)} fill={fill} />
    case 'moon':
      return <path className={className} d={moonPath(s)} fill={fill} />
  }
}

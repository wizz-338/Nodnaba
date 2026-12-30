// DEV 0.0.8: what is seen from the room's window at night (the view, the chapter's end), and
// the small lights of the room at night. Pictures: the street's night ones (the same town,
// seen from higher up), so nothing new is drawn for it.
import { ART } from '../data/art.js'
import { VIEW } from '../data/gameConfig.js'

const N = 'backgrounds/neighborhood-2026-night/'
// [art, y at rest, how much it moves with the look (0 = the sky), drift px/s, tiled]
const VIEW_LAYERS = [
  [`${N}sky`, 0, 0, 0, false],
  [`${N}clouds-far`, 30, 0.04, -0.8, true],
  [`${N}clouds-near`, -6, 0.1, -1.7, true],
  [`${N}mountains`, 178, 0.2, 0, true],
  [`${N}far`, 236, 0.4, 0, true],
  [`${N}villas`, 214, 0.75, 0, false],
]
export const VIEW_ART = VIEW_LAYERS.map((l) => l[0])

// look: 0 = level, 1 = up at the sky (the chapter's end rises to it); pan: sideways, px
export function drawNightView(ctx, art, t, { look = 0, pan = 180, alpha = 1 } = {}) {
  if (alpha <= 0) return
  ctx.save()
  ctx.globalAlpha = alpha
  ctx.fillStyle = '#080b26'
  ctx.fillRect(0, 0, VIEW.w, VIEW.h)
  const lift = look * 140
  for (const [key, y, k, drift, tiled] of VIEW_LAYERS) {
    const size = ART[key]
    if (!size) continue
    const yy = Math.round(y + lift * (k === 0 ? 0.15 : 0.4 + k * 0.6))
    if (k === 0) {
      art.draw(ctx, key, 0, Math.round(lift * 0.15))
      continue
    }
    let x = -(pan * k) + drift * t
    if (tiled) {
      x %= size.w
      if (x > 0) x -= size.w
      for (; x < VIEW.w; x += size.w) art.draw(ctx, key, Math.round(x), yy)
    } else art.draw(ctx, key, Math.round(x), yy)
  }
  ctx.restore()
}

// a soft warm light, drawn by adding to what is there (lamps, string lights)
export function glow(ctx, x, y, r, rgb, a) {
  if (a <= 0.003) return
  const g = ctx.createRadialGradient(x, y, 0, x, y, r)
  g.addColorStop(0, `rgba(${rgb}, ${a})`)
  g.addColorStop(0.4, `rgba(${rgb}, ${a * 0.38})`)
  g.addColorStop(1, `rgba(${rgb}, 0)`)
  ctx.fillStyle = g
  ctx.fillRect(x - r, y - r, r * 2, r * 2)
}

// the string lights over the shelf (the room's picture draws their bulbs; at night they glow)
export const STRING_LIGHTS = Array.from({ length: 12 }, (_, i) => {
  const x = 22 + i * 24
  const s = (x - 10) / 290
  return { x, y: 62 + Math.round(18 * 4 * s * (1 - s)) }
})

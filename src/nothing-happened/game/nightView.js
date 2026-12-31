// DEV 0.0.8: what is seen from the room's window at night (the view, the chapter's end), and
// the small lights of the room at night. Pictures: the street's night ones (the same town,
// seen from higher up), so nothing new is drawn for it.
import { ART } from '../data/art.js'
import { VIEW } from '../data/gameConfig.js'
import { CITY_WINDOWS } from '../data/cityWindows.js'

const N = 'backgrounds/neighborhood-2026-night/'
// [art, y at rest, how much it moves with the look (0 = the sky), drift px/s, tiled]
const VIEW_LAYERS = [
  [`${N}sky`, 0, 0, 0, false],
  [`${N}clouds-far`, 30, 0.04, -0.8, true],
  [`${N}clouds-near`, -6, 0.1, -1.7, true],
  [`${N}mountains`, 178, 0.2, 0, true],
  [`${N}city-wide`, 148, 0.3, 0, true], // DEV 0.0.9: the town beyond (seen as the view widens)
  [`${N}far`, 236, 0.4, 0, true],
  [`${N}villas`, 214, 0.75, 0, false],
]
export const VIEW_ART = VIEW_LAYERS.map((l) => l[0])

// look: 0 = level, 1 = up at the sky (the chapter's end rises to it); pan: sideways, px
// zoom (DEV 0.0.9): > 1 is nearer (the chapter's end starts close on the villas and widens to
// the town); the view is then put together at the game's own size on a small canvas (cheap) and
// laid over the screen once, scaled smoothly about the focus point
export function drawNightView(ctx, art, t, { look = 0, pan = 180, alpha = 1, zoom = 1, focus = [320, 250], buffer = null } = {}) {
  if (alpha <= 0) return
  if (zoom !== 1 && buffer) {
    buffer.width = VIEW.w
    buffer.height = VIEW.h
    const g = buffer.getContext('2d')
    g.setTransform(1, 0, 0, 1, 0, 0)
    layers(g, art, t, look, pan)
    ctx.save()
    ctx.globalAlpha = alpha
    ctx.imageSmoothingEnabled = true
    ctx.translate(focus[0], focus[1])
    ctx.scale(zoom, zoom)
    ctx.drawImage(buffer, -focus[0], -focus[1])
    ctx.restore()
    return
  }
  ctx.save()
  ctx.globalAlpha = alpha
  layers(ctx, art, t, look, pan)
  ctx.restore()
}

function layers(ctx, art, t, look, pan) {
  const lift = look * 140
  // the sky is opaque: only the strip above it (when looking up) needs a colour of its own
  const skyY = Math.round(lift * 0.15)
  ctx.fillStyle = '#080b26'
  if (skyY > 0) ctx.fillRect(0, 0, VIEW.w, skyY)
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
      for (; x < VIEW.w; x += size.w) {
        art.draw(ctx, key, Math.round(x), yy)
        if (key.endsWith('city-wide')) townWindows(ctx, t, Math.round(x), yy)
      }
    } else art.draw(ctx, key, Math.round(x), yy)
    if (key.endsWith('clouds-far')) plane(ctx, t, lift)
  }
}

// DEV 0.0.9: while one watches, now and then a window of the far town lights up, another goes
// dark (each on its own slow cycle; about one in six is lit at a time)
function townWindows(ctx, t, x0, y0) {
  for (let i = 0; i < CITY_WINDOWS.length; i++) {
    const [x, y] = CITY_WINDOWS[i]
    const X = x0 + x
    if (X < -1 || X > VIEW.w) continue
    const s = Math.sin(t * (0.05 + (i % 7) * 0.011) + i * 2.399)
    const a = Math.min(1, Math.max(0, (s - 0.62) * 6))
    if (a <= 0) continue
    ctx.fillStyle = i % 9 === 0 ? `rgba(169, 192, 255, ${(a * 0.9).toFixed(2)})` : `rgba(255, 217, 160, ${(a * 0.95).toFixed(2)})`
    ctx.fillRect(X, y0 + y, 1, 1)
  }
}

// and a plane, high up, once in a while: two small lights crossing slowly, one blinking
const PLANE_EVERY = 46
function plane(ctx, t, lift) {
  const p = (t % PLANE_EVERY) / 26
  if (p > 1) return
  const x = Math.round(VIEW.w + 20 - p * (VIEW.w + 40))
  const y = Math.round(58 + p * 14 + lift * 0.1)
  ctx.fillStyle = 'rgba(255, 244, 230, 0.75)'
  ctx.fillRect(x, y, 1, 1)
  if (Math.floor(t * 1.4) % 2 === 0) {
    ctx.fillStyle = 'rgba(255, 96, 96, 0.9)'
    ctx.fillRect(x + 2, y, 1, 1)
  }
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

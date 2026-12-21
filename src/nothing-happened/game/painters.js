import { ART } from '../data/art.js'
import { VIEW } from '../data/gameConfig.js'

// one background layer, for a camera at camX (screen coordinates)
export function drawLayer(ctx, art, layer, camX, t, snap) {
  const w = ART[layer.art]?.w
  if (!w) return
  let x = -camX * layer.scroll + (layer.drift || 0) * t
  if (!layer.tile) return art.draw(ctx, layer.art, snap(x), layer.y)
  x = snap((((x % w) + w) % w) - w)
  for (; x < VIEW.w; x += w) art.draw(ctx, layer.art, x, layer.y)
}

// cloth: thin strips, moving more toward the hem
export function drawCurtain(ctx, art, o, t, snap) {
  const { w, h } = ART[o.art]
  const step = 3
  for (let y = 0; y < h; y += step) {
    const k = (y / h) ** 1.6
    const dx = k * o.sway * (0.55 * Math.sin(t * 0.8 + o.phase + y * 0.012) + 0.3 * Math.sin(t * 1.7 + o.phase * 2 + y * 0.03))
    art.draw(ctx, o.art, o.x + snap(dx), o.y + y, [0, y, w, Math.min(step, h - y)])
  }
}

// the clock's face is a picture; its hands follow the story's time
export function drawClock(ctx, art, o, minutes, t) {
  art.draw(ctx, o.art, o.x, o.y)
  const cx = o.x + ART[o.art].w / 2
  const cy = o.y + ART[o.art].h / 2
  const hand = (turn, len, width, color) => {
    const a = turn * Math.PI * 2
    ctx.strokeStyle = color
    ctx.lineWidth = width
    ctx.beginPath()
    ctx.moveTo(cx, cy)
    ctx.lineTo(cx + Math.sin(a) * len, cy - Math.cos(a) * len)
    ctx.stroke()
  }
  ctx.save()
  ctx.lineCap = 'round'
  hand((minutes / 720) % 1, 7, 2, '#4a3766')
  hand((minutes / 60) % 1, 11, 1.4, '#4a3766')
  hand(Math.floor(t) / 60, 11, 0.7, '#ff7f98')
  ctx.restore()
}

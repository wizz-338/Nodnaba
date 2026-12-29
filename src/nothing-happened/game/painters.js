import { ART } from '../data/art.js'
import { VIEW } from '../data/gameConfig.js'

// one background layer, for a camera at camX, camY (screen coordinates).
// A layer moves up and down with the camera as much as it does sideways.
export function drawLayer(ctx, art, layer, camX, t, snap, camY = 0) {
  const w = ART[layer.art]?.w
  if (!w) return
  const y = snap(layer.y - camY * (layer.scrollY ?? layer.scroll))
  let x = (layer.x || 0) - camX * layer.scroll + (layer.drift || 0) * t // (x: where it sits in the map, DEV 0.0.7 office windows)
  if (!layer.tile) return art.draw(ctx, layer.art, snap(x), y)
  x = snap((((x % w) + w) % w) - w)
  for (; x < VIEW.w; x += w) art.draw(ctx, layer.art, x, y)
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

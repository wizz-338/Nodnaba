import { VIEW } from '../data/gameConfig.js'

// Light by the time of day: [minutes, tint (multiplied over all), sun colour,
// sun strength, how far the light leans]. Between two, everything is mixed.
export const LIGHT_KEYS = [
  [6 * 60, [176, 168, 228], [255, 190, 214], 0.1, 150],
  [7 * 60 + 10, [246, 232, 252], [255, 214, 206], 0.62, 118],
  [8 * 60, [255, 247, 246], [255, 236, 206], 0.9, 78],
  [12 * 60, [255, 255, 255], [255, 250, 232], 0.7, 20],
  [17 * 60, [255, 226, 222], [255, 176, 150], 0.8, -110],
  [18 * 60 + 30, [190, 160, 220], [255, 140, 160], 0.35, -150],
  [20 * 60, [140, 132, 200], [180, 170, 255], 0.08, 0],
]

const lerp = (a, b, t) => a + (b - a) * t
const mix = (a, b, t) => a.map((v, i) => Math.round(lerp(v, b[i], t)))
const rgba = (c, a) => `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${a})`

export function lightAt(minutes) {
  const m = ((minutes % 1440) + 1440) % 1440
  const keys = LIGHT_KEYS
  if (m <= keys[0][0] || m >= keys[keys.length - 1][0]) {
    const [, tint, sun, strength, lean] = m <= keys[0][0] ? keys[0] : keys[keys.length - 1]
    return { tint, sun, strength, lean }
  }
  const i = keys.findIndex((k) => k[0] > m) - 1
  const [a, b] = [keys[i], keys[i + 1]]
  const t = (m - a[0]) / (b[0] - a[0])
  return { tint: mix(a[1], b[1], t), sun: mix(a[2], b[2], t), strength: lerp(a[3], b[3], t), lean: lerp(a[4], b[4], t) }
}

// Layer 8: the sun's shafts, the window's glow, dust in the light.
export default class AtmosphereSystem {
  constructor({ width, window: win, panes, floorY = 286, count = 54, minutes = 0, random = Math.random }) {
    Object.assign(this, { width, win, panes, floorY })
    this.t = 0
    this.light = lightAt(minutes)
    this.dust = Array.from({ length: count }, () => ({
      x: random() * width,
      y: 20 + random() * 320,
      vx: 1 + random() * 3,
      vy: -1.5 + random() * 2.4,
      size: random() < 0.25 ? 2 : 1,
      p: random() * 6.28,
    }))
  }

  update(dt, minutes) {
    this.t += dt
    this.light = lightAt(minutes)
    for (const d of this.dust) {
      d.x += (d.vx + Math.sin(this.t * 0.5 + d.p) * 2) * dt
      d.y += (d.vy + Math.cos(this.t * 0.4 + d.p) * 1.5) * dt
      if (d.x > this.width) d.x -= this.width
      if (d.y < 10) d.y = 346
      if (d.y > 348) d.y = 12
    }
  }

  // in the world's coordinates; camX tells what is seen
  draw(ctx, camX) {
    const { sun, strength, lean, tint } = this.light
    const { win } = this
    const breathe = strength * (0.94 + 0.06 * Math.sin(this.t * 0.5))
    const cx = win.x + win.w / 2
    const cy = win.y + win.h / 2
    ctx.save()

    ctx.globalCompositeOperation = 'multiply'
    ctx.fillStyle = rgba(tint, 1)
    ctx.fillRect(camX, 0, VIEW.w, VIEW.h)

    ctx.globalCompositeOperation = 'screen'
    const top = win.y + win.h + 8 // from the sill down
    const shaft = ctx.createLinearGradient(0, top, 0, VIEW.h)
    shaft.addColorStop(0, rgba(sun, 0))
    shaft.addColorStop(0.45, rgba(sun, 0.2 * breathe))
    shaft.addColorStop(0.75, rgba(sun, 0.34 * breathe))
    shaft.addColorStop(1, rgba(sun, 0.08 * breathe))
    ctx.fillStyle = shaft
    for (const p of this.panes) {
      ctx.beginPath()
      ctx.moveTo(p.x, top)
      ctx.lineTo(p.x + p.w, top)
      ctx.lineTo(p.x + p.w + lean * 0.6 + 2, VIEW.h)
      ctx.lineTo(p.x + lean * 0.6 - 2, VIEW.h)
      ctx.fill()
    }
    const glow = ctx.createRadialGradient(cx, cy, 20, cx, cy, 360)
    glow.addColorStop(0, rgba(sun, 0.42 * breathe))
    glow.addColorStop(0.45, rgba(sun, 0.16 * breathe))
    glow.addColorStop(1, rgba(sun, 0))
    ctx.fillStyle = glow
    ctx.fillRect(camX, 0, VIEW.w, VIEW.h)

    ctx.globalCompositeOperation = 'source-over'
    for (const d of this.dust) {
      if (d.x < camX - 4 || d.x > camX + VIEW.w + 4) continue
      // brightest in the light under the window
      const near = Math.max(0, 1 - Math.abs(d.x - cx - lean / 2) / 330)
      const a = (0.12 + 0.75 * near * strength) * (0.55 + 0.45 * Math.sin(this.t * 1.3 + d.p))
      ctx.fillStyle = `rgba(255, 244, 226, ${Math.max(0, a).toFixed(3)})`
      ctx.fillRect(d.x, d.y, d.size, d.size)
    }
    ctx.restore()
  }
}

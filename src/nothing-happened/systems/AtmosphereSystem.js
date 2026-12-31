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
    this.light = this.fixed || lightAt(minutes) // DEV 0.0.8: a fixed light (night rooms)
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
    if (this.fixed?.keepWindow && win) {
      // DEV 0.0.8: a room at night: the town outside keeps its own lights (only a little of
      // the room's light falls on the window)
      ctx.beginPath()
      ctx.rect(camX, 0, VIEW.w, VIEW.h)
      ctx.rect(win.x, win.y, win.w, win.h)
      ctx.fill('evenodd')
      ctx.fillStyle = rgba(tint.map((v) => Math.round(v + (255 - v) * 0.72)), 1)
      ctx.fillRect(win.x, win.y, win.w, win.h)
    } else ctx.fillRect(camX, 0, VIEW.w, VIEW.h)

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

// Layer 10 outside: no window to come through, so the light is the sky's own.
// The winter sun stands low on the left, behind the houses; its light falls in
// long soft bands, and a few motes of frost drift in it. Drawn on the screen
// (not in the world); camX, camY only move the motes with the street.
export class OutdoorAir {
  static MAX_MOTES = 40 // a ceiling, whatever a map asks for

  // makeCanvas: a small canvas the light is painted into now and then (a quarter
  // of the screen's size, scaled up smoothly: soft light needs no detail, and a
  // full-size gradient every frame is what slows a big screen down)
  constructor({ count = 34, minutes = 0, sun = { x: 70, y: 40 }, random = Math.random, makeCanvas = null } = {}) {
    this.t = 0
    this.cache = makeCanvas ? makeCanvas() : null
    // DEV 0.0.9: the quarter-size light, already scaled up to the canvas's own pixels when it is
    // repainted (four times a second), so each frame only lays it on 1:1 instead of scaling it
    // smoothly over the whole screen again (that was a sixth of the frame time at 1920x1080)
    this.big = makeCanvas ? makeCanvas() : null
    if (this.cache) {
      this.cache.width = VIEW.w / 4
      this.cache.height = VIEW.h / 4
    }
    this.painted = -1 // when the cache was last painted (seconds)
    this.paintedY = null
    this.sun = sun
    this.light = lightAt(minutes)
    this.motes = Array.from({ length: Math.min(count, OutdoorAir.MAX_MOTES) }, () => ({
      x: random() * VIEW.w,
      y: random() * VIEW.h,
      vx: -2 + random() * 5,
      vy: 2 + random() * 5,
      size: random() < 0.2 ? 2 : 1,
      p: random() * 6.28,
      depth: 0.6 + random() * 0.6,
    }))
    this.lastX = null
    this.lastY = null
  }

  update(dt, minutes, camX = 0, camY = 0) {
    this.t += dt
    this.light = this.fixed || lightAt(minutes) // DEV 0.0.8: the street at night has its light in its pictures
    const dx = this.lastX === null ? 0 : camX - this.lastX
    const dy = this.lastY === null ? 0 : camY - this.lastY
    this.lastX = camX
    this.lastY = camY
    for (const m of this.motes) {
      m.x += (m.vx + Math.sin(this.t * 0.6 + m.p) * 3) * dt - dx * m.depth
      m.y += (m.vy + Math.cos(this.t * 0.5 + m.p)) * dt - dy * m.depth
      if (m.x < -4) m.x += VIEW.w + 8
      if (m.x > VIEW.w + 4) m.x -= VIEW.w + 8
      if (m.y > VIEW.h + 2) m.y -= VIEW.h + 4
      if (m.y < -2) m.y += VIEW.h + 4
    }
  }

  draw(ctx, camY = 0) {
    const { tint } = this.light
    ctx.save()
    ctx.globalCompositeOperation = 'multiply'
    ctx.fillStyle = rgba(mix(tint, [255, 255, 255], 0.35), 1)
    ctx.fillRect(0, 0, VIEW.w, VIEW.h)
    ctx.globalCompositeOperation = 'screen'
    if (this.cache) {
      // repainted four times a second, or when the camera looks up or down
      if (this.t - this.painted > 0.25 || Math.abs(camY - this.paintedY) > 2) {
        const g = this.cache.getContext('2d')
        g.setTransform(1, 0, 0, 1, 0, 0)
        g.clearRect(0, 0, this.cache.width, this.cache.height)
        g.setTransform(0.25, 0, 0, 0.25, 0, 0)
        this.paintLight(g, camY, 'lighter') // added up on a clear canvas, then screened over the street
        this.painted = this.t
        this.paintedY = camY
        this.bigFor = 0
      }
      const m = ctx.getTransform()
      if (this.big && m.b === 0 && m.c === 0) {
        const w = Math.round(VIEW.w * m.a)
        const h = Math.round(VIEW.h * m.d)
        if (this.big.width !== w || this.big.height !== h) (this.big.width = w), (this.big.height = h), (this.bigFor = 0)
        if (this.bigFor !== this.painted) {
          const b = this.big.getContext('2d')
          b.setTransform(1, 0, 0, 1, 0, 0)
          b.clearRect(0, 0, w, h)
          b.imageSmoothingEnabled = true
          b.drawImage(this.cache, 0, 0, w, h)
          this.bigFor = this.painted
        }
        ctx.setTransform(1, 0, 0, 1, m.e, m.f)
        ctx.imageSmoothingEnabled = false
        ctx.drawImage(this.big, 0, 0)
        ctx.setTransform(m)
      } else {
        ctx.imageSmoothingEnabled = true
        ctx.drawImage(this.cache, 0, 0, VIEW.w, VIEW.h)
      }
    } else this.paintLight(ctx, camY, 'screen')
    this.drawMotes(ctx)
    ctx.restore()
  }

  paintLight(ctx, camY, op) {
    const { sun, strength } = this.light
    const s = strength * (0.95 + 0.05 * Math.sin(this.t * 0.4))
    const sx = this.sun.x
    const sy = this.sun.y - camY * 0.1
    ctx.globalCompositeOperation = op
    const glow = ctx.createRadialGradient(sx, sy, 10, sx, sy, 420)
    glow.addColorStop(0, rgba(sun, 0.5 * s))
    glow.addColorStop(0.35, rgba(sun, 0.16 * s))
    glow.addColorStop(1, rgba(sun, 0))
    ctx.fillStyle = glow
    ctx.fillRect(0, 0, VIEW.w, VIEW.h)
    // long bands of light, leaning away from the sun, breathing very slowly
    for (let i = 0; i < 4; i++) {
      const a = 0.2 + i * 0.16 + Math.sin(this.t * 0.07 + i) * 0.015
      const len = 760
      const w = 26 + i * 12
      const x2 = sx + Math.cos(a) * len
      const y2 = sy + Math.sin(a) * len
      const g = ctx.createLinearGradient(sx, sy, x2, y2)
      g.addColorStop(0, rgba(sun, 0))
      g.addColorStop(0.25, rgba(sun, (0.09 - i * 0.012) * s))
      g.addColorStop(1, rgba(sun, 0))
      ctx.fillStyle = g
      ctx.beginPath()
      ctx.moveTo(sx, sy)
      ctx.lineTo(x2 - Math.sin(a) * w, y2 + Math.cos(a) * w)
      ctx.lineTo(x2 + Math.sin(a) * w, y2 - Math.cos(a) * w)
      ctx.fill()
    }
  }

  drawMotes(ctx) {
    const { strength } = this.light
    const sx = this.sun.x
    const sy = this.sun.y
    ctx.globalCompositeOperation = 'source-over'
    for (const m of this.motes) {
      const near = Math.max(0, 1 - Math.hypot(m.x - sx, m.y - sy) / 520)
      const a = (0.18 + 0.6 * near * strength) * (0.5 + 0.5 * Math.sin(this.t * 1.1 + m.p))
      ctx.fillStyle = `rgba(255, 250, 240, ${Math.max(0, a).toFixed(3)})`
      ctx.fillRect(Math.round(m.x), Math.round(m.y), m.size, m.size)
    }
  }
}

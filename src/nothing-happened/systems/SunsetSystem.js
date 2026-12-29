// DEV 0.0.7: the evening going by on the sunset hill. t runs from 0 (a warm afternoon) to
// 4 (night, the city's lights on) through the five phases of data/sunsetPalettes.js
// (made by scripts/nothing-happened-evening.py, which paints the same thing for --preview).
// It moves only while the game runs (the engine stops ticking when paused), and stays at
// night once there: nobody is sent away because the sunset is over.
import { SUNSET_PHASES } from '../data/sunsetPalettes.js'

const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16))
const lerp = (a, b, k) => a + (b - a) * k
const mixc = (a, b, k) => a.map((v, i) => Math.round(lerp(v, b[i], k)))
const PH = SUNSET_PHASES.map((p) => ({ ...p, sky: p.sky.map(hex), cloud: p.cloud.map(hex), tops: hex(p.tops), land: hex(p.land), glow: hex(p.glow) }))
export const PHASE_NAMES = SUNSET_PHASES.map((p) => p.name)
export const PHASE_IDS = SUNSET_PHASES.map((p) => p.id)

// the colours at t (0..4), every one in between mixed
export function phaseAt(t) {
  const x = Math.max(0, Math.min(4, t))
  const i = Math.min(3, Math.floor(x))
  const k = x - i
  const a = PH[i]
  const b = PH[i + 1]
  return {
    sky: a.sky.map((c, j) => mixc(c, b.sky[j], k)),
    cloud: a.cloud.map((c, j) => mixc(c, b.cloud[j], k)),
    tops: mixc(a.tops, b.tops, k),
    land: mixc(a.land, b.land, k),
    glow: mixc(a.glow, b.glow, k),
    sun: lerp(a.sun, b.sun, k),
    topsK: lerp(a.topsK, b.topsK, k),
    landK: lerp(a.landK, b.landK, k),
    glowK: lerp(a.glowK, b.glowK, k),
    lights: lerp(a.lights, b.lights, k),
  }
}

export default class SunsetSystem {
  // state: the save's record ({ t }); rate: phases per second; start: where it begins
  constructor(state, { rate = 1 / 60, start = 0.35 } = {}) {
    this.s = state
    if (typeof state.t !== 'number' || !Number.isFinite(state.t)) state.t = start
    state.t = Math.max(0, Math.min(4, state.t))
    this.rate = rate
  }

  get t() {
    return this.s.t
  }

  update(dt) {
    this.s.t = Math.min(4, this.s.t + this.rate * dt)
  }

  // 0..4: the phase now (the nearest one)
  get phase() {
    return Math.min(4, Math.round(this.s.t))
  }

  get phaseName() {
    return PHASE_NAMES[this.phase]
  }

  get colours() {
    return phaseAt(this.s.t)
  }
}

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => v / 16)

// Colours the hill's light-maps into small canvases now and then (never every frame, and a
// few rows at a time, into a second buffer that is swapped in when whole): the sky, the two
// cloud layers, the city's lights; and tints the land. makeCanvas: () => a canvas (none in
// the logic tests: nothing is painted then).
export class SunsetPainter {
  constructor({ art, makeCanvas, keys }) {
    this.art = art
    this.make = makeCanvas
    this.keys = keys // { cloudsBig, cloudsFar, lights, land: [...] }
    this.layers = {} // key -> { w, h, src: Uint8ClampedArray, front: canvas, back: canvas, img: ImageData }
    this.tinted = {} // key -> canvas
    this.sky = null
    this.jobs = []
    this.painted = -1 // t of the last full repaint
    this.lit = -1 // the lights' share last painted
    this.ok = !!makeCanvas
  }

  canvas(w, h) {
    const c = this.make()
    c.width = w
    c.height = h
    return c
  }

  // the light-map's pixels, once (null until the picture has come)
  source(key) {
    if (this.layers[key]) return this.layers[key]
    const img = this.art.images?.[key]
    if (!img || !this.ok) return null
    const w = img.naturalWidth
    const h = img.naturalHeight
    const tmp = this.canvas(w, h)
    const g = tmp.getContext('2d', { willReadFrequently: true })
    g.drawImage(img, 0, 0)
    const src = g.getImageData(0, 0, w, h).data
    const front = this.canvas(w, h)
    const back = this.canvas(w, h)
    const ctx = back.getContext('2d')
    return (this.layers[key] = { w, h, src, front, back, img: ctx.createImageData(w, h), row: 0 })
  }

  // asks for a repaint at t when it has moved on enough; does a slice of the work now
  update(t, force = false) {
    if (!this.ok) return
    const ph = phaseAt(t)
    if (force || this.painted < 0 || Math.abs(t - this.painted) >= 0.025) {
      this.painted = t
      this.ph = ph
      this.paintSky(ph)
      this.tint(ph)
      for (const k of [this.keys.cloudsFar, this.keys.cloudsBig]) {
        const L = this.source(k)
        if (L) {
          L.row = 0
          if (!this.jobs.includes(k)) this.jobs.push(k)
        }
      }
    }
    if (force || Math.abs(ph.lights - this.lit) >= 0.008) this.paintLights(ph)
    // a few rows of cloud a frame (all of them when forced: the first picture)
    let budget = force ? 1e9 : 90000
    while (this.jobs.length && budget > 0) {
      const k = this.jobs[0]
      budget -= this.colourRows(k, this.ph, budget)
      if (this.layers[k].row >= this.layers[k].h) {
        const L = this.layers[k]
        L.back.getContext('2d').putImageData(L.img, 0, 0)
        ;[L.front, L.back] = [L.back, L.front]
        L.ready = true
        this.jobs.shift()
      }
    }
  }

  // light -> colour for some rows; -> how many pixels were done
  colourRows(key, ph, budget) {
    const L = this.layers[key]
    const { w, h, src } = L
    const out = L.img.data
    const pal = ph.cloud
    const n = pal.length - 1
    const sun = ph.sun
    const tops = ph.tops
    const tk = ph.topsK
    const rows = Math.max(1, Math.min(h - L.row, Math.floor(budget / w)))
    for (let y = L.row; y < L.row + rows; y++) {
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4
        const a = src[i + 3]
        if (!a) {
          out[i + 3] = 0
          continue
        }
        const s = (src[i] * (1 - sun) + src[i + 1] * sun) / 255
        const j = Math.min(n, Math.max(0, Math.floor(s * n + BAYER[(y & 3) * 4 + (x & 3)])))
        const c = pal[j]
        const b = src[i + 2] / 255
        const k = b * b * tk
        out[i] = c[0] + (tops[0] - c[0]) * k
        out[i + 1] = c[1] + (tops[1] - c[1]) * k
        out[i + 2] = c[2] + (tops[2] - c[2]) * k
        out[i + 3] = 255
      }
    }
    L.row += rows
    return rows * w
  }

  // the sky: 640 x 360 (the screen), a soft glow where the sun goes down
  paintSky(ph) {
    const w = 640
    const h = 360
    if (!this.sky) {
      this.sky = this.canvas(w, h)
      this.skyImg = this.sky.getContext('2d').createImageData(w, h)
    }
    // a longer palette: 24 steps between the phase's colours
    const steps = 24
    const pal = []
    for (let k = 0; k < steps; k++) {
      const p = (k / (steps - 1)) * (ph.sky.length - 1)
      const i = Math.min(ph.sky.length - 2, Math.floor(p))
      pal.push(mixc(ph.sky[i], ph.sky[i + 1], p - i))
    }
    const out = this.skyImg.data
    const sx = 448
    const sy = 300
    const r = 150
    const n = steps - 1
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const gx = (x - sx) / (r * 2.4)
        const gy = (y - sy) / r
        const t = Math.min(1, y / (h - 1) + 0.32 * Math.exp(-(gx * gx + gy * gy)) * ph.glowK)
        const c = pal[Math.min(n, Math.floor(t * n + BAYER[(y & 3) * 4 + (x & 3)]))]
        const i = (y * w + x) * 4
        out[i] = c[0]
        out[i + 1] = c[1]
        out[i + 2] = c[2]
        out[i + 3] = 255
      }
    }
    this.sky.getContext('2d').putImageData(this.skyImg, 0, 0)
  }

  // the city's windows coming on, one by one (each has its own moment in the light-map)
  paintLights(ph) {
    this.lit = ph.lights
    const L = this.source(this.keys.lights)
    if (!L) return
    const { w, h, src } = L
    const out = L.img.data
    const on = ph.lights * 255
    for (let i = 0; i < w * h * 4; i += 4) {
      if (src[i + 3] && src[i] <= on) {
        const warm = src[i + 1] / 255
        out[i] = 255
        out[i + 1] = Math.round(232 - 36 * warm)
        out[i + 2] = Math.round(184 - 64 * warm)
        out[i + 3] = 255
      } else out[i + 3] = 0
    }
    L.front.getContext('2d').putImageData(L.img, 0, 0)
    L.ready = true
  }

  // the land in the evening's light: multiplied by its tint, and a little of it mixed in
  tint(ph) {
    for (const key of this.keys.land) {
      const img = this.art.images?.[key]
      if (!img) continue
      const c = (this.tinted[key] ||= this.canvas(img.naturalWidth, img.naturalHeight))
      const g = c.getContext('2d')
      g.globalCompositeOperation = 'source-over'
      g.globalAlpha = 1
      g.clearRect(0, 0, c.width, c.height)
      g.drawImage(img, 0, 0)
      const [r, gg, b] = ph.land
      g.globalCompositeOperation = 'multiply'
      g.globalAlpha = ph.landK
      g.fillStyle = `rgb(${r}, ${gg}, ${b})`
      g.fillRect(0, 0, c.width, c.height)
      g.globalCompositeOperation = 'destination-in'
      g.globalAlpha = 1
      g.drawImage(img, 0, 0)
      g.globalCompositeOperation = 'source-atop'
      g.globalAlpha = ph.landK * 0.35
      g.fillRect(0, 0, c.width, c.height)
      g.globalCompositeOperation = 'source-over'
      g.globalAlpha = 1
    }
  }

  // what to draw for a layer: its coloured or tinted canvas, or null (not ready: skipped)
  get(key) {
    if (this.tinted[key]) return this.tinted[key]
    const L = this.layers[key]
    return L?.ready ? L.front : null
  }
}

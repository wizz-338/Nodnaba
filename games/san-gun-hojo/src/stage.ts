// The stage: Astra's corridor behind, her figures in front, in the
// background's own pixels (the reference frame is 1672 × 941; figures and
// background are scaled together, never apart). The corridor goes on to the
// right by repeating its painting between two pillar centres, so every seam
// sits behind a pillar. Rain, drips, reflections, contact shadows and one
// floor line (a pillar's shadow) are drawn here; the figures are the PNGs.
import type { Art, Sprite } from './art'
import * as A from './audio'

export const BG_W = 1672, BG_H = 941
export const SRC0 = 143, SRC1 = 1615 // pillar centres in the painting: the repeat
export const PERIOD = SRC1 - SRC0    // 1472
export const PILLARS_IN = [0, 710 - SRC0] // pillar centres within one repeat (world)
export const FLOOR = 829             // the reference frame's soles
export const EAVE = 128              // where the eave's water leaves the roof

export interface Body {
  id: string
  pose: string          // sprite name
  prev: string | null   // the pose before (a short cross-fade)
  fadeK: number
  x: number; y: number  // world: x along the corridor, y the sole's row
  face: 1 | -1
  alpha: number
  hidden: boolean
  speed: number
  tx: number | null; ty: number | null
  moving: boolean
  walkPose: string; idlePose: string
  step: A.Step | null
  stepVol: number
  dist: number          // walked, for the footsteps' rhythm
  stride: number        // world px a step (one footfall)
  bob: number           // the body's rise and fall while walking (px)
  manual?: boolean      // moved by the player this frame (the director reports it)
}

export interface Cam { x: number; y: number; zoom: number }

export class Stage {
  c: CanvasRenderingContext2D
  W = 0; H = 0
  cam: Cam = { x: 693, y: BG_H / 2, zoom: 1 }
  camT: Cam = { x: 693, y: BG_H / 2, zoom: 1 }
  camRate = 3
  bodies: Body[] = []
  t = 0
  fade = 1
  wipe = 0        // a near pillar across the screen: 0 none … 1 covering … 2 gone
  rain = 1
  drips: { x: number; y: number; t: number }[] = []
  line = 567 - 80 // the pillar's shadow crossing the floor (world x at the sole's row)
  reduce = false  // fewer drops on slow devices

  constructor(public canvas: HTMLCanvasElement, public art: Art) {
    this.c = canvas.getContext('2d', { alpha: false })!
  }

  resize() {
    const cw = innerWidth, ch = innerHeight
    let dpr = Math.min(devicePixelRatio || 1, 2)
    if (cw * ch * dpr * dpr > 3.2e6) dpr = Math.sqrt(3.2e6 / (cw * ch))
    this.W = Math.round(cw * dpr); this.H = Math.round(ch * dpr)
    this.canvas.width = this.W; this.canvas.height = this.H
    this.canvas.style.width = cw + 'px'; this.canvas.style.height = ch + 'px'
    this.reduce = cw * ch < 500000 && (navigator.hardwareConcurrency ?? 8) <= 4
  }
  get scale() { return (this.H / BG_H) * this.cam.zoom }
  // the world's width that fits the screen at zoom 1
  get viewW() { return (this.W / this.H) * BG_H }
  toScreen(x: number, y: number) {
    const s = this.scale, dpr = this.W / innerWidth
    return { x: ((x - this.cam.x) * s + this.W / 2) / dpr, y: ((y - this.cam.y) * s + this.H / 2) / dpr }
  }

  add(id: string, idle: string, walk: string, x: number, o: Partial<Body> = {}) {
    const b: Body = {
      id, pose: idle, prev: null, fadeK: 1, x, y: FLOOR, face: 1, alpha: 1, hidden: false,
      speed: 300, tx: null, ty: null, moving: false, walkPose: walk, idlePose: idle,
      step: 'shoe', stepVol: 0.6, dist: 0, stride: 184, bob: 3, ...o,
    }
    this.bodies.push(b)
    return b
  }
  b(id: string) { return this.bodies.find((b) => b.id === id)! }
  setPose(b: Body, p: string) { if (b.pose !== p) { b.prev = b.pose; b.pose = p; b.fadeK = 0 } }

  // ---- one frame ----------------------------------------------------------
  update(dt: number) {
    this.t += dt
    for (const b of this.bodies) {
      if (b.tx !== null || b.ty !== null) {
        const tx = b.tx ?? b.x, ty = b.ty ?? b.y
        const dx = tx - b.x, dy = ty - b.y, d = Math.hypot(dx, dy), s = b.speed * dt
        if (d <= s) { b.x = tx; b.y = ty; b.tx = b.ty = null; this.moved(b, d) }
        else { b.x += (dx / d) * s; b.y += (dy / d) * s; this.moved(b, s) }
      } else if (!b.manual && b.moving) this.moved(b, 0)
      b.fadeK = Math.min(1, b.fadeK + dt / 0.14)
    }
    for (const d of this.drips) d.t += dt
    const k = 1 - Math.exp(-this.camRate * dt)
    this.cam.x += (this.camT.x - this.cam.x) * k
    this.cam.y += (this.camT.y - this.cam.y) * k
    this.cam.zoom += (this.camT.zoom - this.cam.zoom) * k
    this.clampCam(this.cam)
  }
  // never past the painting's top or bottom
  clampCam(c: Cam) {
    const vh = BG_H / c.zoom
    c.y = Math.max(vh / 2, Math.min(BG_H - vh / 2, c.y))
  }
  // called with the distance a body moved this frame (0 = it stood)
  moved(b: Body, d: number) {
    const was = b.moving
    b.moving = d > 0.01
    if (b.moving !== was || (b.moving && b.pose !== b.walkPose) || (!b.moving && b.pose !== b.idlePose)) this.setPose(b, b.moving ? b.walkPose : b.idlePose)
    if (!b.moving) return
    const before = Math.floor(b.dist / b.stride)
    b.dist += d
    if (Math.floor(b.dist / b.stride) !== before && b.step) A.step(b.step, this.pan(b.x), b.stepVol * (this.onScreen(b.x) ? 1 : 0.4))
  }
  stand(b: Body) { if (b.tx === null && b.ty === null && b.moving) this.moved(b, 0) }
  snap() { Object.assign(this.cam, this.camT); this.clampCam(this.cam) }
  pan(x: number) { const vw = this.viewW / this.cam.zoom; return Math.max(-1, Math.min(1, ((x - this.cam.x) / (vw / 2)) * 0.8)) }
  onScreen(x: number) { const vw = this.viewW / this.cam.zoom; return Math.abs(x - this.cam.x) < vw / 2 + 60 }

  // ---- drawing ----------------------------------------------------------------
  draw() {
    const c = this.c, s = this.scale
    c.setTransform(1, 0, 0, 1, 0, 0)
    c.fillStyle = '#000'
    c.fillRect(0, 0, this.W, this.H)
    c.imageSmoothingEnabled = true
    c.imageSmoothingQuality = 'high'
    c.setTransform(s, 0, 0, s, this.W / 2 - this.cam.x * s, this.H / 2 - this.cam.y * s)
    const vw = this.W / s, vh = this.H / s
    const x0 = this.cam.x - vw / 2, x1 = this.cam.x + vw / 2
    const y0 = this.cam.y - vh / 2, y1 = this.cam.y + vh / 2
    this.background(x0, x1)
    this.lineShadow()
    this.rainDraw(x0, x1)
    const list = this.bodies.filter((b) => !b.hidden && b.alpha > 0.01).sort((a, b) => a.y - b.y)
    for (const b of list) this.reflect(b)
    for (const d of this.drips) this.dripDraw(d, true)
    for (const b of list) this.shadow(b)
    for (const b of list) this.figure(b)
    for (const d of this.drips) this.dripDraw(d, false)
    // the frame: a cool, wet air and a soft vignette over everything
    c.setTransform(1, 0, 0, 1, 0, 0)
    const vg = c.createRadialGradient(this.W / 2, this.H * 0.55, this.H * 0.45, this.W / 2, this.H * 0.55, this.H * 1.15)
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(4,8,16,0.38)')
    c.fillStyle = vg; c.fillRect(0, 0, this.W, this.H)
    if (this.wipe > 0 && this.wipe < 2) this.wipeDraw()
    if (this.fade > 0.002) { c.fillStyle = `rgba(0,0,0,${Math.min(1, this.fade)})`; c.fillRect(0, 0, this.W, this.H) }
    void y0; void y1
  }

  // the painting, repeated between pillar centres
  private background(x0: number, x1: number) {
    const c = this.c, bg = this.art.bg
    const k0 = Math.floor(x0 / PERIOD), k1 = Math.floor(x1 / PERIOD)
    for (let k = k0; k <= k1; k++) {
      // one extra pixel of overlap so no hairline shows at the seam
      c.drawImage(bg, SRC0, 0, PERIOD + 1, BG_H, k * PERIOD, 0, PERIOD + 1, BG_H)
    }
    // the corridor's start is the painting's own left edge (the reference frame)
    if (x0 < 0) c.drawImage(bg, 0, 0, SRC0 + 1, BG_H, -SRC0, 0, SRC0 + 1, BG_H)
  }

  // the one line across the floor: the shadow of the pillar on the boards
  private lineShadow() {
    const c = this.c
    const x = this.line + 80 // the pillar's foot
    c.save()
    const g = c.createLinearGradient(0, 760, 0, BG_H)
    g.addColorStop(0, 'rgba(10,8,14,0.42)'); g.addColorStop(1, 'rgba(10,8,14,0.22)')
    c.fillStyle = g
    c.beginPath()
    c.moveTo(x - 44, 758); c.lineTo(x + 44, 758)
    c.lineTo(x - 70, BG_H); c.lineTo(x - 190, BG_H)
    c.closePath(); c.fill()
    c.restore()
  }

  // rain beyond the eaves: falling streaks, not over the pillars
  private rainDraw(x0: number, x1: number) {
    if (this.rain <= 0) return
    const c = this.c
    c.save()
    c.strokeStyle = `rgba(214,226,240,${0.28 * this.rain})`
    c.lineWidth = 1.1
    c.beginPath()
    const n = this.reduce ? 70 : 160
    const span = x1 - x0
    for (let i = 0; i < n; i++) {
      const sx = x0 + ((i * 97.13) % 1) * 0 + (((i * 0.618034) % 1) * span)
      if (this.behindPillar(sx)) continue
      const sp = 1300 + (i % 7) * 90
      const y = ((this.t * sp + i * 211) % 700) + EAVE - 20
      const len = 22 + (i % 5) * 7
      if (y > 752) continue
      c.moveTo(sx, y); c.lineTo(sx - 2, y + len)
    }
    c.stroke()
    // the eave's own drops, in a row along its edge
    c.fillStyle = `rgba(220,232,244,${0.55 * this.rain})`
    for (let x = Math.floor(x0 / 61) * 61; x < x1; x += 61) {
      if (this.behindPillar(x)) continue
      const ph = ((x * 0.37) % 1.7)
      const t = (this.t + ph) % 1.7
      if (t < 1.2) { const y = EAVE + 4 + t * 4; c.beginPath(); c.ellipse(x, y, 1.6, 2.4 + t * 1.2, 0, 0, 7); c.fill() }
      else { const k = (t - 1.2) / 0.5; const y = EAVE + 8 + k * k * 620; if (y < 752) c.fillRect(x - 0.7, y, 1.4, 12) }
    }
    c.restore()
  }
  behindPillar(x: number) {
    const m = ((x % PERIOD) + PERIOD) % PERIOD
    return m < 55 || m > PERIOD - 55 || Math.abs(m - PILLARS_IN[1]) < 50
  }

  private spr(name: string): Sprite { return this.art.sprites[name] }
  private depthScale(y: number) { return 1 + (y - FLOOR) * 0.0011 }

  private figure(b: Body) {
    const bob = b.moving ? Math.abs(Math.sin((b.dist / b.stride) * Math.PI)) * -b.bob : 0
    if (b.prev && b.fadeK < 1) this.sprite(b, b.prev, (1 - b.fadeK) * b.alpha, bob)
    this.sprite(b, b.pose, (b.prev && b.fadeK < 1 ? b.fadeK : 1) * b.alpha, bob)
  }
  private sprite(b: Body, name: string, alpha: number, bob: number) {
    const sp = this.spr(name), c = this.c, k = this.depthScale(b.y)
    c.save()
    c.globalAlpha = alpha
    c.translate(b.x, b.y + bob)
    c.scale(k * b.face, k)
    c.drawImage(sp.img, -sp.cx, -sp.sole)
    c.restore()
  }
  private reflect(b: Body) {
    const sp = this.spr(b.pose), c = this.c, k = this.depthScale(b.y)
    c.save()
    c.globalAlpha = b.alpha
    c.translate(b.x, b.y + 2)
    c.scale(k * b.face, k)
    c.drawImage(sp.refl, -sp.cx, 0)
    c.restore()
  }
  private shadow(b: Body) {
    const sp = this.spr(b.pose), c = this.c, k = this.depthScale(b.y)
    const w = (sp.right - sp.left) * 0.42 * k
    const g = c.createRadialGradient(b.x, b.y + 2, 0, b.x, b.y + 2, w)
    g.addColorStop(0, `rgba(6,4,8,${0.42 * b.alpha})`); g.addColorStop(1, 'rgba(6,4,8,0)')
    c.save()
    c.fillStyle = g
    c.translate(b.x, b.y + 2); c.scale(1, 0.12); c.translate(-b.x, -(b.y + 2))
    c.beginPath(); c.arc(b.x, b.y + 2, w, 0, 7); c.fill()
    c.restore()
  }

  // one drop from the outer eave to the floor, its ring, the wet mark left
  private dripDraw(d: { x: number; y: number; t: number }, floor: boolean) {
    const c = this.c, fall = 0.55
    if (d.t < 0) return
    if (d.t < fall) {
      if (floor) return
      const k = d.t / fall, y = EAVE + (d.y - EAVE) * k * k
      c.fillStyle = 'rgba(226,238,250,0.95)'
      c.beginPath(); c.ellipse(d.x, y, 2.4, 5 + 6 * k, 0, 0, 7); c.fill()
      c.strokeStyle = 'rgba(226,238,250,0.35)'; c.lineWidth = 1.2
      c.beginPath(); c.moveTo(d.x, y - 6); c.lineTo(d.x, y - 26 * k); c.stroke()
      return
    }
    if (!floor) return
    const k = Math.min(1, (d.t - fall) / 1.1)
    c.fillStyle = 'rgba(12,16,26,0.32)'
    c.beginPath(); c.ellipse(d.x, d.y, 16, 3.6, 0, 0, 7); c.fill()
    c.strokeStyle = `rgba(226,238,250,${0.75 * (1 - k)})`; c.lineWidth = 1.6
    c.beginPath(); c.ellipse(d.x, d.y, 6 + 46 * k, 1.6 + 8 * k, 0, 0, 7); c.stroke()
    if (k < 0.3) {
      c.fillStyle = 'rgba(226,238,250,0.85)'
      for (const s of [-1, 1]) { c.beginPath(); c.arc(d.x + s * 14 * k * 3, d.y - 22 * Math.sin(k * 10.4), 1.6, 0, 7); c.fill() }
    }
  }

  // a near pillar passing the lens: dark, a little of the painting's red at its edges
  private wipeDraw() {
    const c = this.c, W = this.W, H = this.H
    const k = this.wipe
    const w = W * 1.5
    const x = k <= 1 ? W - k * (W + w * 0.5) + w * 0.0 : -w * 0.5 - (k - 1) * (W + w * 0.2)
    const cx = k <= 1 ? W * (1 - k) - w * 0.5 + w * 0.5 * (1 - k) : x
    const L = k <= 1 ? W * (1 - k) * 1.05 - w * 0.2 : -(k - 1) * W * 1.3 - w * 0.2
    const g = c.createLinearGradient(L, 0, L + w, 0)
    g.addColorStop(0, 'rgba(8,4,4,0)')
    g.addColorStop(0.12, '#1a0a08')
    g.addColorStop(0.3, '#2a0f0b')
    g.addColorStop(0.5, '#120706')
    g.addColorStop(0.85, '#0a0404')
    g.addColorStop(1, 'rgba(8,4,4,0)')
    c.fillStyle = g
    c.fillRect(L, 0, w, H)
    void cx
  }
}

import type { Art } from './art'
import type { Ent } from './sim'
export type Actor = Pick<Ent, 'id' | 'x' | 'y' | 'face' | 'st' | 't' | 'flash'> & {
  role: Ent['role'] | 'king' | 'prince'
  stride?: number
}
const ink = '#10121f',
  round = Math.round
const fabric = {
  hojo: ['#1c1929', '#393046', '#666482', '#aaa0ae'],
  king: ['#842535', '#d04c38', '#51152c', '#ffcd75'],
  prince: ['#478282', '#98c3ab', '#234659', '#ffe4a0'],
  blocker: ['#433245', '#985248', '#252138', '#d29363'],
  troop: ['#31394a', '#646279', '#1e2236', '#a89076'],
  commander: ['#922e27', '#f78843', '#401d31', '#ffda80'],
  stranger: ['#16354a', '#336d75', '#0e1c32', '#84f8e5'],
}
// A low resolution stage with integer-aligned painted scan lines. A stride
// has front contact, compression, passing and lift for each leg.
const feet = [9, 5, 0, -5, -9, -5, 0, 5],
  lift = [0, 0, 0, 0, 1, 5, 6, 3]
export class Stage {
  g: CanvasRenderingContext2D
  w = 0
  h = 0
  unit = 0.5
  floor = 0
  cam = 0
  night = false
  private bg = document.createElement('canvas')
  constructor(
    public cv: HTMLCanvasElement,
    art: Art,
  ) {
    this.g = cv.getContext('2d')!
    const b = this.bg
    b.width = 512
    b.height = 288
    const ctx = b.getContext('2d')!
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(art.bg, 0, 0, 512, 288)
    const im = ctx.getImageData(0, 0, 512, 288)
    for (let i = 0; i < im.data.length; i += 4) {
      for (let j = 0; j < 3; j++) im.data[i + j] = Math.floor(im.data[i + j] / 20) * 20 + [6, 8, 14][j]
    }
    ctx.putImageData(im, 0, 0)
    this.resize()
  }
  resize() {
    const ratio = innerWidth / innerHeight
    this.w = this.cv.width = Math.max(284, round(252 * ratio))
    this.h = this.cv.height = round(this.w / ratio)
    this.unit = Math.min(0.54, this.w / 675)
    this.floor = round(this.h * (ratio < 1 ? 0.55 : 0.66))
    this.g.imageSmoothingEnabled = false
  }
  sx(x: number) {
    return round(this.w / 2 + (x - this.cam) * this.unit)
  }
  sy(y: number) {
    return round(this.floor + (y - 100) * 0.42)
  }
  rect(x, y, w, h, c) {
    this.g.fillStyle = c
    this.g.fillRect(round(x), round(y), round(w), round(h))
  }
  background(time: number, cam: number, night: boolean) {
    this.cam = cam
    this.night = night
    const { w, h, g, floor } = this
    this.rect(0, 0, w, h, '#101f32')
    const edge = floor - 43,
      bh = round((Math.max(edge + 4, 180) * 288) / 230),
      bw = round((bh * 16) / 9)
    const off = round(w / 2 - bw * 0.51 - (cam - 880) * 0.17)
    for (let k = Math.floor(-off / bw); k * bw + off < w; k++) {
      g.save()
      g.translate(off + k * bw + (k % 2 ? bw : 0), edge - round((bh * 230) / 288))
      g.scale(k % 2 ? -1 : 1, 1)
      g.drawImage(this.bg, 0, 0, bw, bh)
      g.restore()
    }
    this.rect(0, edge, w, h - edge, '#293048')
    for (let i = 0; i < 12; i++) {
      const y = edge + i * 12
      this.rect(0, y, w, 1, '#101927')
      this.rect(0, y + 1, w, 1, '#565166')
      for (let x = -round(cam * this.unit + i * 69) % 133; x < w; x += 133) this.rect(x, y, 1, 12, ink)
    }
    // Reflected windows and ripples in lacquered floor
    for (let i = 1; i < 640; i++) {
      const x = (((i * 107) % 997) / 997) * w,
        y = (i * 71) % 112
      const warm = Math.sin(((x - off) / bw) * 32) > 0.42
      this.rect(x, edge + y, 3 + (i % 16), 1, warm ? '#ffad633e' : '#8fa9d52b')
    }
    const wash = g.createLinearGradient(0, edge, 0, edge + 110)
    wash.addColorStop(0, '#e9975c38')
    wash.addColorStop(0.6, '#39253918')
    wash.addColorStop(1, '#091123ae')
    g.fillStyle = wash
    g.fillRect(0, edge, w, h - edge)
    this.rect(0, 0, w, h, night ? '#12143789' : '#11213e28')
    for (let i = 0; i < 160; i++) {
      const y = (time * (55 + (i % 30)) + i * 103) % edge
      this.rect((i * 97 + (edge - y) * 0.08) % w, y, 1, 2 + (i % 5), '#e8faff60')
    }
    for (let i = 0; i < 22; i++) {
      const x = (i * 113 + Math.sin(time + i) * 10) % w,
        y = edge - ((time * 10 + i * 67) % edge)
      this.rect(x, y, 1 + (i % 2), 1, night ? '#ff9757' : '#ffefa7')
    }
  }
  // The audience chamber closes around the prisoner. The same doorway
  // opens onto the lit corridor when the prince is brought into view.
  door(scene: number, opened: boolean) {
    const edge = this.floor - 43
    const bx = this.sx(scene === 5 ? 1038 : 998)
    if (scene === 5) {
      const right = opened ? bx : this.w
      this.rect(0, 0, right, edge, '#19202c')
      for (let x = 0; x < right - 32; x += 34) {
        this.rect(x, edge - 118, 31, 108, '#614033')
        this.rect(x + 2, edge - 116, 27, 104, '#d49664')
        for (let i = 0; i < 5; i++) this.rect(x + 4 + i * 6, edge - 116, 1, 104, '#6c4538')
        for (let i = 0; i < 8; i++) this.rect(x, edge - 112 + i * 13, 31, 2, '#653530')
      }
      this.rect(0, edge - 24, right, 24, '#261e26')
      this.rect(0, edge - 4, right, 3, '#8c5945')
    }
    if (scene === 6 || scene === 5) {
      this.rect(bx - 6, 0, 14, edge + 3, '#211b28')
      this.rect(bx - 3, 0, 9, edge, '#612823')
      this.rect(bx + 5, 0, 2, edge, '#ffae60')
      this.rect(bx - 9, edge - 7, 20, 10, '#272333')
      this.rect(bx, edge + 4, 2, 88, '#ffcc7866')
    }
  }
  actor(e: Actor, time: number, focus = false) {
    const { g } = this,
      x = this.sx(e.x),
      y = this.sy(e.y)
    const [coat, light, pants, trim] = fabric[e.role]
    const hero = e.role === 'hojo',
      king = e.role === 'king',
      royal = king || e.role === 'prince'
    const fallen = ['flung', 'down', 'dead'].includes(e.st)
    const walk = e.stride !== undefined,
      frame = Math.floor(e.stride ?? 0) % 8
    const hit = e.st === 'strike' || e.st === 'atk' || e.st === 'push'
    const anticipate = e.st === 'windup',
      guard = e.st === 'parry' || e.st === 'choose'
    const low = e.st === 'hurt' || e.st === 'back' || e.st === 'reel'
    const lean = hit ? 6 : low ? -4 : anticipate ? -2 : walk ? 1 : 0
    const dy = low
      ? 6
      : anticipate
        ? 4
        : walk
          ? [0, 1, 0, -1][frame % 4]
          : Math.sin(time * 3 + e.id) > 0
            ? 0
            : 1
    g.save()
    g.translate(x, y)
    g.scale(e.face, 1)
    const box = (a, b, c, d, color) => this.rect(a, b, c, d, color)
    box(-12, -1, 25, 3, '#070c19aa')
    box(-8, 2, 18, 1, '#13102388')
    if (hero || focus) {
      box(-10, 1, 21, 1, hero ? '#89fff1' : '#ffa67a')
      box(-15, 0, 4, 1, hero ? '#89fff1' : '#ffa67a')
    }
    if (fallen) {
      g.translate(-18, -5)
      g.rotate(Math.PI / 2)
    }
    if (e.role === 'prince') g.scale(0.89, 0.89)
    if (e.role === 'troop') g.globalAlpha = 0.76
    const skin = e.flash > 0 ? '#fffada' : '#e9b49b'
    // Draw between two joints with a taper, using only whole pixels
    const span = (a, b, c, d, r, s, col) => {
      const n = Math.max(1, Math.ceil(Math.max(Math.abs(c - a), Math.abs(d - b))))
      for (let i = 0; i <= n; i++) {
        const t = i / n,
          k = round(r + (s - r) * t)
        box(a + (c - a) * t - k, b + (d - b) * t - k, k * 2 + 1, 2 * k + 1, col)
      }
    }
    for (const side of [1, 0]) {
      const f = (frame + side * 4) % 8,
        step = walk ? feet[f] : (side ? 1 : -1) * (hit ? 10 : guard ? 7 : 4)
      const up = walk ? lift[f] : 0,
        knee = step * 0.55 + up + dy * 0.5,
        foot = -3 - up
      for (const border of [1, 0]) {
        const c = border ? ink : side ? (hero ? '#414058' : pants) : pants
        span(side ? 2 : -2, -20 + dy, knee, -12 - up * 0.6 + dy * 0.5, 3 + border, 3 + border, c)
        span(knee, -12 - up * 0.6 + dy * 0.5, step, foot - 2, 3 + border, (hero ? 3 : 2) + border, c)
      }
      box(step - 3, foot, 8, 3, ink)
      box(step + 1, foot, 3, 1, '#9f8478')
      if (!side && hero) span(knee + 2, -13 - up * 0.6, step + 2, foot - 2, 0, 0, '#9993ad')
    }
    const Y = -31 + dy
    const arm = (front: boolean) => {
      const s = front ? 1 : -1
      const hand = hit
        ? front
          ? 28
          : 3
        : guard
          ? front
            ? 12
            : 8
          : anticipate
            ? front
              ? -8
              : 12
            : walk
              ? s * feet[frame] * 0.85
              : s * 4
      const hy = hit
        ? front
          ? -1
          : 6
        : guard
          ? -4
          : anticipate
            ? 3
            : walk
              ? 14 - Math.abs(hand) * 0.42
              : 14
      const elbow = hand * 0.52 - 3 + (front ? 0 : 3)
      for (const b of [1, 0]) {
        span(lean + elbow, Y + 7, lean + hand, Y + hy, 2 + b, 1 + b, b ? ink : royal ? coat : skin)
        span(lean - 2, Y + 1, lean + elbow, Y + 7, 3 + b, 3 + b, b ? ink : front ? coat : pants)
      }
      box(lean + hand - 1, Y + hy - 1, 3, 3, skin)
      if (!hero) box(lean + elbow - 3, Y + 9, 6, 1, trim)
    }
    arm(false)
    const n = royal ? 26 : e.role === 'stranger' ? 21 : 14
    for (let j = 0; j < n; j++) {
      const half = round(5 + (j > 9 ? (j - 9) * 0.26 : 0)),
        mid = lean * (1 - j / n)
      box(mid - half - 1, Y + j, half * 2 + 3, 1, ink)
      box(mid - half, Y + j, 2 * half + 1, 1, e.flash > 0.06 ? '#fff0d9' : coat)
      box(mid + half - 1, Y + j, 2, 1, light)
      if (royal && j > 9) box(mid - 3, Y + j, 2, 1, pants)
    }
    box(lean - 2, Y - 4, 5, 5, skin)
    for (let j = 0; j < 5; j++) box(lean + j / 2, Y + j, 5 - j, 1, hero ? skin : trim)
    if (!hero) {
      box(-6, Y + 9, 12, 2, ink)
      box(2, Y + 9, 3, 2, trim)
    }
    arm(true)
    g.translate(lean, Y)
    box(-5, -11, 11, 10, ink)
    box(-4, -13, 9, 3, ink)
    box(-6, -9, 3, 6, ink)
    box(0, -8, 6, 6, skin)
    box(1, -2, 4, 1, skin)
    box(-2, -5, 2, 2, '#ac726d')
    box(3, -5, 3, 1, ink)
    box(4, -5, 1, 1, hero ? '#fa5932' : ink)
    box(-3, -12, 6, 1, '#43405a')
    box(4, -11, 2, 3, '#e49458')
    if (hero || e.role === 'stranger') {
      for (let i = 0; i < 6; i++) box(i, -10, 1, [7, 5, 6, 4, 4, 6][i], ink)
      box(-5, -10, 1, 4, hero ? '#b05c39' : trim)
      box(-3, -12, 4, 1, hero ? '#765462' : trim)
      if (hero) box(2, -12, 2, 1, '#f9a05b')
      box(-4, -9, 3, 5, '#201b2b')
      box(-1, -9, 1, 3, '#36293b')
      box(1, -9, 1, 2, '#382338')
      box(3, -5, 1, 1, hero ? '#ff7546' : trim)
    } else if (king) {
      box(-4, -17, 7, 5, ink)
      box(-5, -13, 10, 1, trim)
      box(2, -2, 3, 4, '#291931')
    } else if (royal) {
      box(-5, -16, 5, 4, ink)
      box(-5, -13, 5, 1, trim)
      box(-5, -5, 2, 9, ink)
    } else {
      box(-6, -10, 13, 3, pants)
      box(-5, -8, 12, 1, light)
      box(0, -4, 6, 4, ink)
      if (e.role === 'commander') box(-7, -13, 9, 2, trim)
    }
    g.restore()
  }
}

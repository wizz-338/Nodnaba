import type { Art } from './art'
import type { Ent } from './sim'
export type Actor = Pick<Ent, 'id' | 'x' | 'y' | 'face' | 'st' | 't' | 'flash'> & {
  role: Ent['role'] | 'king' | 'prince'
  stride?: number
}
const ink = '#10121f',
  round = Math.round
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
    private art: Art,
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
    this.w = this.cv.width = Math.max(398, round(352 * ratio))
    this.h = this.cv.height = round(this.w / ratio)
    this.unit = Math.min(0.83, this.w / 654)
    this.floor = round(this.h * (ratio < 1 ? 0.56 : 0.68))
    this.g.imageSmoothingEnabled = false
  }
  sx(x: number) {
    return round(this.w / 2 + (x - this.cam) * this.unit)
  }
  sy(y: number) {
    return round(this.floor + (y - 100) * 0.48)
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
    // Continue the reflection beneath the playable strip.
    for (let x = -round(cam * 0.17) % 512; x < w; x += 512) {
      g.drawImage(this.bg, 0, 230, 512, 49, x, edge, 512, 142)
    }
    const wash = g.createLinearGradient(0, edge, 0, edge + 153)
    wash.addColorStop(0, '#21183725')
    wash.addColorStop(0.52, '#291d3255')
    wash.addColorStop(1, '#091322')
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
  actor(e: Actor, time: number, focus = false, combat = false, kick = false) {
    const g = this.g,
      x = this.sx(e.x),
      y = this.sy(e.y)
    const f = Math.floor(e.stride ?? 0) % 8
    const walk = e.stride !== undefined
    const hero = e.role === 'hojo',
      king = e.role === 'king',
      prince = e.role === 'prince'
    const fallen = ['flung', 'down', 'dead'].includes(e.st)
    const atk = ['strike', 'push', 'atk'].includes(e.st)
    let idx = 12
    if (hero) {
      idx = walk ? [1, 1, 2, 2, 3, 3, 2, 2][f] : combat ? 4 : 0
      if (atk) idx = e.t < 0.055 || e.t > 0.24 ? 4 : kick || e.st === 'push' ? 6 : 5
      if (e.st === 'hurt' || fallen) idx = 7
      if (e.st === 'parry' || e.st === 'choose') idx = 4
    } else if (king) idx = e.st === 'dead' || e.st === 'hurt' || e.st === 'down' ? 9 : 8
    else if (prince) idx = walk && f % 4 < 3 ? 11 : 10
    else if (e.role === 'stranger') idx = 15
    else if (e.role === 'commander') idx = 14
    else if (atk || e.st === 'windup' || (walk && f % 4 < 2)) idx = 13
    const height = hero ? 98 : king ? 104 : prince ? 88 : e.role === 'troop' ? 85 : 100
    const size = round(height * (this.w < 500 ? 0.89 : 0.86))
    const anchor = [56, 56, 54, 54, 50, 51, 40, 55, 55, 55, 55, 55, 53, 54, 55, 53][idx]
    const shift = walk ? [0, 1, 0, -2, 0, 1, 0, -2][f] : Math.sin(time * 3 + e.id) > 0.25 ? 1 : 0
    const dx = round((-anchor * size) / 112),
      dy = -size + 2 + shift
    g.save()
    g.translate(x, y)
    g.scale(prince && idx === 10 ? -e.face : e.face, 1)
    g.fillStyle = '#0c0d1dd6'
    g.beginPath()
    g.ellipse(0, 0, hero || focus ? 32 : 24, 4, 0, 0, Math.PI * 2)
    g.fill()
    const im = this.art.actors[idx]
    if (!fallen) {
      g.save()
      g.scale(1, -0.36)
      g.globalAlpha = 0.23
      g.drawImage(im, dx, dy, size, size)
      g.restore()
    }
    if (e.role === 'troop') g.globalAlpha = 0.68
    if (fallen && !king) {
      g.translate(-32, -18)
      g.rotate(1.46)
    }
    if (king && e.st === 'dead') {
      g.translate(-9, -5)
      g.rotate(-0.57)
    }
    if (e.st === 'windup') {
      g.translate(-6, 0)
      g.rotate(-0.13)
    }
    if (atk) g.translate(round(Math.sin(Math.min(1, e.t / 0.29) * Math.PI) * 10), 0)
    if (e.st === 'reel' || e.st === 'skid') g.rotate(-0.28)
    if (e.st === 'choose' || (hero && atk)) {
      g.save()
      g.globalAlpha = 0.36
      g.globalCompositeOperation = 'lighter'
      g.drawImage(im, dx - 11, dy, size, size)
      g.restore()
    }
    g.drawImage(im, dx, dy, size, size)
    if (e.flash > 0.02) {
      g.globalAlpha = 0.8
      g.globalCompositeOperation = 'lighter'
      g.drawImage(im, dx, dy, size, size)
    }
    g.restore()
  }
}

import { sin, cos, PI, abs, seeded, limit } from '../core/util.js'
import { panel, px, text } from '../ui/Draw.js'
import * as Snd from '../core/Audio.js'

// the needle of the scale: stop it in the mint band. The published game's
// moving bar, on a dial; heavier parcels swing it slower, over a narrower band.
export class Scale {
  constructor(box) {
    const r = seeded(box.id * 131 + 7); this.box = box; this.t = 0; this.over = null; this.hold = 0
    this.mid = (r() - 0.5) * 1.1; this.wide = box.size === 'L' ? 0.25 : box.size === 'M' ? 0.29 : 0.33; this.fast = box.size === 'L' ? 2.3 : box.size === 'M' ? 2.7 : 3.1
    this.a = -1.15; this.side = 0
  }
  get size() { return [380, 236] }
  update(dt) {
    if (this.over) { this.hold += dt; this.a += Math.sin(this.hold * 50) * 0.012 * Math.exp(-this.hold * 9); return this.hold > 0.85 ? this.over : null }
    this.t += dt; this.a = -1.15 * cos(this.t * this.fast)
    const s = this.a > this.mid ? 1 : -1; if (s !== this.side) { if (this.side) Snd.sfx.tick(0.8); this.side = s }
    return null
  }
  key(code) { if (['KeyE', 'Space', 'Enter'].includes(code)) { this.stop(); return true } return false }
  press() { this.stop() }
  stop() { if (this.over || this.t < 0.25) return; const d = abs(this.a - this.mid); this.over = d < this.wide * 0.36 ? 'exact' : d < this.wide ? 'good' : 'miss'; Snd.sfx[this.over]() }
  draw(g, x, y, touch) {
    const [w, h] = this.size; panel(g, x, y, w, h)
    text(g, `${this.box.sku}  ·  ${this.box.weight.toFixed(1)}kg`, x + w / 2, y + 26, 17, '#ffe3b8')
    const cx = x + w / 2, cy = y + 178, R = 124, at = (a, r) => [cx + sin(a) * r, cy - cos(a) * r]
    const arc = (a0, a1, r, d, col) => { g.strokeStyle = col; g.lineWidth = d; g.beginPath(); g.arc(cx, cy, r, a0 - PI / 2, a1 - PI / 2); g.stroke() }
    arc(-1.27, 1.27, R, 30, '#0b1728'); arc(-1.23, 1.23, R, 22, '#7d3b5a')
    arc(this.mid - this.wide, this.mid + this.wide, R, 22, '#3aa59c'); arc(this.mid - this.wide * 0.36, this.mid + this.wide * 0.36, R, 22, '#a6f5dd')
    for (let i = -10; i <= 10; i++) { const a = i * 0.115, [u, v] = at(a, R - 17), [p, q] = at(a, R - (i % 5 ? 23 : 28)); g.strokeStyle = '#ffe3b8'; g.lineWidth = 2; g.beginPath(); g.moveTo(u, v); g.lineTo(p, q); g.stroke() }
    const a = limit(this.a, -1.2, 1.2), [u, v] = at(a, R + 8), n = [cos(a) * 4, sin(a) * 4]
    g.fillStyle = '#0b1728'; g.beginPath(); g.moveTo(cx - n[0] * 1.9, cy - n[1] * 1.9); g.lineTo(u, v); g.lineTo(cx + n[0] * 1.9, cy + n[1] * 1.9); g.fill()
    g.fillStyle = '#fff6de'; g.beginPath(); g.moveTo(cx - n[0], cy - n[1]); g.lineTo(...at(a, R + 3)); g.lineTo(cx + n[0], cy + n[1]); g.fill()
    px(g, cx - 11, cy - 11, 22, 22, '#0b1728'); px(g, cx - 8, cy - 8, 16, 16, '#f08088'); px(g, cx - 8, cy - 8, 16, 3, '#ffb7a6')
    const say = { exact: ['정확해  +20', '#a6f5dd'], good: ['적정 범위  +10', '#6fd3c4'], miss: ['오차 있음  +0', '#ffb39c'] }[this.over]
    text(g, say ? say[0] : touch ? '민트색에서 터치' : '민트색에서  E  또는 클릭', cx, y + h - 22, say ? 18 : 15, say ? say[1] : '#c9d6d8')
  }
}

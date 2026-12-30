import { seeded, floor } from '../core/util.js'
import { panel, px, text, glyph } from '../ui/Draw.js'
import * as Snd from '../core/Audio.js'

// the parcel's label against the order slips: which slip is this parcel's?
export class Label {
  constructor(box) {
    const r = seeded(box.id * 577 + 3), row = () => Array.from({ length: 4 }, () => floor(r() * 6)); this.box = box; this.t = 0; this.over = null; this.hold = 0; this.picked = -1
    this.label = row(); this.right = floor(r() * 3)
    this.slips = [0, 1, 2].map((i) => { if (i === this.right) return this.label; const s = [...this.label], k = floor(r() * 4); s[k] = (s[k] + 1 + i) % 6; if (i === 2 || r() < 0.4) { const j = (k + 1) % 4; s[j] = (s[j] + 2) % 6 } return s })
  }
  get size() { return [440, 262] }
  update(dt) { this.t += dt; if (this.over) { this.hold += dt; return this.hold > 0.85 ? this.over : null } return null }
  key(code) { const i = ['Digit1', 'Digit2', 'Digit3'].indexOf(code); if (i >= 0) { this.pick(i); return true } return ['KeyE', 'Space', 'Enter'].includes(code) }
  rect(i, x, y) { return [x + 20 + i * 136, y + 118, 128, 92] }
  press(u, v, x, y) { for (let i = 0; i < 3; i++) { const [a, b, w, h] = this.rect(i, x, y); if (u > a - 4 && u < a + w + 4 && v > b - 6 && v < b + h + 6) this.pick(i) } }
  pick(i) { if (this.over || this.t < 0.25) return; this.picked = i; this.over = i === this.right ? 'exact' : 'miss'; Snd.sfx[this.over]() }
  draw(g, x, y, touch) {
    const [w, h] = this.size; panel(g, x, y, w, h)
    text(g, `${this.box.sku}  ·  라벨 대조`, x + w / 2, y + 26, 17, '#ffe3b8')
    px(g, x + w / 2 - 84, y + 46, 168, 52, '#0b1728'); px(g, x + w / 2 - 80, y + 50, 160, 44, this.box.cat === 'A' ? '#ec787e' : '#51b4c1'); px(g, x + w / 2 - 70, y + 55, 140, 34, '#fff3d9')
    this.label.forEach((s, i) => glyph(g, s, x + w / 2 - 51 + i * 34, y + 72, 3, '#5b2f49'))
    this.slips.forEach((s, i) => {
      const [a, b, u, v] = this.rect(i, x, y), mine = this.picked === i, show = this.over && i === this.right
      px(g, a, b, u, v, '#0b1728'); px(g, a + 3, b + 3, u - 6, v - 6, show ? '#bff3df' : mine ? '#f3a79a' : '#e9d7bd'); px(g, a + 3, b + 3, u - 6, 20, show ? '#3aa59c' : mine ? '#a74d70' : '#a88a86')
      text(g, touch ? '주문서' : `${i + 1}`, a + u / 2, b + 14, 13, '#fff6de')
      s.forEach((q, j) => glyph(g, q, a + 21 + j * 29, b + 56, 3, '#4d2b45'))
    })
    const say = { exact: ['일치  +20', '#a6f5dd'], miss: ['다른 주문서  +0', '#ffb39c'] }[this.over]
    text(g, say ? say[0] : '상자 라벨과 같은 주문서 고르기', x + w / 2, y + h - 24, say ? 18 : 15, say ? say[1] : '#c9d6d8')
  }
}

import { L, R, B, TOP, blocks } from './Warehouse.js'
import { ceil, hypot, mix } from '../core/util.js'

export class Collision {
  constructor() { this.extra = []; this.rev = 0 }      // parcels standing on the floor
  set(list) { const s = JSON.stringify(list); if (s !== this.key) { this.key = s; this.extra = list; this.rev++ } }
  free(u, w, rx = 15, ry = 9) {
    if (!(u > L + rx + 25 && u < R - rx - 25 && w > TOP + ry && w < B - ry - 25)) return false
    for (const [a, b, d, e] of blocks) if (u > a - rx && u < d + rx && w > b - ry && w < e + ry) return false
    for (const [a, b, d, e] of this.extra) if (u > a - rx && u < d + rx && w > b - ry && w < e + ry) return false
    return true
  }
  clear(ax, ay, bx, by) {
    const n = ceil(hypot(bx - ax, by - ay) / 8)
    for (let i = 1; i <= n; i++) if (!this.free(mix(ax, bx, i / n), mix(ay, by, i / n))) return false
    return true
  }
  // the nearest place to stand to (u, w)
  near(u, w) {
    if (this.free(u, w)) return [u, w]
    for (let r = 6; r < 420; r += 6) { let best = null, bd = 1e9; for (let i = 0; i < 24; i++) { const a = i * Math.PI / 12, x = u + Math.cos(a) * r, y = w + Math.sin(a) * r; if (this.free(x, y)) { const d = Math.abs(y - w) < 1 ? 0 : -Math.sin(a); if (d < bd) { bd = d; best = [x, y] } } } if (best) return best }
    return null
  }
}

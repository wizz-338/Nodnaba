import { L, R, B } from './Warehouse.js'
import { hypot, floor, abs, max, min } from '../core/util.js'

// A* on a hidden 24-unit mesh, then pulled straight: she walks the lines a
// person would, never the mesh. Nothing of it is ever drawn.
const S = 24, NX = floor((R - L) / S) + 1, NY = floor(B / S) + 1, N = NX * NY
const g = new Float32Array(N), from = new Int32Array(N), state = new Uint8Array(N)
const cx = (i) => L + (i % NX) * S + S / 2, cy = (i) => floor(i / NX) * S + S / 2
const DIRS = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.4142], [1, -1, 1.4142], [-1, 1, 1.4142], [-1, -1, 1.4142]]

export class Pathfinding {
  constructor(col) { this.col = col; this.rev = -1; this.ok = new Uint8Array(N) }
  mesh() { if (this.rev === this.col.rev) return; this.rev = this.col.rev; for (let i = 0; i < N; i++) this.ok[i] = this.col.free(cx(i), cy(i)) ? 1 : 0 }
  cell(x, y) {                                       // the nearest open mesh point that can be walked to straight
    const X = floor((x - L) / S), Y = floor(y / S); let best = -1, bd = 1e9
    for (let r = 0; r < 4 && best < 0; r++) for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
      if (max(abs(i), abs(j)) !== r) continue; const u = X + i, w = Y + j; if (u < 0 || w < 0 || u >= NX || w >= NY) continue
      const n = u + w * NX, d = hypot(cx(n) - x, cy(n) - y); if (this.ok[n] && d < bd && this.col.clear(x, y, cx(n), cy(n))) { bd = d; best = n }
    }
    return best
  }
  find(x, y, u, w) {
    const end = this.col.near(max(L + 60, min(R - 60, u)), max(290, min(B - 50, w)))
    if (!end) return []
    if (this.col.clear(x, y, ...end)) return [end]
    this.mesh()
    const a = this.cell(x, y), b = this.cell(...end)
    if (a < 0 || b < 0) return []
    g.fill(1e9); state.fill(0); from.fill(-1); g[a] = 0
    const heap = [[0, a]], bx = b % NX, by = floor(b / NX), h = (i) => { const dx = abs(i % NX - bx), dy = abs(floor(i / NX) - by); return max(dx, dy) + 0.4142 * min(dx, dy) }
    const push = (v) => { heap.push(v); let i = heap.length - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p } }
    const pop = () => { const t = heap[0], e = heap.pop(); if (heap.length) { heap[0] = e; let i = 0; for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[i][0] <= heap[c][0]) break; [heap[c], heap[i]] = [heap[i], heap[c]]; i = c } } return t }
    let found = false
    while (heap.length) {
      const i = pop()[1]; if (i === b) { found = true; break } if (state[i]) continue; state[i] = 1
      const ix = i % NX, iy = floor(i / NX)
      for (const [dx, dy, c] of DIRS) {
        const X = ix + dx, Y = iy + dy; if (X < 0 || Y < 0 || X >= NX || Y >= NY) continue
        const n = X + Y * NX; if (!this.ok[n] || state[n]) continue
        if (dx && dy && !(this.ok[i + dx] && this.ok[i + dy * NX])) continue
        const d = g[i] + c; if (d < g[n] - 1e-6) { g[n] = d; from[n] = i; push([d + h(n), n]) }
      }
    }
    if (!found) return []
    const pts = [end]; for (let i = b; i >= 0; i = from[i]) pts.unshift([cx(i), cy(i)])
    const path = []; let px = x, py = y, i = 0
    while (i < pts.length) { let j = min(pts.length - 1, i + 60); while (j > i && !this.col.clear(px, py, ...pts[j])) j--; [px, py] = pts[j]; path.push(pts[j]); i = j + 1 }
    return path
  }
}

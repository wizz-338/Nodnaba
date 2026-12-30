import { hypot, abs, limit, exp, min, max } from '../core/util.js'
import { Animation, PACE } from './Animation.js'

export class Player {
  constructor(world) {
    this.world = world; this.x = 810; this.y = 560; this.face = 1; this.dir = 1        // face 1 to us, -1 away, 0 to a side (dir)
    this.v = 0; this.path = []; this.run = false; this.anim = new Animation(); this.stuck = 0; this.box = null; this.slow = 1
  }
  stop() { this.path = [] }
  look(dx, dy) {                                      // a new way only when it is clearly another way
    const ax = abs(dx), ay = abs(dy), side = this.face === 0 ? ax > ay * 0.62 : ax > ay * 1.18
    if (side) { this.face = 0; if (ax > 0.01) this.dir = Math.sign(dx) } else if (ay > 0.01) this.face = Math.sign(dy)
  }
  pace(run) { const p = this.box ? PACE.carry : run ? PACE.run : PACE.walk; return { speed: p.speed * (this.box ? this.slow : 1), stride: p.stride * (this.box ? 0.5 + 0.5 * this.slow : 1) } }
  // want: [dx, dy] a direct way, or null to keep to the path
  update(dt, want, run, still) {
    const c = this.world, px = this.x, py = this.y
    let dx = 0, dy = 0, left = Infinity
    if (!still) {
      if (want) { [dx, dy] = want } else if (this.path.length) {
        while (this.path.length > 1 && hypot(this.path[0][0] - this.x, this.path[0][1] - this.y) < 7 && c.clear(this.x, this.y, ...this.path[1])) this.path.shift()
        dx = this.path[0][0] - this.x; dy = this.path[0][1] - this.y; left = hypot(dx, dy)
        if (left < 0.6) { this.path.shift(); if (!this.path.length) dx = dy = 0 }
      }
    }
    const d = hypot(dx, dy), p = this.pace(run), go = d > 0.01
    const last = !want && this.path.length === 1
    const top = go ? (last ? min(p.speed, max(70, left * 9)) : p.speed) : 0
    this.v += limit(top - this.v, -dt * 2600, dt * 1500)
    if (still) this.v = 0
    if (go) {
      const s = min(this.v * dt, left), ux = dx / d, uy = dy / d
      let nx = this.x + ux * s, ny = this.y + uy * s
      if (c.free(nx, ny)) { this.x = nx; this.y = ny } else {
        // along the thing in the way; straight at it, round its nearer corner
        const ox = c.free(nx, this.y) && abs(ux) > 0.05, oy = c.free(this.x, ny) && abs(uy) > 0.05
        if (ox) this.x = nx; else if (oy) this.y = ny
        else if (want) {
          for (const q of [7, 15, 24]) { let done = false; for (const sgn of [1, -1]) { const ex = abs(ux) > abs(uy) ? 0 : sgn, ey = abs(ux) > abs(uy) ? sgn : 0
            if (c.free(this.x + ex * q + ux * 5, this.y + ey * q + uy * 5) && c.free(this.x + ex * s, this.y + ey * s)) { this.x += ex * s; this.y += ey * s; done = true; break } } if (done) break }
        }
      }
      if (this.path[0] && !want && hypot(this.path[0][0] - this.x, this.path[0][1] - this.y) < 0.6) this.path.shift()
    }
    const mx = this.x - px, my = this.y - py, m = hypot(mx, my)
    if (go) this.look(m > 0.01 ? mx : dx, m > 0.01 ? my : dy)
    this.stuck = go && m < this.v * dt * 0.15 ? this.stuck + dt : 0
    this.anim.update(dt, m, p.stride, dt ? mx / dt : 0)
    return m
  }
}

// where a parcel sits in her hands, from the middle of her soles
export function hands(p, w) {
  if (p.face === 1) return [0, -31]
  if (p.face === -1) return [0, -37]
  return [p.dir * (11 + w / 2), -38]
}

import { limit, exp, round } from './util.js'
import { L, R, B } from '../world/Warehouse.js'

// follows her without swinging past; drawn on whole screen pixels, so the
// painted hall never shimmers while it moves
export class Camera {
  constructor() { this.x = this.y = 0; this.W = 1600; this.H = 900; this.k = 1 }
  goal(p) { return [limit(p.x - this.W / 2, L, R - this.W), limit(p.y - this.H * 0.565, 0, B - this.H)] }
  snap(p) { [this.x, this.y] = this.goal(p) }
  update(dt, p) {
    const [gx, gy] = this.goal(p), f = 1 - exp(-dt * 7.5)
    this.x += (gx - this.x) * f; this.y += (gy - this.y) * f
    if (Math.abs(gx - this.x) < 0.2) this.x = gx
    if (Math.abs(gy - this.y) < 0.2) this.y = gy
  }
  get sx() { return round(this.x * this.k) / this.k }
  get sy() { return round(this.y * this.k) / this.k }
  sees(x, y, r = 400) { return x > this.x - r && x < this.x + this.W + r && y > this.y - r && y < this.y + this.H + r }
}

import { DOOR } from './Warehouse.js'
import { hypot, exp, sin, max } from '../core/util.js'

// the light a thing stands in, so she belongs to the place: warm by the work
// lamp, cool in the open door's daylight, blue and dim everywhere else
export class Lighting {
  constructor() { this.t = 0; this.dip = 1; this.next = 6 }
  update(dt) {
    this.t += dt; this.next -= dt
    if (this.next < 0) { this.next = this.next < -0.22 ? 7 + Math.random() * 16 : this.next }        // the old lamp blinks now and then
    this.dip = this.next < 0 ? 0.55 + 0.45 * Math.abs(sin(this.t * 60)) : 1
  }
  get lamp() { return (0.94 + 0.06 * sin(this.t * 3.1) * sin(this.t * 1.7)) * this.dip }
  tint(x, y, open) {
    const warm = exp(-(((x - 815) / 230) ** 2) - (((y - 350) / 150) ** 2)) * this.lamp
    const c = (DOOR.x0 + DOOR.x1) / 2 + (y - 260) * 0.45, day = open * exp(-(((x - c) / 150) ** 2)) * max(0, 1 - max(0, y - 280) / 330)
    const dark = Math.min(1, max(0, hypot((x - 836) / 1.5, y - 420) - 420) / 1700)
    return { warm: warm * 0.12, day: day * 0.09, dark: 0.04 + 0.13 * dark }
  }
}

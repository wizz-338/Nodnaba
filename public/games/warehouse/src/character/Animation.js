import { floor, sin, PI, limit, exp, abs, max } from '../core/util.js'

// Which of her drawings, and the small movements over them. The walk is told
// by the ground covered, not by time: a boot is down where it was put.
// drawings of a row: 0 standing, 1 a foot down, 2 passing, 3 the other down, 4 passing
export const PACE = { walk: { speed: 218, stride: 94 }, run: { speed: 400, stride: 150 }, carry: { speed: 178, stride: 84 } }

export class Animation {
  constructor() {
    this.cycle = 0.25; this.frame = 0; this.settle = 0; this.t = 0
    this.blink = 0; this.nextBlink = 2; this.sway = 0; this.swayV = 0; this.bob = 0; this.dip = 0
    this.onStep = null
  }
  update(dt, moved, stride, vx) {
    this.t += dt
    if (moved > 0.01) {
      if (!this.walking) { this.walking = true; this.cycle = 0.25 + (this.other ? 0.5 : 0) }          // off on the next foot, from the passing drawing
      const was = floor(this.cycle * 2); this.cycle += moved / stride
      if (floor(this.cycle * 2) !== was) { this.onStep?.(); this.other = !this.other }
      this.frame = 1 + floor((this.cycle % 1) * 4); this.settle = 0.085
    } else if (this.walking) {                       // the last step is finished before she stands
      this.settle -= dt
      this.frame = this.frame % 2 ? this.frame + 1 : this.frame
      if (this.settle <= 0) { this.walking = false; this.frame = 0 }
    }
    const f = (this.cycle * 2) % 1
    const bob = this.walking ? sin(f * PI) * 2.4 : 0
    this.bob += (bob - this.bob) * (1 - exp(-dt * 26))
    // the hair's ends, on a small spring behind her
    const to = limit(-vx * 0.0045, -1.6, 1.6) + (this.walking ? sin(this.cycle * 4 * PI) * 0.7 : sin(this.t * 1.3) * 0.25)
    this.swayV += ((to - this.sway) * 170 - this.swayV * 17) * dt; this.sway = limit(this.sway + this.swayV * dt, -2.2, 2.2)
    this.nextBlink -= dt
    if (this.nextBlink <= 0) { this.blink = 0.13; this.nextBlink = Math.random() < 0.18 ? 0.28 : 1.8 + Math.random() * 4.2 }
    this.blink = max(0, this.blink - dt)
  }
  get breath() { return this.walking ? 0 : 0.9 * (0.5 - 0.5 * sin(this.t * 2.1)) }
}

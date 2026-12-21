import { PLAYER } from '../data/gameConfig.js'

const WALK_FRAMES = 8
const BREATH_FRAMES = 5
const BLINK_FRAME = 5
const toward = (v, to, by) => (v < to ? Math.min(to, v + by) : Math.max(to, v - by))

export default class Player {
  constructor({ x = 0, facing = 1, bounds }) {
    this.x = x
    this.vx = 0
    this.facing = facing
    this.bounds = bounds
    this.pose = null // 'sit' holds a pose instead of idle / walk
    this.walked = 0
    this.t = 0
  }

  get walking() {
    return Math.abs(this.vx) > 6
  }

  // axis: -1, 0, 1. Returns true on the frames a foot lands.
  update(dt, axis) {
    this.t += dt
    if (this.pose) return false
    this.vx = toward(this.vx, axis * PLAYER.speed, (axis ? PLAYER.accel : PLAYER.brake) * dt)
    if (axis) this.facing = axis
    const x = this.x + this.vx * dt
    this.x = Math.min(this.bounds.max, Math.max(this.bounds.min, x))
    if (this.x !== x) this.vx = 0 // a wall
    if (!this.walking) {
      this.walked = 0
      return false
    }
    const before = this.walkFrame
    this.walked += Math.abs(this.vx) * dt
    const now = this.walkFrame
    return now !== before && now % 4 === 3
  }

  get walkFrame() {
    return Math.floor(this.walked / PLAYER.stridePerFrame) % WALK_FRAMES
  }

  // [column, row] on the sprite sheet
  get frame() {
    if (this.pose === 'sit') return [Math.floor(this.t / 1.1) % 2, 2]
    if (this.walking) return [this.walkFrame, 1]
    if (this.t % 4.3 < 0.13) return [BLINK_FRAME, 0]
    return [Math.floor(this.t / 0.34) % BREATH_FRAMES, 0]
  }

  draw(ctx, art) {
    const { frameW: w, frameH: h, feetY } = PLAYER
    const [c, r] = this.frame
    ctx.save()
    ctx.fillStyle = 'rgba(74, 55, 102, 0.28)'
    ctx.beginPath()
    ctx.ellipse(this.x, feetY - 1, 15, 3, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.translate(this.x, feetY - h + 1)
    ctx.scale(this.facing, 1)
    art.draw(ctx, 'characters/protagonist', -w / 2, 0, [c * w, r * h, w, h])
    ctx.restore()
  }
}

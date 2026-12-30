import { PLAYER } from '../data/gameConfig.js'

const WALK_FRAMES = 8
const BREATH_FRAMES = 5
const BLINK_FRAME = 5
const toward = (v, to, by) => (v < to ? Math.min(to, v + by) : Math.max(to, v - by))

export default class Player {
  constructor({ x = 0, facing = 1, bounds, feetY = PLAYER.feetY }) {
    this.x = x
    this.feetY = feetY // where the floor is on this map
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

  // a few steps by itself (to stand a polite distance from someone), then turn to them
  stepTo(x, faceAfter) {
    const to = Math.min(this.bounds.max, Math.max(this.bounds.min, x))
    this.auto = Math.abs(to - this.x) > 1 ? { x: to, face: faceAfter } : null
    if (!this.auto) this.facing = faceAfter
  }

  // axis: -1, 0, 1. Returns true on the frames a foot lands.
  update(dt, axis) {
    this.t += dt
    if (this.pose) return false
    if (this.auto) {
      const d = this.auto.x - this.x
      if (Math.abs(d) < 1.5) {
        this.x = this.auto.x
        this.vx = 0
        this.facing = this.auto.face
        this.auto = null
        axis = 0
      } else axis = Math.sign(d)
    }
    const speed = this.auto ? PLAYER.speed * 0.55 : PLAYER.speed
    this.vx = toward(this.vx, axis * speed, (axis ? PLAYER.accel : PLAYER.brake) * dt)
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
    if (this.hidden) return // DEV 0.0.8: asleep (the bed is drawn with them in it)
    const { frameW: w, frameH: h } = PLAYER
    const { feetY } = this
    const [c, r] = this.frame
    ctx.save()
    ctx.fillStyle = 'rgba(74, 55, 102, 0.28)'
    ctx.beginPath()
    ctx.ellipse(this.x, feetY - 1, 15, 3, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.translate(this.x, feetY - h + 1)
    ctx.scale(this.facing, 1)
    art.draw(ctx, this.art || 'characters/protagonist', -w / 2, 0, [c * w, r * h, w, h])
    ctx.restore()
  }
}

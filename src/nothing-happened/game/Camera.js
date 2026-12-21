import { CAMERA, VIEW } from '../data/gameConfig.js'

export default class Camera {
  constructor(worldW, { still = false } = {}) {
    this.max = Math.max(0, worldW - VIEW.w)
    this.pos = 0
    this.t = 0
    this.still = still // no swaying (prefers-reduced-motion)
  }

  target(player) {
    return this.clamp(player.x + player.facing * CAMERA.lookAhead - VIEW.w / 2)
  }

  clamp(x) {
    return Math.min(this.max, Math.max(0, x))
  }

  snap(player) {
    this.pos = this.target(player)
  }

  update(dt, player) {
    this.t += dt
    // eases toward the person, the same at any frame rate
    this.pos += (this.target(player) - this.pos) * (1 - Math.exp(-CAMERA.follow * dt))
  }

  // the left edge of what is seen; it breathes a little, never past the walls
  get x() {
    const sway = this.still ? 0 : Math.sin(this.t * CAMERA.swaySpeed * Math.PI * 2) * CAMERA.sway
    return this.clamp(this.pos + sway)
  }
}

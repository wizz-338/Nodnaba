import { CAMERA, VIEW } from '../data/gameConfig.js'

const ease = (t) => t * t * (3 - 2 * t)

// What part of a map is seen. It follows the person smoothly, waits inside a
// small dead zone, looks a little ahead of them while they walk (and keeps
// that when they stop, so standing still never moves the picture), and never
// shows past a map's edges. A scene can also move it on its own: pan().
//
// map: { width, height?, camera?: { ...CAMERA } }. Nothing here sways or shakes.
export default class Camera {
  constructor(map, { still = false } = {}) {
    const m = typeof map === 'number' ? { width: map } : map
    this.cfg = { ...CAMERA, ...(m.camera || {}) }
    this.maxX = Math.max(0, m.width - VIEW.w)
    this.maxY = Math.max(0, (m.height || VIEW.h) - VIEW.h)
    this.minY = Math.min(0, this.cfg.top ?? 0) // above the map: only sky (the layers that do not scroll)
    this.still = still // prefers-reduced-motion: no look-ahead drift, quicker pans
    this.pos = 0
    this.y = this.clampY(this.cfg.y)
    this.ahead = 0
    this.moves = [] // scripted: [{ x?, y?, time, hold?, done? }], played in turn
    this.move = null
    this.held = false // stays where a scripted move left it (looking at the sky)
  }

  clamp(x) {
    return Math.min(this.maxX, Math.max(0, x))
  }

  clampY(y) {
    return Math.min(this.maxY, Math.max(this.minY, y))
  }

  // the point the camera wants to keep in the middle
  focus(player) {
    return player.x + this.ahead
  }

  target(player) {
    const centre = this.pos + VIEW.w / 2
    const off = this.focus(player) - centre
    const dz = this.cfg.deadZone
    if (Math.abs(off) <= dz) return this.pos
    return this.clamp(this.pos + off - Math.sign(off) * dz)
  }

  snap(player) {
    this.ahead = this.still ? 0 : player.facing * this.cfg.lookAhead
    this.pos = this.clamp(this.focus(player) - VIEW.w / 2)
    this.y = this.clampY(this.cfg.y)
  }

  get scripted() {
    return !!(this.move || this.moves.length)
  }

  // moves played one after another; each { x?, y?, time, hold? (seconds to stay), done?() }
  pan(...moves) {
    this.moves.push(...moves)
  }

  // ends any scripted move at once, where it was going
  skip() {
    const all = [this.move, ...this.moves].filter(Boolean)
    this.move = null
    this.moves = []
    for (const m of all) {
      if (m.x !== undefined) this.pos = this.clamp(m.x)
      if (m.y !== undefined) this.y = this.clampY(m.y)
    }
    for (const m of all) m.done?.()
  }

  update(dt, player) {
    if (!this.move && this.moves.length) {
      const m = this.moves.shift()
      this.move = { ...m, from: { x: this.pos, y: this.y }, t: 0, time: this.still ? Math.min(m.time, 0.6) : m.time }
    }
    if (this.move) return this.play(dt)
    if (this.held) return
    if (!this.still) {
      // ahead turns with the person only while they walk
      if (player.walking) this.ahead += (player.facing * this.cfg.lookAhead - this.ahead) * (1 - Math.exp(-this.cfg.aheadRate * dt))
    }
    const k = 1 - Math.exp(-this.cfg.follow * dt)
    this.pos += (this.target(player) - this.pos) * k
    this.y += (this.clampY(this.cfg.y) - this.y) * k
    // below a hundredth of a pixel it simply stops: no creeping
    if (Math.abs(this.target(player) - this.pos) < 0.01) this.pos = this.target(player)
  }

  play(dt) {
    const m = this.move
    m.t += dt
    const k = ease(Math.min(1, m.t / Math.max(0.001, m.time)))
    if (m.x !== undefined) this.pos = this.clamp(m.from.x + (m.x - m.from.x) * k)
    if (m.y !== undefined) this.y = this.clampY(m.from.y + (m.y - m.from.y) * k)
    if (m.t >= m.time + (m.hold || 0)) {
      this.move = null
      m.done?.()
    }
  }

  // the left edge and the top of what is seen
  get x() {
    return this.clamp(this.pos)
  }
}

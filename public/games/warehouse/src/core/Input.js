// keys and one finger (or the mouse). A short press is a place to go or a
// thing to use; held for a moment it leads her along.
const HOLD = 0.2
export class Input {
  constructor(canvas, on) {
    this.keys = {}; this.held = null; this.on = on
    addEventListener('keydown', (e) => {
      if (e.repeat) { if (/^(Arrow|Space)/.test(e.code)) e.preventDefault(); return }
      if (/^(Key[WASD]|Arrow.*|Shift.*)$/.test(e.code)) { e.preventDefault(); this.keys[e.code] = true; on.move(e.code) } else if (on.key(e.code)) e.preventDefault()
    })
    addEventListener('keyup', (e) => delete this.keys[e.code])
    canvas.addEventListener('pointerdown', (e) => {
      if (this.held || (e.pointerType === 'mouse' && e.button)) return   // a second finger or another button does nothing
      const p = this.at(e)
      if (on.press(p, e.pointerType !== 'mouse')) { this.held = { id: e.pointerId, ...p, t: 0 }; try { canvas.setPointerCapture(e.pointerId) } catch { /* gone already */ } }
    })
    canvas.addEventListener('pointermove', (e) => { if (this.held?.id === e.pointerId) Object.assign(this.held, this.at(e)) })
    const up = (e) => { if (this.held?.id === e.pointerId) this.held = null }
    canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up); canvas.addEventListener('lostpointercapture', up)
    canvas.addEventListener('contextmenu', (e) => e.preventDefault())
  }
  at(e) { return { u: e.clientX / innerWidth, v: e.clientY / innerHeight } }
  clear() { this.keys = {}; this.held = null }
  update(dt) { if (this.held) this.held.t += dt }
  get leading() { return this.held && this.held.t > HOLD ? this.held : null }
  axis() {
    const k = this.keys, x = (k.KeyD || k.ArrowRight ? 1 : 0) - (k.KeyA || k.ArrowLeft ? 1 : 0), y = (k.KeyS || k.ArrowDown ? 1 : 0) - (k.KeyW || k.ArrowUp ? 1 : 0)
    return [x, y]
  }
  get run() { return !!(this.keys.ShiftLeft || this.keys.ShiftRight) }
}

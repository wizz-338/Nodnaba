// Touch/mouse drag makes a joystick where the
// finger lands; WASD / arrows on a keyboard.
export class Input {
  x = 0 // -1..1, right
  z = 0 // -1..1, down the screen
  active = false
  private keys = new Set<string>()
  private pid: number | null = null
  private ox = 0
  private oy = 0
  private base: HTMLElement
  private knob: HTMLElement
  private jx = 0
  private jz = 0
  onKey: (code: string) => void = () => {}
  enabled = true
  dashQueued = false

  constructor(surface: HTMLElement, base: HTMLElement, knob: HTMLElement) {
    this.base = base
    this.knob = knob
    const R = 48
    const dash = document.getElementById('dash')!
    dash.addEventListener('pointerdown', e => {
      e.stopPropagation()
      if (this.enabled) this.dashQueued = true
      e.preventDefault()
    })
    dash.addEventListener('click', e => {
      if (!e.detail && this.enabled) this.dashQueued = true
    })
    surface.addEventListener('pointerdown', (e) => {
      if (!this.enabled || this.pid !== null) return
      if (e.pointerType === 'mouse' && e.button !== 0) return
      this.pid = e.pointerId
      this.ox = e.clientX; this.oy = e.clientY
      surface.setPointerCapture?.(e.pointerId)
      base.style.display = 'block'
      base.style.transform = `translate(${this.ox}px,${this.oy}px)`
      knob.style.transform = 'translate(0px,0px)'
      this.jx = this.jz = 0
      e.preventDefault()
    })
    surface.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this.pid) return
      let dx = e.clientX - this.ox, dy = e.clientY - this.oy
      const d = Math.hypot(dx, dy)
      // the base follows a finger that runs past its edge
      if (d > R) {
        this.ox += (dx / d) * (d - R); this.oy += (dy / d) * (d - R)
        base.style.transform = `translate(${this.ox}px,${this.oy}px)`
        dx = e.clientX - this.ox; dy = e.clientY - this.oy
      }
      const m = Math.min(1, Math.hypot(dx, dy) / R)
      const a = Math.atan2(dy, dx)
      this.jx = m < 0.12 ? 0 : Math.cos(a) * m
      this.jz = m < 0.12 ? 0 : Math.sin(a) * m
      knob.style.transform = `translate(${Math.cos(a) * m * R}px,${Math.sin(a) * m * R}px)`
      e.preventDefault()
    })
    const end = (e: PointerEvent) => {
      if (e.pointerId !== this.pid) return
      this.pid = null
      this.jx = this.jz = 0
      base.style.display = 'none'
    }
    surface.addEventListener('pointerup', end)
    surface.addEventListener('pointercancel', end)
    surface.addEventListener('lostpointercapture', end)
    surface.addEventListener('contextmenu', (e) => e.preventDefault())
    addEventListener('keydown', (e) => {
      if ((e.target as HTMLElement)?.tagName === 'INPUT') return
      this.keys.add(e.code)
      if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault()
      if (e.repeat) return
      if (this.enabled && (e.code === 'Space' || e.code.startsWith('Shift'))) this.dashQueued = true
      this.onKey(e.code)
    })
    addEventListener('keyup', (e) => this.keys.delete(e.code))
    addEventListener('blur', () => { this.keys.clear(); this.release() })
  }

  release() {
    this.keys.clear()
    this.dashQueued = false
    this.pid = null
    this.jx = this.jz = 0
    this.base.style.display = 'none'
  }

  update() {
    let kx = 0, kz = 0
    const k = this.keys
    if (k.has('KeyA') || k.has('ArrowLeft')) kx -= 1
    if (k.has('KeyD') || k.has('ArrowRight')) kx += 1
    if (k.has('KeyW') || k.has('ArrowUp')) kz -= 1
    if (k.has('KeyS') || k.has('ArrowDown')) kz += 1
    if (!this.enabled) { this.x = this.z = 0; this.active = false; return }
    if (kx || kz) {
      const d = Math.hypot(kx, kz)
      this.x = kx / d; this.z = kz / d
    } else { this.x = this.jx; this.z = this.jz }
    this.active = this.x !== 0 || this.z !== 0
  }
}

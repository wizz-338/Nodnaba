// Keyboard (PC) and two thumbs (phone) → one Intent a step.
//   keys : move WASD / arrows · 받아치기 J or Space · 치기 K · pause Esc
//   touch: left thumb anywhere on the left = a stick that appears where it
//          lands; right thumb = 받아치기 (big) and 치기.
//   choosing a direction after a catch:
//     keys : an arrow (two for a diagonal) pushes; J / K / Space pushes the
//            way held (or the way 호조 faces)
//     touch: keep the thumb on 받아치기 and slide it the way to push, or aim
//            with the left stick and let go; a tap pushes the way aimed
import { C } from './config'
import type { Intent } from './sim'

const KEYS: Record<string, [number, number]> = {
  KeyW: [0, -1],
  ArrowUp: [0, -1],
  KeyS: [0, 1],
  ArrowDown: [0, 1],
  KeyA: [-1, 0],
  ArrowLeft: [-1, 0],
  KeyD: [1, 0],
  ArrowRight: [1, 0],
}
const PARRY = ['KeyJ', 'Space', 'KeyZ']
const STRIKE = ['KeyK', 'KeyX']

interface Stick {
  id: number
  ox: number
  oy: number
  x: number
  y: number
}
interface Flick {
  id: number
  ox: number
  oy: number
  x: number
  y: number
  moved: boolean
}

export class Input {
  held = new Set<string>()
  private parryP = false
  private strikeP = false
  private confirmP = false
  private newDir = 0 // a direction key went down while choosing: push after the grace
  private grace = 0
  stick: Stick | null = null
  flick: Flick | null = null
  private flickAim: { x: number; y: number } | null = null
  private stickAimed = false
  usingTouch = false
  enabled = true
  choosing = false
  onPause: () => void = () => {}
  onAny: (code: string) => void = () => {}
  radius = 56

  constructor(
    private root: HTMLElement,
    private parryBtn: HTMLElement,
    private strikeBtn: HTMLElement,
    private stickEl: HTMLElement,
    private knobEl: HTMLElement,
  ) {
    addEventListener('keydown', (e) => this.key(e, true))
    addEventListener('keyup', (e) => this.key(e, false))
    addEventListener('blur', () => {
      this.held.clear()
      this.stick = null
      this.flick = null
      this.drawStick()
    })
    root.addEventListener('pointerdown', (e) => this.down(e))
    addEventListener('pointermove', (e) => this.move(e))
    addEventListener('pointerup', (e) => this.up(e))
    addEventListener('pointercancel', (e) => this.up(e))
  }

  private key(e: KeyboardEvent, down: boolean) {
    if (e.repeat && down) {
      if (KEYS[e.code] || PARRY.includes(e.code)) e.preventDefault()
      return
    }
    const c = e.code
    if (down) this.onAny(c)
    if (!this.enabled) {
      if (!down) this.held.delete(c)
      return
    }
    if (c === 'Escape' || c === 'KeyP') {
      if (down) this.onPause()
      return
    }
    if (KEYS[c] || PARRY.includes(c) || STRIKE.includes(c)) e.preventDefault()
    if (down) {
      this.usingTouch = false
      this.held.add(c)
      if (PARRY.includes(c)) {
        if (this.choosing) this.confirmP = true
        else this.parryP = true
      }
      if (STRIKE.includes(c)) {
        if (this.choosing) this.confirmP = true
        else this.strikeP = true
      }
      if (KEYS[c] && this.choosing && !this.newDir) {
        this.newDir = 1
        this.grace = C.choose.diagGrace
      }
    } else this.held.delete(c)
  }

  private down(e: PointerEvent) {
    if (!this.enabled) return
    const t = e.target as HTMLElement
    if (t.closest('button:not(.pad), a, .panel')) return
    e.preventDefault()
    this.usingTouch = e.pointerType !== 'mouse'
    const W = innerWidth
    const onParry = t.closest('#b-parry'),
      onStrike = t.closest('#b-strike')
    if (onParry || onStrike || e.clientX > W * 0.5) {
      // right thumb
      if (this.choosing) {
        this.flick = {
          id: e.pointerId,
          ox: e.clientX,
          oy: e.clientY,
          x: e.clientX,
          y: e.clientY,
          moved: false,
        }
        this.flickAim = null
      } else if (onParry) {
        this.parryP = true
        this.flick = {
          id: e.pointerId,
          ox: e.clientX,
          oy: e.clientY,
          x: e.clientX,
          y: e.clientY,
          moved: false,
        }
        press(this.parryBtn)
      } else if (onStrike) {
        this.strikeP = true
        press(this.strikeBtn)
      } else {
        // the right half but off the buttons: the nearest one
        const r1 = this.parryBtn.getBoundingClientRect(),
          r2 = this.strikeBtn.getBoundingClientRect()
        const d1 = Math.hypot(e.clientX - (r1.x + r1.width / 2), e.clientY - (r1.y + r1.height / 2))
        const d2 = Math.hypot(e.clientX - (r2.x + r2.width / 2), e.clientY - (r2.y + r2.height / 2))
        if (d1 <= d2) {
          this.parryP = true
          press(this.parryBtn)
          this.flick = {
            id: e.pointerId,
            ox: e.clientX,
            oy: e.clientY,
            x: e.clientX,
            y: e.clientY,
            moved: false,
          }
        } else {
          this.strikeP = true
          press(this.strikeBtn)
        }
      }
    } else if (!this.stick) {
      const base = t.closest('#base')?.getBoundingClientRect()
      const ox = base ? base.left + base.width / 2 : e.clientX
      const oy = base ? base.top + base.height / 2 : e.clientY
      this.stick = { id: e.pointerId, ox, oy, x: e.clientX, y: e.clientY }
      this.stickAimed = false
      this.drawStick()
    }
  }

  private move(e: PointerEvent) {
    if (this.stick && e.pointerId === this.stick.id) {
      this.stick.x = e.clientX
      this.stick.y = e.clientY
      if (this.choosing && this.stickVec().m > 0.45) this.stickAimed = true
      this.drawStick()
    }
    if (this.flick && e.pointerId === this.flick.id) {
      this.flick.x = e.clientX
      this.flick.y = e.clientY
      const dx = this.flick.x - this.flick.ox,
        dy = this.flick.y - this.flick.oy
      if (this.choosing && Math.hypot(dx, dy) > 34) {
        // a slide from the catch: push that way at once
        this.flickAim = { x: dx, y: dy }
        this.flick.moved = true
        this.confirmP = true
        this.flick = null
      }
    }
  }

  private up(e: PointerEvent) {
    if (this.stick && e.pointerId === this.stick.id) {
      if (this.choosing && this.stickAimed) this.confirmP = true
      this.stickRelease = this.stickVec()
      this.stick = null
      this.drawStick()
    }
    if (this.flick && e.pointerId === this.flick.id) {
      // a tap while choosing (lifted where it landed): push the way aimed
      if (this.choosing && !this.flick.moved && this.flickStartedChoosing) this.confirmP = true
      this.flick = null
    }
  }
  private stickRelease: { x: number; y: number; m: number } | null = null
  private flickStartedChoosing = false

  stickVec() {
    if (!this.stick) return { x: 0, y: 0, m: 0 }
    let dx = (this.stick.x - this.stick.ox) / this.radius,
      dy = (this.stick.y - this.stick.oy) / this.radius
    const m = Math.hypot(dx, dy)
    if (m > 1) {
      dx /= m
      dy /= m
    }
    return { x: dx, y: dy, m: Math.min(1, m) }
  }

  private drawStick() {
    const s = this.stick
    this.stickEl.classList.toggle('on', !!s)
    if (!s) return
    const v = this.stickVec()
    this.stickEl.style.transform = `translate(${s.ox}px, ${s.oy}px)`
    this.knobEl.style.transform = `translate(${v.x * this.radius}px, ${v.y * this.radius}px)`
  }

  // called when a catch begins / ends
  setChoosing(on: boolean) {
    if (on === this.choosing) return
    this.choosing = on
    this.newDir = 0
    this.confirmP = false
    this.stickAimed = false
    this.flickAim = null
    // a thumb still on 받아치기 from the catch may slide to aim
    this.flickStartedChoosing = !this.flick
    if (this.flick) {
      this.flick.ox = this.flick.x
      this.flick.oy = this.flick.y
    }
  }

  keyDir() {
    let x = 0,
      y = 0
    for (const c of this.held) {
      const k = KEYS[c]
      if (k) {
        x += k[0]
        y += k[1]
      }
    }
    return { x: Math.sign(x), y: Math.sign(y) }
  }

  intent(dt: number): Intent {
    const kd = this.keyDir()
    const sv = this.stickVec()
    let mx = kd.x,
      my = kd.y
    if (sv.m > 0.18) {
      mx = sv.x
      my = sv.y
    }
    let aim: { x: number; y: number } | null = null
    let confirm = false
    if (this.choosing) {
      if (kd.x || kd.y) aim = kd
      if (sv.m > 0.45) aim = { x: sv.x, y: sv.y }
      if (this.stickRelease && this.stickRelease.m > 0.45 && this.stickAimed)
        aim = { x: this.stickRelease.x, y: this.stickRelease.y }
      if (this.flickAim) aim = this.flickAim
      if (this.newDir) {
        this.grace -= dt
        if (this.grace <= 0) {
          confirm = true
          this.newDir = 0
        }
      }
      if (this.confirmP) confirm = true
    }
    const out: Intent = {
      mx,
      my,
      parry: this.parryP,
      strike: this.strikeP,
      aim,
      confirm,
      touch: this.usingTouch,
    }
    this.parryP = this.strikeP = false
    if (confirm) {
      this.confirmP = false
      this.flickAim = null
      this.stickRelease = null
    } else this.stickRelease = null
    return out
  }

  clear() {
    this.held.clear()
    this.stick = null
    this.flick = null
    this.stickRelease = null
    this.drawStick()
    this.parryP = this.strikeP = this.confirmP = false
    this.newDir = 0
    this.flickAim = null
  }
}

function press(el: HTMLElement) {
  el.classList.add('down')
  setTimeout(() => el.classList.remove('down'), 120)
}

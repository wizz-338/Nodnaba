// Keys -> actions. e.code, not e.key, so A/D/E work with the Korean IME on.
// press() / release() are also what the touch buttons call (components/TouchControls.jsx).
export const KEYMAP = {
  KeyA: 'left',
  ArrowLeft: 'left',
  KeyD: 'right',
  ArrowRight: 'right',
  KeyE: 'interact',
  Space: 'advance',
  Tab: 'phone',
  KeyI: 'inventory',
  KeyN: 'notebook',
  KeyH: 'hint',
  KeyQ: 'next', // the next thing in reach (DEV 0.0.4)
  Escape: 'pause',
}

export default class InputManager {
  // onAction(action) -> true when the game used the key (the browser's own use of it is then stopped)
  constructor(target, onAction) {
    this.target = target
    this.onAction = onAction
    this.down = new Set()
    this.attached = false
    this.keydown = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return
      const action = KEYMAP[e.code]
      if (!action) return
      if (this.press(action, e.repeat)) e.preventDefault()
    }
    this.keyup = (e) => KEYMAP[e.code] && this.release(KEYMAP[e.code])
    this.clear = () => this.down.clear()
  }

  press(action, repeat = false) {
    const used = this.onAction(action, repeat)
    if (used) this.down.add(action)
    return used
  }

  release(action) {
    this.down.delete(action)
  }

  // -1, 0 or 1
  get axis() {
    return (this.down.has('right') ? 1 : 0) - (this.down.has('left') ? 1 : 0)
  }

  attach() {
    if (this.attached) return
    this.attached = true
    this.target.addEventListener('keydown', this.keydown)
    this.target.addEventListener('keyup', this.keyup)
    this.target.addEventListener('blur', this.clear)
    // a turned phone, a switched app: no key may stay held down
    this.target.addEventListener('orientationchange', this.clear)
    this.target.addEventListener('pagehide', this.clear)
  }

  detach() {
    this.attached = false
    this.clear()
    this.target.removeEventListener('keydown', this.keydown)
    this.target.removeEventListener('keyup', this.keyup)
    this.target.removeEventListener('blur', this.clear)
    this.target.removeEventListener('orientationchange', this.clear)
    this.target.removeEventListener('pagehide', this.clear)
  }
}

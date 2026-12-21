import { AUTOSAVE_SECONDS, VIEW } from '../data/gameConfig.js'
import BedroomScene from '../scenes/BedroomScene.js'
import TitleScene from '../scenes/TitleScene.js'
import { THREADS } from '../data/phone.js'
import AudioManager from './AudioManager.js'
import InputManager from './InputManager.js'
import SaveManager from './SaveManager.js'
import SceneManager from './SceneManager.js'

export const SCENES = { title: TitleScene, bedroom: BedroomScene }

const EMPTY_UI = {
  mode: 'loading', // loading | title | intro | alarm | play | dialogue
  menu: null, // settings | confirm-new (title) · pause | pause-settings (in the game)
  phone: false,
  dialogue: null,
  prompt: null,
  intro: null,
  hint: null,
}

// The whole game without React. React (NothingHappened.jsx) only shows `ui`
// and calls the methods below; onUI tells it that `ui` or the save changed.
export default class GameEngine {
  constructor({ canvas, art, storage, audioUrls, onUI = () => {}, onFade = () => {}, onPrompt = () => {}, win = window, doc = document, AudioContext, reducedMotion = false }) {
    Object.assign(this, { canvas, art, onUI, onFade, win, doc, reducedMotion })
    this.movePrompt = onPrompt
    this.ctx = canvas.getContext('2d')
    this.scale = 1
    this.snap = (v) => Math.round(v * this.scale) / this.scale // to a canvas pixel
    this.ui = EMPTY_UI
    this.save = new SaveManager(storage)
    this.audio = new AudioManager({ volumes: this.save.audio, urls: audioUrls, Context: AudioContext })
    this.input = new InputManager(win, (a, repeat) => this.action(a, repeat))
    this.scenes = new SceneManager(this, SCENES)
    this.raf = 0
    this.last = 0
    this.time = 0
    this.sinceSave = 0
    this.running = false
    this.dead = false

    this.frame = (now) => {
      this.raf = this.win.requestAnimationFrame(this.frame)
      const dt = Math.min(0.05, Math.max(0, (now - this.last) / 1000))
      this.last = now
      this.tick(dt)
    }
    this.gesture = () => this.audio.unlock()
    this.hidden = () => {
      if (!this.doc.hidden) return
      this.pause()
      this.commit()
    }
    this.leaving = () => this.commit()
  }

  async start() {
    await this.art.load()
    if (this.dead || this.running) return
    this.running = true
    this.input.attach()
    this.win.addEventListener('keydown', this.gesture)
    this.win.addEventListener('pointerdown', this.gesture)
    this.win.addEventListener('pagehide', this.leaving)
    this.doc.addEventListener('visibilitychange', this.hidden)
    this.scenes.go('title')
    this.last = this.win.performance.now()
    this.raf = this.win.requestAnimationFrame(this.frame)
  }

  // leaves nothing behind: no frame, no listener, no sound
  destroy() {
    if (this.dead) return
    this.dead = true
    if (this.running) {
      this.commit()
      this.win.cancelAnimationFrame(this.raf)
      this.input.detach()
      this.win.removeEventListener('keydown', this.gesture)
      this.win.removeEventListener('pointerdown', this.gesture)
      this.win.removeEventListener('pagehide', this.leaving)
      this.doc.removeEventListener('visibilitychange', this.hidden)
      this.scenes.destroy()
    }
    this.running = false
    this.audio.destroy()
  }

  get paused() {
    return this.ui.menu === 'pause' || this.ui.menu === 'pause-settings'
  }

  get inStory() {
    return !['loading', 'title'].includes(this.ui.mode)
  }

  tick(dt) {
    if (this.paused) return
    this.time += dt
    this.scenes.update(dt)
    this.onFade(this.scenes.cover)
    this.render()
    if (this.inStory) {
      this.sinceSave += dt
      if (this.sinceSave >= AUTOSAVE_SECONDS) this.commit()
    }
  }

  render() {
    const { ctx } = this
    ctx.setTransform(this.scale, 0, 0, this.scale, 0, 0)
    this.scenes.draw(ctx)
  }

  // the canvas in whole multiples of the logical screen; CSS fits it to the page
  resize(cssWidth, dpr = 1) {
    const scale = Math.min(VIEW.maxScale, Math.max(1, Math.round((cssWidth * dpr) / VIEW.w)))
    if (scale === this.scale && this.canvas.width === VIEW.w * scale) return
    this.scale = scale
    this.canvas.width = VIEW.w * scale
    this.canvas.height = VIEW.h * scale
    if (this.running) this.render()
  }

  setUI(patch) {
    this.ui = { ...this.ui, ...patch }
    if (!this.dead) this.onUI(this.ui)
  }

  commit() {
    this.sinceSave = 0
    if (this.save.hasProgress) this.save.write()
  }

  // ---- keys
  action(name, repeat) {
    if (this.scenes.busy) return true
    if (name === 'pause') {
      if (!repeat) this.back()
      return true
    }
    if (!this.inStory || this.ui.menu) return false // menus use the browser's own keys
    return !!this.scenes.current?.action?.(name, repeat)
  }

  // Esc: one step back, or the pause menu
  back() {
    const { menu } = this.ui
    if (menu === 'pause') this.resume()
    else if (menu === 'pause-settings') this.setUI({ menu: 'pause' })
    else if (menu) this.setUI({ menu: null })
    else this.pause()
  }

  // ---- what the menus call
  openMenu(menu) {
    this.setUI({ menu })
  }

  newGame() {
    if (this.scenes.busy) return
    this.save.begin()
    this.setUI({ menu: null })
    this.scenes.go(this.save.progress.scene)
  }

  continueGame() {
    if (this.scenes.busy || !this.save.hasProgress) return
    const { scene } = this.save.progress
    this.scenes.go(SCENES[scene] && scene !== 'title' ? scene : 'bedroom')
  }

  pause() {
    if (!this.inStory || this.ui.menu || this.scenes.busy) return
    this.input.clear()
    this.audio.hold(true)
    this.setUI({ menu: 'pause' })
    this.commit()
  }

  resume() {
    if (!this.paused) return
    this.audio.hold(false)
    this.last = this.win.performance.now()
    this.setUI({ menu: null })
  }

  toTitle() {
    this.commit()
    this.resume()
    this.scenes.go('title')
  }

  setVolume(name, value) {
    this.save.audio[name] = value
    this.audio.setVolume(name, value)
    this.save.write()
    this.setUI({})
  }

  // ---- what the story's own screens call
  press(name) {
    this.audio.unlock()
    this.action(name, false)
  }

  closePhone() {
    this.scenes.current?.setPhone?.(false)
  }

  readThread(id) {
    const p = this.save.progress
    if (!p || p.messages.read[id]) return
    p.messages.read[id] = true
    this.commit()
    this.setUI({})
  }

  reply(threadId, optionId) {
    const p = this.save.progress
    const r = THREADS.find((t) => t.id === threadId)?.reply
    const now = r && p?.choices[r.id]
    // an answer once sent stays sent; "later" can still become an answer
    if (!p || !r?.options.some((o) => o.id === optionId) || (now && r.options.find((o) => o.id === now.id)?.sends)) return
    p.choices[r.id] = { id: optionId, first: now?.first || optionId }
    this.audio.play('tap')
    this.commit()
    this.setUI({})
  }
}

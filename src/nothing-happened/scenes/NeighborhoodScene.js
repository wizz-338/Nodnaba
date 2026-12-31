import { EPISODE_2, EPISODE_7 } from '../data/gameConfig.js'
import { DIALOGUE } from '../data/dialogue.js'
import RoomScene from './RoomScene.js'
import { radioSound } from './ConvenienceStoreScene.js'

const SHOP_DOOR = 1224
const RIDE_LINES = 5 // DEV 0.0.8: seconds the ride home's two lines stay on the dark screen

// The street. The first time one steps out, the camera rises to the sky for a
// moment and comes back down (any key skips it); never again after that.
export default class NeighborhoodScene extends RoomScene {
  static map = 'neighborhood'

  start() {
    super.start()
    if (this.map.time === 'night') return this.startNight()
    // out of the shop: the owner has come out with you, to his boxes by the door
    if (this.params.entry === 'store') {
      const o = this.npcs.get('owner')
      if (o) {
        o.x = SHOP_DOOR + 38
        o.facing = -1
        o.state = 'WAIT'
        o.left = 2.5
      }
    }
    const { flags } = this.progress
    flags['street:been'] = true
    if (flags['street:intro']) return
    flags['street:intro'] = true
    this.intro = true
    this.engine.setUI({ mode: 'cut', skip: true, prompt: null })
    const sky = { x: this.camera.pos + 60, y: this.camera.minY }
    this.camera.pan(
      { time: 1.1 }, // a breath at the door
      {
        ...sky,
        time: 3.4,
        hold: 0.6,
        done: () => {
          if (!this.intro) return
          this.camera.held = true
          this.say('street-first', [{ caption: EPISODE_2 }])
        },
      },
    )
    this.engine.commit()
  }

  // the shop's radio, through its door and window, once it plays again
  // ---- DEV 0.0.8: the street at night (EPISODE 07)
  // Off the bus: two lines on the dark screen, then the street fades in, the title once
  // (ep7:title is kept at once, so a refresh or a way back never shows it again)
  startNight() {
    const f = this.progress.flags
    // (also after a refresh on the ride: the title is still owed, the ride's lines with it)
    if (!f['ep7:title']) {
      f['ep7:title'] = true
      this.riding = true
      this.rideT = 0
      this.darkness = 1
      this.engine.setUI({ mode: 'cut', prompt: null, skip: true, passage: { lines: (DIALOGUE['home-ride'] || []).map((l) => l.text), count: 0 } })
    }
    this.engine.commit()
  }

  updateRide(dt) {
    this.rideT += dt
    const { engine } = this
    const count = (this.rideT >= 0.5 ? 1 : 0) + (this.rideT >= 2.4 ? 1 : 0)
    if (this.rideT < RIDE_LINES && engine.ui.passage && count !== engine.ui.passage.count) engine.setUI({ passage: { ...engine.ui.passage, count } })
    if (this.rideT >= RIDE_LINES && engine.ui.passage) engine.setUI({ passage: null })
    this.darkness = Math.max(0, Math.min(1, 1 - (this.rideT - RIDE_LINES) / 1.4))
    if (this.darkness > 0) return
    this.riding = false
    engine.setUI({ mode: 'play', skip: false })
    engine.caption(EPISODE_7)
    engine.after(2.4, () => engine.scenes.current === this && this.free && this.say('night-street-first'))
  }

  update(dt) {
    if (this.riding) this.updateRide(dt)
    super.update(dt)
    const d = Math.abs(this.player.x - SHOP_DOOR)
    this.engine.audio.radio(this.story.radio.s.fixed ? radioSound(this.story.radio, d, 300, (SHOP_DOOR - this.player.x) / 300, 1) : null)
  }

  exit() {
    this.engine.audio.radio(null)
    super.exit()
  }

  // after the line, back down to the person
  talkEnded(...args) {
    super.talkEnded(...args)
    if (this.intro && !this.talk.active) this.comeBack()
  }

  comeBack() {
    if (!this.intro) return
    this.engine.setUI({ mode: 'cut', skip: true })
    this.camera.held = false
    const back = { y: this.camera.cfg.y, x: this.camera.clamp(this.player.x + this.player.facing * this.camera.cfg.lookAhead - 320), time: 2.6, done: () => this.endIntro() }
    this.camera.pan(back)
  }

  endIntro(caption = false) {
    if (!this.intro) return
    this.intro = false
    this.camera.held = false
    this.camera.skip()
    this.camera.snap(this.player)
    if (this.talk.active) this.talk.end(null)
    this.engine.setUI({ mode: 'play', skip: false, dialogue: null })
    if (caption) this.engine.caption(EPISODE_2)
  }

  action(name, repeat) {
    // DEV 0.0.8: the ride home's lines: E reads on (to the street at once)
    if (this.riding) {
      if (!repeat && ['interact', 'advance'].includes(name)) this.rideT = Math.max(this.rideT, RIDE_LINES)
      return name !== 'pause'
    }
    // any key, any time during it: straight back to the street
    if (this.intro && !repeat && ['interact', 'advance', 'pause', 'left', 'right'].includes(name)) {
      const captioned = !!this.engine.ui.caption
      this.endIntro(!captioned)
      return name !== 'pause'
    }
    return super.action(name, repeat)
  }
}

import { EPISODE_2 } from '../data/gameConfig.js'
import RoomScene from './RoomScene.js'
import { radioSound } from './ConvenienceStoreScene.js'

const SHOP_DOOR = 1224

// The street. The first time one steps out, the camera rises to the sky for a
// moment and comes back down (any key skips it); never again after that.
export default class NeighborhoodScene extends RoomScene {
  static map = 'neighborhood'

  start() {
    super.start()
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
  update(dt) {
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
    // any key, any time during it: straight back to the street
    if (this.intro && !repeat && ['interact', 'advance', 'pause', 'left', 'right'].includes(name)) {
      const captioned = !!this.engine.ui.caption
      this.endIntro(!captioned)
      return name !== 'pause'
    }
    return super.action(name, repeat)
  }
}

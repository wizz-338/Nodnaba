import { EPISODE_3 } from '../data/gameConfig.js'
import RoomScene from './RoomScene.js'

// Inside the corner shop (DEV 0.0.4, EPISODE 03). The first time in, the
// episode's name, then the owner looks up from the radio. The radio is heard
// from where it stands: louder nearer the counter, quieter by the door.
export default class ConvenienceStoreScene extends RoomScene {
  static map = 'convenience_store'

  start() {
    super.start()
    const { flags } = this.progress
    const first = !flags['store:been']
    flags['store:been'] = true
    flags['store:visits'] = (flags['store:visits'] || 0) + 1
    if (this.map.time === 'night') {
      // DEV 0.0.8: on the way home, once: he looks up from the counter and says hello first
      if (!flags['night:store']) {
        flags['night:store'] = true
        this.engine.after(1, () => this.engine.scenes.current === this && this.free && this.greet('owner'))
      }
    } else if (first) {
      // after the door's fade: the caption once, ever; then he says hello
      this.engine.setUI({ mode: 'cut', prompt: null })
      this.engine.after(0.9, () => {
        this.engine.caption(EPISODE_3)
        this.engine.setUI({ mode: 'play' })
        this.engine.after(1.2, () => this.engine.scenes.current === this && this.free && this.greet('owner'))
      })
    }
    this.finishing = 0
    this.engine.commit()
  }

  exit() {
    this.engine.audio.radio(null) // the next place sets it again if it is heard there
    super.exit()
  }

  update(dt) {
    super.update(dt)
    const { radio } = this.story
    this.engine.audio.radio(radioSound(radio, Math.abs(this.player.x - this.map.radio.x), this.map.radio.range, (this.map.radio.x - this.player.x) / this.map.radio.range, 0))
    // the morning music comes clear: a moment to hear it, then it is done
    if (radio.tunedIn && !radio.s.fixed) {
      this.finishing += dt
      if (this.finishing >= 1.6 && this.engine.ui.mode === 'play') {
        this.finishing = 0
        this.engine.finishRadio()
      }
    } else this.finishing = 0
  }
}

// what the radio sounds like from d pixels away (null: silent)
export function radioSound(radio, d, range, pan, muffle) {
  const s = radio.s
  if (!s.power) return null
  const level = (s.volume / 10) * Math.max(0, 1 - d / range) ** 1.2
  if (level <= 0.005) return null
  if (!radio.works) return null
  const r = radio.reception
  const song = r.station === 987 ? r.clarity : 0
  const talk = r.station && r.station !== 987 ? r.clarity : 0
  return { music: song, talk, hiss: Math.max(0.06, 0.75 - r.clarity * 0.85), level, muffle, pan }
}

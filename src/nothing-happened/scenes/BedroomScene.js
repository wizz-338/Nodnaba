import { EPISODE } from '../data/gameConfig.js'
import { INTRO } from '../data/dialogue.js'
import { unreadCount } from '../data/phone.js'
import RoomScene from './RoomScene.js'

// the opening, in seconds: each line comes in, then the room slowly brightens
const LINE_AT = [0.9, 3.0]
const WAKE_AT = 6.0
const WAKE_FOR = 2.8

// The bedroom, and what only happens here: the opening lines and the alarm.
export default class BedroomScene extends RoomScene {
  static map = 'bedroom'

  start() {
    this.introT = 0
    this.phoneObject = this.map.objects.find((o) => o.id === 'phone')
    const { stage } = this.progress
    if (stage === 'intro') this.startIntro()
    else if (stage === 'alarm') this.startAlarm()
    else this.startFree()
  }

  startIntro() {
    this.player.pose = 'sit'
    this.player.x = this.map.spawn.sit
    this.darkness = 1
    this.engine.audio.setLoops([])
    this.engine.setUI({ mode: 'intro', intro: { lines: INTRO, count: 0 } })
  }

  startAlarm() {
    this.progress.stage = 'alarm'
    this.player.pose = 'sit'
    this.player.x = this.map.spawn.sit
    this.darkness = 0
    this.engine.audio.setLoops([...this.map.sounds, 'alarm'])
    this.engine.setUI({ mode: 'alarm', intro: null, prompt: { id: 'alarm', label: '알람 끄기' } })
    this.engine.commit()
  }

  stopAlarm() {
    this.player.pose = null
    this.player.x = this.map.spawn.stand
    this.progress.stage = 'free'
    this.engine.audio.play('tap')
    this.startFree()
    this.engine.commit()
  }

  startFree() {
    this.engine.audio.setLoops(this.map.sounds)
    this.engine.setUI({ mode: 'play', prompt: null, hint: this.hint() })
    if (!this.progress.flags['episode1:title']) {
      this.progress.flags['episode1:title'] = true
      this.engine.caption(EPISODE)
    }
  }

  // the controls, until the messages have been looked at once
  hint() {
    return !this.progress.flags.openedPhone ? { unread: unreadCount(this.progress) } : null
  }

  action(name, repeat) {
    const { mode } = this.engine.ui
    const press = (name === 'interact' || name === 'advance') && !repeat
    if (mode === 'intro') {
      if (press && this.introT > 0.3) this.introT = Math.max(this.introT, WAKE_AT)
      return true
    }
    if (mode === 'alarm') {
      if (press) this.stopAlarm()
      return true
    }
    return super.action(name, repeat)
  }

  update(dt) {
    if (this.engine.ui.mode === 'intro') this.updateIntro(dt)
    super.update(dt)
  }

  updateIntro(dt) {
    if (this.engine.scenes.busy) return
    this.introT += dt
    const count = this.introT < WAKE_AT ? LINE_AT.filter((at) => this.introT >= at).length : 0
    if (count !== this.engine.ui.intro?.count) this.engine.setUI({ intro: { lines: INTRO, count } })
    const k = Math.min(1, Math.max(0, (this.introT - WAKE_AT) / WAKE_FOR))
    this.darkness = 1 - k * k * (3 - 2 * k)
    if (k >= 1) this.startAlarm()
  }

  promptObject(id) {
    return id === 'alarm' ? this.phoneObject : super.promptObject(id)
  }

  drawObject(ctx, o) {
    if (o !== this.phoneObject) return super.drawObject(ctx, o)
    const { art, ui } = this.engine
    const ringing = ui.mode === 'alarm'
    const shake = ringing && this.t % 1.6 < 0.8 ? Math.sin(this.t * 70) * 0.9 : 0
    art.draw(ctx, o.art, o.x + shake, o.y)
    if (!ringing && unreadCount(this.progress) === 0) return
    // a light on its screen: ringing, or messages waiting
    const a = ringing ? 0.55 + 0.35 * Math.sin(this.t * 6) : 0.22 + 0.14 * Math.sin(this.t * 2)
    const g = ctx.createRadialGradient(o.x + 11, o.y + 8, 1, o.x + 11, o.y + 8, 26)
    g.addColorStop(0, `rgba(214, 240, 255, ${a})`)
    g.addColorStop(1, 'rgba(214, 240, 255, 0)')
    ctx.fillStyle = g
    ctx.fillRect(o.x - 16, o.y - 20, 54, 54)
  }
}

import { VIEW } from '../data/gameConfig.js'
import { DIALOGUE, INTRO } from '../data/dialogue.js'
import { MAPS, resolveMap } from '../data/maps.js'
import { unreadCount } from '../data/phone.js'
import Camera from '../game/Camera.js'
import Player from '../game/Player.js'
import { drawClock, drawCurtain, drawLayer } from '../game/painters.js'
import AtmosphereSystem from '../systems/AtmosphereSystem.js'
import DialogueSystem from '../systems/DialogueSystem.js'
import InteractionSystem from '../systems/InteractionSystem.js'
import TimeSystem from '../systems/TimeSystem.js'

// the opening, in seconds: each line comes in, then the room slowly brightens
const LINE_AT = [0.9, 3.0]
const WAKE_AT = 6.0
const WAKE_FOR = 2.8
const ROOM_SOUNDS = ['bgm-bedroom', 'wind', 'birds', 'clock', 'car', 'curtain']

export default class BedroomScene {
  constructor(engine) {
    this.engine = engine
    this.t = 0
    this.introT = 0
    this.darkness = 0
  }

  enter() {
    const { engine } = this
    const p = (this.progress = engine.save.progress)
    this.map = resolveMap(MAPS.bedroom, p.era)
    this.time = new TimeSystem(p.time)
    this.player = new Player({ x: p.player.x ?? this.map.spawn.sit, facing: p.player.facing, bounds: this.map.bounds })
    this.camera = new Camera(this.map.width, { still: engine.reducedMotion })
    this.air = new AtmosphereSystem({ width: this.map.width, window: this.map.window, panes: this.map.lights, minutes: this.time.lightMinutes })
    this.reach = new InteractionSystem(this.map.objects)
    this.talk = new DialogueSystem(DIALOGUE)
    this.phoneObject = this.map.objects.find((o) => o.id === 'phone')
    engine.setUI({ menu: null, phone: false, dialogue: null, prompt: null, intro: null, hint: null })
    if (p.stage === 'intro') this.startIntro()
    else if (p.stage === 'alarm') this.startAlarm()
    else this.startFree()
    this.camera.snap(this.player)
  }

  exit() {
    this.engine.setUI({ phone: false, dialogue: null, prompt: null, intro: null, hint: null })
  }

  // ---- the story's steps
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
    this.engine.audio.setLoops([...ROOM_SOUNDS, 'alarm'])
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
    this.engine.audio.setLoops(ROOM_SOUNDS)
    this.engine.setUI({ mode: 'play', hint: this.hint() })
  }

  // the controls, until the messages have been looked at once
  hint() {
    return !this.progress.flags.openedPhone ? { unread: unreadCount(this.progress) } : null
  }

  // ---- input; true = used
  action(name, repeat) {
    const { mode, phone } = this.engine.ui
    if (mode === 'intro') {
      if ((name === 'advance' || name === 'interact') && !repeat && this.introT > 0.3) this.introT = Math.max(this.introT, WAKE_AT)
      return true
    }
    if (mode === 'alarm') {
      if ((name === 'interact' || name === 'advance') && !repeat) this.stopAlarm()
      return true
    }
    if (mode === 'dialogue') {
      if (this.talk.line?.choices && this.talk.complete) return name === 'phone'
      if ((name === 'interact' || name === 'advance') && !repeat) this.advance()
      return true
    }
    if (name === 'phone') {
      if (!repeat) this.setPhone(!phone)
      return true
    }
    if (phone) return false // the phone's own buttons get the keys
    if (name === 'interact' && !repeat) this.use()
    return true
  }

  use() {
    const target = this.reach.update(this.player.x)
    if (!target || this.engine.ui.mode !== 'play' || this.engine.ui.phone) return
    const { type, id } = target.use.action
    this.engine.audio.play('tap')
    if (type === 'phone') this.setPhone(true)
    else if (type === 'dialogue' && this.talk.start(id, (choice) => this.talkEnded(id, choice))) {
      this.player.vx = 0
      this.engine.setUI({ mode: 'dialogue', prompt: null, dialogue: this.talk.view })
    }
  }

  advance() {
    this.talk.advance()
    if (this.talk.active) this.engine.setUI({ dialogue: this.talk.view })
  }

  choose(id) {
    if (this.talk.choose(id) && this.talk.active) this.engine.setUI({ dialogue: this.talk.view })
  }

  talkEnded(id, choice) {
    this.progress.flags[`seen:${id}`] = true
    if (choice) this.progress.choices[id] = { id: choice, first: this.progress.choices[id]?.first || choice }
    if (!this.talk.active) this.engine.setUI({ mode: 'play', dialogue: null })
    this.engine.commit()
  }

  setPhone(open) {
    if (this.engine.ui.mode !== 'play') return
    this.player.vx = 0
    this.engine.input.clear()
    if (open) this.progress.flags.openedPhone = true
    this.engine.audio.play('tap')
    this.engine.setUI({ phone: open, prompt: null, hint: this.hint() })
    this.engine.commit()
  }

  // ---- every frame
  update(dt) {
    const { engine } = this
    const { mode, phone } = engine.ui
    this.t += dt
    if (mode === 'intro') this.updateIntro(dt)
    const free = mode === 'play' && !phone && !engine.scenes.busy
    if (this.player.update(dt, free ? engine.input.axis : 0)) engine.audio.play('footstep')
    this.camera.update(dt, this.player)
    this.time.update(dt)
    this.air.update(dt, this.time.lightMinutes)

    if (mode === 'dialogue') {
      const before = this.talk.view
      this.talk.update(dt)
      const now = this.talk.view
      if (now && (now.shown !== before.shown || now.complete !== before.complete)) engine.setUI({ dialogue: now })
    }
    if (free) {
      const o = this.reach.update(this.player.x)
      if ((o?.id || null) !== (engine.ui.prompt?.id || null)) engine.setUI({ prompt: o && { id: o.id, label: o.use.label } })
    }
    this.placePrompt()

    this.progress.player.x = Math.round(this.player.x * 10) / 10
    this.progress.player.facing = this.player.facing
    this.progress.time = { minutes: this.time.minutes, light: Math.round(this.time.light * 100) / 100 }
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

  placePrompt() {
    const id = this.engine.ui.prompt?.id
    const o = id === 'alarm' ? this.phoneObject : id && this.reach.target
    if (o?.use) this.engine.movePrompt((o.use.at - this.camera.x) / VIEW.w, o.use.promptY / VIEW.h)
  }

  // ---- drawing, layer by layer (the numbers are the layers' `depth`)
  draw(ctx) {
    const { art, snap } = this.engine
    const { map, t } = this
    const cam = snap(this.camera.x)
    const win = map.window

    ctx.save()
    ctx.beginPath()
    ctx.rect(win.x - cam, win.y, win.w, win.h)
    ctx.clip()
    for (const l of map.layers) if (l.window) drawLayer(ctx, art, l, cam, t, snap)
    ctx.restore()
    for (const l of map.layers) if (!l.window && !l.front) drawLayer(ctx, art, l, cam, t, snap)

    ctx.save()
    ctx.translate(-cam, 0)
    for (const o of map.objects) {
      if (!o.art) continue
      if (o.draw === 'curtain') drawCurtain(ctx, art, o, t, snap)
      else if (o.draw === 'clock') drawClock(ctx, art, o, this.time.minutes, t)
      else if (o === this.phoneObject) this.drawPhone(ctx, o)
      else art.draw(ctx, o.art, o.x, o.y)
    }
    this.player.draw(ctx, art)
    ctx.restore()

    for (const l of map.layers) if (l.front) drawLayer(ctx, art, l, cam, t, snap)
    ctx.save()
    ctx.translate(-cam, 0)
    this.air.draw(ctx, cam)
    ctx.restore()
  }

  drawPhone(ctx, o) {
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

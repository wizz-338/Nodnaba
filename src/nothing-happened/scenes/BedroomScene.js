import { EPISODE, VIEW } from '../data/gameConfig.js'
import { INTRO } from '../data/dialogue.js'
import { CALL, ROUTINE, SLEEP, VIEW as WINDOW_VIEW } from '../data/dialogue-night.js'
import { unreadCount } from '../data/phone.js'
import { drawNightView, glow, STRING_LIGHTS } from '../game/nightView.js'
import { checkOrder, moments, sketchSubjects, SKETCH } from '../systems/DayReflectionSystem.js'
import RoomScene from './RoomScene.js'

// ---- DEV 0.0.8: the room at night (EPISODE 07) and the chapter's end
const DAY = 'event_day_reflection_2026'
const ENDING = 'event_chapter01_ending'
const RING_AFTER = 14 // seconds at home (free to move) before mother calls
const SCENIC_HOLD = 1.2 // as on the hill: a key still held from the talk does not end the view at once
// the room's light: [tint multiplied over the room, moonlight through the panes]
const LIGHTS = {
  on: [236, 224, 214],
  lamp: [124, 120, 184],
  moon: [92, 96, 168],
  closed: [72, 74, 140],
}
const LAMP = { x: 928, y: 222 } // the desk lamp's head (objects/desk)
// the chapter's end, in seconds from when sleep is chosen (all of it can be skipped)
// DEV 0.0.9: how near the view starts (x the normal), and how long it takes to widen (s)
const VIEW_NEAR = 1.6
const WIDEN_FOR = 16
const VIEW_FOCUS = [330, 262] // the villas' lit windows and the alley below them
export const ENDING_AT = { lie: 0, dark: 2.2, moon: 4.2, toWindow: 7.5, view: 11, date: 20, line: 25, end: 31, next: 37, done: 45 }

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
    if (this.map.time === 'night') return this.startNight()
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
    if (this.night) {
      if (mode === 'call') {
        if (press) this.callAnswer()
        return true
      }
      if (mode === 'scenic') {
        if (press) this.endScenic()
        return true
      }
      if (mode === 'ending') {
        if (press) this.skipEnding()
        return true
      }
      if (mode === 'chapter') return false // the screen's own buttons
      // sitting on the bed: a step either way stands up
      if (this.player.pose === 'sit' && (name === 'left' || name === 'right') && this.free) {
        this.player.pose = null
        this.player.x = this.map.spawn.stand
      }
    }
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
    if (this.night) this.updateNight(dt)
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
    if (this.night && o.id === 'bed' && this.asleep) return this.engine.art.draw(ctx, 'objects/bed-sleeping', o.x, o.y)
    if (o !== this.phoneObject) return super.drawObject(ctx, o)
    const { art, ui } = this.engine
    const ringing = ui.mode === 'alarm' || ui.mode === 'call'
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

  // ====================================================================== DEV 0.0.8: the night
  get night() {
    return this.map.time === 'night'
  }

  startNight() {
    const { engine, progress: p } = this
    this.player.pose = null
    this.viewK = 0
    this.lampK = this.story.check({ is: ['room', 'lamp', 'on'] }) ? 1 : 0
    this.roomK = this.story.check({ is: ['room', 'light', 'on'] }) ? 1 : 0
    this.tint = null
    this.music()
    engine.setUI({ mode: 'play', prompt: null, hint: null, call: null, ending: null })
    const ch = p.objects.chapter_01
    if (ch?.chapterCompleted) {
      // the chapter is over: its screen, or its end again if it was never seen through
      if (ch.endingSeen) return this.showChapter()
      return this.startEnding()
    }
    if (!p.flags['home:arrived']) {
      p.flags['home:arrived'] = true
      this.story.run([{ event: [ROUTINE, 'home'] }])
      engine.after(0.7, () => engine.scenes.current === this && this.free && this.say('home-arrive'))
    }
    // mother calls once, a little after coming in; a call that was ringing when the page
    // closed rings again (the same call, never a second one)
    const call = this.story.events.state(CALL)
    this.ringIn = call === 'not_started' ? RING_AFTER : call === 'ringing' ? 1.5 : null
    engine.commit()
  }

  music(on = true) {
    this.engine.audio.setLoops(on ? [...this.map.sounds, 'theme_unknown_song_night'] : this.map.sounds)
  }

  // what is switched on (and, at the chapter's end, what goes off)
  lightNow() {
    const is = (k, v) => this.story.check({ is: ['room', k, v] })
    const closed = is('curtain', 'closed')
    const dark = this.asleep && this.endT >= ENDING_AT.dark
    const room = is('light', 'on') && !dark
    const lamp = is('lamp', 'on') && !dark
    const tint = room ? LIGHTS.on : lamp ? LIGHTS.lamp : closed ? LIGHTS.closed : LIGHTS.moon
    const moon = room ? 0.04 : this.asleep && this.endT >= ENDING_AT.moon ? (closed ? 0.14 : 0.42) : closed ? 0 : 0.22
    return { tint, room, lamp, moon }
  }

  updateNight(dt) {
    const { engine } = this
    const want = this.lightNow()
    const k = Math.min(1, dt * 3)
    this.tint = this.tint ? this.tint.map((v, i) => v + (want.tint[i] - v) * k) : [...want.tint]
    this.lampK += ((want.lamp ? 1 : 0) - this.lampK) * k
    this.roomK += ((want.room ? 1 : 0) - this.roomK) * k
    this.air.fixed = { tint: this.tint.map(Math.round), sun: [178, 188, 255], strength: want.moon, lean: 0, keepWindow: true }
    if (this.ringIn != null && this.free) {
      this.ringIn -= dt
      if (this.ringIn <= 0) {
        this.ringIn = null
        this.ring()
      }
    }
    const mode = engine.ui.mode
    const view = mode === 'scenic' || mode === 'chapter' ? 1 : this.endingView()
    this.viewK += (view - this.viewK) * Math.min(1, dt * (mode === 'chapter' ? 6 : 1.6))
    if (engine.ui.scenic && !engine.ui.scenic.ready && this.t - this.scenicAt >= SCENIC_HOLD) engine.setUI({ scenic: { ...engine.ui.scenic, ready: true } })
    if (mode === 'ending') this.updateEnding(dt)
  }

  draw(ctx) {
    if (!this.night) return super.draw(ctx)
    // (DEV 0.0.9: within a hundredth of either end the other picture is not drawn at all; the view
    // used to keep the whole room drawn under it for seconds while it faded in to 99.9%)
    const k = this.viewK > 0.99 ? 1 : this.viewK
    if (k < 1) {
      super.draw(ctx)
      this.drawLights(ctx)
    }
    if (k > 0.01) {
      if (!this.viewBuffer && this.engine.doc?.createElement) this.viewBuffer = this.engine.doc.createElement('canvas')
      drawNightView(ctx, this.engine.art, this.t, { look: this.lookUp(), pan: this.viewPan(), alpha: k, zoom: this.viewZoom(), focus: VIEW_FOCUS, buffer: this.viewBuffer })
    }
  }

  // DEV 0.0.9: the chapter's end opens close on the villas and the alley, then slowly widens
  // until the whole town is there, window after window; the rest of the view as before
  viewZoom() {
    if (!this.asleep || this.engine.ui.mode !== 'ending') return 1
    const p = Math.min(1, Math.max(0, (this.endT - ENDING_AT.view) / WIDEN_FOR))
    const e = p < 0.5 ? 4 * p * p * p : 1 - (-2 * p + 2) ** 3 / 2
    return Math.max(1, VIEW_NEAR + (1 - VIEW_NEAR) * e)
  }

  viewPan() {
    return 180 + (this.endT || 0) * 1.5
  }

  // the room's own small lights at night (added on top of its colours)
  drawLights(ctx) {
    const { snap } = this.engine
    const dim = this.asleep && this.endT >= ENDING_AT.dark ? 0.45 : 1
    ctx.save()
    ctx.translate(-snap(this.camera.x), -snap(this.camera.y))
    ctx.globalCompositeOperation = 'screen'
    for (const b of STRING_LIGHTS) glow(ctx, b.x, b.y, 12, '255, 214, 150', 0.5 * (1 - this.roomK * 0.6) * dim)
    glow(ctx, LAMP.x, LAMP.y, 160, '255, 208, 150', 0.5 * this.lampK)
    glow(ctx, LAMP.x - 6, LAMP.y + 30, 70, '255, 232, 196', 0.34 * this.lampK)
    if (this.roomK > 0.01) glow(ctx, 600, -60, 560, '255, 236, 212', 0.2 * this.roomK)
    ctx.restore()
  }

  endingView() {
    if (!this.asleep) return 0
    return Math.min(1, Math.max(0, (this.endT - ENDING_AT.view) / 2.6))
  }

  lookUp() {
    if (this.engine.ui.mode === 'chapter') return 0.55
    if (!this.asleep) return 0.12
    // DEV 0.0.9: first down at the villas and the alley; up to the town as the view widens; at
    // the end a little higher, the sky over it all
    const p = Math.min(1, Math.max(0, (this.endT - ENDING_AT.view) / WIDEN_FOR))
    const e = p < 0.5 ? 4 * p * p * p : 1 - (-2 * p + 2) ** 3 / 2
    const up = Math.min(1, Math.max(0, (this.endT - ENDING_AT.view - WIDEN_FOR) / 10))
    return -0.9 + 0.75 * e + 0.5 * up * up * (3 - 2 * up)
  }

  act(what, arg) {
    const f = this[`act_${what.replace(/-/g, '_')}`]
    if (f) f.call(this, arg)
  }

  // what was done at home tonight, in order (for the record; nothing needs any of it)
  routine(what) {
    this.story.run([{ append: [ROUTINE, 'done', what] }, { event: [ROUTINE, 'settled'] }])
    this.engine.commit()
  }

  act_switch() {
    const on = !this.story.check({ is: ['room', 'light', 'on'] })
    this.story.run([{ set: ['room', 'light', on ? 'on' : 'off'] }, { sound: 'switch' }])
    this.routine(on ? 'light-on' : 'light-off')
  }

  act_lamp(v) {
    this.story.run([{ set: ['room', 'lamp', v === 'on' ? 'on' : 'off'] }, { sound: 'switch' }])
    this.routine(v === 'on' ? 'lamp-on' : 'lamp-off')
  }

  act_curtain(v) {
    this.story.run([{ set: ['room', 'curtain', v === 'closed' ? 'closed' : 'open'] }, { sound: 'curtain-pull' }])
    this.routine(v === 'closed' ? 'curtain-closed' : 'curtain-open')
  }

  act_bag() {
    this.story.run([{ set: ['room', 'bag', 'down'] }, { sound: 'bag-down' }])
    this.routine('bag')
    this.say('night-bag')
  }

  act_coat() {
    this.story.run([{ set: ['room', 'coat', 'hung'] }, { sound: 'coat-hang' }])
    this.routine('coat')
    this.say('night-coat')
  }

  act_drink() {
    this.story.run([{ sound: 'drink' }])
    this.routine('water')
    this.say('night-drink')
  }

  act_phone_look() {
    this.routine('phone')
  }

  act_bed_sit() {
    this.player.pose = 'sit'
    this.player.x = this.map.spawn.sit
    this.player.facing = 1
    this.story.run([{ sound: 'bed-sit' }])
    this.routine('bed')
    this.say('night-bed-sat')
  }

  // ---- the window: as long as one likes (E or Esc to leave, once it is ready)
  act_night_view() {
    const { engine } = this
    this.player.vx = 0
    engine.input.clear()
    this.scenicAt = this.t
    engine.setUI({ mode: 'scenic', prompt: null, scenic: { phase: 'night', photo: false, ready: false }, gazeLine: null })
    this.story.run([{ event: [WINDOW_VIEW, 'looked'] }, { memory: 'memory_night_outside_window' }])
    this.routine('window')
    if (!this.progress.flags['seen:night-view']) engine.after(2.6, () => engine.ui.mode === 'scenic' && engine.setUI({ gazeLine: '불이 켜진 창이 몇 개 남아 있다.' }))
  }

  endScenic() {
    const { engine } = this
    if (engine.ui.mode !== 'scenic' || this.t - this.scenicAt < SCENIC_HOLD) return
    this.progress.flags['seen:night-view'] = true
    engine.setUI({ mode: 'play', scenic: null, gazeLine: null })
    engine.commit()
  }

  // ---- mother's call (event_mother_call_night_2026)
  ring() {
    const { engine } = this
    if (!this.free) {
      this.ringIn = 2
      return
    }
    this.player.vx = 0
    engine.input.clear()
    this.story.run([{ event: [CALL, 'ringing'] }])
    engine.audio.setLoops([...this.map.sounds, 'ring', 'vibrate'])
    engine.setUI({ mode: 'call', prompt: null, call: { who: '엄마', state: 'ringing' } })
    engine.commit()
  }

  callAnswer() {
    if (this.engine.ui.mode !== 'call') return
    this.music()
    this.engine.setUI({ mode: 'play', call: { who: '엄마', state: 'talking' } })
    this.story.run([{ record: [CALL, 'answered', 'ringing'] }])
    this.routine('call')
    this.say('mom-call')
  }

  callLater(declined = false) {
    if (this.engine.ui.mode !== 'call') return
    this.music()
    this.engine.setUI({ mode: 'play', call: null })
    this.story.run([{ event: [CALL, declined ? 'declined' : 'later'] }])
    this.engine.commit()
  }

  act_call_mother() {
    if (this.story.events.is(CALL, 'talked')) return this.say('night-called')
    this.story.run([{ record: [CALL, 'calledBack', true] }])
    this.engine.setUI({ call: { who: '엄마', state: 'talking' } })
    this.routine('call')
    this.say('mom-call-back', [{ talk: 'mom-call' }])
  }

  act_call_done(answer) {
    this.story.run([{ record: [CALL, 'answer', answer] }, { event: [CALL, 'talked'] }, { memory: 'memory_mothers_voice' }, { sound: 'call-end' }])
    this.engine.setUI({ call: null })
    this.say('mom-call-over')
  }

  // ---- the sketchbook: tonight's page (only what was seen and met), the day in order
  act_sketch_ready() {
    const { view, people } = sketchSubjects(this.story)
    this.progress.flags['today:saw'] = !!view
    this.progress.flags['today:met'] = people.length > 0
  }

  act_sketch(kind) {
    const { view, people } = sketchSubjects(this.story)
    const page =
      kind === 'view' && view ? { kind, id: view.id, title: view.title, image: view.image } : kind === 'people' && people.length ? { kind, title: SKETCH.people.title, image: SKETCH.people.image, people } : { kind: 'nothing', title: SKETCH.nothing.title, image: SKETCH.nothing.image }
    const book = (this.progress.objects.sketchbook ||= {})
    book.today = 'kept'
    book.page = page
    this.story.run([{ record: [DAY, 'sketch', page.kind] }, { sound: 'paper' }])
    this.routine('sketch')
    this.engine.push({ type: 'sketch-page' })
  }

  act_sketch_page() {
    this.engine.push({ type: 'sketch-page' })
  }

  act_day_trace() {
    this.engine.push({ type: 'day-trace' })
  }

  // the day put in order (systems/DayReflectionSystem.js): no wrong moments, only a wrong order
  dayTrace(ids) {
    const list = moments(this.story)
    const ok = ids.length > 0 && ids.every((id) => list.some((m) => m.id === id)) && checkOrder(ids)
    if (!ok) {
      this.story.run([{ event: [DAY, 'tried'] }])
      const r = this.story.events.ensure(DAY)
      if (r) r.tries = (r.tries || 0) + 1
      this.engine.commit()
      return { ok: false, text: '순서가 조금 뒤섞인 것 같다. 아침부터 차례로 떠올려 보자.' }
    }
    this.story.run([{ solve: 'puzzle_day_reflection_2026' }, { event: [DAY, 'kept'] }, { record: [DAY, 'picked', ids] }, { memory: 'memory_fragments_of_today' }, { sound: 'link' }])
    this.routine('trace')
    return { ok: true, text: '오늘 하루가 차례로 떠올랐다.' }
  }

  // ---- sleep (event_sleep_2026) and the chapter's end (event_chapter01_ending)
  act_sleep_ask() {
    this.story.run([{ event: [SLEEP, 'asked'] }])
    this.engine.push({ type: 'sleep' })
  }

  sleepCancel() {
    if (this.engine.top?.type === 'sleep') this.engine.pop()
    this.say('night-sleep-cancel')
  }

  sleep() {
    const { engine, progress: p, story } = this
    if (this.asleep || p.objects.chapter_01?.chapterCompleted) return
    engine.setStack([])
    // the save as it was just before sleeping, kept apart (a new copy, never over an older one)
    engine.commit()
    const backup = engine.save.copy('chapter01')
    const call = story.events.ensure(CALL)
    const routine = story.events.ensure(ROUTINE)
    const day = story.events.ensure(DAY)
    p.objects.chapter_01 = {
      chapterId: 'chapter_01',
      era: '2026',
      chapterCompleted: true,
      completedAt: new Date().toISOString(),
      completedWhen: engine.when,
      endingSeen: false,
      reflectionState: { state: day?.state || 'not_started', picked: day?.notes?.picked || [], sketch: p.objects.sketchbook?.page?.kind || null },
      motherCallState: { state: call?.state || 'not_started', topic: call?.notes?.topic || null, answer: call?.notes?.answer || null, calledBack: !!call?.notes?.calledBack },
      nightRoutineState: { state: routine?.state || 'not_started', done: routine?.notes?.done || [] },
      chapterTransitionPending: true,
      backup,
    }
    story.run([{ event: [SLEEP, 'slept'] }, { event: [ENDING, 'started'] }, { flag: 'chapter01:done' }])
    // the chapter's own memory, without a note over the ending (it is in the notebook)
    story.memories.add('memory_ordinary_day', engine.when)
    engine.commit()
    this.startEnding()
  }

  startEnding({ replay = false } = {}) {
    const { engine } = this
    engine.setStack([])
    if (engine.ui.phone) engine.setPhone(false)
    this.asleep = true
    this.replay = replay
    this.endT = 0
    this.musicOn = false
    this.panned = false
    this.player.hidden = true
    this.player.vx = 0
    this.camera.held = false
    this.camera.snap(this.player)
    engine.input.clear()
    engine.audio.setLoops(['room-night', 'clock'])
    engine.setUI({ mode: 'ending', prompt: null, dialogue: null, call: null, scenic: null, gazeLine: null, hint: null, ending: { step: 'room' }, skip: true })
  }

  updateEnding(dt) {
    this.endT += dt
    const A = ENDING_AT
    const t = this.endT
    const step = t >= A.next ? 'next' : t >= A.end ? 'end' : t >= A.line ? 'line' : t >= A.date ? 'date' : 'room'
    if (step !== this.engine.ui.ending?.step) this.engine.setUI({ ending: { step } })
    if (t >= A.moon && !this.musicOn) {
      this.musicOn = true
      this.engine.audio.setLoops(['room-night', 'theme_unknown_song_night'])
    }
    if (t >= A.toWindow && !this.panned) {
      this.panned = true
      this.camera.pan({ x: 200, time: 3.2 })
    }
    if (t >= A.done) this.finishEnding()
  }

  skipEnding() {
    if (this.engine.ui.mode !== 'ending' || this.endT < 0.8) return
    this.finishEnding()
  }

  finishEnding() {
    const ch = this.progress.objects.chapter_01
    if (!this.replay && ch) {
      ch.endingSeen = true
      this.story.run([{ event: [ENDING, 'seen'] }])
    }
    this.engine.commit()
    this.showChapter()
  }

  showChapter() {
    this.asleep = true
    this.player.hidden = true
    this.viewK = 1
    this.camera.held = false
    this.engine.audio.setLoops(['room-night', 'theme_unknown_song_night'])
    this.engine.setUI({ mode: 'chapter', ending: null, skip: false, prompt: null, dialogue: null, call: null, hint: null })
  }

  act_replay_ending() {
    if (this.engine.ui.mode === 'chapter') this.startEnding({ replay: true })
  }
}

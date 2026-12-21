import { VIEW } from '../data/gameConfig.js'
import { DIALOGUE } from '../data/dialogue.js'
import { MAPS, resolveMap } from '../data/maps.js'
import Camera from '../game/Camera.js'
import Player from '../game/Player.js'
import { drawClock, drawCurtain, drawLayer } from '../game/painters.js'
import AtmosphereSystem from '../systems/AtmosphereSystem.js'
import DialogueSystem from '../systems/DialogueSystem.js'
import InteractionSystem from '../systems/InteractionSystem.js'
import TimeSystem from '../systems/TimeSystem.js'

// A place one walks about in: everything about it comes from data/maps.js. A new
// place is a new map and `class X extends RoomScene { static map = 'x' }`.
export default class RoomScene {
  constructor(engine) {
    this.engine = engine
    this.t = 0
    this.darkness = 0
    this.glow = {} // object id -> how bright its light is by now
  }

  enter() {
    const { engine } = this
    const p = (this.progress = engine.save.progress)
    this.story = engine.story
    this.map = resolveMap(MAPS[this.constructor.map], p.era)
    for (const o of Object.values(p.objects)) delete o.now // passing states end with the visit
    this.time = new TimeSystem(p.time)
    const { min, max } = this.map.bounds
    const x = Math.min(max, Math.max(min, p.player.x ?? this.map.spawn.stand))
    this.player = new Player({ x, facing: p.player.facing, bounds: this.map.bounds })
    this.camera = new Camera(this.map.width, { still: engine.reducedMotion })
    this.air = new AtmosphereSystem({ width: this.map.width, window: this.map.window, panes: this.map.lights, minutes: this.time.lightMinutes })
    this.reach = new InteractionSystem(this.map.objects)
    this.talk = new DialogueSystem(DIALOGUE)
    engine.setUI({ mode: 'play', menu: null, stack: [], phone: false, dialogue: null, prompt: null, intro: null, hint: null })
    this.start()
    this.camera.snap(this.player)
  }

  start() {
    this.engine.audio.setLoops(this.map.sounds)
  }

  exit() {
    this.engine.setUI({ stack: [], phone: false, dialogue: null, prompt: null, intro: null, hint: null })
  }

  get placeName() {
    return this.map.name
  }

  // ---- input; true = used
  action(name, repeat) {
    const { ui } = this.engine
    if (ui.mode === 'cut') return true
    if (ui.mode === 'dialogue') {
      if (this.talk.line?.choices && this.talk.complete) return ['phone', 'inventory', 'notebook', 'hint'].includes(name)
      if ((name === 'interact' || name === 'advance') && !repeat) this.advance()
      return true
    }
    if (['phone', 'inventory', 'notebook', 'hint'].includes(name)) {
      if (!repeat) this.engine.toggle(name)
      return true
    }
    if (ui.stack.length) {
      // the panel's own buttons get the keys; Space reads on in a close-up
      if (name !== 'advance' || !this.story.inspection.hasMore) return false
      if (!repeat) this.story.inspection.next()
      return true
    }
    if (name === 'interact' && !repeat) this.use()
    return true
  }

  use() {
    const target = this.reach.update(this.player.x)
    const { ui, audio } = this.engine
    if (!target || ui.mode !== 'play' || ui.stack.length) return
    audio.play('tap')
    this.player.vx = 0
    const { use } = target
    const { hand } = this.story.bag
    if (hand && use.item?.[hand]) this.story.run(use.item[hand])
    else {
      this.story.run(use.do)
      // the wrong thing in hand is only remarked on; it is never lost
      if (hand && this.engine.top?.type === 'inspect') this.story.inspection.say(['이건 여기에 쓰는 게 아닌 것 같다.', ...this.engine.top.say])
    }
  }

  // ---- talking
  say(id, then) {
    if (!this.talk.start(id, (choice) => this.talkEnded(id, choice, then))) return
    this.player.vx = 0
    this.engine.setUI({ mode: 'dialogue', prompt: null, dialogue: this.talk.view })
  }

  advance() {
    this.talk.advance()
    if (this.talk.active) this.engine.setUI({ dialogue: this.talk.view })
  }

  choose(id) {
    if (this.talk.choose(id) && this.talk.active) this.engine.setUI({ dialogue: this.talk.view })
  }

  talkEnded(id, choice, then) {
    this.progress.flags[`seen:${id}`] = true
    if (choice) this.progress.choices[id] = { id: choice, first: this.progress.choices[id]?.first || choice }
    if (this.talk.active) return
    this.engine.setUI({ mode: 'play', dialogue: null })
    if (then) this.story.run(then)
    this.engine.commit()
  }

  // ---- every frame
  get free() {
    const { ui, scenes } = this.engine
    return ui.mode === 'play' && !ui.stack.length && !scenes.busy
  }

  update(dt) {
    const { engine } = this
    this.t += dt
    const { free } = this
    if (this.player.update(dt, free ? engine.input.axis : 0)) engine.audio.play('footstep')
    this.camera.update(dt, this.player)
    this.time.update(dt)
    this.air.update(dt, this.time.lightMinutes)
    for (const o of this.map.objects) {
      if (o.glow) this.glow[o.id] = this.story.check(o.glow.if) ? Math.min(1, (this.glow[o.id] || 0) + dt / 1.3) : 0
    }

    if (engine.ui.mode === 'dialogue') {
      const before = this.talk.view
      this.talk.update(dt)
      const now = this.talk.view
      if (now && (now.shown !== before.shown || now.complete !== before.complete)) engine.setUI({ dialogue: now })
    }
    if (free) {
      const come = this.map.arrive?.find((a) => this.player.x >= a.x && this.story.check(a.if))
      if (come) this.story.run(come.do)
      else {
        const o = this.reach.update(this.player.x)
        if ((o?.id || null) !== (engine.ui.prompt?.id || null)) engine.setUI({ prompt: o && { id: o.id, label: o.use.label } })
      }
    }
    this.placePrompt()
    this.remember()
  }

  // where one stands goes into the save, except while leaving for somewhere else
  remember() {
    const { progress: p, player, time } = this
    if (this.engine.scenes.busy) return
    p.player.x = Math.round(player.x * 10) / 10
    p.player.facing = player.facing
    p.time = { minutes: time.minutes, light: Math.round(time.light * 100) / 100 }
  }

  promptObject(id) {
    return id && this.reach.target
  }

  placePrompt() {
    const o = this.promptObject(this.engine.ui.prompt?.id)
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
    for (const o of map.objects) if (o.art && this.story.check(o.if)) this.drawObject(ctx, o)
    this.player.draw(ctx, art)
    for (const o of map.objects) if (this.glow[o.id]) this.drawGlow(ctx, o.glow, this.glow[o.id])
    ctx.restore()

    for (const l of map.layers) if (l.front) drawLayer(ctx, art, l, cam, t, snap)
    ctx.save()
    ctx.translate(-cam, 0)
    this.air.draw(ctx, cam)
    ctx.restore()
  }

  drawObject(ctx, o) {
    const { art, snap } = this.engine
    const now = o.states?.find((s) => this.story.check(s.if))?.art || o.art
    if (o.draw === 'curtain') drawCurtain(ctx, art, o, this.t, snap)
    else if (o.draw === 'clock') drawClock(ctx, art, o, this.time.minutes, this.t)
    else art.draw(ctx, now, o.x, o.y)
  }

  // warm light spreading from a point, e.g. an opened door
  drawGlow(ctx, { x, y, r }, k) {
    const a = k * k * (3 - 2 * k)
    const g = ctx.createRadialGradient(x, y, 8, x, y, r * (0.4 + 0.6 * a))
    g.addColorStop(0, `rgba(255, 240, 214, ${0.95 * a})`)
    g.addColorStop(0.35, `rgba(255, 222, 200, ${0.5 * a})`)
    g.addColorStop(1, 'rgba(255, 222, 200, 0)')
    ctx.save()
    ctx.globalCompositeOperation = 'screen'
    ctx.fillStyle = g
    ctx.fillRect(x - r, 0, r * 2, VIEW.h)
    ctx.restore()
  }
}

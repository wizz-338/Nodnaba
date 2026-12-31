import { TEXT_SPEEDS, VIEW } from '../data/gameConfig.js'
import { DIALOGUE } from '../data/dialogue.js'
import { MAPS, resolveMap, timeOf } from '../data/maps.js'
import { NPCS } from '../data/npcs.js'
import Camera from '../game/Camera.js'
import Player from '../game/Player.js'
import { drawClock, drawCurtain, drawLayer } from '../game/painters.js'
import AtmosphereSystem, { OutdoorAir } from '../systems/AtmosphereSystem.js'
import DialogueSystem from '../systems/DialogueSystem.js'
import InteractionSystem from '../systems/InteractionSystem.js'
import NpcSystem from '../systems/NpcSystem.js'
import TimeSystem from '../systems/TimeSystem.js'

const TOOLS = ['phone', 'inventory', 'notebook', 'hint']
// DEV 0.0.8: the light at night, as AtmosphereSystem's `light` (tint multiplied over all; no sun)
export const NIGHT_AIR = { tint: [255, 255, 255], sun: [150, 160, 230], strength: 0, lean: 0 }
export const ROOM_LIGHT = {
  room: { tint: [92, 96, 168], sun: [170, 180, 255], strength: 0.22, lean: 0 }, // the moon only (the lamps add to it)
  hall: { tint: [232, 218, 214], sun: [255, 226, 190], strength: 0, lean: 0 }, // the hall light on
  shop: { tint: [246, 232, 220], sun: [255, 232, 200], strength: 0, lean: 0 }, // the shop's lights, warm
}
const HEAR = 0.85 // how loud a sound with a place is at its own spot (times its own gain)

// A place one walks about in: everything about it comes from data/maps.js. A new
// place is a new map and `class X extends RoomScene { static map = 'x' }`.
export default class RoomScene {
  constructor(engine) {
    this.engine = engine
    this.t = 0
    this.darkness = 0
    this.glow = {} // object id -> how bright its light is by now
    this.talkingTo = null // the person being talked to, while a talk with them lasts
  }

  enter(params = {}) {
    const { engine } = this
    this.params = params // e.g. { entry: 'store' }: which way one came in
    const p = (this.progress = engine.save.progress)
    this.story = engine.story
    this.map = resolveMap(MAPS[this.constructor.map], p.era, timeOf(p))
    for (const o of Object.values(p.objects)) delete o.now // passing states end with the visit
    this.time = new TimeSystem(p.time)
    const { min, max } = this.map.bounds
    const x = Math.min(max, Math.max(min, p.player.x ?? this.map.spawn.stand))
    this.player = new Player({ x, facing: p.player.facing, bounds: this.map.bounds, feetY: this.map.floorY })
    if (this.map.playerArt) this.player.art = this.map.playerArt // DEV 0.0.8: the same person in night light
    this.camera = new Camera(this.map, { still: engine.reducedMotion })
    this.air = this.map.outdoor
      ? new OutdoorAir({ minutes: this.time.lightMinutes, makeCanvas: engine.doc?.createElement ? () => engine.doc.createElement('canvas') : null })
      : new AtmosphereSystem({ width: this.map.width, window: this.map.window, panes: this.map.lights, minutes: this.time.lightMinutes })
    // DEV 0.0.8: at night the light is the place's own, not the hour's (the street's night is
    // in its pictures; a room is lit by its lamps: scenes/BedroomScene.js changes it as it goes)
    if (this.map.air === 'night') this.air.fixed = NIGHT_AIR
    else if (this.map.light) this.air.fixed = ROOM_LIGHT[this.map.light] || ROOM_LIGHT.room
    this.reach = new InteractionSystem(this.map.objects)
    // the same person may be somewhere else here (data/npcs.js: at)
    const defs = this.map.npcs
      .map((id) => NPCS[id] && { ...NPCS[id], ...(NPCS[id].at?.[this.map.id] || {}), ...(this.map.npcAt?.[id] || {}) })
      .filter((d) => d && (d.era === p.era || !d.era) && this.story.check(d.if))
    this.npcs = new NpcSystem(defs)
    this.talk = new DialogueSystem(DIALOGUE, { check: this.story.check, era: p.era, onLine: (l) => this.onLine(l) })
    this.talk.speed = TEXT_SPEEDS[engine.save.textSpeed] ?? 1
    let seed = 9
    this.rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    this.emitters = (this.map.emitters || []).map((e) => ({ ...e, next: 1 + this.rand() * e.every[0] }))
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
    if (ui.mode === 'gaze') {
      if (!repeat && ['interact', 'advance', 'left', 'right'].includes(name)) this.endGaze()
      return true
    }
    if (ui.mode === 'dialogue') {
      if (this.talk.line?.choices && this.talk.complete) return TOOLS.includes(name)
      if ((name === 'interact' || name === 'advance') && !repeat) this.advance()
      return true
    }
    if (TOOLS.includes(name)) {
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
    if (name === 'next' && !repeat) this.nextTarget()
    return true
  }

  // Q: the next thing or person in reach
  nextTarget() {
    if (!this.free) return
    const o = this.reach.cycle()
    if (o) {
      this.engine.audio.play('tap')
      this.showPrompt(o)
    }
  }

  showPrompt(o) {
    const more = this.reach.near.length > 1
    this.engine.setUI({ prompt: o && { id: o.id, label: o.use.label, kind: o.kind || 'thing', name: o.use.name || null, more } })
  }

  // things, and the people about, that can be reached from here
  get targets() {
    return this.npcs.targets
  }

  use() {
    const target = this.reach.update(this.player.x, this.targets)
    const { ui, audio } = this.engine
    if (!target || ui.mode !== 'play' || ui.stack.length) return
    audio.play('tap')
    this.player.vx = 0
    if (target.kind === 'npc') return this.greet(target.npc)
    const { use } = target
    const { hand } = this.story.bag
    if (hand && use.item?.[hand]) this.story.run(use.item[hand])
    else {
      this.story.run(use.do)
      // the wrong thing in hand is only remarked on; it is never lost
      if (hand && this.engine.top?.type === 'inspect') this.story.inspection.say(['이건 여기에 쓰는 게 아닌 것 같다.', ...this.engine.top.say])
    }
  }

  // talking to someone: they stop, both turn to each other
  greet(id) {
    const n = this.npcs.get(id)
    if (!n) return
    this.talkingTo = id
    this.npcs.talkTo(id, true)
    const side = this.player.x <= n.x ? -1 : 1 // which side of them one stands on
    this.player.facing = -side
    n.facing = side
    if (Math.abs(this.player.x - n.x) < 24) this.player.stepTo(n.x + side * 26, -side)
    this.story.run(n.def.talk) // the script is picked by how often they have talked before...
    const rec = (this.progress.npcs[id] ||= { talked: 0, last: null })
    rec.talked += 1 // ...so this is counted after
    rec.last = this.talk.id || rec.last
    if (!this.talk.active) this.release()
    this.engine.commit()
  }

  release() {
    if (this.talkingTo) this.npcs.talkTo(this.talkingTo, false)
    this.talkingTo = null
    for (const n of this.npcs.list) n.pose = null
  }

  // a line begins: the one saying it may move, and it may do something
  onLine(line) {
    if (line.npc) {
      const n = this.npcs?.get(line.npc)
      if (n) n.pose = line.act || 'talk'
    }
    if (line.do) this.story.run(line.do)
  }

  // ---- talking
  say(id, then) {
    if (!this.talk.start(id, (choice, finished, c) => this.talkEnded(id, choice, then, finished, c))) {
      if (then) this.story.run(then) // nothing to say here: go straight on
      return
    }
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

  talkEnded(id, choice, then, finished = true, c = null) {
    this.progress.flags[`seen:${id}`] = true
    if (choice) this.progress.choices[id] = { id: choice, first: this.progress.choices[id]?.first || choice }
    if (this.talk.active) return
    this.engine.setUI({ mode: 'play', dialogue: null })
    for (const n of this.npcs.list) n.pose = null
    if (c?.do) this.story.run(c.do)
    if (then) this.story.run(then)
    this.engine.commit()
  }

  // ---- looking up at the sky, for as long as one likes (outside only)
  // opts (DEV 0.0.5, all optional): { line: a thought shown once up there, memory,
  // flag, pass: minutes that go by, what: for the event record }
  gaze(opts = {}) {
    if (!this.map.outdoor || this.engine.ui.mode !== 'play') return
    this.player.vx = 0
    this.engine.input.clear()
    this.progress.flags['sky:looked'] = true
    this.gazeOpts = opts === true ? {} : opts
    this.engine.setUI({ mode: 'gaze', prompt: null, gazeLine: null })
    this.camera.pan({
      y: this.camera.minY,
      time: 3,
      done: () => {
        this.camera.held = this.engine.ui.mode === 'gaze'
        if (!this.camera.held) return
        const o = this.gazeOpts || {}
        const line = o.line && DIALOGUE[o.line]?.[0]?.text
        if (line) this.engine.setUI({ gazeLine: line })
        if (o.flag) this.progress.flags[o.flag] = true
        if (o.memory) this.story.run([{ memory: o.memory }])
      },
    })
  }

  endGaze() {
    if (this.engine.ui.mode !== 'gaze' || this.leaving) return
    this.leaving = true
    this.camera.skip()
    this.camera.held = false
    const o = this.gazeOpts || {}
    this.gazeOpts = null
    this.engine.setUI({ gazeLine: null })
    if (o.pass) this.story.run([{ pass: o.pass }, ...(o.what ? [{ append: ['event_bus_route_2026', 'waiting', o.what] }] : [])])
    this.camera.pan({
      y: this.camera.cfg.y,
      time: 1.8,
      done: () => {
        this.leaving = false
        if (this.engine.ui.mode === 'gaze') this.engine.setUI({ mode: 'play' })
      },
    })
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
    if (this.player.auto && engine.ui.mode !== 'dialogue') this.player.auto = null
    for (const n of this.npcs.update(dt, this.player)) this.hear('footstep', n.x, 220, 0.5)
    this.camera.update(dt, this.player)
    this.time.update(dt)
    this.air.update(dt, this.time.lightMinutes, this.camera.x, this.camera.y)
    this.sounds(dt)
    for (const o of this.map.objects) {
      if (o.glow) this.glow[o.id] = this.story.check(o.glow.if) ? Math.min(1, (this.glow[o.id] || 0) + dt / 1.3) : 0
    }
    // a talk, then a photo album: the person waits until both are over
    if (this.talkingTo && !this.talk.active && engine.ui.mode === 'play' && engine.top?.type !== 'album') this.release()

    if (engine.ui.mode === 'dialogue') {
      const before = this.talk.view
      this.talk.update(dt)
      const now = this.talk.view
      if (now && (now.shown !== before?.shown || now.complete !== before?.complete || now.text !== before?.text)) engine.setUI({ dialogue: now })
    }
    // a thing with `if` can be reached only while it holds (DEV 0.0.7)
    for (const o of this.reach.objects) if (o.if) o.live = this.story.check(o.if)
    if (free) {
      const come = this.map.arrive?.find((a) => this.player.x >= a.x && this.story.check(a.if))
      if (come) this.story.run(come.do)
      else {
        const o = this.reach.update(this.player.x, this.targets)
        const more = this.reach.near.length > 1
        if ((o?.id || null) !== (engine.ui.prompt?.id || null) || more !== !!engine.ui.prompt?.more) this.showPrompt(o)
      }
    }
    this.placePrompt()
    this.remember()
  }

  // a sound from a place: louder the nearer it is, from its side
  hear(name, x, range, gain = 1) {
    const d = Math.abs(x - this.player.x)
    if (d > range) return
    const k = (1 - d / range) ** 1.6
    this.engine.audio.play(name, { gain: HEAR * gain * k, pan: (x - this.player.x) / range })
  }

  // the place's sounds come now and then, on the game's own clock (so a pause stops them)
  sounds(dt) {
    for (const e of this.emitters) {
      e.next -= dt
      if (e.next > 0) continue
      e.next = e.every[0] + (e.every[1] - e.every[0]) * this.rand()
      this.hear(e.sound, e.x, e.range)
    }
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
    if (!o?.use) return
    const y = o.kind === 'npc' ? this.map.floorY - o.use.promptY : o.use.promptY
    this.engine.movePrompt((o.use.at - this.camera.x) / VIEW.w, (y - this.camera.y) / VIEW.h)
  }

  // ---- drawing, layer by layer (the numbers are the layers' `depth`)
  draw(ctx) {
    const { art, snap } = this.engine
    const { map, t } = this
    const cam = snap(this.camera.x)
    const camY = snap(this.camera.y)
    const win = map.window

    if (win) {
      ctx.save()
      ctx.beginPath()
      ctx.rect(win.x - cam, win.y - camY, win.w, win.h)
      ctx.clip()
      // (a moving bus keeps its own clock for what goes by its windows: it slows to a stop)
      for (const l of map.layers) if (l.window) drawLayer(ctx, art, l, cam, this.windowT ?? t, snap, camY)
      ctx.restore()
    }
    // a `hook` layer is drawn by the scene itself, between the others (the buses on the road)
    for (const l of map.layers) if (!l.window && !l.front) l.hook ? this.drawHook?.(ctx, l.hook, cam, camY) : drawLayer(ctx, art, l, cam, t, snap, camY)

    ctx.save()
    ctx.translate(-cam, -camY)
    for (const o of map.objects) if (o.art && !o.front && this.story.check(o.if)) this.drawObject(ctx, o)
    this.drawn = this.npcs.draw(ctx, art, map.floorY ?? this.player.feetY, cam, VIEW.w)
    // things someone stands behind (the shop's counter): after them, before the player
    for (const o of map.objects) if (o.art && o.front && this.story.check(o.if)) this.drawObject(ctx, o)
    this.player.draw(ctx, art)
    for (const o of map.objects) if (this.glow[o.id]) this.drawGlow(ctx, o.glow, this.glow[o.id])
    ctx.restore()

    for (const l of map.layers) if (l.front) l.hook ? this.drawHook?.(ctx, l.hook, cam, camY) : drawLayer(ctx, art, l, cam, t, snap, camY)
    if (map.outdoor) this.air.draw(ctx, camY)
    else {
      ctx.save()
      ctx.translate(-cam, 0)
      this.air.draw(ctx, cam)
      ctx.restore()
    }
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

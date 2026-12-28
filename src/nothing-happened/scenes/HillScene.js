import { VIEW } from '../data/gameConfig.js'
import SunsetSystem, { SunsetPainter, phaseAt } from '../systems/SunsetSystem.js'
import EveningScene, { HILL, PLACE } from './EveningScene.js'

// The sunset hill (DEV 0.0.7): mostly sky. The evening goes by while one is here
// (systems/SunsetSystem.js): a warm afternoon, gold, pink and purple, blue, then night
// with the city's lights coming on. Nobody is sent away when it is over.
// "하늘 보기" (and the moment with Minseok) is the scenic view: the camera draws back to
// the whole sky, everything on screen but the picture goes, E or Esc comes back.
const K = 'backgrounds/hill-2026/'
const BENCH = { me: 712, he: 742 }
const WATCH = [500, 920] // where standing still a while is watching the sky
const ZOOM_OUT = 0.5
const MUSIC = 'theme_unknown_song_sunset'
const SCENIC_HOLD = 1.2 // seconds of game time before the view can be left (a key still held from the talk)
// [key, world x, world y, x scroll, y scroll]: as scripts/nothing-happened-evening.py --preview
const SKY = [
  [`${K}clouds-far`, -60, 90, 0.25, 0.12, 0.9],
  [`${K}clouds-big`, -150, -30, 0.15, 0.12, 0.35],
]
const LAND = [
  [`${K}mountains`, 0, 440, 0.55],
  [`${K}city`, 0, 455, 0.7],
  [`${K}city-lights`, 0, 455, 0.7],
  [`${K}ground`, 0, 420, 1],
  [`${K}tree`, 520, 326, 1],
]

// the evening's light over what is drawn on g: multiplied by its colour, then a little of
// it mixed in, only where something is (as SunsetPainter.tint does for the land)
function tintOver(g, mask, ph) {
  const k = ph.landK
  if (k <= 0.001) return
  const [r, gg, b] = ph.land
  const m = mask.getContext('2d')
  m.globalCompositeOperation = 'copy'
  m.drawImage(g.canvas, 0, 0)
  m.globalCompositeOperation = 'source-over'
  g.save()
  g.setTransform(1, 0, 0, 1, 0, 0)
  g.fillStyle = `rgb(${r}, ${gg}, ${b})`
  g.globalCompositeOperation = 'multiply'
  g.globalAlpha = k
  g.fillRect(0, 0, VIEW.w, VIEW.h)
  g.globalCompositeOperation = 'destination-in'
  g.globalAlpha = 1
  g.drawImage(mask, 0, 0)
  g.globalCompositeOperation = 'source-atop'
  g.globalAlpha = k * 0.35
  g.fillRect(0, 0, VIEW.w, VIEW.h)
  g.restore()
}

export default class HillScene extends EveningScene {
  static map = 'sunset_hill'

  enter(params) {
    super.enter(params)
    const p = this.progress
    this.sun = new SunsetSystem((p.objects.sunset ||= {}), this.map.sunset)
    const doc = this.engine.doc
    const makeCanvas = doc?.createElement ? () => doc.createElement('canvas') : null
    this.painter = new SunsetPainter({ art: this.engine.art, makeCanvas, keys: { cloudsBig: `${K}clouds-big`, cloudsFar: `${K}clouds-far`, lights: `${K}city-lights`, land: [`${K}mountains`, `${K}city`, `${K}ground`, `${K}tree`, `${K}grass`] } })
    // the people, drawn apart to be tinted like the land (mask: a copy, for their outline)
    this.layer = makeCanvas ? makeCanvas() : null
    this.mask = makeCanvas ? makeCanvas() : null
    for (const c of [this.layer, this.mask]) if (c) (c.width = VIEW.w), (c.height = VIEW.h)
    this.zoom = 1
    this.view = { x: this.camera.x, y: this.camera.y }
    this.still = 0
    this.watched = false // the moment with him has been, this visit
    p.flags['hill:been'] = true
    if (this.story.bag.has('old-photo')) this.story.run([{ event: [PLACE, 'arrived'] }])
  }

  start() {
    this.engine.audio.setLoops(['wind-soft', MUSIC])
    const p = this.progress
    const S = this.story
    const first = !p.flags['hill:arrived']
    p.flags['hill:arrived'] = true
    const later = []
    if (this.c.with && S.events.is(HILL, 'not_started')) {
      S.run([{ event: [HILL, 'arrived'] }])
      later.push('hill-arrive')
    } else if (first && !this.c.with) later.push('hill-arrive-alone')
    // the song the radio played, if the radio was mended: known again, once
    if (p.objects.radio?.fixed && !p.flags['seen:hill-song']) later.push('hill-song')
    if (later.length) this.engine.after(1.6, () => this.engine.scenes.current === this && this.queue.push(...later.map((id) => [id])))
    this.engine.commit()
  }

  get placeName() {
    return `${this.map.name} · ${this.sun.phaseName}`
  }

  // ---- the scenic view
  act_scenic(arg) {
    if (this.engine.ui.mode !== 'play') return
    this.scenic(arg === 'again' ? 'again' : 'look')
  }

  scenic(why) {
    const { engine } = this
    this.player.vx = 0
    engine.input.clear()
    this.why = why
    this.scenicAt = this.t // a key still held from the talk does not end it at once
    engine.setUI({ mode: 'scenic', prompt: null, bark: null, scenic: { phase: this.sun.phaseName, photo: true, ready: false } })
    this.progress.flags['sky:looked'] = true
    if (!this.c.with) this.engine.after(2.6, () => engine.ui.mode === 'scenic' && engine.setUI({ gazeLine: this.progress.flags['seen:hill-sky-alone'] ? null : '하늘이 넓다.' }))
  }

  endScenic() {
    const { engine } = this
    if (engine.ui.mode !== 'scenic' || this.t - this.scenicAt < SCENIC_HOLD) return
    engine.setUI({ mode: 'play', scenic: null, gazeLine: null })
    this.progress.flags['seen:hill-sky-alone'] = true
    const S = this.story
    // the sky seen with him: remembered; then "shall we go?"
    if (this.c.with && (this.why === 'beautiful' || this.why === 'again' || this.watched)) {
      if (!S.events.is(HILL, 'watched')) S.run([{ event: [HILL, 'watched'] }, { memory: 'memory_just_beautiful' }])
      this.queue.push(['hill-go'])
    }
    this.why = null
    engine.commit()
  }

  // a photo of what is on screen now (the game's own picture, never the device's camera)
  photo() {
    const { engine } = this
    if (engine.ui.mode !== 'scenic' || !engine.photos) return null
    const rec = engine.photos.take(engine.canvas, engine.doc?.createElement ? () => engine.doc.createElement('canvas') : null, {
      place: this.map.id,
      era: this.progress.era,
      phase: this.sun.phase,
      camera: 'scenic',
      companion: this.c.with ? 'friend_minseok' : null,
      event: this.c.with ? HILL : null,
    })
    engine.audio.play('shutter')
    engine.toast('photo', '사진을 찍었다.')
    engine.commit()
    return rec
  }

  // ---- sitting on the bench, the two of them
  act_bench() {
    if (this.player.pose === 'sit') return this.stand()
    this.player.x = BENCH.me
    this.player.vx = 0
    this.player.facing = 1
    this.player.pose = 'sit'
    this.still = 0
    if (this.companion) {
      this.companion.sit(BENCH.he)
      this.minseok.art = 'characters/friend-minseok-sit'
    }
  }

  stand() {
    if (this.player.pose !== 'sit') return
    this.player.pose = null
    this.player.x = BENCH.me - 18
    if (this.companion) {
      this.companion.stand()
      this.minseok.art = null
    }
  }

  // leaving the hill: with him, they will part at the shopping street
  act_leave(to) {
    this.leaveHill()
    this.engine.travel(to === 'river' ? { scene: 'riverside_walk', entry: 'hill' } : { scene: 'railway_crossing', entry: 'stairs' })
  }

  act_go_down() {
    this.leaveHill()
    this.story.run([{ record: [HILL, 'left', true] }])
    this.engine.travel({ scene: 'evening_shopping_street', entry: 'hill' })
  }

  leaveHill() {
    this.stand()
    const f = this.progress.flags
    f['hill:night'] = true
    if (this.c.with) f['farewell:pending'] = true
  }

  action(name, repeat) {
    if (this.engine.ui.mode === 'scenic') {
      if (!repeat && (name === 'interact' || name === 'advance')) this.endScenic()
      return true
    }
    // sitting: a step either way stands up
    if (this.player.pose === 'sit' && (name === 'left' || name === 'right') && this.free) this.stand()
    return super.action(name, repeat)
  }

  update(dt) {
    super.update(dt)
    this.sun.update(dt)
    const { engine } = this
    if (engine.ui.scenic && engine.ui.scenic.phase !== this.sun.phaseName) engine.setUI({ scenic: { ...engine.ui.scenic, phase: this.sun.phaseName } })
    // the way back works once the view has had its moment: the buttons say so (data-ready)
    if (engine.ui.scenic && !engine.ui.scenic.ready && this.t - this.scenicAt >= SCENIC_HOLD) engine.setUI({ scenic: { ...engine.ui.scenic, ready: true } })
    if (this.player.pose === 'sit' && this.free && engine.input.axis) this.stand()
    // the moment: sitting with him, or standing still a while where the sky opens
    if (this.free && this.companion && this.story.events.is(HILL, 'arrived') && !this.watched) {
      const there = this.player.x >= WATCH[0] && this.player.x <= WATCH[1]
      this.still = there && Math.abs(this.player.vx) < 2 ? this.still + dt : 0
      if (this.player.pose === 'sit' || this.still > 4) {
        this.watched = true
        this.say('just-beautiful', [{ act: ['scenic-beautiful'] }])
      }
    }
    // the camera: in and out of the whole sky
    const scen = engine.ui.mode === 'scenic'
    const z = scen ? ZOOM_OUT : 1
    const k = Math.min(1, dt * (engine.reducedMotion ? 6 : 1.1))
    this.zoom += (z - this.zoom) * k
    if (Math.abs(this.zoom - z) < 0.002) this.zoom = z
    const w = VIEW.w / this.zoom
    const h = VIEW.h / this.zoom
    const tx = scen ? Math.min(this.map.width - w, Math.max(0, this.player.x - w / 2)) : this.camera.x
    const ty = scen ? 0 : this.camera.y
    if (scen || this.zoom < 1) {
      this.view.x += (tx - this.view.x) * k
      this.view.y += (ty - this.view.y) * k
    } else {
      this.view.x = tx
      this.view.y = ty
    }
    this.view.x = Math.min(this.map.width - w, Math.max(0, this.view.x))
    this.view.y = Math.min(this.map.height - h, Math.max(0, this.view.y))
    this.painter.update(this.sun.t, !this.painted)
    this.painted = true
  }

  act_scenic_beautiful() {
    this.scenic('beautiful')
  }

  placePrompt() {
    if (this.zoom === 1) super.placePrompt()
  }

  // ---- drawing (the whole place, not layer by layer from the map)
  draw(ctx) {
    const { art, snap } = this.engine
    const z = this.zoom
    const vx = this.view.x
    const vy = this.view.y
    const ph = this.painter.ph || phaseAt(this.sun.t)
    // the sky: its horizon on the mountains' line, wherever the camera is
    const horizon = (470 - vy) * z
    const sh = Math.max(160, horizon / (300 / 360))
    const sky = this.painter.sky
    const last = ph.sky[ph.sky.length - 1]
    ctx.fillStyle = `rgb(${last[0]}, ${last[1]}, ${last[2]})`
    ctx.fillRect(0, 0, VIEW.w, VIEW.h)
    if (sky) {
      ctx.imageSmoothingEnabled = false
      ctx.drawImage(sky, 0, 0, VIEW.w, sh)
    }
    ctx.save()
    ctx.scale(z, z)
    ctx.translate(-snap(vx), -snap(vy))
    for (const [key, x, y, sx, sy, drift] of SKY) {
      const c = this.painter.get(key)
      if (!c) continue
      const dx = Math.sin(this.t * 0.004 * drift) * 50
      ctx.imageSmoothingEnabled = false
      ctx.drawImage(c, Math.round(x + dx + vx * (1 - sx)), Math.round(y + vy * (1 - sy)))
    }
    ctx.restore()
    // the land, tinted by the evening's light (SunsetPainter keeps tinted copies), the city's
    // lights untinted between the city and the hill, then the people, tinted the same way
    ctx.save()
    ctx.scale(z, z)
    ctx.translate(-snap(vx), -snap(vy))
    ctx.imageSmoothingEnabled = false
    for (const [key, x, y, sx] of LAND) {
      const px = Math.round(x + vx * (1 - sx))
      const c = this.painter.get(key)
      if (c) ctx.drawImage(c, px, y)
      else if (!key.endsWith('city-lights')) art.draw(ctx, key, px, y)
    }
    ctx.restore()
    const g = this.layer ? this.layer.getContext('2d') : ctx
    if (this.layer) {
      g.setTransform(1, 0, 0, 1, 0, 0)
      g.globalCompositeOperation = 'source-over'
      g.globalAlpha = 1
      g.clearRect(0, 0, VIEW.w, VIEW.h)
    }
    g.save()
    g.scale(z, z)
    g.translate(-snap(vx), -snap(vy))
    g.imageSmoothingEnabled = false
    this.drawn = this.npcs.draw(g, art, this.map.floorY, vx, VIEW.w / z)
    this.player.draw(g, art)
    g.restore()
    if (this.layer) {
      tintOver(g, this.mask, ph)
      ctx.drawImage(this.layer, 0, 0)
    }
    ctx.save()
    ctx.scale(z, z)
    ctx.translate(-snap(vx), -snap(vy))
    const grass = this.painter.get(`${K}grass`)
    if (grass) ctx.drawImage(grass, 0, 682)
    else art.draw(ctx, `${K}grass`, 0, 682)
    ctx.restore()
  }
}

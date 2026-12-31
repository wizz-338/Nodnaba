import { VIEW } from '../data/gameConfig.js'
import EveningScene from './EveningScene.js'

// The railway crossing (DEV 0.0.7): the path over the tracks to the stairs up the hill.
// Now and then a train: the lamps blink and the bell rings (WARN), the gates come down
// (DOWN), the train goes by, the gates go up (UP). Up the stairs only while they are up.
// Its state is saved, and a crossing that was saved mid-train opens up again on loading.
const WARN = 3.2
const CARS = 4
const CAR_W = 210
const SPEED = 300
const EVERY = [38, 55]

export default class CrossingScene extends EveningScene {
  static map = 'railway_crossing'

  enter(params) {
    super.enter(params)
    const s = (this.progress.objects.crossing ||= {})
    // a train saved half-way never comes back half-way
    if (s.state !== 'UP') s.state = 'UP'
    s.next = typeof s.next === 'number' && s.next > 0 ? Math.min(s.next, EVERY[1]) : 14
    this.s = s
    this.cfg = this.map.crossing
    this.trainX = null
    this.blink = 0
  }

  // with him by the crossing for the first time: a train comes soon
  get due() {
    return this.c.with && !this.progress.flags['seen:train-he']
  }

  act_cross(arg) {
    if (this.s.state !== 'UP') return this.say('crossing-wait')
    if (arg !== 'go' && this.c.with && this.askLongWay()) return
    this.up()
  }

  act_to_river() {
    if (this.c.with && this.askLongWay()) return
    this.engine.travel({ scene: 'riverside_walk', entry: 'start' })
  }

  // over the tracks and up the stairs
  up() {
    this.engine.audio.play('footstep')
    this.engine.travel({ scene: 'sunset_hill', entry: 'stairs' })
  }

  update(dt) {
    super.update(dt)
    const s = this.s
    const [a, b] = this.cfg.near
    const near = this.player.x > a - 200 && this.player.x < b + 200
    if (s.state === 'UP') {
      s.next -= dt * (this.due && near ? 3 : 1)
      if (s.next <= 0) {
        s.state = 'WARN'
        s.left = WARN
        this.hear('crossing-bell', (this.cfg.from + this.cfg.to) / 2, 900, 1)
        this.bell = 1.1
      }
    } else if (s.state === 'WARN') {
      s.left -= dt
      this.ring(dt)
      if (s.left <= 0) {
        s.state = 'DOWN'
        this.trainX = this.camera.x + VIEW.w + 260 // in from the right, just out of sight
        this.trainX = Math.max(this.trainX, this.cfg.to + 400)
        this.hear('train', this.cfg.from, 1400, 1)
      }
    } else if (s.state === 'DOWN') {
      this.ring(dt)
      this.trainX -= SPEED * dt
      if (this.trainX + CARS * CAR_W < Math.min(this.camera.x - 80, this.cfg.from - 500)) {
        this.trainX = null
        s.state = 'UP'
        s.next = EVERY[0] + (EVERY[1] - EVERY[0]) * this.rand()
        if (this.c.with && near && !this.progress.flags['seen:train-he']) this.queue.push(['train-he', null, 'aside'])
      }
    }
    if (s.state !== 'UP') this.blink += dt
  }

  ring(dt) {
    this.bell -= dt
    if (this.bell <= 0) {
      this.bell = 1.1
      this.hear('crossing-bell', (this.cfg.from + this.cfg.to) / 2, 900, 0.7)
    }
  }

  drawHook(ctx, hook, cam, camY) {
    const { art } = this.engine
    const floor = this.map.floorY
    ctx.save()
    ctx.translate(-cam, -camY)
    if (hook === 'train' && this.trainX !== null) {
      for (let i = 0; i < CARS; i++) {
        const x = Math.round(this.trainX + i * (CAR_W + 4))
        if (x > cam + VIEW.w || x + CAR_W < cam) continue
        art.draw(ctx, 'objects/train-car', x, this.cfg.trackY - 60)
      }
    }
    if (hook === 'gates') {
      const down = this.s.state === 'DOWN'
      const key = down ? 'objects/crossing-gate-down' : 'objects/crossing-gate-up'
      const on = this.s.state !== 'UP' && Math.floor(this.blink * 2.4) % 2 === 0
      // the left gate's post at gateL, its arm over the path; the right one mirrored
      art.draw(ctx, key, this.cfg.gateL - 14, floor - 118)
      ctx.save()
      ctx.translate(this.cfg.gateR + 14, 0)
      ctx.scale(-1, 1)
      art.draw(ctx, key, 0, floor - 118)
      ctx.restore()
      for (const [x, alt] of [[this.cfg.gateL - 4, false], [this.cfg.gateR - 26, true]]) {
        const lit = this.s.state !== 'UP' && (alt ? !on : on)
        art.draw(ctx, lit ? 'objects/crossing-lamp-on' : 'objects/crossing-lamp-off', x, floor - 112)
      }
    }
    ctx.restore()
  }
}

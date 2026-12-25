import RoomScene from './RoomScene.js'

// Inside the 23 (DEV 0.0.5). The city goes by the windows (six layers at
// their own speeds, data/maps.js); the ride goes on as one does things here
// (looking out, sitting, watching people, the phone, the seat), never by
// itself, so nothing ends in the middle of something. "Go to my stop" is on
// the route board for whoever wants to skip it all.
//
// State (progress.objects['city-bus']):
//   ride 0..100   stage 'moving' | 'announced' (the stop is next) | 'stopping' (the bell) | 'arrived'
//   seat null | 'player' | 'lady'   said: lines already said once   looked: window looks
const SEAT_X = 440
const LADY_NEAR = 470
const BUS_EV = 'event_bus_route_2026'
const SEAT_EV = 'event_bus_seat_2026'

export default class CityBusScene extends RoomScene {
  static map = 'city_bus'

  enter(params) {
    super.enter(params)
    const s = (this.progress.objects['city-bus'] ||= {})
    if (!Number.isFinite(s.ride)) s.ride = 0
    if (!['moving', 'announced', 'stopping', 'arrived'].includes(s.stage)) s.stage = 'moving'
    if (s.stage === 'stopping') s.stage = 'arrived' // refreshed while it pulled in: it is in
    if (!['player', 'lady', null].includes(s.seat ?? null)) s.seat = null
    s.said ||= {}
    s.looked = Number(s.looked) || 0
    this.s = s
    this.speed = s.stage === 'arrived' ? 0 : 1 // of the road's full speed
    this.road = 0 // the windows' own clock
    this.windowT = 0
    this.focus = 0 // 0..1, toward the window
    this.lookT = 0
    if (s.seat === 'player') this.sit('seat')
    if (s.seat === 'lady' || this.story.events.is(SEAT_EV, ['yielded', 'moved'])) this.ladySits()
  }

  start() {
    super.start()
    const first = !this.progress.flags['bus:in']
    this.progress.flags['bus:in'] = true
    if (first) this.engine.after(1, () => this.engine.scenes.current === this && this.free && this.say('bus-in'))
    this.engine.commit()
  }

  // how sway is shown: off in the settings or when the system asks for less motion
  get calm() {
    return this.engine.save.motion === 'calm' || this.engine.reducedMotion
  }

  // the ride goes on by n (of 100); announcements come at their places
  ride(n) {
    const s = this.s
    if (s.stage !== 'moving') return
    s.ride = Math.min(100, s.ride + n)
  }

  bus(action) {
    const s = this.s
    if (action === 'seat') {
      if (s.seat === 'lady') return this.say('seat-taken')
      if (s.seat === 'player') return this.say('seat-up')
      return this.say('seat-ask')
    }
    if (action === 'window') return this.lookOut()
    if (action === 'bell') {
      if (s.stage === 'arrived') return this.say('driver-arrived')
      if (s.stage !== 'announced') return this.say('bell-early')
      s.stage = 'stopping'
      this.engine.audio.play('bus-bell')
      this.say('bell-pressed')
      this.engine.after(2.2, () => this.pullIn())
      return
    }
    if (action === 'getoff') return this.getOff()
  }

  pullIn() {
    if (this.s.stage !== 'stopping') return
    this.stopping = true
  }

  getOff() {
    if (this.s.stage !== 'arrived' || this.leavingBus) return
    this.leavingBus = true
    this.stand()
    this.story.run([{ event: [BUS_EV, 'arrived'] }])
    this.engine.commit()
    this.engine.audio.play('bus-door')
    this.engine.travel({ scene: 'industrial_district_stop', entry: 'bus' })
  }

  sit(spot) {
    if (spot !== 'seat') return
    this.player.x = SEAT_X
    this.player.vx = 0
    this.player.facing = 1
    this.player.pose = 'sit'
    this.s.seat = 'player'
  }

  stand() {
    if (this.player.pose === 'sit') {
      this.player.pose = null
      this.player.x = SEAT_X + 22
      if (this.s.seat === 'player') this.s.seat = null
    }
  }

  // she takes the seat that was given up
  seat(who) {
    if (who !== 'lady') return
    this.s.seat = 'lady'
    this.ladySits()
  }

  ladySits() {
    const n = this.npcs.get('seat-lady')
    if (!n) return
    n.def = { ...n.def, art: 'characters/seat-lady-sit', routine: [{ wait: [6, 10] }, { look: [2, 4] }], talk: [{ do: [{ talk: 'seat-lady-sat' }] }] }
    n.x = SEAT_X
    n.def = { ...n.def, area: [SEAT_X, SEAT_X] }
    n.to = null
    n.state = 'WAIT'
    n.left = 3
    n.facing = 1
  }

  // the window: the camera leans in to it; the longer one looks, the more goes by
  lookOut() {
    if (this.engine.ui.mode !== 'play') return
    this.engine.input.clear()
    this.player.vx = 0
    this.lookT = 0
    this.s.looked += 1
    this.ride(this.s.looked === 1 ? 20 : 8)
    this.story.run([{ append: [BUS_EV, 'bus', 'window'] }])
    const song = this.story.check({ radio: 'fixed' }) && !this.s.said.song
    if (song) this.s.said.song = true
    this.engine.setUI({ mode: 'gaze', prompt: null, gazeLine: null })
    this.engine.after(1.4, () => {
      if (this.engine.ui.mode !== 'gaze') return
      // only one who heard it this morning remembers the song
      if (song) {
        this.engine.setUI({ gazeLine: '아까 들었던 노래가 생각난다.' })
        this.engine.audio.play('theme_unknown_song_motif')
        this.story.run([{ record: [BUS_EV, 'song', true] }])
      } else this.engine.setUI({ gazeLine: '가게와 나무와 사람들이 천천히 지나간다.' })
    })
  }

  endGaze() {
    if (this.engine.ui.mode !== 'gaze') return
    this.engine.setUI({ mode: 'play', gazeLine: null })
  }

  update(dt) {
    super.update(dt)
    const { engine } = this
    const s = this.s
    if (this.player.pose === 'sit' && this.free && engine.input.axis) this.stand()
    // the windows: full speed while moving, slowing to a stop at the stop
    if (this.stopping) {
      this.speed = Math.max(0, this.speed - dt / 3)
      if (this.speed === 0) {
        this.stopping = false
        s.stage = 'arrived'
        engine.audio.play('bus-door')
        engine.after(0.4, () => this.free && this.say('driver-arrived'))
      }
    }
    this.road += dt * this.speed
    this.windowT = this.road
    // looking out: leaning in, and a memory for having watched a while
    const looking = engine.ui.mode === 'gaze'
    this.focus = Math.max(0, Math.min(1, this.focus + (looking ? dt / 1.2 : -dt / 0.8)))
    if (looking) {
      this.lookT += dt
      if (this.lookT > 3) this.story.run([{ memory: 'memory_passing_by' }])
    }
    // the phone, once: it counts as part of the ride
    if (engine.ui.phone && !s.said.phone) {
      s.said.phone = true
      this.ride(10)
      this.story.run([{ append: [BUS_EV, 'bus', 'phone'] }])
    }
    if (!this.free) return
    // what comes at its place in the ride, one at a time, when nothing else is going on
    if (s.ride >= 45 && !s.said.market) {
      s.said.market = true
      return this.say('announce-market')
    }
    if (s.ride >= 100 && s.stage === 'moving') {
      s.stage = 'announced'
      return this.say('announce-industrial')
    }
    // sitting a while: someone with a bag comes to stand by the seat
    if (s.seat === 'player' && s.ride >= 30 && this.story.events.is(SEAT_EV, 'sat')) {
      const n = this.npcs.get('seat-lady')
      if (n && !this.ladyComing) {
        this.ladyComing = true
        n.def = { ...n.def, area: [Math.min(n.area[0], LADY_NEAR), n.area[1]] }
        n.to = LADY_NEAR
        n.state = 'WALK'
      }
      if (n && Math.abs(n.x - LADY_NEAR) < 2) {
        n.state = 'WAIT'
        n.left = 99
        n.facing = -1
        this.ladyComing = false
        this.say('seat-lady-near')
      }
    }
  }

  draw(ctx) {
    const { snap } = this.engine
    // a gentle sway while moving (none when calm); the window view leans in
    const sway = this.calm ? 0 : snap(Math.sin(this.t * 7.3) * 0.5 * this.speed + Math.sin(this.t * 2.1) * 0.4 * this.speed)
    const k = this.focus * this.focus * (3 - 2 * this.focus)
    ctx.save()
    if (k > 0) {
      const w = this.map.window
      const cx = w.x + w.w / 2 - this.camera.x
      const cy = w.y + w.h / 2
      const z = 1 + 0.9 * k
      ctx.translate(cx, cy)
      ctx.scale(z, z)
      ctx.translate(-cx, -cy + 8 * k)
    }
    ctx.translate(0, sway)
    super.draw(ctx)
    ctx.restore()
  }

  get placeName() {
    return this.s?.stage === 'arrived' ? '23번 버스 (한빛산업단지)' : '23번 버스'
  }
}

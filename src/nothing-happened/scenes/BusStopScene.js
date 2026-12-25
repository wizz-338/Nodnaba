import { EPISODE_4, VIEW } from '../data/gameConfig.js'
import BusSystem, { ANSWER, ROUTES } from '../systems/BusSystem.js'
import RoomScene from './RoomScene.js'

// The bus stop on the big road (DEV 0.0.5, EPISODE 04). Buses come as time
// goes by here (systems/BusSystem.js); the 23 is the one to the company.
// Cars pass on the far lane, with their shadows and a glint on the shelter's glass.
const BUS_EV = 'event_bus_route_2026'
// who gets on which bus, and when (the two going to the industrial estate go with you)
const RIDES = { 'uni-student': { route: 41 }, grandpa: { route: 17, after: 12 }, schoolkid: { route: 17, after: 12 } }
const SEATS = { bench: 812 }

export default class BusStopScene extends RoomScene {
  static map = 'bus_stop'

  enter(params) {
    super.enter(params)
    for (const id of Object.keys(RIDES)) if (this.progress.flags[`gone:${id}`]) this.npcs.remove(id)
    const state = (this.progress.objects['bus-stop'] ||= {})
    this.buses = new BusSystem(state, this.map.bus, {
      sound: (name) => this.hear(name, this.buses?.bus?.x ?? this.map.bus.stop, 1600, 1),
      riders: (route) => this.ride(route),
      view: () => [this.camera.x, this.camera.x + VIEW.w],
    })
    this.cars = [
      { x: 300, v: -150, art: 'objects/car', y: 0, next: 0 },
      { x: 1900, v: -120, art: 'objects/car-blue', y: 0, next: 0 },
    ]
    this.leavingWith = []
    this.door = this.map.objects.find((o) => o.id === 'bus-door')
    if (this.door) this.door.live = false // only while a bus stands there with its doors open
  }

  start() {
    super.start()
    const { flags } = this.progress
    const first = !flags['stop:been']
    flags['stop:been'] = true
    flags['stop:visits'] = (flags['stop:visits'] || 0) + 1
    if (first) {
      this.engine.setUI({ mode: 'cut', prompt: null })
      this.engine.after(0.9, () => {
        this.engine.caption(EPISODE_4)
        this.engine.setUI({ mode: 'play' })
        this.engine.after(0.6, () => this.engine.scenes.current === this && this.free && this.say('stop-first'))
      })
    }
    this.engine.commit()
  }

  // time going by here (from the story: { pass: minutes })
  pass(n) {
    this.buses.pass(n)
    this.time.minutes += n
  }

  // the people who take this bus walk to its door and get on
  ride(route) {
    const { wait } = this.buses.s
    for (const [id, r] of Object.entries(RIDES)) {
      const n = this.npcs.get(id)
      if (!n || r.route !== route || wait < (r.after || 0) || n.talking) continue
      n.to = this.map.bus.door
      n.state = 'WALK'
      n.left = 0
      n.def = { ...n.def, area: [Math.min(n.area[0], this.map.bus.door), Math.max(n.area[1], this.map.bus.door)] }
      this.leavingWith.push(id)
    }
  }

  // from the story: { bus: action }
  bus(action) {
    const b = this.buses
    if (action === 'next') {
      this.stand()
      b.skip()
      this.pass(0.5)
    } else if (action === 'door') {
      const open = b.open
      if (!open) return this.say('bus-closed')
      this.story.run([{ append: [BUS_EV, 'tried', Number(open.route)] }])
      this.say(Number(open.route) === ANSWER ? 'bus-board' : 'bus-wrong')
    } else if (action === 'board') this.board()
  }

  // on the 23: saved first, then through the door, a beep, inside
  board() {
    const open = this.buses.open
    if (!open || this.boarding) return
    this.boarding = true
    const { story, engine } = this
    story.run([{ event: [BUS_EV, 'boarded'] }, { record: [BUS_EV, 'route', Number(open.route)] }, { flag: 'bus:boarded' }])
    engine.commit() // right before getting on: a refresh puts one back at the stop, the bus there
    engine.setUI({ mode: 'cut', prompt: null })
    engine.after(0.9, () => {
      engine.audio.play('card-beep')
      engine.after(0.5, () => engine.travel({ scene: 'city_bus', entry: 'door' }))
    })
  }

  sit(spot) {
    if (!SEATS[spot]) return
    this.player.x = SEATS[spot]
    this.player.vx = 0
    this.player.facing = -1
    this.player.pose = 'sit'
  }

  stand() {
    this.player.pose = null
  }

  update(dt) {
    super.update(dt)
    const { engine } = this
    // walking off stands one up
    if (this.player.pose === 'sit' && this.free && engine.input.axis) this.stand()
    // getting on: a few steps to the door
    if (this.boarding) {
      const d = this.map.bus.door - this.player.x
      this.player.facing = Math.sign(d) || this.player.facing
      this.player.x += Math.sign(d) * Math.min(Math.abs(d), 64 * dt)
      this.player.vx = Math.abs(d) > 1 ? Math.sign(d) * 64 : 0
    }
    this.buses.update(dt, this.free)
    // people who took a bus, gone in at its door
    const b = this.buses.bus
    for (const id of [...this.leavingWith]) {
      const n = this.npcs.get(id)
      if (!n || (Math.abs(n.x - this.map.bus.door) < 3 && b?.state === 'BOARDING') || !b || b.state === 'DEPARTING') {
        this.npcs.remove(id)
        this.progress.flags[`gone:${id}`] = true
        this.leavingWith = this.leavingWith.filter((x) => x !== id)
        this.story.run([{ append: [BUS_EV, 'leftOn', `${id}:${b?.route || ''}`] }])
      }
    }
    // its door is there only while it stands with its doors open
    if (this.door) this.door.live = !!this.buses.open && !this.boarding
    this.moveCars(dt)
  }

  // two cars on the far lane, round and round (the same two objects, never more)
  moveCars(dt) {
    for (const c of this.cars) {
      c.x += c.v * dt
      if (c.x < -260 || c.x > this.map.width + 260) {
        c.v = (Math.random() < 0.5 ? -1 : 1) * (110 + Math.random() * 70)
        c.x = c.v < 0 ? this.map.width + 200 + Math.random() * 600 : -200 - Math.random() * 600
      }
    }
  }

  // the buses and cars on the road; the glint on the glass
  drawHook(ctx, hook, cam, camY) {
    const { art, snap } = this.engine
    ctx.save()
    ctx.translate(-cam, -camY)
    const roadY = this.map.bus.roadY
    if (hook === 'buses') {
      // the far lane first: cars going the other way, their soft shadows
      for (const c of this.cars) {
        const x = snap(c.x)
        if (x < cam - 200 || x > cam + 840) continue // off the screen: not drawn
        const y = roadY - 18 // the far lane
        ctx.fillStyle = 'rgba(74, 55, 102, 0.22)'
        ctx.beginPath()
        ctx.ellipse(x + 75, y, 74, 4, 0, 0, Math.PI * 2)
        ctx.fill()
        ctx.save()
        ctx.translate(x + 75, 0)
        ctx.scale(c.v < 0 ? -1 : 1, 1)
        art.draw(ctx, c.art, -75, y - 60)
        ctx.restore()
      }
      const b = this.buses.bus
      if (b) {
        const x = snap(b.x - this.map.bus.length)
        const moving = !['STOPPED', 'BOARDING'].includes(b.state)
        const bob = moving ? snap(Math.sin(this.t * 14) * 0.6) : 0
        ctx.fillStyle = 'rgba(74, 55, 102, 0.3)'
        ctx.beginPath()
        ctx.ellipse(x + this.map.bus.length / 2, roadY + 4, this.map.bus.length / 2 + 6, 6, 0, 0, Math.PI * 2)
        ctx.fill()
        const open = b.state === 'STOPPED' || b.state === 'BOARDING'
        art.draw(ctx, `objects/bus-${b.route}${open ? '-open' : ''}`, x, roadY - 116 + bob)
      }
    } else if (hook === 'glare' && this.map.id === 'bus_stop') {
      // a car going past throws a little light across the shelter's glass
      for (const c of [...this.cars, ...(this.buses.bus ? [{ x: this.buses.bus.x - 160 }] : [])]) {
        const d = c.x + 75 - 790
        if (Math.abs(d) > 190) continue
        const a = 0.22 * (1 - Math.abs(d) / 190)
        const g = ctx.createLinearGradient(790 + d - 30, 0, 790 + d + 30, 0)
        g.addColorStop(0, 'rgba(255, 250, 240, 0)')
        g.addColorStop(0.5, `rgba(255, 250, 240, ${a})`)
        g.addColorStop(1, 'rgba(255, 250, 240, 0)')
        ctx.fillStyle = g
        ctx.fillRect(640, 270, 320, 150)
      }
    }
    ctx.restore()
  }

  // for the tests and the panel: which bus is where
  get busInfo() {
    const b = this.buses.bus
    return b ? { route: b.route, state: b.state, to: ROUTES[b.route].to } : null
  }
}

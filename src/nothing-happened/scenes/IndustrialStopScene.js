import { EPISODE_6, VIEW } from '../data/gameConfig.js'
import BusSystem from '../systems/BusSystem.js'
import { stoppedAtHome } from './EveningScene.js'
import BusStopScene from './BusStopScene.js'
import RoomScene from './RoomScene.js'

// The company's stop (DEV 0.0.5): off the 23, which pulls away; people on
// their way in; the company's door leads in to work (EPISODE 05), and back out after.
export default class IndustrialStopScene extends RoomScene {
  static map = 'industrial_district_stop'

  enter(params) {
    // (worked out before start() marks the place as seen)
    const fresh = params?.entry === 'bus' && !this.engine.save.progress?.flags?.['company:stop']
    super.enter(params)
    // the bus one came on, still at the stop for a moment, then gone
    this.busState = { wait: 0, due: Infinity, next: 0, bus: fresh ? { route: '23', state: 'STOPPED', x: this.map.bus.stop, at: 0 } : null }
    this.buses = new BusSystem(this.busState, this.map.bus, { sound: (name) => this.hear(name, this.buses?.bus?.x ?? this.map.bus.stop, 1600, 1), view: () => [this.camera.x, this.camera.x + VIEW.w] })
    this.leaveIn = fresh ? 1.4 : 0
    this.cars = [{ x: 900, v: -140, art: 'objects/car', next: 0 }, { x: -200, v: 120, art: 'objects/car-blue', next: 0 }]
  }

  start() {
    super.start()
    const first = !this.progress.flags['company:stop']
    this.progress.flags['company:stop'] = true
    if (first) this.engine.after(1.8, () => this.engine.scenes.current === this && this.free && this.say('industrial-first'))
    // DEV 0.0.7: out of the company's door, the day gone by: EPISODE 06, then his message
    const f = this.progress.flags
    if (f['evening:start'] && !f['evening:intro']) {
      f['evening:intro'] = true
      this.progress.time.minutes = this.time.minutes = 17 * 60 + 40
      this.engine.caption(EPISODE_6)
      this.engine.after(2.2, () => this.engine.scenes.current === this && this.say('after-work', [{ sound: 'tap' }]))
    }
    // DEV 0.0.8: a DEV 0.0.7 save that stopped at "EPISODE 07 개발 중" goes home now, by itself
    if (stoppedAtHome(this.progress)) this.engine.after(1.2, () => this.engine.scenes.current === this && this.free && this.say('home-going', [{ act: ['ride-home'] }]))
    this.engine.commit()
  }

  // DEV 0.0.7: after work, the light of a late afternoon
  get evening() {
    return !!this.progress.flags['evening:start']
  }

  update(dt) {
    if (this.evening && this.time.lightMinutes < 16 * 60) Object.defineProperty(this.time, 'lightMinutes', { get: () => 16 * 60 + 10, configurable: true })
    super.update(dt)
    if (this.leaveIn > 0) {
      this.leaveIn -= dt
      if (this.leaveIn <= 0) this.buses.leave()
    }
    this.buses.update(dt, true)
    BusStopScene.prototype.moveCars.call(this, dt)
  }

  // the company's door: in to work in the morning. After work it is shut, except for one
  // who came here from a save made before the office existed (DEV 0.0.7): that day can be had
  // now, from a copy of the save, and afterwards the evening goes on where it was.
  companyDoor() {
    const f = this.progress.flags
    if (!f['evening:start']) {
      f['company:arrived'] = true
      return this.say('company-door', [{ sound: 'door' }, { travel: { scene: 'company_lobby', entry: 'door' } }])
    }
    if (f['office:missed'] && !f['office:done']) return this.say(f['minseok:with'] ? 'office-replay-busy' : 'office-replay-ask')
    this.say('company-door-evening')
  }

  officeReplay() {
    const p = this.progress
    const copy = this.engine.save.copy('office-replay')
    p.objects.officeReplay = { scene: 'industrial_district_stop', entry: 'company', minutes: p.time.minutes, copy }
    p.flags['office:replay'] = true
    p.time.minutes = this.time.minutes = 8 * 60 + 52
    this.engine.commit()
    this.engine.travel({ scene: 'company_lobby', entry: 'door' })
  }

  // DEV 0.0.7: going straight home after work (the evening is never forced)
  act(what) {
    if (what === 'company-door') return this.companyDoor()
    if (what === 'office-replay') return this.officeReplay()
    if (what === 'ride-home') return this.engine.rideHome() // DEV 0.0.8: home (EPISODE 07)
    if (what !== 'go-home') return
    const f = this.progress.flags
    if (!f['minseok:met']) this.story.run([{ event: ['event_minseok_meet_2026', 'skipped'] }])
    f['home:done'] = true
    this.say('home-going', [{ act: ['ride-home'] }])
  }

  drawHook(ctx, hook, cam, camY) {
    BusStopScene.prototype.drawHook.call(this, ctx, hook, cam, camY)
  }
}

import { VIEW } from '../data/gameConfig.js'
import BusSystem from '../systems/BusSystem.js'
import BusStopScene from './BusStopScene.js'
import RoomScene from './RoomScene.js'

// The company's stop (DEV 0.0.5): off the 23, which pulls away; people on
// their way in; the company's door is as far as this version goes.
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
    this.engine.commit()
  }

  update(dt) {
    super.update(dt)
    if (this.leaveIn > 0) {
      this.leaveIn -= dt
      if (this.leaveIn <= 0) this.buses.leave()
    }
    this.buses.update(dt, true)
    BusStopScene.prototype.moveCars.call(this, dt)
  }

  drawHook(ctx, hook, cam, camY) {
    BusStopScene.prototype.drawHook.call(this, ctx, hook, cam, camY)
  }
}

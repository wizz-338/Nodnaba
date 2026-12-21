import { START } from '../data/gameConfig.js'

// The story's clock, and the light's own slow time (AtmosphereSystem reads it).
export default class TimeSystem {
  constructor({ minutes = START.minutes, light = 0, clockRate = START.clockRate, date = START.date } = {}) {
    this.minutes = minutes
    this.light = light
    this.clockRate = clockRate // story minutes per real second
    this.date = date
  }

  update(dt) {
    this.minutes += this.clockRate * dt
    this.light = Math.min(START.lightMax, this.light + START.lightRate * dt)
  }

  get lightMinutes() {
    return this.minutes + this.light
  }

  get label() {
    return clockLabel(this.minutes)
  }
}

export function clockLabel(minutes) {
  const m = Math.floor(minutes) % 1440
  const h = Math.floor(m / 60)
  return `${h < 12 ? '오전' : '오후'} ${h % 12 || 12}시 ${m % 60}분`
}

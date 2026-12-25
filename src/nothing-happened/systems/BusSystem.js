// The buses at a stop (DEV 0.0.5). Time at the stop is not the wall clock: it
// goes on only as one does things there (talking, looking, sitting, the sky,
// "wait a little longer"), so a bus is never missed while one reads or thinks.
// A bus that has stopped waits with its doors open until time has gone on a
// little more; then it leaves, and the next one comes.
//
// State, kept in the save (progress.objects['bus-stop']):
//   wait   minutes waited here     due   when the next bus comes (in `wait` minutes)
//   next   how many buses have come (the route is ORDER[next % ORDER.length])
//   bus    null | { route, state, x, at }  at: the `wait` it stopped at
//   skip   true: "wait a little longer" was chosen (the next comes straight after)
// A bus's states: APPROACHING ARRIVING STOPPED BOARDING DEPARTING DEPARTED.
export const ROUTES = {
  17: { no: '17', to: '시청 방면', stops: ['꽃잎빌라', '중앙시장', '시민공원', '시청'] },
  23: { no: '23', to: '한빛산업단지 방면', stops: ['꽃잎빌라', '중앙시장', '한빛산업단지', '연구단지 입구'] },
  41: { no: '41', to: '중앙역 방면', stops: ['꽃잎빌라', '시민공원', '터미널', '중앙역'] },
}
export const ANSWER = 23
export const ORDER = [17, 41, 23] // and round again: the 23 comes every third bus
export const FIRST = 2 // minutes before the first one
export const EVERY = 3 // minutes between one leaving and the next coming
export const LINGER = 1.5 // minutes a stopped bus waits (of time that one lets go by)
const FAST = 180 // px a second on the road
const BOARD_TIME = 1.4 // seconds the doors stay open while people get on

export default class BusSystem {
  // state: the saved object; cfg: the map's `bus`; on: { sound(name), riders(route) -> ids, view() -> [left, right] seen now }
  constructor(state, cfg, on = {}) {
    this.s = state
    this.cfg = cfg
    this.on = on
    this.boardT = 0
    this.v = 0
    if (!Number.isFinite(state.wait)) state.wait = 0
    if (!Number.isFinite(state.due)) state.due = FIRST
    if (!Number.isInteger(state.next) || state.next < 0) state.next = 0
    if (!state.bus || typeof state.bus !== 'object') state.bus = null
    const b = state.bus
    // after a refresh: one arriving has arrived (it never vanishes); one leaving has left
    if (b && !ROUTES[b.route]) state.bus = null
    else if (b && ['APPROACHING', 'ARRIVING'].includes(b.state)) Object.assign(b, { state: 'STOPPED', x: cfg.stop, at: state.wait })
    else if (b && ['BOARDING', 'DEPARTING', 'DEPARTED'].includes(b.state)) this.gone()
    else if (b) b.x = cfg.stop
  }

  get bus() {
    return this.s.bus
  }

  get route() {
    return ROUTES[ORDER[this.s.next % ORDER.length]].no
  }

  // the bus one can get on: stopped, doors open
  get open() {
    return this.bus?.state === 'STOPPED' ? this.bus : null
  }

  // time going by here (minutes)
  pass(n) {
    this.s.wait = Math.round((this.s.wait + Math.max(0, n)) * 100) / 100
  }

  // "wait a little longer": a stopped bus leaves now, and the next comes straight after
  skip() {
    this.s.skip = true
    if (this.open) return this.leave()
    if (!this.bus) this.s.due = Math.min(this.s.due, this.s.wait)
  }

  leave() {
    const b = this.bus
    if (!b || b.state !== 'STOPPED') return
    b.state = 'BOARDING'
    this.boardT = 0
    this.on.riders?.(Number(b.route))
  }

  gone() {
    this.s.bus = null
    this.s.next += 1
    this.s.due = this.s.wait + (this.s.skip ? 0 : EVERY)
    this.s.skip = false
  }

  // free: nothing is open and nobody is talking (a bus never leaves then)
  update(dt, free) {
    const { s, cfg } = this
    let b = s.bus
    if (!b && s.wait >= s.due && free) {
      // from just out of sight (a bus that comes from far off keeps one waiting for nothing)
      const left = this.on.view?.()[0]
      const from = Number.isFinite(left) ? Math.min(Math.max(cfg.from, left - 12), cfg.stop - 240) : cfg.from
      b = s.bus = { route: this.route, state: 'APPROACHING', x: from, at: null }
      this.v = FAST
      this.on.sound?.('bus-approach')
    }
    if (!b) return
    if (b.state === 'APPROACHING') {
      b.x += FAST * dt
      if (b.x >= cfg.stop - 240) {
        b.state = 'ARRIVING'
        this.v = FAST
        this.on.sound?.('bus-brake')
      }
    } else if (b.state === 'ARRIVING') {
      // slowing evenly to the stop
      const left = cfg.stop - b.x
      this.v = Math.max(14, Math.sqrt(Math.max(0, left)) * 11.6)
      b.x = Math.min(cfg.stop, b.x + this.v * dt)
      if (b.x >= cfg.stop - 0.5) {
        Object.assign(b, { x: cfg.stop, state: 'STOPPED', at: s.wait })
        this.on.sound?.('bus-door')
      }
    } else if (b.state === 'STOPPED') {
      if (free && s.wait - b.at >= LINGER) this.leave()
    } else if (b.state === 'BOARDING') {
      this.boardT += dt
      if (this.boardT >= BOARD_TIME) {
        b.state = 'DEPARTING'
        this.v = 0
        this.on.sound?.('bus-door')
        this.on.sound?.('bus-approach')
      }
    } else if (b.state === 'DEPARTING') {
      this.v = Math.min(FAST, this.v + 140 * dt)
      b.x += this.v * dt
      // gone once out of sight (its back past the right edge), or at the end of the road
      const right = this.on.view?.()[1]
      if (b.x >= cfg.to || (Number.isFinite(right) && b.x - cfg.length > right + 12)) {
        b.state = 'DEPARTED'
        this.gone()
      }
    }
  }
}

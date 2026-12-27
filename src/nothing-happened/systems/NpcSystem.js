// People going about their morning (data/npcs.js). They walk, wait, look up,
// get on with their own business, and stop to talk. Nothing about it is
// random per frame: each one draws from its own seeded numbers, so the same
// visit plays the same way and the tests can replay it.
export const STATES = ['IDLE', 'WALK', 'WAIT', 'LOOK', 'TALK', 'INTERACT']
const ROWS = { idle: 0, walk: 1, look: 2, talk: 3, act: 4 }
const FRAMES = { idle: 4, walk: 8, look: 2, talk: 2, act: 4 }
const FW = 48
const FH = 96
const ROOM = 30 // the gap between two people standing still

function seeded(seed) {
  let s = seed % 2147483647 || 1
  return () => (s = (s * 16807) % 2147483647) / 2147483647
}
const hash = (text) => [...text].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7)

export class Npc {
  constructor(def, seed = 1) {
    this.def = def
    this.id = def.id
    this.rand = seeded(hash(def.id) + seed)
    this.x = def.home.x
    this.facing = def.home.facing || 1
    this.state = 'IDLE'
    this.step = -1
    this.left = 0 // seconds left in this step
    this.to = null // where a walk goes
    this.t = this.rand() * 10 // so they do not breathe together
    this.walked = 0
    this.pose = null // a gesture asked for by a line of dialogue
    this.talking = false
    this.next()
  }

  between([a, b]) {
    return a + (b - a) * this.rand()
  }

  get area() {
    return this.near ? this.near : this.def.area
  }

  clampX(x) {
    const [a, b] = this.area
    return Math.min(b, Math.max(a, x))
  }

  // the routine's next step
  next() {
    const r = this.def.routine
    if (!r?.length) {
      this.state = 'IDLE'
      this.left = 1e9
      return
    }
    this.step = (this.step + 1) % r.length
    const s = r[this.step]
    if (s.walk !== undefined || s.wander) {
      this.to = this.clampX(s.walk ?? this.between(s.wander))
      this.state = 'WALK'
      if (Math.abs(this.to - this.x) < 2) return this.next()
    } else if (s.look) [this.state, this.left] = ['LOOK', this.between(s.look)]
    else if (s.act) [this.state, this.left] = ['INTERACT', this.between(s.act)]
    else [this.state, this.left] = ['WAIT', this.between(s.wait || [1, 2])]
  }

  // the person is standing just ahead: wait for them instead of walking through
  // them (other people pass each other on the pavement, as they do)
  blocked(player) {
    return !!player && Math.sign(player.x - this.x) === this.facing && Math.abs(player.x - this.x) < 18
  }

  update(dt, { player = null, near = null } = {}) {
    // DEV 0.0.7: a puppet is moved by someone else (systems/CompanionSystem.js)
    if (this.puppet) return false
    this.t += dt
    if (this.talking) {
      this.state = 'TALK'
      if (player && !player.auto) this.facing = player.x >= this.x ? 1 : -1
      return false
    }
    if (this.state === 'TALK') this.next() // the talk is over: on with the morning
    if (this.def.follows && near) {
      // a parent stays within a few steps of the child
      const [a, b] = this.def.area
      const lo = Math.max(a - 120, near.x + 30)
      this.near = [lo, Math.max(lo, Math.min(b, near.x + 110))]
    }
    if (this.state === 'WALK') {
      const d = this.to - this.x
      this.facing = d >= 0 ? 1 : -1
      if (this.blocked(player)) {
        // step aside politely: wait a moment, then go on
        this.state = 'WAIT'
        this.left = 0.6 + this.rand() * 0.8
        this.step = (this.step - 1 + this.def.routine.length) % this.def.routine.length
        return false
      }
      const move = Math.min(Math.abs(d), this.def.speed * dt)
      const before = this.walkFrame
      this.x += this.facing * move
      this.walked += move
      if (Math.abs(this.to - this.x) < 0.5) {
        this.x = this.to
        this.next()
      }
      const now = this.walkFrame
      return now !== before && now % 4 === 3 // a foot lands
    }
    this.left -= dt
    if (this.left <= 0) this.next()
    return false
  }

  get walkFrame() {
    return Math.floor(this.walked / (this.def.stride || 7)) % FRAMES.walk
  }

  // [column, row] on the sheet
  get frame() {
    const pose = this.pose || { WALK: 'walk', LOOK: 'look', TALK: 'talk', INTERACT: 'act' }[this.state] || 'idle'
    if (pose === 'walk') return [this.walkFrame, ROWS.walk]
    const speed = { idle: 0.5, look: 1.6, talk: 0.28, act: 0.45 }[pose]
    return [Math.floor(this.t / speed) % FRAMES[pose], ROWS[pose]]
  }

  // nearer people (a higher lane) are drawn lower and later
  get lane() {
    return this.def.lane || 0
  }

  draw(ctx, art, floorY) {
    const feetY = floorY + this.lane
    const [c, r] = this.frame
    ctx.save()
    ctx.fillStyle = 'rgba(74, 55, 102, 0.24)'
    ctx.beginPath()
    ctx.ellipse(this.x, feetY - 1, 13, 3, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.translate(Math.round(this.x), feetY - FH + 1)
    ctx.scale(this.facing, 1)
    art.draw(ctx, this.art || this.def.art, -FW / 2, 0, [c * FW, r * FH, FW, FH])
    ctx.restore()
  }

  // what InteractionSystem reaches for
  get target() {
    return { id: `npc:${this.id}`, kind: 'npc', npc: this.id, after: !!(this.puppet && this.def.companion), use: { at: this.x, range: this.def.reach || 26, label: this.def.prompt || '말 걸기', name: this.def.display, promptY: this.def.promptY, do: this.def.talk } }
  }
}

export default class NpcSystem {
  // defs: the people of this map in this era (already filtered by `if`)
  constructor(defs, { seed = 1 } = {}) {
    this.list = defs.map((d, i) => new Npc(d, seed + i * 101))
    this.byId = Object.fromEntries(this.list.map((n) => [n.id, n]))
  }

  get(id) {
    return this.byId[id] || null
  }

  // -> the ids whose foot landed this frame
  update(dt, player) {
    const steps = []
    for (const n of this.list) {
      const near = n.def.follows ? this.byId[n.def.follows] : null
      const was = n.state
      if (n.update(dt, { player, near })) steps.push(n)
      if (was === 'WALK' && n.state !== 'WALK') this.makeRoom(n)
    }
    return steps
  }

  // DEV 0.0.4: someone who has just stopped never stands in another's spot.
  // A passer-by who stops right on top of someone (a core person above all)
  // takes a few more steps on, so nobody is hidden for long; core people,
  // who keep to their own small area, stay put.
  makeRoom(n) {
    if (n.def.core || n.talking) return
    const other = this.list.find((o) => o !== n && o.state !== 'WALK' && Math.abs(o.x - n.x) < ROOM)
    if (!other) return
    const [a, b] = n.area
    const side = n.x >= other.x ? 1 : -1
    let to = other.x + side * ROOM
    if (to < a || to > b) to = other.x - side * ROOM
    to = n.clampX(to)
    if (Math.abs(to - other.x) < ROOM - 1) return // no room in its area: it passes on with its routine
    n.to = to
    n.state = 'WALK'
    n.step = (n.step - 1 + n.def.routine.length) % n.def.routine.length // then the stop it was making
  }

  // the gap kept between two people standing still
  static get room() {
    return ROOM
  }

  talkTo(id, on) {
    const n = this.byId[id]
    if (!n) return
    n.talking = on
    if (!on) n.pose = null
  }

  // DEV 0.0.7: someone joining this place (a companion, after a change of place)
  add(npc) {
    if (this.byId[npc.id]) return this.byId[npc.id]
    this.list.push(npc)
    this.byId[npc.id] = npc
    return npc
  }

  // only those that can be seen: a margin of half a person each side
  visible(camX, width) {
    return this.list.filter((n) => n.x > camX - FW && n.x < camX + width + FW)
  }

  draw(ctx, art, feetY, camX, width) {
    const shown = this.visible(camX, width).sort((p, q) => p.lane - q.lane || (p.def.core ? 1 : 0) - (q.def.core ? 1 : 0))
    for (const n of shown) n.draw(ctx, art, feetY)
    return shown.length
  }

  // people one can turn to (DEV 0.0.5: some passers-by are only there to be seen)
  get targets() {
    return this.list.filter((n) => n.def.talk).map((n) => n.target)
  }

  // someone who has gone (onto a bus): from now on not here
  remove(id) {
    this.list = this.list.filter((n) => n.id !== id)
    delete this.byId[id]
  }
}

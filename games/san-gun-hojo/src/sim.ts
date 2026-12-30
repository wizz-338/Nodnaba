// The fights (S03, S04): no DOM, no clock of its own, no Math.random. The page
// and the tests drive it the same way: update(dt, intent) in fixed steps, then
// read `events`.
//
// S03 ('reach'): the one in front comes at 호조; when he gives way the
//   commander comes himself; when the commander gives way the rest open the
//   path (result 'open'). One active at a time. The others only stand.
// S04 ('duel'): the stranger, an equal. Two exchanges (apart and together
//   again), or the first parting after 45 s, then the stranger steps back (result
//   'done'). The stranger never falls and is never healed.
import { C, type EnemyKind } from './config'

export type St =
  | 'idle' | 'move' | 'parry' | 'strike' | 'choose' | 'push' | 'hurt' | 'dead' // 호조
  | 'post' | 'move' | 'windup' | 'atk' | 'recover' | 'stagger' | 'flung' | 'down' | 'rise'
  | 'yield' | 'return' | 'aside' | 'skid' | 'back' | 'reel'

export type Role = 'hojo' | 'blocker' | 'commander' | 'troop' | 'stranger'

export interface Ent {
  id: number
  role: Role
  kind: 'hojo' | EnemyKind
  x: number; y: number; vx: number; vy: number; r: number
  hp: number; max: number
  st: St; t: number
  face: 1 | -1; side: 1 | -1
  cd: number; land: number; combo: number
  hit: number[]; chain: number
  inv: number; buf: number; done: boolean; touch: boolean
  post: { x: number; y: number }; aside: { x: number; y: number }
  flash: number; anim: number; tilt: number; slam: boolean
}
export interface Ev { type: string; x: number; y: number; n?: number; id?: number; dx?: number; dy?: number }
export interface Intent {
  mx: number; my: number
  parry: boolean; strike: boolean // pressed this step
  aim: { x: number; y: number } | null // while choosing: the direction held
  confirm: boolean // while choosing: push now
  touch: boolean
}
export const NO_INPUT: Intent = { mx: 0, my: 0, parry: false, strike: false, aim: null, confirm: false, touch: false }

export interface FoeDef { role: Exclude<Role, 'hojo'>; kind: EnemyKind; x: number; y: number; aside?: { x: number; y: number } }
export interface FightDef {
  id: string
  mode: 'reach' | 'duel'
  length: number
  hojo: { x: number; y: number }
  foes: FoeDef[]
  safe: { x: number; y: number; r: number }[] // the king: bodies stop short of him
  firstAt: number
  lesson?: boolean
}

export interface Choose { ent: number; t: number; max: number; aim: { x: number; y: number } }
export interface Outcome { kind: 'domino' | 'wall' | 'safe' | 'none'; n: number; ids: number[]; path: number[] }

export const DIRS: { x: number; y: number }[] = [
  { x: 1, y: 0 }, { x: Math.SQRT1_2, y: Math.SQRT1_2 }, { x: 0, y: 1 }, { x: -Math.SQRT1_2, y: Math.SQRT1_2 },
  { x: -1, y: 0 }, { x: -Math.SQRT1_2, y: -Math.SQRT1_2 }, { x: 0, y: -1 }, { x: Math.SQRT1_2, y: -Math.SQRT1_2 },
]
// the nearest of the 8 directions (y is depth: − = toward the back wall)
export function snap8(x: number, y: number) {
  const a = Math.atan2(y, x)
  return DIRS[((Math.round(a / (Math.PI / 4)) % 8) + 8) % 8]
}

const SOLID: St[] = ['post', 'move', 'windup', 'atk', 'recover', 'stagger', 'rise', 'yield', 'return', 'aside', 'skid', 'back', 'reel']
const FIXED: St[] = ['stagger']
const ACTIVE: Role[] = ['blocker', 'commander', 'stranger']

export class Sim {
  kick = false
  chain = 0
  chainUntil = 0
  private lastContact = -1
  private queued = false
  def: FightDef
  t = 0
  ents: Ent[] = []
  hojo: Ent
  events: Ev[] = []
  hitstop = 0
  choose: Choose | null = null
  result: '' | 'open' | 'done' | 'lose' = ''
  endT = 0
  lesson = 3 // 0 waiting for the first blow, 1 slowed for it, 2 first choice, 3 done
  duel = { exchanges: 0, pushes: 0, hits: 0, slam: false }
  stats = { parries: 0, pushes: 0, dominoes: 0, chain: 0, walls: 0, hurt: 0, time: 0, yields: 0 }
  seq = 0
  private n = 0
  private dry = false // a prediction: only bodies move

  constructor(def: FightDef) {
    this.def = def
    this.hojo = this.make('hojo', 'hojo', def.hojo.x, def.hojo.y)
    this.hojo.hp = this.hojo.max = C.hojo.hp
    this.hojo.st = 'idle'
    this.hojo.face = 1
    def.foes.forEach((d) => {
      const e = this.make(d.role, d.kind, d.x, d.y)
      e.aside = d.aside ?? { x: d.x, y: d.y }
      e.st = d.role === 'commander' || d.role === 'troop' ? 'post' : 'move'
      e.cd = def.firstAt
    })
    this.lesson = def.lesson ? 0 : 3
  }

  private make(role: Role, kind: Ent['kind'], x: number, y: number): Ent {
    const k = kind === 'hojo' ? null : C.kinds[kind]
    const e: Ent = {
      id: this.seq++, role, kind, x, y, vx: 0, vy: 0, r: k ? k.r : C.hojo.r,
      hp: k ? k.hp : C.hojo.hp, max: k ? k.hp : C.hojo.hp,
      st: 'post', t: 0, face: -1, side: 1, cd: 0, land: 0, combo: 0, hit: [], chain: 0,
      inv: 0, buf: 0, done: false, touch: false, post: { x, y }, aside: { x, y },
      flash: 0, anim: 0, tilt: 0, slam: false,
    }
    this.ents.push(e)
    return e
  }

  ev(type: string, x: number, y: number, extra: Partial<Ev> = {}) { this.events.push({ type, x, y, ...extra }) }
  byId(id: number) { return this.ents.find((e) => e.id === id) }
  foes() { return this.ents.filter((e) => e.role !== 'hojo') }
  active() { return this.foes().find((e) => ACTIVE.includes(e.role) && e.st !== 'yield' && e.st !== 'aside' && e.st !== 'post') }

  // ---- one step --------------------------------------------------------
  update(dt: number, inp: Intent = NO_INPUT) {
    for (const e of this.ents) { e.flash = Math.max(0, e.flash - dt); e.anim += dt }
    if (this.result) this.endT += dt
    if(inp.strike && this.hojo.st==='strike' && this.hojo.t>.04) this.queued=true
    if (this.hitstop > 0) { this.hitstop -= dt; return }
    let wdt = dt
    if (this.choose) { this.chooseStep(dt, inp); wdt = dt * C.choose.slow }
    else if (this.lesson === 1) wdt = dt * 0.3
    this.t += wdt
    if (!this.result) this.stats.time += wdt
    const flying = this.ents.some((e) => e.st === 'flung')
    const odt = flying ? wdt * C.push.others : wdt
    if (!this.choose) this.hojoStep(wdt, inp)
    for (const e of this.ents) {
      if (e.role === 'hojo') continue
      if (e.st === 'flung') this.flingStep(e, wdt)
      else this.foeStep(e, odt)
    }
    this.separate()
  }

  // ---- 호조 --------------------------------------------------------------
  private hojoStep(dt: number, inp: Intent) {
    const h = this.hojo
    h.inv = Math.max(0, h.inv - dt)
    h.buf = Math.max(0, h.buf - dt)
    const fighting = !this.result
    if (inp.parry && fighting) { h.buf = 0.12; h.touch = inp.touch }
    h.t += dt
    switch (h.st) {
      case 'parry': {
        const act = h.touch ? C.hojo.parryActiveTouch : C.hojo.parryActive
        if (h.t >= act + C.hojo.parryRecover) this.set(h, 'idle')
        break
      }
      case 'strike':
        if (!h.done && h.t >= C.hojo.strikeHitAt) { h.done = true; this.strikeHit() }
        if (h.t >= C.hojo.strikeTime) this.set(h, 'idle')
        break
      case 'push': if (h.t >= 0.26) this.set(h, 'idle'); break
      case 'hurt':
        h.x += h.vx * dt; h.y += h.vy * dt; h.vx *= 0.86; h.vy *= 0.86
        if (h.t >= C.hojo.hurtTime) this.set(h, 'idle')
        break
      case 'dead': return
    }
    if (h.st !== 'idle' && h.st !== 'move') return
    if (h.buf > 0) { this.queued=false; h.buf = 0; this.set(h, 'parry'); h.vx = h.vy = 0; this.ev('guard', h.x, h.y); return }
    if ((inp.strike || this.queued) && fighting) {
      this.queued=false
      this.kick=this.chain===1 && this.t<=this.chainUntil
      const target=this.active()
      if(target && !['flung','back'].includes(target.st) && Math.abs(target.x-h.x)<145 && Math.abs(target.y-h.y)<56 && inp.mx*(target.x-h.x)>=0){
        h.face=target.x<h.x?-1:1
        h.x+=h.face*Math.min(38,Math.max(0,Math.abs(target.x-h.x)-58))
        h.y+=Math.max(-21,Math.min(21,target.y-h.y))
      }
      this.set(h, 'strike'); h.done = false; h.vx = h.vy = 0; this.ev('swingStart', h.x, h.y); return }
    const m = Math.hypot(inp.mx, inp.my)
    const sp = this.result === 'open' ? C.walkSpeed : C.hojo.speed
    if (m > 0.15) {
      const k = Math.min(1, m)
      h.vx = (inp.mx / m) * k * sp
      h.vy = (inp.my / m) * k * sp * 0.75
      if (Math.abs(inp.mx) > 0.2) h.face = inp.mx > 0 ? 1 : -1
      h.st = 'move'
    } else { h.vx = h.vy = 0; h.st = 'idle' }
    h.x += h.vx * dt; h.y += h.vy * dt
  }

  private set(e: Ent, st: St) { e.st = st; e.t = 0; if (st === 'down') e.done = false }

  private strikeHit() {
    const h = this.hojo
    let best: Ent | null = null, bestScore = 1e9
    for (const e of this.foes()) {
      if (['flung','yield','aside','post','back','return'].includes(e.st)) continue
      const dx = (e.x - h.x) * h.face, dy = Math.abs(e.y - h.y)
      if (dx < -12 || dx > C.hojo.strikeReach + e.r || dy > C.hojo.strikeDepth) continue
      const open = e.st === 'down' || e.st === 'recover'
      const score = dx + (open ? -200 : 0) + (e.role === 'troop' ? 300 : 0)
      if (score < bestScore) { bestScore = score; best = e }
    }
    if (!best) { this.ev('swing', h.x + h.face * 50, h.y, { dx: h.face }); return }
    const e = best
    if(e.role!=='troop'){
      this.chain=this.kick && this.lastContact===e.id ? 2 : 1
      this.lastContact=e.id
      this.chainUntil=this.t+.78
      const interrupt=this.chain===2 && (e.st==='move'||(e.st==='windup' && e.t<.36))
      if(interrupt){
        this.lesson=3
        this.ev('hit',e.x,e.y,{id:e.id,n:2,dx:h.face})
        if(e.role==='stranger'){
          this.set(e,'reel'); e.vx=h.face*195; this.duel.pushes++
        }else{
          this.hurtFoe(e,2)
          if(e.hp<=0)this.giveWay(e)
          else{
            this.set(e,'flung');e.vx=h.face*850;e.vy=0
            e.hit=[];e.chain=0;e.slam=false
          }
        }
        return
      }
    }
    if (e.role === 'stranger') {
      if (e.st === 'recover' || e.st === 'skid') {
        this.set(e, 'reel'); e.vx = h.face * 160
        this.duel.pushes++
        this.ev('hit', e.x, e.y, { id: e.id, n: 1, dx: h.face })
      } else this.ev('block', e.x - h.face * e.r, e.y, { id: e.id, dx: h.face })
      return
    }
    if (e.role === 'troop') { this.ev('block', e.x - h.face * e.r, e.y, { id: e.id, dx: h.face }); return }
    if ((e.st === 'down' && !e.done) || e.st === 'recover') {
      const n = e.st === 'down' ? C.dmg.strikeDown : C.dmg.strikeOpen
      // one blow on the floor a fall: then he gets up
      if (e.st === 'down') { e.done = true; e.t = Math.max(e.t, C.down - 0.6) }
      this.hurtFoe(e, n)
      this.ev('hit', e.x, e.y, { id: e.id, n, dx: h.face })
      if (e.hp <= 0) this.giveWay(e)
      else if (e.st === 'recover') { this.set(e, 'down'); e.t = C.down * 0.4 }
    } else {
      e.x += h.face * 14
      this.ev('block', e.x - h.face * e.r, e.y, { id: e.id, dx: h.face })
    }
  }

  private hurtHojo(from: { x: number }) {
    const h = this.hojo
    if (h.inv > 0 || h.st === 'dead' || h.st === 'choose' || h.st === 'push' || this.result) return false
    h.hp -= 1
    this.queued=false;this.chain=0
    this.stats.hurt++
    h.inv = C.hojo.invuln
    h.flash = 0.25
    const s = Math.sign(h.x - from.x) || 1
    this.set(h, 'hurt')
    h.vx = s * 260; h.vy = 0
    this.ev('hurt', h.x, h.y, { dx: s })
    if (h.hp <= 0) {
      this.set(h, 'dead')
      this.result = 'lose'
      this.endT = 0
      this.ev('lose', h.x, h.y)
    }
    return true
  }

  private parryOk() {
    const h = this.hojo
    const act = h.touch ? C.hojo.parryActiveTouch : C.hojo.parryActive
    return h.st === 'parry' && h.t <= act
  }

  // ---- choosing where it goes --------------------------------------------
  private chooseStep(dt: number, inp: Intent) {
    const c = this.choose!
    c.t -= dt
    if (inp.aim && (inp.aim.x || inp.aim.y)) {
      const d = snap8(inp.aim.x, inp.aim.y)
      c.aim = { x: d.x, y: d.y }
      if (d.x) this.hojo.face = d.x > 0 ? 1 : -1
    }
    if (inp.confirm || c.t <= 0) this.push(c.aim)
  }

  push(dir: { x: number; y: number }) {
    const c = this.choose
    if (!c) return
    const h = this.hojo
    this.choose = null
    this.set(h, 'push')
    if (dir.x) h.face = dir.x > 0 ? 1 : -1
    this.stats.pushes++
    if (this.lesson === 2) this.lesson = 3
    const e = this.byId(c.ent)!
    const sp = C.push.speed / Math.sqrt(C.kinds[e.kind as EnemyKind].mass)
    this.set(e, 'flung')
    e.vx = dir.x * sp; e.vy = dir.y * sp
    e.hit = []; e.chain = 0; e.slam = false
    if (e.role === 'stranger') this.duel.pushes++
    this.ev('push', e.x, e.y, { id: e.id, dx: dir.x, dy: dir.y })
  }

  // ---- the ones who come at him -----------------------------------------
  private mayAttack(e: Ent, land: number) {
    for (const o of this.ents) {
      if (o === e || o.role === 'hojo') continue
      if (o.st === 'windup' || o.st === 'atk') return false
      if (Math.abs(o.land - land) < C.attackGap && o.land > this.t) return false
    }
    return true
  }

  private foeStep(e: Ent, dt: number) {
    if (this.dry) return
    const h = this.hojo
    const k = C.kinds[e.kind as EnemyKind]
    e.t += dt
    switch (e.st) {
      case 'post': e.vx = e.vy = 0; if (e.role !== 'troop' && e.role !== 'hojo') e.face = h.x > e.x ? 1 : -1; return
      case 'windup':
        if (e.t >= this.windupOf(e)) { this.set(e, 'atk'); this.land(e) }
        return
      case 'atk':
        if (e.t >= k.strike) this.set(e, 'recover')
        return
      case 'recover':
        if (e.t >= k.recover) {
          if (e.role === 'stranger' && this.duel.hits >= C.duel.hitsPerExchange) return this.part(e)
          this.set(e, 'move')
          e.cd = this.pick(k.cd)
          // the stranger follows one blow with another, now and then
          if (e.role === 'stranger' && e.combo % 2 === 1) e.cd = 0.05
        }
        return
      case 'down':
        if (e.t >= C.down) this.set(e, 'rise')
        return
      case 'rise':
        if (e.t >= C.rise) {
          if (e.role === 'troop') this.set(e, 'return')
          else if (this.result === 'open' || e.hp <= 0) this.set(e, 'aside')
          else { this.set(e, 'move'); e.cd = 0.8 }
        }
        return
      case 'skid':
        if (e.t >= 0.35) {
          if (this.duel.pushes >= C.duel.pushesPerExchange || this.duel.slam || this.t >= C.duel.limit) this.part(e)
          else { this.set(e, 'move'); e.cd = 0.45 }
        }
        return
      case 'reel':
        e.x += e.vx * dt; e.vx *= 0.9
        if (e.t >= 0.5) {
          if (this.duel.pushes >= C.duel.pushesPerExchange || this.t >= C.duel.limit) this.part(e)
          else { this.set(e, 'move'); e.cd = 0.5 }
        }
        return
      case 'back': {
        // apart: the stranger keeps between him and the way out on the left
        const tx = h.x - C.duel.back, ty = h.y
        this.walkTo(e, tx, ty, k.speed * 0.9, dt)
        e.face = h.x > e.x ? 1 : -1
        if (e.t >= C.duel.apart) {
          this.duel.exchanges++
          this.duel.pushes = 0; this.duel.hits = 0; this.duel.slam = false
          this.ev('parted', e.x, e.y, { n: this.duel.exchanges })
          if (this.duel.exchanges >= C.duel.exchanges || this.t >= C.duel.limit) {
            this.set(e, 'yield')
            this.result = 'done'
            this.endT = 0
            this.ev('done', e.x, e.y, { id: e.id })
          } else { this.set(e, 'move'); e.cd = 0.6 }
        }
        return
      }
      case 'yield': case 'aside': case 'return': {
        const tgt = e.st === 'return' ? e.post : e.aside
        const sp = e.role === 'stranger' ? 40 : 70
        const there = this.walkTo(e, tgt.x, tgt.y, sp, dt)
        if (e.role === 'stranger') e.face = h.x > e.x ? 1 : -1
        if (there && e.st === 'return') this.set(e, 'post')
        return
      }
      case 'stagger': case 'flung':
        return
    }
    // move: walk up to him, wait a turn, strike
    if (h.st === 'dead' || this.result) { e.vx = e.vy = 0; return }
    e.cd -= dt
    if (Math.abs(e.x - h.x) > 36) e.side = e.x > h.x ? 1 : -1
    if (e.role === 'stranger') e.side = -1 // always on his left
    e.face = h.x > e.x ? 1 : -1
    const land = this.t + this.windupOf(e)
    const may = e.cd <= 0 && this.mayAttack(e, land)
    const dx = Math.abs(h.x - e.x), dy = Math.abs(h.y - e.y)
    let tx: number, ty: number
    if (may) {
      tx = h.x + e.side * k.reach * 0.72
      ty = h.y
      if (dx <= k.reach && dx >= 24 && dy <= 18 && (h.x - e.x) * e.side < 0) return this.windup(e, land)
    } else {
      tx = h.x + e.side * k.hover
      ty = e.role === 'stranger' ? h.y : h.y + (((e.id * 37) % 3) - 1) * 30
    }
    this.walkTo(e, tx, ty, k.speed * (may ? 1 : 0.75), dt)
  }

  // the stranger steps back: one exchange is over
  private part(e: Ent) {
    this.set(e, 'back')
    this.ev('part', e.x, e.y, { id: e.id })
  }

  private walkTo(e: Ent, tx: number, ty: number, sp: number, dt: number) {
    const ddx = tx - e.x, ddy = ty - e.y, d = Math.hypot(ddx, ddy)
    if (d > 5) {
      e.vx = (ddx / d) * sp; e.vy = (ddy / d) * sp
      e.x += e.vx * dt; e.y += e.vy * dt
      return false
    }
    e.vx = e.vy = 0
    return true
  }

  private pick(r: readonly number[]) {
    // fixed, not random: the same fight runs the same way
    this.n = (this.n * 7 + 3) % 11
    return r[0] + (this.n / 10) * (r[r.length - 1] - r[0])
  }
  private windupOf(e: Ent) {
    const w = C.kinds[e.kind as EnemyKind].windup
    return w[e.combo % w.length]
  }

  private windup(e: Ent, land: number) {
    this.set(e, 'windup')
    e.vx = e.vy = 0
    e.face = this.hojo.x > e.x ? 1 : -1
    e.land = land
    this.ev('windup', e.x, e.y, { id: e.id, dx: e.face })
    if (this.lesson === 0 && e.role === 'blocker') { this.lesson = 1; this.ev('lessonParry', e.x, e.y) }
  }

  private land(e: Ent) {
    const h = this.hojo
    const k = C.kinds[e.kind as EnemyKind]
    e.combo++
    const fx = (h.x - e.x) * e.face, fy = Math.abs(h.y - e.y)
    const reached = fx >= -h.r * 0.5 && fx <= k.reach + h.r && fy <= 30
    if (!reached) {
      this.ev('whiff', e.x + e.face * k.reach * 0.7, e.y, { id: e.id, dx: e.face })
      if (this.lesson === 1) this.lesson = 0
      return
    }
    if (this.parryOk()) {
      this.set(e, 'stagger')
      e.vx = e.vy = 0
      const toward = Math.sign(e.x - h.x) || h.face
      h.face = toward > 0 ? 1 : -1
      this.set(h, 'choose')
      const max = h.touch ? C.choose.windowTouch : C.choose.window
      this.choose = { ent: e.id, t: max, max, aim: { x: toward, y: 0 } }
      this.hitstop = C.choose.hitstop
      this.stats.parries++
      this.ev('parry', (e.x + h.x) / 2, e.y, { dx: toward, id: e.id })
      if (this.lesson === 1) { this.lesson = 2; this.ev('lessonAim', e.x, e.y) }
    } else {
      if (this.lesson === 1) this.lesson = 0
      if (this.hurtHojo(e)) {
        this.ev('struck', h.x, h.y, { id: e.id, dx: e.face })
        if (e.role === 'stranger') this.duel.hits++
      }
    }
  }

  // ---- a body sent flying ------------------------------------------------
  private flingStep(e: Ent, dt: number) {
    for (let i = 0; i < 3 && e.st === 'flung'; i++) this.flingSub(e, dt / 3)
    if (e.st === 'flung') {
      e.t += dt
      if (Math.hypot(e.vx, e.vy) < C.push.stop || e.t > C.push.maxT) this.settle(e)
    }
  }

  private flingSub(e: Ent, dt: number) {
    e.x += e.vx * dt; e.y += e.vy * dt
    const sp = Math.hypot(e.vx, e.vy)
    const ns = Math.max(0, sp - C.push.decel * dt)
    if (sp > 0) { e.vx *= ns / sp; e.vy *= ns / sp }
    e.tilt = Math.min(1, ns / 900)
    // never into the king
    for (const s of this.def.safe) {
      const dx = e.x - s.x, dy = e.y - s.y, d = Math.hypot(dx, dy), m = s.r + e.r
      if (d < m) {
        e.x = s.x + (dx / (d || 1)) * m; e.y = s.y + (dy / (d || 1)) * m
        e.vx = e.vy = 0
        this.ev('safe', e.x, e.y, { id: e.id })
        return this.settle(e)
      }
    }
    const D = C.depth, L = this.def.length
    let wall = false
    if (e.y < e.r) { e.y = e.r; wall = true }
    if (e.y > D - e.r) { e.y = D - e.r; wall = true }
    if (e.x < e.r) { e.x = e.r; wall = true }
    if (e.x > L - e.r) { e.x = L - e.r; wall = true }
    if (wall) return this.slam(e, ns)
    for (const o of this.ents) {
      if (o === e || o.role === 'hojo' || e.hit.includes(o.id)) continue
      if (!SOLID.includes(o.st)) continue
      const dx = o.x - e.x, dy = o.y - e.y, d = Math.hypot(dx, dy)
      if (d >= e.r + o.r) continue
      this.domino(e, o, dx / (d || 1), dy / (d || 1), ns)
      break
    }
  }

  private domino(e: Ent, o: Ent, nx: number, ny: number, sp: number) {
    const ds = Math.hypot(e.vx, e.vy) || 1
    let ux = (e.vx / ds) * 0.6 + nx * 0.4, uy = (e.vy / ds) * 0.6 + ny * 0.4
    const u = Math.hypot(ux, uy) || 1
    ux /= u; uy /= u
    const os = (sp * C.push.chain) / Math.sqrt(C.kinds[o.kind as EnemyKind].mass)
    this.set(o, 'flung')
    o.vx = ux * os; o.vy = uy * os
    o.hit = [e.id]; o.chain = e.chain + 1; o.slam = false
    e.hit.push(o.id)
    e.vx *= C.push.keep; e.vy *= C.push.keep
    this.hurtFoe(e, C.dmg.domino)
    this.hurtFoe(o, C.dmg.domino)
    this.stats.dominoes++
    this.stats.chain = Math.max(this.stats.chain, o.chain)
    this.ev('domino', (e.x + o.x) / 2, (e.y + o.y) / 2, { n: o.chain, id: o.id, dx: ux, dy: uy })
  }

  private slam(e: Ent, sp: number) {
    if (sp > C.push.wallSpeed) {
      this.hurtFoe(e, C.dmg.wall)
      this.stats.walls++
      e.slam = true
      if (e.role === 'stranger') this.duel.slam = true
      this.ev('wall', e.x, e.y, { id: e.id, dy: e.y < 40 ? -1 : e.y > C.depth - 40 ? 1 : 0 })
      e.vx = e.vy = 0
      this.settle(e)
    } else { e.vx *= 0.3; e.vy *= 0.3 }
  }

  private settle(e: Ent) {
    e.vx = e.vy = 0
    e.tilt = 0
    if (e.role === 'stranger') { this.set(e, 'skid'); this.ev('land', e.x, e.y, { id: e.id }); return }
    if (e.hp <= 0 && (e.role === 'blocker' || e.role === 'commander')) {
      this.set(e, 'down'); e.t = C.down * 0.55
      this.ev('fall', e.x, e.y, { id: e.id })
      this.giveWay(e)
      return
    }
    if (e.role === 'troop') e.hp = e.max
    this.set(e, 'down')
    this.ev('fall', e.x, e.y, { id: e.id })
  }

  private hurtFoe(e: Ent, n: number) { if (e.role !== 'troop' && e.role !== 'stranger') e.hp -= n; e.flash = 0.16 }

  // he has had enough: he steps aside (no one dies in this fight)
  private giveWay(e: Ent) {
    if (this.dry) return
    const wasDown = e.st === 'down'
    if (!wasDown) this.set(e, 'yield')
    else e.hp = 0
    this.stats.yields++
    this.ev('yield', e.x, e.y, { id: e.id })
    if (e.role === 'blocker') {
      const c = this.foes().find((o) => o.role === 'commander')
      if (c && c.st === 'post') { this.set(c, 'move'); c.cd = 0.9; this.ev('commander', c.x, c.y, { id: c.id }) }
    } else if (e.role === 'commander') {
      this.result = 'open'
      this.endT = 0
      this.ev('open', e.x, e.y, { id: e.id })
      for (const o of this.foes()) {
        if (o.st === 'flung' || o.st === 'down') continue
        if (o.role === 'troop' || o.role === 'blocker') this.set(o, 'aside')
      }
    }
  }

  // ---- keeping bodies apart ------------------------------------------------
  private separate() {
    const list = this.ents.filter((e) => e.role === 'hojo' ? e.st !== 'dead' : SOLID.includes(e.st))
    for (let i = 0; i < list.length; i++) {
      for (let j = i + 1; j < list.length; j++) {
        const a = list[i], b = list[j]
        const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy), m = a.r + b.r - 4
        if (d >= m || d === 0) continue
        const o = m - d, nx = dx / d, ny = dy / d
        const fa = FIXED.includes(a.st), fb = FIXED.includes(b.st)
        if (fa && fb) continue
        const ka = fa ? 0 : fb ? 1 : 0.5, kb = 1 - ka
        a.x -= nx * o * ka; a.y -= ny * o * ka
        b.x += nx * o * kb; b.y += ny * o * kb
      }
    }
    const D = C.depth, L = this.def.length
    for (const e of list) {
      e.y = Math.max(e.r, Math.min(D - e.r, e.y))
      e.x = Math.max(e.r, Math.min(L - e.r, e.x))
      for (const s of this.def.safe) {
        const dx = e.x - s.x, dy = e.y - s.y, d = Math.hypot(dx, dy), m = s.r * 0.55 + e.r
        if (d < m && d > 0) { e.x = s.x + (dx / d) * m; e.y = s.y + (dy / d) * m }
      }
    }
  }

  // ---- what a push would do (drawn while choosing) ------------------------
  // The same rules on a copy where only the flying bodies move. Everyone else
  // barely moves meanwhile (× 0.3 for under half a second), so the preview
  // and the real push agree.
  predict(dir: { x: number; y: number }): Outcome {
    const s: Sim = Object.create(Sim.prototype)
    Object.assign(s, structuredClone({ ...this, def: undefined }))
    s.def = this.def
    s.dry = true
    s.events = []
    const target = this.choose ? this.choose.ent : -1
    s.push(dir)
    const path: number[] = []
    for (let i = 0; i < 90; i++) {
      const p = s.byId(target)
      if (p && i % 2 === 0) path.push(p.x, p.y)
      for (const e of s.ents) if (e.st === 'flung') s.flingStep(e, C.step)
      if (!s.ents.some((e) => e.st === 'flung')) { if (p) path.push(p.x, p.y); break }
    }
    const ids = s.events.filter((e) => e.type === 'domino').map((e) => e.id!)
    let kind: Outcome['kind'] = 'none'
    if (ids.length) kind = 'domino'
    else if (s.events.some((e) => e.type === 'wall')) kind = 'wall'
    else if (s.events.some((e) => e.type === 'safe')) kind = 'safe'
    return { kind, n: ids.length, ids, path }
  }
}

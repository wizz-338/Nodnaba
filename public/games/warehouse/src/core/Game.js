import { hypot, limit, floor, ease, max, min, sin, PI } from './util.js'
import { L, R, B, DOOR, BENCH, SHELVES, ORDER_SPOT } from '../world/Warehouse.js'
import { Collision } from '../world/Collision.js'
import { Pathfinding } from '../world/Pathfinding.js'
import { Lighting } from '../world/Lighting.js'
import { Player } from '../character/Player.js'
import { Delivery } from '../systems/Delivery.js'
import { Economy } from '../systems/Economy.js'
import { Placement } from '../systems/Placement.js'
import { Scale } from '../minigames/Scale.js'
import { Label } from '../minigames/Label.js'
import { Camera } from './Camera.js'
import { Input } from './Input.js'
import { Renderer } from './Renderer.js'
import { Hud } from '../ui/Hud.js'
import * as Save from './SaveSystem.js'
import * as Snd from './Audio.js'

const REACH = 66
export class Game {
  constructor(canvas, A) {
    this.A = A; this.items = A.items; this.S = Save.load(A.items)
    this.touch = matchMedia('(pointer: coarse)').matches
    this.col = new Collision(); this.way = new Pathfinding(this.col); this.light = new Lighting()
    this.delivery = new Delivery(this.S, A.items); this.economy = new Economy(this.S, A.items); this.placement = new Placement(this.S, this.col)
    this.player = new Player(this.col); this.cam = new Camera(); this.view = new Renderer(canvas, A)
    this.active = null; this.game = null; this.auto = null; this.map = this.edit = false; this.puffs = []; this.leaving = []; this.marker = null; this.settle = 1; this.saveIn = 8; this.things = []; this.main = this.focus = null
    this.wake()
    this.input = new Input(canvas, { move: () => this.byHand(), key: (c) => this.key(c), press: (p, t) => this.press(p, t) })
    this.hud = new Hud(this)
    const P = this.player; P.anim.onStep = () => { Snd.sfx.step(this.placement.onPlank(P.x, P.y), !!P.box, P.running); if (P.running) this.puff(P.x, P.y, 1) }
    this.resize(); this.cam.snap(P); this.scan()
    addEventListener('resize', () => this.resize()); addEventListener('blur', () => { this.input.clear() })
    addEventListener('pagehide', () => this.save()); document.addEventListener('visibilitychange', () => { if (document.hidden) { this.save(); this.input.clear() } Snd.rest(document.hidden) })
    for (const e of ['pointerdown', 'keydown']) addEventListener(e, () => Snd.wake(), true)
  }
  // the save's state, taken up as it stands
  wake() {
    const S = this.S, W = S.work, P = this.player
    P.x = S.player.x; P.y = S.player.y; P.face = S.player.face ?? 1; P.dir = S.player.dir ?? 1
    if (W.phase === 'leaving') { if (W.boxes.some((b) => !b.paid)) this.economy.pay(W.boxes); W.phase = 'road'; W.wait = 4 }
    this.economy.shown = S.cash; this.door = W.phase === 'open' ? 1 : 0; this.doorTo = this.door
    this.solid(); const h = this.delivery.held(); if (h) this.hold(h)
    if (!this.col.free(P.x, P.y)) { const n = this.col.near(limit(P.x, L + 60, R - 60), limit(P.y, 290, B - 60)); if (n) [P.x, P.y] = n }
  }
  hold(b) { this.player.box = b; this.player.slow = b ? this.items.sizes[b.size].speed : 1 }
  resize() { this.view.size(this.cam); this.uiScale = max(1, min(1.7, this.cam.W / innerWidth * (this.touch ? 0.86 : 0.9))); this.cam.snap(this.player) }
  save() { const P = this.player; Object.assign(this.S.player, { x: P.x, y: P.y, face: P.face, dir: P.dir }); const strip = this.S.work.boxes.map((b) => [b, b.in]); for (const [b] of strip) delete b.in; Save.store(this.S); for (const [b, v] of strip) if (v !== undefined) b.in = v; this.saveIn = 8 }
  say(s, d) { this.hud.say(s, d) }
  puff(x, y, n) { for (let i = 0; i < n; i++) this.puffs.push({ x: x + (Math.random() - 0.5) * 20, y, vx: (Math.random() - 0.5) * 60, t: 0, d: 0.45 + Math.random() * 0.2 }) }
  // parcels on the floor are in the way; never one she is standing on
  solid() {
    const P = this.player, out = [], add = (x, y, w) => { const b = [x - w / 2 + 4, y - 13, x + w / 2 - 4, y - 1]; if (!(P.x > b[0] - 16 && P.x < b[2] + 16 && P.y > b[1] - 10 && P.y < b[3] + 10)) out.push(b) }
    if (this.S.work.phase === 'open') for (const b of this.delivery.boxes) if (b.state === 'dock' && (b.in ?? 1) >= 1) add(...Delivery.spot(b), this.items.sizes[b.size].w)
    if (this.S.order === 'dock') add(...ORDER_SPOT, 70)
    this.col.set(out)
  }
  // ---- what can be used now -------------------------------------------------------
  beside(x, y, w) {                                    // where to stand to a thing on the floor
    const P = this.player; let best = null, bd = 1e9
    for (const [dx, dy] of [[-(w / 2 + 26), 0], [w / 2 + 26, 0], [0, 26]]) { const a = [x + dx, y + dy]; if (!this.col.free(...a)) continue; const d = hypot(a[0] - P.x, a[1] - P.y) + (dx ? 0 : 14); if (d < bd) { bd = d; best = a } }
    return best || [x, y + 30]
  }
  scan() {
    const S = this.S, D = this.delivery, W = S.work, P = this.player, held = P.box, bench = D.onBench(), free = !held && S.order !== 'held', out = []; let main = null
    const add = (o, first) => { out.push(o); if (first && !main) main = o; return o }
    if (S.order === 'held') add({ id: 'lay', kind: 'mat', label: '여기에 펼치기', at: [P.x, P.y], icon: [P.x, P.y - 150], hit: null }, true)
    if (held && !held.grade) add({ id: 'bench', kind: 'bench', label: '저울에 놓기', at: BENCH.stand, icon: [775, 212], hit: [716, 200, 918, 342] }, true)
    if (held && held.grade) { const s = SHELVES[held.cat]; add({ id: 'shelf', kind: 'shelf', label: '선반에 진열', at: s.stand, icon: [s.x, s.box[1] + 6], hit: s.box }, true) }
    if (free && bench) add(bench.grade ? { id: 'take', kind: 'take', label: '상자 들기', at: BENCH.stand, icon: [775, 190], hit: [716, 180, 918, 342] } : { id: 'check', kind: 'check', label: '검수하기', at: BENCH.stand, icon: [775, 190], hit: [716, 180, 918, 342] }, true)
    if (free && W.phase === 'waiting') add({ id: 'dock', kind: 'dock', label: '도크 열기', at: [354, 306], icon: [354, 186], hit: [214, 40, 500, 290] }, true)
    if (free && !bench && W.phase === 'open') {
      const l = D.boxes.filter((b) => b.state === 'dock' && (b.in ?? 1) >= 1).map((b) => { const [x, y] = Delivery.spot(b), w = this.items.sizes[b.size].w; return { id: 'box' + b.id, kind: 'pick', box: b, label: '상자 들기', at: this.beside(x, y, w), icon: [x, y - 46], hit: [x - w / 2 - 14, y - 58, x + w / 2 + 14, y + 12], d: hypot(x - P.x, y - P.y) } }).sort((a, b) => a.d - b.d)
      l.forEach((o) => add(o, true))
    }
    if (free && S.order === 'dock') add({ id: 'roll', kind: 'roll', label: '매트 받기', at: this.beside(...ORDER_SPOT, 70), icon: [ORDER_SPOT[0], ORDER_SPOT[1] - 40], hit: [ORDER_SPOT[0] - 48, ORDER_SPOT[1] - 40, ORDER_SPOT[0] + 48, ORDER_SPOT[1] + 14], side: true }, W.phase === 'road')
    if (free && !bench && !S.order && !S.mat && S.done >= 2 && S.cash >= this.items.matPrice) add({ id: 'order', kind: 'order', side: true, label: `매트 주문 ${this.items.matPrice}원`, at: BENCH.board, icon: [843, 200], hit: [820, 200, 866, 264] })
    if (free && S.mat && !S.order) { const [a, b] = S.mat; add({ id: 'move', kind: 'move', side: 'near', label: '매트 옮기기', at: [a, b], icon: [a, b - 60], hit: [a - 100, b - 40, a + 100, b + 26] }) }
    this.things = out.filter((o) => o.side !== 'near' || this.near(o)); this.main = main
    // the one under her hand: the nearest in reach, the work's own first
    let f = null, fd = 1e9; for (const o of this.things) if (this.near(o)) { const d = hypot(o.at[0] - P.x, o.at[1] - P.y) + (o === main ? -40 : o.side ? 20 : 0); if (d < fd) { fd = d; f = o } }
    this.focus = f; this.all = out
  }
  near(o) { const P = this.player, [x, y] = o.box ? Delivery.spot(o.box) : o.at; return hypot(P.x - x, (P.y - y) * 1.15) < REACH + (o.kind === 'dock' ? 14 : 0) }
  // ---- doing ------------------------------------------------------------------------
  act() { if (this.active || this.map || this.edit) return; if (this.hud.closeSlip()) return; const o = this.focus || this.main; if (o) this.use(o) }
  use(o) { if (this.active || this.game) return; if (this.near(o)) return this.perform(o); this.go(...o.at, o.id) }
  go(x, y, then = null) {
    const P = this.player; P.path = this.way.find(P.x, P.y, x, y); this.auto = then
    let d = 0, a = [P.x, P.y]; for (const p of P.path) { d += hypot(p[0] - a[0], p[1] - a[1]); a = p } this.far = d > 620
    if (P.path.length && !then) { const e = P.path.at(-1); this.marker = { x: e[0], y: e[1], t: 0 } } else this.marker = null
    if (!P.path.length && then) { const o = this.all.find((q) => q.id === then); this.auto = null; if (o && hypot(P.x - x, P.y - y) < REACH * 1.6) this.perform(o) }
  }
  byHand() { this.player.stop(); this.auto = null; this.dropMark() }
  dropMark() { if (this.marker && !this.marker.gone) this.marker.gone = 0.001 }
  face(x, y) { const P = this.player, dx = x - P.x, dy = y - P.y; if (Math.abs(dx) > Math.abs(dy) * 0.9) { P.face = 0; P.dir = Math.sign(dx) || 1 } else P.face = dy < 0 ? -1 : 1 }
  perform(o) {
    const P = this.player, S = this.S; this.byHand(); this.input.held = null
    if (o.kind === 'mat') { if (!this.placement.matFits(P.x, P.y)) return this.say('조금 더 넓은 곳에 놓자'); this.start('mat', 0.4, () => { S.mat = [P.x, P.y]; S.order = null; Snd.sfx.cloth(); this.save() }); return }
    if (o.kind === 'dock') { this.face(354, 200); this.start('dock', 0.34, () => { S.work.phase = 'open'; S.events.first = S.events.first || false; this.doorTo = 1; Snd.sfx.shutter(1.05, true); S.work.boxes.forEach((b, i) => { b.in = -(0.75 + i * 0.26) / 0.42 }); if (S.order === 'coming') S.order = 'dock'; this.save() }); return }
    if (o.kind === 'pick') { const [x, y] = Delivery.spot(o.box); this.face(x, y); this.lift(o.box, [x, y], 0.5, 1); return }
    if (o.kind === 'roll') { this.face(...ORDER_SPOT); this.start('roll', 0.36, () => { S.order = 'held'; Snd.sfx.cloth(); this.solid(); this.save() }, 1); return }
    if (o.kind === 'move') { this.start('roll', 0.36, () => { S.mat = 0; S.order = 'held'; Snd.sfx.cloth(); this.save() }, 1); return }
    if (o.kind === 'order') { this.face(843, 230); this.start('order', 0.3, () => { if (!this.economy.spend(this.items.matPrice)) return; S.order = S.work.phase === 'open' ? 'coming' : 'coming'; Snd.sfx.coin(0); this.say('주문 완료  ·  다음 트럭에 실려 온다'); this.save() }); return }
    P.face = -1; const b = P.box
    if (o.kind === 'bench') { this.lay(b, [BENCH.scale[0], BENCH.scale[1]], 0.42, () => { b.state = 'bench'; this.hold(null); Snd.sfx.put(0.6); this.settle = 0; this.check(b); this.save() }) } else if (o.kind === 'check') this.check(this.delivery.onBench())
    else if (o.kind === 'take') this.lift(this.delivery.onBench(), [BENCH.scale[0], BENCH.scale[1]], 0.36, 0)
    else if (o.kind === 'shelf') this.shelve(b)
  }
  start(kind, d, end, dip = 0) { this.active = { kind, f: 0, d, end, dip }; this.player.v = 0 }
  lift(b, from, d, dip) { const P = this.player; this.active = { kind: 'pick', f: 0, d, dip, from, lift: 0, at: 0.34, end: () => { this.save() } }; P.v = 0; this.active.grab = () => { b.state = 'held'; this.hold(b); Snd.sfx.lift(); this.solid() } }
  lay(b, to, d, end) { this.active = { kind: 'lay', f: 0, d, dip: 0, from: to, lift: 1, end }; this.player.v = 0 }
  check(b) { this.input.clear(); this.game = b.game === 'label' ? new Label(b) : new Scale(b) }
  graded(b, grade) {
    b.grade = grade; b.bonusWon = this.items.bonus[grade]; this.save()
    this.lift(b, [BENCH.scale[0], BENCH.scale[1]], 0.36, 0)            // the game over, the parcel is in her hands again
  }
  shelve(b) {
    const D = this.delivery; let s = D.slot(b.cat, b.size)
    if (s < 0) { D.tidy(b.cat); s = D.slot(b.cat, b.size) } if (s < 0) { this.leaving.push(...D.drop(b.cat, 2).map((q) => ({ ...q, gone: 0 }))); D.tidy(b.cat); s = D.slot(b.cat, b.size) }
    const to = Delivery.shelfPos(b.cat, s, b.size)
    this.lay(b, to, 0.44, () => {
      D.place(b); this.hold(null); Snd.sfx.shelf()
      if (!D.left()) this.finish(); else this.say(`${b.sku}  진열 완료`, 1.3)
      this.save()
    })
  }
  finish() {
    const W = this.S.work; const s = this.economy.pay(W.boxes); this.hud.slip(s, W.n); W.phase = 'leaving'; W.wait = 2.2; this.S.events.first = true
  }
  // ---- input --------------------------------------------------------------------------
  toggleMap() { if (this.active || this.game) return; this.byHand(); this.input.clear(); this.edit = false; this.map = !this.map; Snd.sfx.ui() }
  toggleEdit() { if (this.active || this.game) return; this.byHand(); this.edit = !this.edit; Snd.sfx.ui(); this.save() }
  key(c) {
    if (this.game) { if (c === 'Escape') { this.game = null; return true } return this.game.key(c) }
    if (c === 'Escape') { if (this.map) this.toggleMap(); else if (this.edit) this.toggleEdit(); else this.hud.closeSlip(); return true }
    if (c === 'KeyM') { this.toggleMap(); return true }
    if (this.map) return false
    if (['KeyE', 'Space', 'Enter'].includes(c)) { this.act(); return true }
    return false
  }
  world(p) { return [p.u * this.cam.W + this.cam.x, p.v * this.cam.H + this.cam.y] }
  // → true: the finger may go on to lead her
  press(p, touch) {
    this.touch = touch; const a = p.u * this.cam.W, b = p.v * this.cam.H, [x, y] = this.world(p)
    if (this.game) { const [gx, gy, s] = this.gameAt || [0, 0, 1]; this.game.press((a - gx) / s, (b - gy) / s, 0, 0); return false }
    if (this.map) { const [u, w, z] = this.view.mapBox(this.cam); this.toggleMap(); if (a > u && b > w && a < this.cam.W - u && b < this.cam.H - w) this.go((a - u) / z + L, (b - w) / z); return false }
    if (this.edit) { const s = this.placement.plank(x, y); if (s) this.say(s); else this.save(); return false }
    if (this.active) return false
    this.hud.closeSlip()
    const t = this.tag; if (t && this.main && Math.abs(a - t.x) < t.w / 2 + 10 && Math.abs(b - t.y) < t.h / 2 + 10) { this.use(this.main); return false }
    const pad = touch ? 12 : 0; let hit = null, hd = 1e9
    for (const o of this.things) if (o.hit && x > o.hit[0] - pad && x < o.hit[2] + pad && y > o.hit[1] - pad && y < o.hit[3] + pad) { const d = hypot(x - (o.hit[0] + o.hit[2]) / 2, y - (o.hit[1] + o.hit[3]) / 2); if (d < hd) { hd = d; hit = o } }
    if (hit) { this.use(hit); return false }
    this.go(x, y); return true
  }
  // ---- time ----------------------------------------------------------------------------
  update(dt) {
    const S = this.S, W = S.work, P = this.player, D = this.delivery
    this.light.update(dt); this.hud.update(dt); Snd.ambience(dt); this.economy.update(dt)
    if (this.map) return
    S.clock += dt; this.input.update(dt); this.settle += dt
    if ((this.saveIn -= dt) <= 0) this.save()
    // the door, the truck, the parcels coming in
    if (this.door !== this.doorTo) { const d = this.doorTo - this.door; this.door += Math.sign(d) * min(Math.abs(d), dt / 1.05); Snd.daylight(this.door) } else if (this.door) Snd.daylight(this.door)
    for (const b of W.boxes) if (b.in !== undefined && b.in < 1) { const was = b.in; b.in += dt / 0.42; if (was < 1 && b.in >= 1) { b.in = 1; const [x, y] = Delivery.spot(b); Snd.sfx.put(b.size === 'L' ? 1.1 : 0.75); this.puff(x, y, 3) } }
    if (W.phase === 'leaving' && (W.wait -= dt) <= 0) {
      if (this.doorTo) { this.doorTo = 0; Snd.sfx.shutter(1.05, false); W.wait = 1.5 } else { this.leaving = D.ship().map((b) => ({ ...b, gone: 0 })); if (this.leaving.length) this.say(`재고 ${this.leaving.length}개 출고`, 2); Snd.sfx.truck(); W.phase = 'road'; W.wait = 11; this.save() }
    } else if (W.phase === 'road' && (W.wait -= dt) <= 0) { D.start(W.n + 1); W.phase = 'waiting'; Snd.sfx.truck(); Snd.sfx.horn(); this.save() }
    for (const b of this.leaving) b.gone += dt / 0.7; this.leaving = this.leaving.filter((b) => b.gone < 1)
    for (const p of this.puffs) p.t += dt; this.puffs = this.puffs.filter((p) => p.t < p.d)
    this.solid()
    if (this.game) { const r = this.game.update(dt); if (r) { const b = this.game.box; this.game = null; this.graded(b, r) } }
    // what she is doing
    const A = this.active
    if (A) {
      A.f = min(1, A.f + dt / A.d); if (A.grab && A.f >= A.at) { A.grab(); A.grab = null }
      if (A.kind === 'pick') A.lift = A.f < A.at ? 0 : (A.f - A.at) / (1 - A.at); if (A.kind === 'lay') A.lift = 1 - A.f
      if (A.f >= 1) { this.active = null; A.end?.() }
    }
    const dip = A ? sin(min(1, A.f * 1.05) * PI) * (A.dip ? 13 : 3) : 0; P.anim.dip += (dip - P.anim.dip) * (1 - Math.exp(-dt * 24))
    // where she goes
    let want = null, run = this.input.run; const still = !!(this.active || this.game), lead = this.input.leading, [ax, ay] = this.edit || !still ? this.input.axis() : [0, 0]
    if (!still) {
      if (ax || ay) { want = [ax, ay]; if (P.path.length) this.byHand() } else if (lead) {
        const [tx, ty] = this.world(lead), d = hypot(tx - P.x, ty - P.y); this.auto = null; run = d > 330; this.dropMark()
        if (this.round > 0) { this.round -= dt; if (this.col.clear(P.x, P.y, tx, ty)) this.round = 0; else if (!P.path.length) this.round = 0 } else { P.path = []; if (d > 20) { want = [tx - P.x, ty - P.y]; if (P.stuck > 0.14) { P.path = this.way.find(P.x, P.y, tx, ty); this.round = 0.7; want = null } } }
      } else if (P.path.length && this.far) run = true
    }
    P.running = run && !P.box; const m = P.update(dt, want, run, still)
    if (P.path.length && P.stuck > 0.5) { const e = P.path.at(-1); P.path = this.way.find(P.x, P.y, ...e); P.stuck = 0; if (++this.retry > 2) { this.byHand(); this.retry = 0 } } else if (m > 0.5) this.retry = 0
    if (this.marker) { this.marker.t += dt; if (!P.path.length) this.dropMark(); if (this.marker.gone && (this.marker.gone += dt) > 0.22) this.marker = null }
    this.scan()
    if (this.auto && !P.path.length) { const o = this.all.find((q) => q.id === this.auto); this.auto = null; if (o && this.near(o)) this.perform(o) }
    this.cam.update(dt, P)
  }
  frame(dt) { this.update(dt); this.view.frame(this, dt) }
}

import { seeded, floor, min, round } from '../core/util.js'
import { SPOTS, SHELVES } from '../world/Warehouse.js'

// A truck, its parcels, each its own piece of data, until all stand on their
// shelves and the pay is worked out; then the next truck.
// work.phase: road → waiting (at the shut door) → open → leaving → road …
export class Delivery {
  constructor(S, items) { this.S = S; this.items = items }
  static batch(n, id0, items) {
    const r = seeded(n * 7919 + 17), many = n === 1 ? 2 : n < 4 ? 3 : min(5, 3 + floor(r() * 2) + (n > 8 && r() < 0.5 ? 1 : 0)), out = [], room = { A: 4, B: 4 }
    for (let i = 0; i < many; i++) {
      let cat = n === 1 ? 'AB'[i] : r() < 0.5 ? 'A' : 'B', size = n === 1 ? 'M' : r() < 0.4 ? 'S' : r() < 0.62 ? 'M' : 'L'
      if (room[cat] < items.sizes[size].slots) cat = cat === 'A' ? 'B' : 'A'
      if (room[cat] < items.sizes[size].slots) size = 'S'
      const z = items.sizes[size]; room[cat] -= z.slots
      const skus = items.categories[cat].skus
      out.push({ id: id0 + i, sku: skus[floor(r() * skus.length)], cat, size, weight: round((z.weight[0] + r() * (z.weight[1] - z.weight[0])) * 10) / 10, qty: 1, base: z.pay, grade: null, state: 'dock', spot: i, game: n > 1 && (id0 + i) % 3 === 0 ? 'label' : 'scale', paid: false })
    }
    return out
  }
  start(n) { const W = this.S.work; W.n = n; W.boxes = Delivery.batch(n, this.S.nextId, this.items); this.S.nextId += W.boxes.length }
  get boxes() { return this.S.work.boxes }
  held() { return this.boxes.find((b) => b.state === 'held') }
  onBench() { return this.boxes.find((b) => b.state === 'bench') }
  left() { return this.boxes.filter((b) => b.state !== 'shelf').length }
  stock(cat) { return this.S.stock.filter((b) => b.cat === cat) }
  // the first shelf place a parcel fits: a large one takes a whole board
  slot(cat, size) {
    const used = new Set(); for (const b of this.stock(cat)) { used.add(b.slot); if (b.size === 'L') used.add(b.slot + 1) }
    const order = size === 'S' ? [4, 5, 2, 3, 0, 1] : [2, 3, 0, 1, 4, 5]
    for (const s of order) if (!used.has(s) && (size !== 'L' || (s % 2 === 0 && !used.has(s + 1)))) return s
    return -1
  }
  // the same parcels stood closer together: the large ones on whole boards first
  tidy(cat) {
    const st = this.stock(cat).sort((a, b) => (b.size === 'L') - (a.size === 'L') || (b.size === 'M') - (a.size === 'M')); let big = 0, one = 5
    for (const b of st) if (b.size === 'L') { b.slot = big; big += 2 }
    for (const b of [...st].reverse()) if (b.size !== 'L') b.slot = one--             // the small ones lowest
  }
  drop(cat, n) { const out = this.stock(cat).slice(0, n), ids = new Set(out.map((b) => b.id)); this.S.stock = this.S.stock.filter((b) => !ids.has(b.id)); return out }
  place(b) { const s = this.slot(b.cat, b.size); if (s < 0) return false; b.state = 'shelf'; b.slot = s; this.S.stock.push({ id: b.id, sku: b.sku, cat: b.cat, size: b.size, slot: s }); this.S.done++; return true }
  // what the leaving truck takes along, so the shelves never stay full
  ship() {
    const out = []
    for (const cat of ['A', 'B']) { const st = this.stock(cat), z = (l) => l.reduce((n, b) => n + this.items.sizes[b.size].slots, 0); if (z(st) > 2) while (z(st) > 1) out.push(st.shift()) }
    const ids = new Set(out.map((b) => b.id)); this.S.stock = this.S.stock.filter((b) => !ids.has(b.id)); if (out.length) { this.tidy('A'); this.tidy('B') } return out
  }
  static shelfPos(cat, slot, size) { const s = SHELVES[cat], f = floor(slot / 2); return [s.x + (size === 'L' ? 0 : slot % 2 ? s.half : -s.half), s.floors[f]] }
  static spot(b) { return SPOTS[b.spot % SPOTS.length] }
}

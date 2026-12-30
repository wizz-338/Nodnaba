import { Delivery } from '../systems/Delivery.js'

// nodnaba.hall.02 is this version's save. The first version's (nodnaba.hall.01)
// is read once to carry on from and never written or removed. The last good
// save is kept beside it, and one that cannot be read is put aside, not lost.
export const KEY = 'nodnaba.hall.02', OLD = 'nodnaba.hall.01', BACK = KEY + '.before', BAD = KEY + '.unreadable'
const get = (k) => { try { return localStorage.getItem(k) } catch { return null } }
const put = (k, v) => { try { localStorage.setItem(k, v); return true } catch { return false } }

export function fresh(items) {
  const S = { v: 2, player: { x: 810, y: 560, face: 1, dir: 1 }, look: { base: 'seo-jina' }, cash: 0, earned: 0, done: 0, nextId: 1, clock: 0, work: { n: 1, phase: 'waiting', wait: 0, boxes: [] }, stock: [], bag: [], order: null, mat: 0, panels: [], events: {} }
  new Delivery(S, items).start(1); return S
}
const num = (a, d = 0) => (Number.isFinite(a) ? a : d)
export function fromFirst(z, items) {               // the first version: stage 0–8 of its one delivery
  const S = fresh(items), st = num(z.stage), count = Math.min(2, num(z.count)), [a, b] = S.work.boxes
  S.player.x = num(z.x, 810); S.player.y = num(z.y, 560); S.cash = num(z.cash); S.earned = S.cash; S.panels = Array.isArray(z.panels) ? z.panels : []; S.mat = Array.isArray(z.mat) ? z.mat : 0
  const d = new Delivery(S, items), shelve = (p) => { p.grade = 'good'; p.paid = true; d.place(p) }
  if (count > 0) shelve(a)
  if (count > 1) shelve(b)
  if (st >= 1 && count < 2) {
    S.work.phase = 'open'; const now = count ? b : a
    if (st >= 2 && st <= 4) now.state = 'held'
    if (st === 3) now.state = 'bench'
    if (st === 4) { now.grade = z.bonus ? 'exact' : 'miss' }
  }
  if (count >= 2) { S.work.phase = 'road'; S.work.wait = 4 }
  if (st === 8) S.order = 'dock'; if (st === 6) S.order = 'held'
  S.events.first = true
  return S
}
function sound(S) { return S && S.v === 2 && S.player && S.work && Array.isArray(S.work.boxes) && Array.isArray(S.stock) && Number.isFinite(S.cash) && Number.isFinite(S.player.x) && Number.isFinite(S.player.y) }

export function load(items) {
  const raw = get(KEY)
  if (raw) {
    try { const S = JSON.parse(raw); if (sound(S)) { put(BACK, raw); return { ...fresh(items), ...S } } } catch { /* below */ }
    put(BAD, raw)
    try { const S = JSON.parse(get(BACK)); if (sound(S)) return { ...fresh(items), ...S } } catch { /* below */ }
  }
  try { const z = JSON.parse(get(OLD)); if (z && typeof z === 'object') return fromFirst(z, items) } catch { /* a new game */ }
  return fresh(items)
}
export const store = (S) => put(KEY, JSON.stringify(S))

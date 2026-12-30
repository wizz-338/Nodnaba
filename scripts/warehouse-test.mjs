// 《차별 종족의 불법 무기창고》 rules, without a browser: deliveries, shelves,
// pay, saves (the first version's too), the ways round things, her steps.
//   node scripts/warehouse-test.mjs
import fs from 'node:fs'
import path from 'node:path'
const root = path.resolve(import.meta.dirname, '../public/games/warehouse')
const mem = new Map(); globalThis.localStorage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) }
const at = (p) => import(path.join(root, 'src', p))
const { Delivery } = await at('systems/Delivery.js'), { Economy } = await at('systems/Economy.js'), Save = await at('core/SaveSystem.js'), { Collision } = await at('world/Collision.js'), { Pathfinding } = await at('world/Pathfinding.js'), { Player } = await at('character/Player.js'), H = await at('world/Warehouse.js')
const items = JSON.parse(fs.readFileSync(path.join(root, 'data/items.json')))
let ok = 0, bad = 0; const t = (n, c, i = '') => { c ? ok++ : bad++; console.log(`  ${c ? 'ok  ' : 'FAIL'} ${n}${i ? '  — ' + i : ''}`) }

// deliveries: 400 in a row, played straight through
const S = Save.fresh(items), D = new Delivery(S, items), E = new Economy(S, items)
t('the first delivery is two parcels, one of each shelf', S.work.boxes.length === 2 && new Set(S.work.boxes.map((b) => b.cat)).size === 2)
t('a parcel carries its own data', ['id', 'sku', 'cat', 'size', 'weight', 'qty', 'base', 'state'].every((k) => S.work.boxes[0][k] !== undefined))
let fit = true, over = false, ids = new Set(), most = 0, sum = 0, kinds = new Set()
for (let n = 1; n <= 400; n++) {
  if (n > 1) D.start(n); most = Math.max(most, D.boxes.length)
  for (const b of D.boxes) { ids.has(b.id) && (over = true); ids.add(b.id); kinds.add(b.cat + b.size + b.game); b.grade = ['exact', 'good', 'miss'][b.id % 3]; b.bonusWon = items.bonus[b.grade]; if (D.slot(b.cat, b.size) < 0) D.tidy(b.cat); if (!D.place(b)) fit = false; sum += b.base + b.bonusWon }
  const used = {}; for (const b of S.stock) for (const s of b.size === 'L' ? [b.slot, b.slot + 1] : [b.slot]) { if (used[b.cat + s] || s < 0 || s > 5) over = true; used[b.cat + s] = 1 }
  E.pay(D.boxes); E.pay(D.boxes); D.ship()
}
t('400 deliveries: every parcel finds a place', fit); t('no place holds two, no number is given twice', !over); t('at most five parcels a time', most <= 5, `most ${most}`)
t('every kind and size comes', kinds.size >= 11, `${kinds.size}`); t('pay is paid once, to the won', S.cash === sum && S.done === ids.size, `${S.cash}`)
t('the same delivery from the same number', JSON.stringify(Delivery.batch(9, 40, items)) === JSON.stringify(Delivery.batch(9, 40, items)))

// saves
for (let st = 0; st <= 8; st++) for (const c of [0, 1, 2]) {
  if ((c === 2) !== (st >= 5)) continue
  mem.clear(); mem.set(Save.OLD, JSON.stringify({ panels: [[84, 1480]], stage: st, count: c, cash: c * 80, mat: st === 7 ? [900, 900] : 0, x: 700, y: 600, bonus: 20 })); const before = mem.get(Save.OLD), z = Save.load(items), left = z.work.boxes.filter((b) => b.state !== 'shelf').length
  t(`first version's save, stage ${st}, ${c} done: taken up as it was`, z.cash === c * 80 && z.panels.length === 1 && z.done === c && z.stock.length === c && left === 2 - c && (st !== 7 || z.mat[0] === 900) && mem.get(Save.OLD) === before && z.player.x === 700 && (st !== 8 || z.order === 'dock') && (st !== 6 || z.order === 'held'))
}
mem.clear(); S.player.x = 1234; Save.store(S); let z = Save.load(items); t('a save comes back whole', z.player.x === 1234 && z.cash === S.cash && z.stock.length === S.stock.length)
mem.set(Save.KEY, '{"v":2,"cash":'); z = Save.load(items); t('a broken save: put aside, the last good one used', z.cash === S.cash && mem.get(Save.BAD) === '{"v":2,"cash":')
mem.clear(); mem.set(Save.KEY, 'nonsense'); z = Save.load(items); t('nothing readable: a new game, the unreadable kept', z.cash === 0 && mem.get(Save.BAD) === 'nonsense')

// ways: anywhere to anywhere, never through a thing, never stuck
const col = new Collision(), way = new Pathfinding(col), P = new Player(col); col.set([[300, 305, 340, 320], [350, 300, 400, 312]]); let r = 7; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647
let lost = 0, through = 0, slow = 0, trips = 0
for (let i = 0; i < 260; i++) {
  const near = i % 3 === 0, to = near ? [200 + rnd() * 1300, 280 + rnd() * 300] : [H.L + rnd() * (H.R - H.L), 280 + rnd() * (H.B - 330)], a = performance.now(); P.path = way.find(P.x, P.y, ...to); slow = Math.max(slow, performance.now() - a)
  const end = P.path.at(-1); if (!end) { if (Math.hypot(P.x - to[0], P.y - to[1]) > 460) lost++; continue } trips++
  for (let k = 0; k < 60 * 60 && P.path.length; k++) { P.update(1 / 60, null, true, false); if (!col.free(P.x, P.y)) through++ }
  if (Math.hypot(P.x - end[0], P.y - end[1]) > 1) lost++
}
t(`${trips} walks across the hall: all arrive`, lost === 0, `lost ${lost}, slowest search ${slow.toFixed(0)} ms`); t('never through a pillar, shelf, bench or parcel', through === 0)
P.x = 816; P.y = 420; P.path = []; let far = 0; for (let k = 0; k < 240; k++) { P.update(1 / 60, [0, -1], false, false) } t('pressing straight into the bench: she slides round or stands, never inside', col.free(P.x, P.y))
let run = 0; P.x = 600; P.y = 900; let turns = 0, last = P.face; for (let k = 0; k < 120; k++) { P.update(1 / 60, [1, 1 + 0.12 * Math.sin(k)], false, false); if (P.face !== last) { turns++; last = P.face } } t('a diagonal walk does not flicker between two faces', turns <= 1, `${turns}`)
for (const fps of [30, 60, 144]) { P.x = 0; P.y = 900; P.v = 0; for (let k = 0; k < fps * 2; k++) P.update(1 / fps, [1, 0], false, false); if (!far) far = P.x; run = Math.max(run, Math.abs(P.x - far)) } t('as far in 2 s at 30, 60 or 144 frames', run < 8, `${run.toFixed(1)} units apart`)
{ let steps = [], d = 0; P.anim.onStep = () => steps.push([d, P.anim.frame]); P.x = 0; P.y = 900; P.v = 0; for (let k = 0; k < 600; k++) d += P.update(1 / 60, [1, 0], false, false); const gaps = steps.slice(2).map((s, i) => s[0] - steps[i + 1][0]); t('a boot sounds on each foot-down drawing, evenly', gaps.every((g) => Math.abs(g - gaps[0]) < 5), `${steps.length} steps, ${gaps[0].toFixed(0)} units each`) }
console.log(`\n${ok} passed, ${bad} failed`); process.exit(bad ? 1 : 0)

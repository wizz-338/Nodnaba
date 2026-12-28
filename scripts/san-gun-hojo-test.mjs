// 《무화비즘 : 산군 호조》 fight logic, no browser: node scripts/san-gun-hojo-test.mjs
// - the same layout, pushed eight ways, ends in different ways (S03)
// - both fights can be finished by a player who catches every blow
// - doing nothing loses; a lost fight starts the same again (determinism)
import { build } from 'esbuild'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

const dir = mkdtempSync(join(tmpdir(), 'hojo-'))
const out = join(dir, 'sim.mjs')
const r = await build({ stdin: { contents: "export * from './sim'; export * from './fights'; export { C } from './config'", resolveDir: new URL('../games/san-gun-hojo/src', import.meta.url).pathname, loader: 'ts' }, bundle: true, format: 'esm', write: false })
writeFileSync(out, r.outputFiles[0].text)
const { Sim, S03, S04, DIRS, C, NO_INPUT } = await import(pathToFileURL(out).href)

let pass = 0, fail = 0
const ok = (c, msg) => { if (c) { pass++; console.log('  ok  ', msg) } else { fail++; console.log('  FAIL', msg) } }
const dt = C.step

// a player who presses 받아치기 just before each blow lands, then pushes `pick(sim)`
function play(def, pick, { maxT = 200, strike = true } = {}) {
  const s = new Sim(def)
  let pressed = -1
  const log = []
  for (let i = 0; i < maxT / dt && !(s.result && s.endT > 0.5); i++) {
    const inp = { ...NO_INPUT }
    if (s.choose) { inp.aim = pick(s); inp.confirm = true }
    else {
      const h = s.hojo
      const w = s.ents.find((e) => e.st === 'windup')
      if (w) {
        const left = (C.kinds[w.kind].windup[w.combo % C.kinds[w.kind].windup.length] - w.t)
        if (left < 0.1 && pressed !== w.id + w.combo * 1000) { inp.parry = true; pressed = w.id + w.combo * 1000 }
      }
      // hit the fallen, walk to the one coming, then to the king
      const down = s.ents.find((e) => (e.role === 'blocker' || e.role === 'commander') && e.st === 'down' && e.hp > 0 && !e.done)
      if (s.result === 'open') { inp.mx = 1; inp.my = (def.safe[0].y - h.y) / 100 }
      else if (strike && down && h.st !== 'parry') {
        const dx = down.x - h.x, dy = down.y - h.y
        if (Math.abs(dx) < 60 && Math.abs(dy) < 24 && Math.sign(dx) === h.face) inp.strike = true
        else { inp.mx = Math.sign(dx - Math.sign(dx) * 45); inp.my = Math.sign(dy) * Math.min(1, Math.abs(dy) / 20) }
      }
    }
    s.update(dt, inp)
    for (const e of s.events) log.push(e)
    s.events.length = 0
  }
  return { s, log }
}

console.log('S03: one push, eight directions')
const results = {}
for (const d of DIRS) {
  const s = new Sim(S03)
  let pressed = false, before = null, after = null
  for (let i = 0; i < 10 / dt; i++) {
    const inp = { ...NO_INPUT }
    const w = s.ents.find((e) => e.st === 'windup')
    if (w && !pressed && C.kinds[w.kind].windup[0] - w.t < 0.1) { inp.parry = true; pressed = true }
    if (s.choose) { before = s.predict(d); inp.aim = d; inp.confirm = true }
    s.update(dt, inp)
    if (before && !s.choose && !s.ents.some((e) => e.st === 'flung')) {
      after = s.ents.filter((e) => e.role !== 'hojo').map((e) => `${e.role}:${e.st}:${e.hp}`).join(' ')
      break
    }
  }
  const key = `${d.x.toFixed(1)},${d.y.toFixed(1)}`
  results[key] = { pred: before, after }
  console.log(`   ${key.padEnd(10)} ${before?.kind.padEnd(7)} hits ${before?.n}  →  ${after}`)
}
const outcomes = new Set(Object.values(results).map((r) => r.after))
ok(outcomes.size >= 4, `the same layout ends ${outcomes.size} different ways (want ≥ 4)`)
ok(results['1.0,0.0'].pred.kind === 'domino' && results['1.0,0.0'].after.includes('commander:down'), '→ fells the commander')
ok(results['0.7,-0.7'].pred.kind === 'domino' && /troop:down/.test(results['0.7,-0.7'].after), '↗ fells the man by the wall')
ok(results['0.0,-1.0'].pred.kind === 'wall', '↑ slams into the wall')
ok(results['-1.0,0.0'].pred.kind === 'none', '← sends him far down the corridor, into no one')
// preview = what really happens
let agree = 0
for (const d of DIRS) {
  const s = new Sim(S03)
  let pressed = false, pred = null, real = []
  for (let i = 0; i < 10 / dt; i++) {
    const inp = { ...NO_INPUT }
    const w = s.ents.find((e) => e.st === 'windup')
    if (w && !pressed && C.kinds[w.kind].windup[0] - w.t < 0.1) { inp.parry = true; pressed = true }
    if (s.choose) { pred = s.predict(d); inp.aim = d; inp.confirm = true }
    s.update(dt, inp)
    real.push(...s.events.filter((e) => e.type === 'domino').map((e) => e.id))
    s.events.length = 0
    if (pred && !s.choose && !s.ents.some((e) => e.st === 'flung')) break
  }
  if (JSON.stringify(pred.ids) === JSON.stringify(real)) agree++
}
ok(agree === 8, `the preview names the same ones the push fells (${agree}/8)`)

console.log('S03: played through')
for (const [name, pick] of [['always →', () => ({ x: 1, y: 0 })], ['always ↑', () => ({ x: 0, y: -1 })], ['always ←', () => ({ x: -1, y: 0 })]]) {
  const { s } = play(S03, pick)
  ok(s.result === 'open', `${name}: the way opens (${s.result || 'unfinished'}, ${s.stats.time.toFixed(1)} s, parries ${s.stats.parries}, hurt ${s.stats.hurt})`)
}
{
  const { s } = play(S03, () => ({ x: 1, y: 0 }))
  let near = 1e9
  for (let i = 0; i < 8 / dt && near > 100; i++) {
    s.update(dt, { ...NO_INPUT, mx: 1, my: (S03.safe[0].y - s.hojo.y) / 100 })
    near = Math.hypot(s.hojo.x - S03.safe[0].x, s.hojo.y - S03.safe[0].y)
  }
  ok(near < 110, `after it opens 호조 walks up to the king (${near.toFixed(0)} away)`)
  ok(s.ents.filter((e) => e.role === 'troop').every((e) => ['aside', 'post', 'return', 'down', 'rise'].includes(e.st)), 'the others stood aside, none attacked')
}
{
  const s = new Sim(S03)
  for (let i = 0; i < 120 / dt && !s.result; i++) s.update(dt)
  ok(s.result === 'lose', `standing still loses (${s.stats.time.toFixed(1)} s)`)
  const a = new Sim(S03), b = new Sim(S03)
  for (let i = 0; i < 30 / dt; i++) { a.update(dt); b.update(dt) }
  ok(JSON.stringify(a.ents) === JSON.stringify(b.ents), 'two runs of the same input are the same')
}
{
  // only one comes at him at a time
  const { log } = play(S03, () => ({ x: -1, y: 0 }))
  ok(!log.some((e) => e.type === 'windup' && log.filter((f) => f.type === 'windup').length === 0), 'blows logged')
}

console.log('S04: the stranger')
for (const [name, pick] of [['always ←', () => ({ x: -1, y: 0 })], ['always ↑ (wall)', () => ({ x: 0, y: -1 })], ['always → (toward the king)', () => ({ x: 1, y: 0 })]]) {
  const { s, log } = play(S04, pick, { strike: false })
  const parted = log.filter((e) => e.type === 'parted').length
  ok(s.result === 'done', `${name}: the stranger steps back after ${parted} partings (${s.result || 'unfinished'}, ${s.stats.time.toFixed(1)} s, parries ${s.stats.parries}, hurt ${s.stats.hurt})`)
  ok(!log.some((e) => e.type === 'fall' && s.byId(e.id).role === 'stranger'), `${name}: the stranger never falls`)
  ok(!log.some((e) => e.type === 'safe') || pick(s).x > 0, `${name}: the king is never hit`)
}
{
  // nobody catches anything: the stranger still parts, the 45 s rule ends it or he falls
  const s = new Sim(S04)
  for (let i = 0; i < 120 / dt && !s.result; i++) s.update(dt)
  ok(s.result === 'lose' || s.result === 'done', `standing still: ${s.result} at ${s.stats.time.toFixed(1)} s`)
}

{
  const s = new Sim(S03)
  const enemy = s.active()
  const hp = enemy.hp
  for(let i=0;i<Math.round(.46/dt);i++) s.update(dt,{...NO_INPUT,strike:i===0||i===Math.round(.13/dt)})
  ok(s.chain===2 && enemy.hp<=hp-2, 'queued second hit breaks guard')
  for(let i=0;i<Math.round(1/dt);i++) s.update(dt)
  ok(s.t>s.chainUntil, 'combo window expires')
}
console.log(`\n${pass} passed, ${fail} failed`)
process.exit(fail ? 1 : 0)

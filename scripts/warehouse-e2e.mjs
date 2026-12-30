// 《차별 종족의 불법 무기창고》 in a real browser (headless Chromium), by real
// keys, mouse and touch: PC 1280×720 and a phone held sideways 844×390, side
// by side. Serves the built site under /Nodnaba/, or tests the public one.
//   npm run build && node scripts/warehouse-e2e.mjs [outDir] [--url=https://…/Nodnaba/] [--video]
import { createRequire } from 'node:module'
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
const require = createRequire(import.meta.url); let chromium
try { ({ chromium } = require('playwright')) } catch { ({ chromium } = require('/opt/node22/lib/node_modules/playwright')) }
const args = process.argv.slice(2), out = path.resolve(args.find((a) => !a.startsWith('--')) ?? 'warehouse-e2e'), url = args.find((a) => a.startsWith('--url='))?.slice(6)
fs.mkdirSync(out, { recursive: true })
const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json', '.woff2': 'font/woff2', '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg', '.jpg': 'image/jpeg' }
let server, base = url && (url.endsWith('/') ? url : url + '/')
if (!base) {
  const dist = path.resolve('dist'); server = http.createServer((q, r) => { const u = decodeURIComponent(q.url.split('?')[0]); let f = path.join(dist, u.replace(/^\/Nodnaba\//, '')); if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html'); if (!u.startsWith('/Nodnaba/') || !fs.existsSync(f)) { r.writeHead(404); return r.end() } r.writeHead(200, { 'content-type': T[path.extname(f)] ?? 'application/octet-stream' }); fs.createReadStream(f).pipe(r) })
  await new Promise((res) => server.listen(0, res)); base = `http://localhost:${server.address().port}/Nodnaba/`
}
const GAME = base + 'games/warehouse/', results = [], ok = (n, p, i = '') => { results.push({ n, p: !!p, i }); console.log(`  ${p ? 'ok  ' : 'FAIL'} ${n}${i !== '' ? '  — ' + i : ''}`) }

async function open(o, name) {
  const b = await chromium.launch(), c = await b.newContext(o), p = await c.newPage(), errors = [], got = []
  p.on('console', (m) => m.type() === 'error' && errors.push(m.text())); p.on('pageerror', (e) => errors.push(String(e))); p.on('response', (r) => r.url().includes('/games/warehouse/') && got.push([r.url().split('/').pop(), r.status()]))
  const st = () => p.evaluate(() => { const G = window.__wh, P = G.player, S = G.S; return { x: P.x, y: P.y, face: P.face, dir: P.dir, frame: P.anim.frame, moving: P.anim.walking, held: P.box?.id ?? null, phase: S.work.phase, n: S.work.n, left: G.delivery.left(), cash: S.cash, done: S.done, stock: S.stock.length, busy: !!G.active, game: G.game ? { kind: G.game.pick ? 'label' : 'scale', d: G.game.pick ? 0 : Math.abs(G.game.a - G.game.mid), v: G.game.wide, right: G.game.right, over: G.game.over } : null, main: G.main?.id ?? null, path: P.path.length, mat: S.mat, order: S.order, panels: S.panels.length, cam: [G.cam.x, G.cam.y, G.cam.W, G.cam.H], free: G.col.free(P.x, P.y) } })
  const shot = (n) => p.screenshot({ path: path.join(out, `${name}-${n}.png`) }), until = async (f, ms = 20000) => { const t = Date.now(); let s; do { s = await st(); if (f(s)) return s; await p.waitForTimeout(40) } while (Date.now() - t < ms); return s }
  const ready = () => p.waitForFunction(() => window.__wh?.view.t > 0.2, null, { timeout: 30000 })
  const screen = async (x, y) => p.evaluate(([x, y]) => { const c = window.__wh.cam; return [(x - c.x) / c.W * innerWidth, (y - c.y) / c.H * innerHeight] }, [x, y])
  return { b, c, p, errors, got, st, shot, until, ready, screen }
}
// one whole delivery: `use` presses the thing to do, `mark` answers the games
async function deliver(X, use, pick, shots) {
  const s0 = await X.st(); let s = s0, seen = new Set(), guard = Date.now()
  while (Date.now() - guard < 110000) {
    s = await X.st(); if (s.done >= s0.done + s0.left && s.left === 0 && s.phase !== 'open') break
    if (s.game) { if (!s.game.over) { if (!seen.has(s.game.kind)) { seen.add(s.game.kind); await X.p.waitForTimeout(300); if (shots) await X.shot('game-' + s.game.kind) } await pick(s) } else await X.p.waitForTimeout(80) }
    else if (!s.busy && !s.path && s.main) { await use(s); await X.p.waitForTimeout(110) } else await X.p.waitForTimeout(45)
    if (shots && s.held && s.moving && !seen.has('carry' + s.face)) { seen.add('carry' + s.face); await X.shot('carry-' + (s.face === 1 ? 'front' : s.face ? 'back' : 'side')) }
  }
  return s
}
async function pc() {
  const X = await open({ viewport: { width: 1280, height: 720 }, ...(args.includes('--video') ? { recordVideo: { dir: out, size: { width: 1280, height: 720 } } } : {}) }, 'pc'), { p, st, shot, until } = X
  await p.goto(GAME); await X.ready(); await shot('0-start')
  ok('pc: every file of the game arrives', X.got.length > 30 && X.got.every((g) => g[1] === 200), `${X.got.length} files`)
  // the four ways, and stopping
  for (const [k, n, f] of [['KeyD', 'right', (a, b) => b.x > a.x + 60 && b.face === 0 && b.dir === 1], ['KeyA', 'left', (a, b) => b.x < a.x - 60 && b.face === 0 && b.dir === -1], ['KeyS', 'down', (a, b) => b.y > a.y + 60 && b.face === 1], ['KeyW', 'up', (a, b) => b.y < a.y - 60 && b.face === -1]]) {
    const a = await st(); await p.keyboard.down(k); await p.waitForTimeout(600); const c = await st(); await shot('walk-' + n); await p.keyboard.up(k); ok(`pc: ${k} walks ${n}, facing that way`, f(a, c) && c.moving, `${Math.round(Math.hypot(c.x - a.x, c.y - a.y))} units`)
  }
  await p.waitForTimeout(350); const a = await st(); await p.waitForTimeout(250); const c = await st(); ok('pc: let go, she stands (standing picture, not a pixel further)', c.frame === 0 && a.x === c.x && a.y === c.y)
  { const q = await st(); await p.keyboard.down('ShiftLeft'); await p.keyboard.down('KeyD'); await p.waitForTimeout(600); const r = await st(); await p.keyboard.up('KeyD'); await p.keyboard.up('ShiftLeft'); ok('pc: Shift runs', r.x - q.x > 170, `${Math.round(r.x - q.x)} units`) }
  // a click goes exactly there
  { await p.waitForTimeout(700); const at = [1000, 640], [u, v] = await X.screen(...at); await p.mouse.click(u, v); const r = await until((s) => !s.path && !s.moving, 8000); ok('pc: a click on the floor: she goes to that very spot', Math.hypot(r.x - at[0], r.y - at[1]) < 6, `${Math.hypot(r.x - at[0], r.y - at[1]).toFixed(1)} units off`) }
  // walking by itself, taken over by hand at once
  { await p.keyboard.press('KeyE'); await p.waitForTimeout(500); const m = await st(); await p.keyboard.down('KeyS'); await p.waitForTimeout(120); const r = await st(); await p.keyboard.up('KeyS'); ok('pc: on her way by E, a key takes over at once', m.path > 0 && r.path === 0) }
  // deliveries
  const use = () => p.keyboard.press('KeyE'), pick = async (s) => { if (s.game.kind === 'label') await p.keyboard.press('Digit' + (s.game.right + 1)); else for (let i = 0; i < 200; i++) { const q = await st(); if (!q.game || q.game.over) break; if (q.game.d < q.game.v * 0.7) { await p.keyboard.press('KeyE'); break } await p.waitForTimeout(8) } }
  let s = await deliver(X, use, pick, true); await p.waitForTimeout(500); await shot('pay'); ok('pc: the first delivery, dock to shelf', s.done === 2 && s.stock === 2, JSON.stringify({ done: s.done, stock: s.stock })); ok('pc: the pay is in', s.cash >= 120, `${s.cash}원`)
  s = await until((q) => q.phase === 'waiting' && q.n === 2, 40000); ok('pc: the next truck comes by itself', s.phase === 'waiting' && s.n === 2 && s.left === 3, `${s.left} parcels`); await shot('second')
  // the middle of it: carry one, reload
  await p.keyboard.press('KeyE'); await until((q) => q.phase === 'open' && q.main?.startsWith('box'), 9000); await p.keyboard.press('KeyE'); const h = await until((q) => q.held !== null && !q.busy, 9000); await p.waitForTimeout(100); await p.reload(); await X.ready(); s = await st()
  ok('pc: reloaded with a parcel in her hands: still there', s.held === h.held && s.n === 2 && s.cash === h.cash && Math.hypot(s.x - h.x, s.y - h.y) < 40)
  // Esc from the game, and back to it
  await p.keyboard.press('KeyE'); await until((q) => q.game, 9000); await p.keyboard.press('Escape'); await p.waitForTimeout(150); s = await st(); const left = !s.game && s.main === 'check'; await p.keyboard.press('KeyE'); s = await until((q) => q.game, 3000); ok('pc: the inspection can be left and taken up again', left && s.game)
  s = await deliver(X, use, pick, true); ok('pc: the second delivery done too', s.done === 5, `${s.cash}원`)
  ok('pc: no console errors', !X.errors.length, X.errors.slice(0, 3).join(' | ')); const v = p.video(); await X.c.close(); if (v) fs.renameSync(await v.path(), path.join(out, 'pc.webm')); await X.b.close()
}
// later on: the floor, the mat, the map, fifteen deliveries straight on
async function later() {
  const X = await open({ viewport: { width: 1280, height: 720 } }, 'later'), { p, st, shot, until } = X
  await p.goto(GAME); await X.ready(); await p.evaluate(() => { const G = window.__wh; G.S.done = 2; G.S.cash = 140; G.S.events.first = true; G.delivery.start(2); G.S.work.phase = 'waiting'; G.save() }); await p.reload(); await X.ready(); let s
  // floor boards and the mat, as the published game had them
  await p.locator('#boards').click(); { const q = await st(), [u, v] = await X.screen(q.x + 200, q.y + 180); await p.mouse.click(u, v); await p.waitForTimeout(150); const r = await st(); await shot('boards'); await p.mouse.click(u, v); await p.waitForTimeout(150); const r2 = await st(); ok('pc: 바닥 꾸미기: a board down and up again', r.panels === 1 && r2.panels === 0) } await p.locator('#boards').click()
  { const [u, v] = await X.screen(843, 235); await p.mouse.click(u, v); const r = await until((q) => q.order, 9000), paid = r.order === 'coming'; ok('pc: the mat ordered at the desk, paid', paid && r.cash === 40) }
  await p.keyboard.press('KeyE'); await until((q) => q.order === 'dock', 9000); await p.waitForTimeout(1200); { const [u, v] = await X.screen(500, 360); await p.mouse.click(u, v); await until((q) => q.order === 'held', 9000); const [a1, b1] = await X.screen(760, 640); await p.mouse.click(a1, b1); await until((q) => !q.path && !q.moving, 9000); await p.keyboard.press('KeyE'); const r = await until((q) => q.mat, 4000); await p.waitForTimeout(200); await shot('mat'); ok('pc: it comes with the next truck and is laid where she stands', !!r.mat) }
  // the map
  await p.keyboard.press('KeyM'); await p.waitForTimeout(200); await shot('map'); await p.mouse.click(700, 420); await p.waitForTimeout(200); s = await st(); ok('pc: the map: a far place chosen, she sets off', s.path > 0)
  await p.waitForTimeout(6000); await shot('far'); s = await st(); ok('pc: out in the hall, the camera with her', s.x > s.cam[0] && s.x < s.cam[0] + s.cam[2] && s.y > s.cam[1] && s.y < s.cam[1] + s.cam[3] && s.y > 1000, `${Math.round(s.x)}, ${Math.round(s.y)}`)
  const fps = await p.evaluate(() => new Promise((r) => { let n = 0; const t = performance.now(), f = () => { n++; performance.now() - t < 3000 ? requestAnimationFrame(f) : r(n / 3) }; f() })); ok('pc: frames a second (no GPU here)', fps > 28, fps.toFixed(0))
  { const r = await p.evaluate(() => { const G = window.__wh, S = G.S; G.frame = () => {}; if (G.map) G.toggleMap(); let last = -1, idle = 0; const from = S.work.n, had = S.done; for (let k = 0; k < 60 * 60 * 40 && S.work.n < from + 15; k++) { G.update(1 / 60); if (k % 10) continue; if (G.game) { if (!G.game.over) { if (G.game.pick) G.game.pick(k % 3); else if (Math.abs(G.game.a - G.game.mid) < G.game.wide * 0.7) G.key('KeyE') } } else if (!G.active && !G.player.path.length && G.main) G.key('KeyE'); if (S.done !== last || S.work.phase === 'road') { last = S.done; idle = 0 } else if (++idle > 500) return { stuck: S.work.n } } return { n: S.work.n - from, boxes: S.done - had, cash: S.cash, mat: S.mat } }); ok('pc: fifteen more deliveries straight on (time run fast)', r.n === 15 && r.boxes > 45, JSON.stringify(r)) }
  ok('later: no console errors', !X.errors.length, X.errors.slice(0, 3).join(' | ')); await X.b.close()
}
async function phone() {
  const X = await open({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }, 'phone'), { p, st, shot, until } = X, cdp = await X.c.newCDPSession(p), touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts })
  await p.goto(GAME); await X.ready(); await shot('0-start')
  const overlap = () => p.evaluate(() => { const r = [...document.querySelectorAll('#bar,#menu button,#action,#help,#slip.on,#note.on')].filter((e) => e.offsetParent !== null && getComputedStyle(e).visibility !== 'hidden').map((e) => [e.id, e.getBoundingClientRect()]), bad = []; for (let i = 0; i < r.length; i++) { const a = r[i][1]; if (a.left < 0 || a.top < 0 || a.right > innerWidth + 1 || a.bottom > innerHeight + 1) bad.push(r[i][0] + ' off'); for (let j = i + 1; j < r.length; j++) { const b = r[j][1]; if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) bad.push(r[i][0] + '×' + r[j][0]) } } return bad })
  ok('phone: nothing on the screen overlaps', !(await overlap()).length, (await overlap()).join(', '))
  { const at = [980, 600], [u, v] = await X.screen(...at); await p.touchscreen.tap(u, v); const r = await until((s) => !s.path && !s.moving, 8000); ok('phone: a tap on the floor: to that very spot', Math.hypot(r.x - at[0], r.y - at[1]) < 6, `${Math.hypot(r.x - at[0], r.y - at[1]).toFixed(1)} units off`) }
  { const a = await st(), [u, v] = await X.screen(a.x, a.y); await touch('touchStart', [{ x: u - 150, y: v + 30, id: 1 }]); await p.waitForTimeout(700); const m = await st(); await touch('touchMove', [{ x: u + 150, y: v + 30, id: 1 }]); await p.waitForTimeout(250); await touch('touchStart', [{ x: u + 150, y: v + 30, id: 1 }, { x: 420, y: 60, id: 2 }]); await p.waitForTimeout(900); const r = await st(); await shot('drag'); await touch('touchEnd', []); await p.waitForTimeout(500); const e = await st(); ok('phone: a held finger leads her, and follows as it moves; a second finger changes nothing', m.x < a.x - 60 && r.x > m.x + 60 && r.dir === 1, `${Math.round(m.x - a.x)}, then +${Math.round(r.x - m.x)}`); ok('phone: lifted, she stops', !e.moving) }
  const use = async (s) => { await p.locator('#action').tap({ timeout: 1500 }).catch(() => {}) }, pick = async (s) => { if (s.game.kind === 'label') { const [x, y] = await p.evaluate(() => { const G = window.__wh, [a, b, k] = G.gameAt, [u, v, w, h] = G.game.rect(G.game.right, 0, 0); return [(a + (u + w / 2) * k) / G.cam.W * innerWidth, (b + (v + h / 2) * k) / G.cam.H * innerHeight] }); await p.touchscreen.tap(x, y) } else for (let i = 0; i < 200; i++) { const q = await st(); if (!q.game || q.game.over) break; if (q.game.d < q.game.v * 0.7) { await p.touchscreen.tap(422, 200); break } await p.waitForTimeout(8) } }
  // the first thing by touching it, not the button
  { await p.waitForTimeout(400); const g = await p.evaluate(() => { const G = window.__wh, t = G.tag; return [t.x / G.cam.W * innerWidth, t.y / G.cam.H * innerHeight] }); await p.touchscreen.tap(...g); const r = await until((s) => s.phase === 'open', 9000); ok('phone: the sign over the dock touched: she goes and opens it', r.phase === 'open') }
  let s = await deliver(X, use, pick, true); await p.waitForTimeout(500); await shot('pay'); const o = await overlap(); ok('phone: the first delivery by touch', s.done === 2 && s.cash >= 120, `${s.cash}원`); ok('phone: the pay slip covers no button', !o.length, o.join(', '))
  await until((q) => q.phase === 'waiting' && q.n === 2, 40000); s = await deliver(X, use, pick, true); ok('phone: the second delivery by touch', s.done === 5, `${s.cash}원`)
  await p.setViewportSize({ width: 390, height: 844 }); await p.waitForTimeout(200); ok('phone: held upright, it asks to be turned', await p.locator('#turn').isVisible()); await p.setViewportSize({ width: 667, height: 375 }); await p.waitForTimeout(300); await shot('small'); ok('phone: a smaller phone (667×375): nothing overlaps', !(await overlap()).length, (await overlap()).join(', '))
  ok('phone: no console errors', !X.errors.length, X.errors.slice(0, 3).join(' | ')); await X.b.close()
}
async function rest() {
  const X = await open({ viewport: { width: 1280, height: 720 } }, 'rest'), { p, st } = X
  await p.goto(GAME); await X.ready(); await p.evaluate(() => { localStorage.clear(); window.__wh.save = () => {} }); await p.evaluate(() => localStorage.setItem('nodnaba.hall.01', JSON.stringify({ panels: [[840, 740], [924, 740]], stage: 7, count: 2, cash: 60, mat: [900, 900], x: 950, y: 1000, bonus: 20 })))
  await p.reload(); await X.ready(); const s = await st(); await p.waitForTimeout(300); await X.shot('old-save'); ok('a save of the published version is carried on: money, boards, mat, place', s.cash === 60 && s.panels === 2 && s.mat[0] === 900 && Math.abs(s.x - 950) < 1 && s.done === 2); ok('and the old save is still there, untouched', await p.evaluate(() => JSON.parse(localStorage.getItem('nodnaba.hall.01')).stage === 7))
  await p.goto(base); await p.waitForTimeout(1200); ok('the home page opens', (await p.locator('#root').innerHTML()).length > 50)
await p.locator('header button').last().click(); await p.waitForTimeout(500); await p.locator('.menu__group').click(); await p.waitForTimeout(500); const link = p.locator('#menu a[href*="games/warehouse"]'); ok('the GAME menu still has the warehouse', await link.count() === 1); await link.click(); await X.ready(); ok('and its link opens the game', p.url().includes('/games/warehouse/'))
  for (const g of ['mordy', 'san-gun-hojo']) { const r = await p.goto(base + `games/${g}/`); await p.waitForTimeout(900); ok(`${g} still opens`, r.ok()) } ok('no console errors there', !X.errors.length, X.errors.slice(0, 3).join(' | ')); await X.b.close()
}
const only = args.find((a) => a.startsWith('--only='))?.slice(7)
await Promise.all([['pc', pc], ['later', later], ['phone', phone], ['rest', rest]].filter(([n]) => !only || only === n).map(([n, f]) => f().catch((e) => ok(`${n}: ran to the end`, false, String(e).slice(0, 400)))))
const bad = results.filter((r) => !r.p).length; fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify({ base, when: new Date().toISOString(), results }, null, 1)); console.log(`\n${results.length - bad} passed, ${bad} failed — ${out}`); server?.close(); process.exit(bad ? 1 : 0)

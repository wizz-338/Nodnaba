// 《무화비즘 : 산군 호조》 review build (S01 on Astra's art) in a real browser:
// headless Chromium, the built site served under /Nodnaba/ as GitHub Pages
// serves it (or the public URL), PC 1280×720 with the keyboard and a phone
// held sideways (844×390) with touch. Real input only: keys, a thumb on the
// screen. Screenshots, a video of the PC run and report.json go to outDir.
//
//   npm run build && node scripts/san-gun-hojo-e2e.mjs [outDir] [--url=https://…/Nodnaba/]
import { createRequire } from 'node:module'
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'

const require = createRequire(import.meta.url)
let chromium
try { ({ chromium } = require('playwright')) } catch { ({ chromium } = require('/opt/node22/lib/node_modules/playwright')) }

const args = process.argv.slice(2)
const out = path.resolve(args.find((a) => !a.startsWith('--')) ?? 'hojo-e2e')
const urlArg = args.find((a) => a.startsWith('--url='))?.slice(6)
fs.mkdirSync(out, { recursive: true })

const dist = path.resolve('dist')
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg', '.jpg': 'image/jpeg' }
let server, base
if (urlArg) base = urlArg.endsWith('/') ? urlArg : urlArg + '/'
else {
  if (!fs.existsSync(path.join(dist, 'games/san-gun-hojo/index.html'))) { console.error('build first: npm run build'); process.exit(2) }
  server = http.createServer((q, r) => {
    const u = decodeURIComponent(q.url.split('?')[0])
    if (!u.startsWith('/Nodnaba/')) { r.writeHead(404); return r.end() }
    let f = path.join(dist, u.slice('/Nodnaba/'.length))
    if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html')
    if (!fs.existsSync(f)) { r.writeHead(404); return r.end('not found') }
    r.writeHead(200, { 'content-type': types[path.extname(f)] ?? 'application/octet-stream' })
    fs.createReadStream(f).pipe(r)
  })
  await new Promise((res) => server.listen(0, res))
  base = `http://localhost:${server.address().port}/Nodnaba/`
}
const GAME = base + 'games/san-gun-hojo/'
const results = []
const ok = (name, pass, info = '') => { results.push({ name, pass: !!pass, info: String(info) }); console.log(`  ${pass ? 'ok  ' : 'FAIL'} ${name}${info ? '  — ' + info : ''}`) }
const MUST = ['왜요?', '좀 천천히 가자꾸나.', '저 문까지, 먼저 말 거는 쪽이 지는 거예요.', '나하고 호조가?', '호조.', '예, 전하.', '아버지가 지셨어요.',
  '이름만 불렀는데도?', '대답까지 들으셨잖아요.', '……내가 대답도 들었나?', '예.', '무슨 일이십니까.', '응?', '부르셨잖습니까.', '이쪽으로 걸으라고.',
  '오늘도 저기까지만 가십니까?', '예. 문 앞까지입니다.']

async function play(mode) {
  const phone = mode === 'phone'
  const b = await chromium.launch()
  const ctx = await b.newContext(phone
    ? { viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 }
    : { viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1, recordVideo: { dir: out, size: { width: 1280, height: 720 } } })
  const p = await ctx.newPage()
  const cdp = phone ? await ctx.newCDPSession(p) : null
  const errors = [], art = []
  p.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
  p.on('pageerror', (e) => errors.push('page: ' + e.message))
  p.on('response', (r) => { const u = r.url(); if (/\.(png|json)(\?|$)/.test(u) && u.includes('/Nodnaba/')) art.push({ u: u.replace(base, ''), s: r.status() }) })
  const shot = (n) => p.screenshot({ path: path.join(out, `${mode}-${n}.png`) })
  const st = () => p.evaluate(() => {
    const H = window.__hojo, d = H.dir, s = H.stage
    const h = s?.bodies.find((x) => x.id === 'hojo')
    return { scene: H.scene, ctl: d?.control, say: d?.dialogOpen ? document.getElementById('say-text').textContent : '', end: document.getElementById('end').classList.contains('btns'), hx: h?.x, hpose: h?.pose, drips: s?.drips.length, flags: d ? [...d.flags] : [] }
  })
  // thumbs: id 1 the stick (left), id 2 a tap (right, for lines)
  let stick = null
  const touch = async (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts })
  const stickOn = async () => { if (stick) return; stick = { x: 140, y: 280, id: 1 }; await touch('touchStart', [stick]); for (let i = 1; i <= 6; i++) { stick = { ...stick, x: 140 + i * 9 }; await touch('touchMove', [stick]) } }
  const stickOff = async () => { if (!stick) return; stick = null; await touch('touchEnd', []) }
  const tapLine = async () => {
    // CDP's touchEnd lifts every finger: the stick goes up with the tap
    // and is put down again by the next walk()
    if (phone) { const pts = stick ? [stick] : []; await touch('touchStart', [...pts, { x: 640, y: 200, id: 2 }]); await touch('touchEnd', []); stick = null }
    else await p.keyboard.press('Enter')
  }
  const walk = async (on) => { if (phone) { if (on) await stickOn(); else await stickOff() } else if (on) await p.keyboard.down('KeyD'); else await p.keyboard.up('KeyD') }

  console.log(`\n${mode}: ${phone ? '844×390 touch (×2 pixels)' : '1280×720 keyboard'}`)
  await p.goto(base, { waitUntil: 'load' })
  await p.waitForTimeout(1000)
  ok(`${mode}: the site's home page loads`, (await p.locator('#root').innerHTML()).length > 50)
  await p.goto(GAME, { waitUntil: 'load' })
  await p.waitForFunction(() => window.__hojo?.ready, null, { timeout: 60000 })
  ok(`${mode}: start screen, art loaded`, await p.locator('#start.on #go:enabled').isVisible())
  const need = ['corridor', 'hojo_idle', 'hojo_walk_key', 'hojo_dash_key', 'king', 'wonryeong', 'sprites']
  ok(`${mode}: every PNG and JSON request succeeds`, art.length >= need.length && art.every((a) => a.s === 200) && need.every((n) => art.some((a) => a.u.includes(n))), art.map((a) => `${a.u.split('/').pop()} ${a.s}`).join(', '))
  await shot('00-start')
  if (phone) await p.locator('#go').tap(); else await p.keyboard.press('Enter')

  // the opening plays without input; the first lines; then control
  const seenLines = []
  let last = ''
  const t0 = Date.now()
  let frames = 0
  let fastTried = false
  const pump = async (fast = false) => {
    const s = await st()
    if (s.say === '이름만 불렀는데도?' && !fastTried) {
      // fast skipping: four presses at once on a modal line
      fastTried = true
      seenLines.push(s.say); last = s.say
      for (let i = 0; i < 4; i++) { await tapLine(); await p.waitForTimeout(30) }
      return s
    }
    if (s.say && s.say !== last) { seenLines.push(s.say); last = s.say; if (!fast) await p.waitForTimeout(350) }
    if (!s.say) last = ''
    if (s.say) await tapLine()
    return s
  }
  await p.waitForTimeout(3500)
  await shot('01-opening')
  while (!(await st()).ctl && Date.now() - t0 < 40000) { await pump(); await p.waitForTimeout(120) }
  await shot('02-reference-frame')
  const s0 = await st()
  ok(`${mode}: control comes after the first two lines`, s0.ctl && seenLines.includes('왜요?') && seenLines.includes('좀 천천히 가자꾸나.'))
  ok(`${mode}: 호조 stands (idle) before the first input`, s0.hpose === 'hojo_idle', s0.hpose)
  // the idle hint after 3 s
  await p.waitForTimeout(3500)
  ok(`${mode}: a small move hint after 3 s idle`, await p.locator('#hint.on').isVisible())
  // first input
  await walk(true); await p.waitForTimeout(500)
  const s1 = await st()
  ok(`${mode}: first input walks 호조 (walk pose)`, s1.hx > s0.hx + 60 && s1.hpose === 'hojo_walk_key', `${Math.round(s1.hx - s0.hx)} px, ${s1.hpose}`)
  ok(`${mode}: the hint goes on moving`, !(await p.locator('#hint.on').isVisible()))
  // stop, then walk again
  await walk(false); await p.waitForTimeout(400)
  const s2 = await st(); await p.waitForTimeout(300); const s2b = await st()
  ok(`${mode}: stopping: he stands still in the idle pose`, s2.hpose === 'hojo_idle' && Math.abs(s2b.hx - s2.hx) < 0.5, s2.hpose)
  await walk(true); await p.waitForTimeout(400)
  const s3 = await st()
  ok(`${mode}: walking again after stopping`, s3.hx > s2b.hx + 40 && s3.hpose === 'hojo_walk_key')
  await shot('03-walking')

  // the rest, walking whenever he may; lines read as they come
  let shotBet = false, shotSleeve = false
  while (Date.now() - t0 < 300000) {
    const s = await st()
    if (s.end) break
    if (s.say === '저 문까지, 먼저 말 거는 쪽이 지는 거예요.' && !shotBet) { shotBet = true; await shot('04-bet') }
    if (s.say === '이쪽으로 걸으라고.' && !shotSleeve) { shotSleeve = true; await shot('05-drip') }
    await walk(!!s.ctl)
    await pump()
    await p.waitForTimeout(110)
    frames++
  }
  await walk(false)
  const total = (Date.now() - t0) / 1000
  const fin = await st()
  ok(`${mode}: S01 plays to the end (the pillar cut)`, fin.end, `${Math.round(total)} s`)
  const missing = MUST.filter((l) => !seenLines.includes(l))
  ok(`${mode}: every line is shown once and in order (the bet's result is never skipped)`, !missing.length, missing.join(' / ') || `${seenLines.length} lines`)
  ok(`${mode}: fast skipping did not lose a line or stick`, fastTried && seenLines.includes('대답까지 들으셨잖아요.'))
  ok(`${mode}: the water falls once, the door once`, fin.drips === 1 && fin.flags.includes('slam'), `drips ${fin.drips}`)
  await shot('06-end')

  // 다시 시작: from the start, nothing doubled
  if (phone) await p.locator('#again').tap(); else await p.locator('#again').click()
  await p.waitForTimeout(800)
  const r = await st()
  ok(`${mode}: 다시 시작 starts S01 over, nothing left from before`, r.scene === 'S01' && r.drips === 0 && !r.end && r.flags.length === 0)
  // the line box never covers a face or the feet; the pause button no head
  await p.waitForFunction(() => window.__hojo.dir.dialogOpen, null, { timeout: 30000 })
  const cover = await p.evaluate(() => {
    const H = window.__hojo, s = H.stage, box = document.getElementById('say').getBoundingClientRect(), pb = document.getElementById('pause-btn').getBoundingClientRect()
    const hit = (a, r) => a.x1 > r.left && a.x0 < r.right && a.y1 > r.top && a.y0 < r.bottom
    const bad = []
    for (const b of s.bodies) {
      const sp = s.art.sprites[b.pose]
      const top = s.toScreen(b.x - 60, b.y - sp.sole + sp.top), chin = s.toScreen(b.x + 60, b.y - sp.sole + sp.top + (sp.sole - sp.top) * 0.16)
      const head = { x0: top.x, x1: chin.x, y0: top.y, y1: chin.y }
      const f0 = s.toScreen(b.x - 120, b.y - 20), f1 = s.toScreen(b.x + 120, b.y + 6)
      const feet = { x0: f0.x, x1: f1.x, y0: f0.y, y1: f1.y }
      if (hit(head, box) || hit(head, pb)) bad.push(b.id + ' head')
      if (hit(feet, box)) bad.push(b.id + ' feet')
    }
    return bad
  })
  ok(`${mode}: the line box and the pause button keep off faces and feet`, cover.length === 0, cover.join(', '))
  await shot('07-line-box')

  // pause → 처음부터, then 나가기 → the home page
  if (phone) await p.locator('#pause-btn').tap(); else await p.keyboard.press('Escape')
  await p.waitForTimeout(200)
  ok(`${mode}: pause opens`, await p.locator('#pause.on').isVisible())
  const first = p.locator('#pause [data-a=first]')
  if (phone) await first.tap(); else await first.click()
  await p.waitForTimeout(500)
  ok(`${mode}: 처음부터 restarts`, (await st()).scene === 'S01' && !(await p.locator('#pause.on').isVisible()))
  if (phone) await p.locator('#pause-btn').tap(); else await p.keyboard.press('Escape')
  await p.waitForTimeout(200)
  const exit = p.locator('#pause [data-a=exit]')
  if (phone) await exit.tap(); else await exit.click()
  await p.waitForLoadState('load'); await p.waitForTimeout(1000)
  ok(`${mode}: 나가기 goes back to the home page`, p.url().replace(/[#?].*$/, '') === base, p.url())
  ok(`${mode}: the home page draws after leaving`, (await p.locator('#root').innerHTML()).length > 50)
  await p.goto(base + 'games/mordy/', { waitUntil: 'load' }); await p.waitForTimeout(600)
  ok(`${mode}: MORDY still opens`, await p.evaluate(() => !!document.getElementById('cv')))
  ok(`${mode}: no console errors`, errors.length === 0, errors.slice(0, 4).join(' | '))
  const video = await p.video()?.path()
  await ctx.close(); await b.close()
  return { total, lines: seenLines, art, errors, video }
}

const report = { base, when: new Date().toISOString(), runs: {} }
for (const m of ['pc', 'phone']) {
  try { report.runs[m] = await play(m) } catch (e) { ok(`${m}: ran to the end`, false, String(e).slice(0, 300)); console.error(e) }
}
// frames per second on the PC run, in a page of its own (headless, no GPU)
try {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1280, height: 720 } })
  await p.goto(GAME); await p.waitForFunction(() => window.__hojo?.ready, null, { timeout: 60000 })
  await p.keyboard.press('Enter')
  const fps = await p.evaluate(() => new Promise((res) => { let n = 0; const t0 = performance.now(); const f = () => { n++; if (performance.now() - t0 < 3000) requestAnimationFrame(f); else res(n / 3) }; requestAnimationFrame(f) }))
  report.fps = Math.round(fps)
  console.log(`  fps (headless Chromium, no GPU, 1280×720): ${report.fps}`)
  await b.close()
} catch (e) { console.log('fps not measured', e.message) }
report.results = results
fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(report, null, 2))
const failed = results.filter((r) => !r.pass).length
console.log(`\n${results.length - failed} passed, ${failed} failed — ${out}`)
server?.close()
process.exit(failed ? 1 : 0)

// NOTHING HAPPENED stress run: the whole escape room of EPISODE 01, many times,
// on a slow CPU, slow pictures, rapid panels, keys right after the drawer,
// refresh + continue, and by touch. Records what E actually opened each time,
// so a flaky failure can be told apart from a real one.
// DEV 0.0.4: the runs marked `shop` do the corner shop instead: in and out of
// it many times, the radio repaired with its panel opened and shut over and
// over, fast tuning, combine pressed again and again, focus lost on the way,
// refresh in the middle, by touch too.
//
//   npm run build && npm run test:nothing:stress [folder for failure screenshots]
//   RUNS='[{"name":"cpu6","cpu":6}]' npm run test:nothing:stress   (choose the runs)
//   OLD_WALK=1 ...   (walk the way the 0.0.2 tests did: no step back after an overshoot)
import { existsSync, readFileSync, statSync } from 'node:fs'
import { createServer } from 'node:http'
import { createRequire } from 'node:module'
import { extname, join, normalize } from 'node:path'
import { fileURLToPath } from 'node:url'
import { mkdirSync } from 'node:fs'
let chromium
try {
  ;({ chromium } = createRequire(import.meta.url)('playwright'))
} catch {
  console.error('Playwright is not installed: npm i --no-save playwright && npx playwright install chromium')
  process.exit(2)
}
const dist = process.env.DIST || fileURLToPath(new URL('../dist/', import.meta.url))
if (!existsSync(join(dist, 'index.html'))) {
  console.error('No build: run npm run build first')
  process.exit(2)
}
const shots = process.argv[2] || null
if (shots) mkdirSync(shots, { recursive: true })
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.json': 'application/json' }
let slow = 0
const server = createServer(async (req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://x').pathname)
  let file = path.startsWith('/Nodnaba/') && normalize(join(dist, path.slice(9)))
  if (file && existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html')
  if (!file || !existsSync(file)) return res.writeHead(404).end()
  if (slow && /\.(png|webp)$/.test(file)) await new Promise((r) => setTimeout(r, Math.random() * slow))
  res.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream' }).end(readFileSync(file))
})
await new Promise((r) => server.listen(0, '127.0.0.1', r))
const SITE = `http://127.0.0.1:${server.address().port}/Nodnaba/`
const KEY = 'nodnaba:nothing-happened:save:v1'
const OLD_WALK = process.env.OLD_WALK === '1' // the walk the failing run used: no step back
const browser = await chromium.launch()
const RUNS = JSON.parse(process.env.RUNS || 'null') || [
  { name: 'plain' }, { name: 'plain-2' },
  { name: 'cpu4', cpu: 4 }, { name: 'cpu6', cpu: 6 }, { name: 'cpu6-b', cpu: 6 },
  { name: 'slow-pictures', slow: 1500 }, { name: 'slow+cpu4', slow: 1200, cpu: 4 },
  { name: 'rapid-panels', rapid: true }, { name: 'keys-after-drawer', mash: true },
  { name: 'refresh-continue', reload: true }, { name: 'everything', cpu: 4, slow: 800, rapid: true, mash: true, reload: true },
  { name: 'touch', touch: true }, { name: 'touch-cpu4', touch: true, cpu: 4 },
  { name: 'shop-plain', shop: true }, { name: 'shop-trips', shop: true, trips: 32 }, { name: 'shop-cpu4', shop: true, cpu: 4 },
  { name: 'shop-slow-pictures', shop: true, slow: 1500 }, { name: 'shop-refresh', shop: true, reload: true },
  { name: 'shop-everything', shop: true, cpu: 4, slow: 800, rapid: true, reload: true }, { name: 'shop-touch', shop: true, touch: true },
]
const results = []
for (const run of RUNS) {
  slow = run.slow || 0
  const ctx = await browser.newContext(run.touch ? { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 } : { viewport: { width: 1280, height: 720 } })
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.fulfill({ status: 200, contentType: 'text/css', body: '' }))
  const p = await ctx.newPage()
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('console', (m) => m.type() === 'error' && !/ERR_TUNNEL|fonts/.test(m.text()) && errors.push(m.text()))
  if (run.cpu) await (await ctx.newCDPSession(p)).send('Emulation.setCPUThrottlingRate', { rate: run.cpu })
  const log = { run: run.name, wrongOpen: [], drawerShown: false, done: false, errors, ms: 0 }
  const t0 = Date.now()
  const tap = (sel) => (run.touch ? p.tap(sel) : p.click(sel))
  const press = async (key, touchSel) => (run.touch && touchSel ? p.tap(touchSel) : p.keyboard.press(key))
  const closeTop = async () => {
    if (run.touch) {
      const x = p.locator('.nh-panel .nh-x').first()
      if (await x.count()) await x.tap()
    } else await p.keyboard.press('Escape')
    await p.waitForTimeout(150)
  }
  const closeAll = async () => {
    for (let i = 0; i < 8 && (await p.locator('.nh-stage[data-panel]:not([data-panel=""])').count()); i++) await closeTop()
  }
  const prompt = () => p.evaluate(() => document.querySelector('.nh-prompt')?.dataset.target || null)
  const hold = async (dir, on) => {
    const el = p.locator(`[data-touch="${dir}"]`)
    await el.dispatchEvent(on ? 'pointerdown' : 'pointerup', { pointerId: 3, pointerType: 'touch', isPrimary: true })
  }
  // walk until `id` can be used, then E; returns the close-up or talk that opened
  const stand = async (id, dir) => {
    const key = dir === 'right' ? 'd' : 'a'
    if (run.touch) await hold(dir, true)
    else await p.keyboard.down(key)
    // polled, not waitForSelector: a prompt that is up for a fraction of a second (a
    // narrow spot, walked past) was missed by it in the shop
    for (const t0 = Date.now(); (await prompt()) !== id; await p.waitForTimeout(25)) if (Date.now() - t0 > 40000) throw new Error(`walked past ${id}`)
    if (run.touch) await hold(dir, false)
    else await p.keyboard.up(key)
    await p.waitForTimeout(350)
    if (!OLD_WALK) {
      const back = dir === 'right' ? 'left' : 'right'
      for (let i = 0; i < 30 && (await prompt()) !== id; i++) {
        if (run.touch) (await hold(back, true), await p.waitForTimeout(40), await hold(back, false))
        else (await p.keyboard.down(back === 'right' ? 'd' : 'a'), await p.waitForTimeout(40), await p.keyboard.up(back === 'right' ? 'd' : 'a'))
        await p.waitForTimeout(120)
      }
    }
    // someone else in reach of the same spot (DEV 0.0.4): Q to the thing
    for (let i = 0; i < 4 && (await prompt()) !== id && (await p.locator('.nh-prompt em').count()); i++) (await press('q', '[data-touch="next"]'), await p.waitForTimeout(120))
    const before = await prompt()
    await press('e', '[data-touch="interact"]')
    await p.waitForTimeout(250)
    const opened = await p.evaluate(() => document.querySelector('[data-inspect]')?.dataset.inspect || document.querySelector('.nh-stage').dataset.mode)
    if (before !== id) log.wrongOpen.push({ wanted: id, promptAtE: before, opened })
    return opened
  }

  // ---- DEV 0.0.4: the corner shop
  const talkThrough = async (choice) => {
    for (let i = 0; i < 60; i++) {
      if (choice && (await p.locator(`[data-choice="${choice}"]`).count())) {
        await p.waitForTimeout(500)
        await tap(`[data-choice="${choice}"]`)
        choice = null
        await p.waitForTimeout(300)
        continue
      }
      if (await p.locator('[data-choice]').count()) {
        await p.waitForTimeout(500)
        await tap('[data-choice]')
        await p.waitForTimeout(300)
        continue
      }
      if (!(await p.locator('.nh-talk').count())) {
        await p.waitForTimeout(400)
        if (!(await p.locator('.nh-talk').count())) return
      }
      if (run.touch) await p.tap('.nh-talk__text')
      else await p.keyboard.press('Space')
      await p.waitForTimeout(300)
    }
  }
  const scene = () => p.evaluate((k) => JSON.parse(localStorage.getItem(k)).progress.scene, KEY)
  const playing = () => p.waitForSelector('.nh-stage[data-mode="play"]', { timeout: 30000 })
  const leave = async () => {
    await stand('store-door', 'left')
    await talkThrough()
    await p.waitForFunction((k) => JSON.parse(localStorage.getItem(k)).progress.scene === 'neighborhood', KEY, { timeout: 30000 })
    await p.waitForFunction(() => Number(document.querySelector('.nh-cover').style.opacity) === 0)
  }
  const enter = async () => {
    for (let i = 0; i < 5 && (await prompt()) !== 'store-door'; i++) (await press('q', '[data-touch="next"]'), await p.waitForTimeout(150))
    await press('e', '[data-touch="interact"]')
    await p.waitForFunction((k) => JSON.parse(localStorage.getItem(k)).progress.scene === 'convenience_store', KEY, { timeout: 30000 })
    await p.waitForFunction(() => Number(document.querySelector('.nh-cover').style.opacity) === 0)
  }
  async function shop() {
    const prog = { scene: 'neighborhood', era: '2026', player: { x: 1224, facing: -1 }, stage: 'free', flags: { 'street:intro': true, 'street:been': true, 'episode1:title': true, openedPhone: true }, time: { minutes: 430, light: 20 }, puzzles: { 'going-out': 'x' }, items: { 'door-key': { at: '', when: '', used: true } } }
    await p.goto(`${SITE}?r=${run.name}#/game/nothing-happened`)
    await p.waitForSelector('.nh-stage[data-mode="title"]', { timeout: 60000 })
    await p.evaluate(([k, v]) => localStorage.setItem(k, JSON.stringify({ version: 3, progress: v })), [KEY, prog])
    await p.reload()
    await p.waitForSelector('.nh-stage[data-mode="title"]', { timeout: 60000 })
    await tap('text=이어하기')
    await playing()
    await enter()
    await p.waitForSelector('.nh-stage[data-mode="dialogue"]', { timeout: 20000 })
    await talkThrough('fix')
    await playing()
    if (run.trips) {
      for (let t = 0; t < run.trips; t++) {
        if ((await scene()) === 'convenience_store') await leave()
        else await enter()
        await playing()
      }
      if ((await scene()) !== 'convenience_store') await enter()
    }
    for (const [id, dir, spots] of [['battery-rack', 'right', ['aa-1', 'aa-2']], ['toolbox', 'right', ['screwdriver', 'cotton-swab']], ['coffee-corner', 'right', ['cloth']]]) {
      if ((await stand(id, dir)) !== id) throw new Error(`E at ${id}`)
      for (const s of spots) await tap(`[data-spot="${s}"]`)
      await closeAll()
    }
    // combine, pressed again and again
    await press('i', '[data-touch="inventory"]')
    for (const [a, b] of [['dry-cloth', 'cotton-swab'], ['aa-battery-1', 'aa-battery-2']]) {
      // (the bag opens with the last item chosen: a second tap would let it go)
      if ((await p.locator(`[data-item="${a}"]`).getAttribute('aria-pressed')) !== 'true') await tap(`[data-item="${a}"]`)
      await tap('[data-do="pick-mix"]')
      await tap(`[data-item="${b}"]`)
      const mix = p.locator('[data-do="mix"]')
      for (let k = 0; k < 6 && (await mix.count()); k++) await mix.click({ timeout: 2000 }).catch(() => {})
    }
    await closeAll()
    const items = Object.keys((await p.evaluate((k) => JSON.parse(localStorage.getItem(k)), KEY)).progress.items)
    if (!items.includes('cleaning-kit') || !items.includes('battery-set')) throw new Error(`combining: ${items}`)
    if (run.reload) {
      await p.reload()
      await p.waitForSelector('.nh-stage[data-mode="title"]', { timeout: 60000 })
      await tap('text=이어하기')
      await playing()
    }
    if ((await stand('radio', 'left')) !== 'radio') throw new Error('E at the radio')
    await tap('[data-turn="back"]')
    await tap('[data-spot="cover"]')
    await tap('[data-spot="bay"]')
    await p.waitForSelector('.nh-radio')
    // the panel opened and shut, over and over
    for (let k = 0; k < (run.rapid ? 12 : 5); k++) {
      await closeTop()
      if (!(await p.locator('.nh-stage[data-panel="inspect"]').count())) await stand('radio', 'left')
      if (!(await p.locator('[data-view="back"]').count())) await tap('[data-turn="back"]')
      await tap('[data-spot="bay"]')
      await p.waitForSelector('.nh-radio')
    }
    for (const sel of ['[data-do="removeOld"]', '[data-do="clean"]', '[data-slot="slot1"] [data-do="insert"]', '[data-slot="slot2"] [data-do="insert"]', '[data-slot="slot2"] [data-do="flip"]', '[data-do="closeCover"]']) await tap(sel)
    if (run.reload) {
      await p.reload() // in the middle of the repair
      await p.waitForSelector('.nh-stage[data-mode="title"]', { timeout: 60000 })
      await tap('text=이어하기')
      await playing()
      if ((await stand('radio', 'left')) !== 'radio') throw new Error('E at the radio after the refresh')
      await tap('[data-spot="tuning"]')
      await p.waitForSelector('.nh-radio')
    }
    // focus lost in the middle
    await p.evaluate(() => dispatchEvent(new Event('blur')))
    await tap('[data-mode="antenna"]')
    await tap('[data-do="antenna"]')
    await tap('[data-mode="front"]')
    await tap('[data-do="power"]')
    await p.waitForSelector('.nh-radio[data-playing="yes"]', { timeout: 10000 })
    // fast tuning, all over the dial, then to 98.7
    if (!run.touch) for (let k = 0; k < 120; k++) await p.keyboard.press(k % 3 ? 'ArrowRight' : 'Shift+ArrowLeft')
    else for (let k = 0; k < 30; k++) await p.tap(`[data-tune="${k % 2 ? 10 : -1}"]`)
    const freq = async () => Number((await p.locator('.nh-radio__freq').getAttribute('data-freq')) || 0)
    for (let k = 0; k < 200 && (await p.locator('.nh-radio').count()) && (await freq()) !== 987; k++) {
      const f = await freq()
      const step = Math.abs(f - 987) >= 10 ? 10 : 1
      await tap(`[data-tune="${f > 987 ? -step : step}"]`)
    }
    await p.waitForSelector('.nh-stage[data-mode="dialogue"]', { timeout: 15000 })
    await talkThrough('listen')
    await playing()
    const done = (await p.evaluate((k) => JSON.parse(localStorage.getItem(k)), KEY)).progress
    if (done.events.event_radio_repair_2026?.state !== 'repaired') throw new Error('not repaired')
    // nothing stuck: standing still after a lost focus, the person does not walk on
    await p.evaluate(() => dispatchEvent(new Event('blur')))
    const x0 = await p.evaluate(() => document.querySelector('.nh-prompt')?.dataset.target || '')
    await p.waitForTimeout(1200)
    const x1 = await p.evaluate(() => document.querySelector('.nh-prompt')?.dataset.target || '')
    if (x0 !== x1) throw new Error('kept walking after the focus was lost')
    await leave()
    log.done = true
  }
  try {
    if (run.shop) {
      await shop()
      throw null // done: the escape room is not this run's
    }
    await p.goto(`${SITE}?r=${run.name}#/game/nothing-happened`)
    await p.waitForSelector('.nh-stage[data-mode="title"]', { timeout: 60000 })
    await p.evaluate((k) => localStorage.removeItem(k), KEY)
    await p.reload()
    await p.waitForSelector('.nh-stage[data-mode="title"]', { timeout: 60000 })
    await tap('text=새로운 이야기')
    await p.waitForSelector('.nh-stage[data-mode="intro"]')
    await p.waitForTimeout(800)
    if (run.touch) await p.tap('.nh-intro')
    else await p.keyboard.press('Space')
    await p.waitForSelector('.nh-stage[data-mode="alarm"]', { timeout: 30000 })
    await press('e', '.nh-prompt')
    await p.waitForSelector('.nh-stage[data-mode="play"]')
    if (run.rapid) for (let i = 0; i < 15; i++) for (const [k, s] of [['i', '[data-touch="inventory"]'], ['n', '[data-touch="notebook"]'], ['Tab', '[data-touch="phone"]'], ['h', '[data-touch="hint"]']]) if (!run.touch) await p.keyboard.press(k)
    await closeAll()
    if ((await p.locator('.nh-phone').count()) && !run.touch) await p.keyboard.press('Tab')
    // the desk: the book, the small key
    if ((await stand('desk', 'right')) !== 'desk') throw new Error('E at the desk did not open the desk')
    await tap('[data-spot="book"]')
    await tap('[data-spot="brass-key"]')
    await closeAll()
    if (run.reload) {
      await p.reload()
      await p.waitForSelector('.nh-stage[data-mode="title"]', { timeout: 60000 })
      await tap('text=이어하기')
      await p.waitForSelector('.nh-stage[data-mode="play"]')
    }
    await press('i', '[data-touch="inventory"]')
    await p.waitForSelector('[data-item="brass-key"]')
    if (!(await p.locator('[data-do="hold"]').count())) await tap('[data-item="brass-key"]') // (one item: already chosen)
    await tap('[data-do="hold"]')
    await closeAll()
    const opened = await stand('desk', 'left')
    await p.waitForSelector('[data-view="drawer"]', { timeout: 15000 })
    log.drawerShown = true
    if (run.mash) {
      // keys at once, right after the drawer opens
      for (const k of ['e', 'Space', 'i', 'Escape', 'e', 'n', 'Escape', 'Space']) await p.keyboard.press(k)
      await closeAll()
    }
    if ((await p.locator('[data-view="drawer"]').count()) === 0) {
      if (!(await p.locator('[data-inspect="desk"]').count())) await stand('desk', 'left')
      await tap('[data-spot="drawer-open"]')
    }
    await tap('[data-spot="photo"]')
    await tap('[data-turn="back"]')
    await closeTop()
    await tap('[data-spot="note"]')
    await closeTop()
    await tap('[data-spot="notebook"]')
    await closeAll()
    if ((await stand('sketchbook', 'right')) !== 'sketchbook') throw new Error('sketchbook')
    await tap('[data-turn="page"]')
    await tap('[data-turn="last"]')
    await closeAll()
    await press('n', '[data-touch="notebook"]')
    await tap('[data-clue="photo-date"]')
    await tap('[data-clue="box-number"]')
    await tap('[data-do="connect"]')
    await p.waitForSelector('.nh-board .is-ok')
    await closeAll()
    if ((await stand('box', 'left')) !== 'box') throw new Error('box')
    await tap('[data-spot="dial"]')
    for (const k of ['0', '9', '0', '5', 'enter']) await tap(`[data-key="${k}"]`)
    await p.waitForSelector('[data-view="inside"]', { timeout: 15000 })
    await tap('[data-spot="door-key"]')
    await closeAll()
    await stand('door', 'right')
    await p.waitForSelector('.nh-stage[data-mode="dialogue"]')
    for (let i = 0; i < 6 && (await p.locator('.nh-talk').count()); i++) (run.touch ? await p.tap('.nh-talk__text') : await p.keyboard.press('Space'), await p.waitForTimeout(400))
    await p.waitForFunction((k) => JSON.parse(localStorage.getItem(k)).progress.scene === 'hallway', KEY, { timeout: 30000 })
    log.done = true
  } catch (e) {
    if (e === null) {
      /* a shop run, finished */
    } else {
    log.failure = e.message.split('\n')[0]
    log.where = await p.evaluate(() => ({ mode: document.querySelector('.nh-stage')?.dataset.mode, panel: document.querySelector('.nh-stage')?.dataset.panel, inspect: document.querySelector('[data-inspect]')?.dataset.inspect, view: document.querySelector('[data-view]')?.dataset.view, prompt: document.querySelector('.nh-prompt')?.dataset.target })).catch(() => null)
    if (shots) await p.screenshot({ path: join(shots, `stress-${run.name}.png`) }).catch(() => {})
    }
  }
  log.ms = Date.now() - t0
  results.push(log)
  console.log(JSON.stringify(log))
  await ctx.close()
}
console.log(`${results.filter((r) => r.done).length} passed, ${results.filter((r) => !r.done).length} failed`)
console.log(`done ${results.filter((r) => r.done).length}/${results.length}, drawer shown ${results.filter((r) => r.drawerShown).length}/${RUNS.filter((r) => !r.shop).length} escape-room runs, shop runs done ${results.filter((r, i) => RUNS[i].shop && r.done).length}/${RUNS.filter((r) => r.shop).length}, E opened something else ${results.reduce((n, r) => n + r.wrongOpen.length, 0)} times, page errors ${results.reduce((n, r) => n + r.errors.length, 0)}`)
await browser.close()
server.close()
process.exit(results.every((r) => r.done) ? 0 : 1)

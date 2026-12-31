// NOTHING HAPPENED stress run: the whole escape room of EPISODE 01, many times,
// on a slow CPU, slow pictures, rapid panels, keys right after the drawer,
// refresh + continue, and by touch. Records what E actually opened each time,
// so a flaky failure can be told apart from a real one.
// DEV 0.0.5: the runs marked `bus` do the bus stop, the 23 and the company:
// in and out of the stop many times, the route map again and again, keys hammered
// in talks, refresh while a bus comes in and right after getting on, pause over and
// over on the bus, the bell and the board pressed again and again, focus lost, a
// phone turned round.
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
  // DEV 0.0.5: the bus stop, the 23, the company
  { name: 'bus-plain', bus: true }, { name: 'bus-trips', bus: true, trips: 30 }, { name: 'bus-cpu4', bus: true, cpu: 4 },
  { name: 'bus-slow-pictures', bus: true, slow: 1500 }, { name: 'bus-refresh', bus: true, reload: true },
  { name: 'bus-everything', bus: true, cpu: 4, slow: 800, rapid: true, reload: true }, { name: 'bus-touch', bus: true, touch: true, rotate: true },
  // DEV 0.0.7: the evening with Minseok (trips, the photo panel and the scenic view pressed again and again,
  // refreshes with a train at the crossing and mid-sunset), and five minutes on the hill
  { name: 'eve-plain', eve: true }, { name: 'eve-trips', eve: true, trips: 30 }, { name: 'eve-cpu4', eve: true, cpu: 4 },
  { name: 'eve-refresh', eve: true, reload: true }, { name: 'eve-slow-pictures', eve: true, slow: 1500 }, { name: 'eve-touch', eve: true, touch: true },
  { name: 'eve-hill-5min', eve: true, hill: 300 },
  // the touch run again and again, and around the view: slow, pictures late, taps hammered, paused,
  // turned, focus lost, a tap right where a talk ends (DEV 0.0.7 recheck)
  ...Array.from({ length: 20 }, (_, i) => ({ name: `eve-touch-${i + 1}`, eve: true, touch: true, repeat: true })),
  { name: 'eve-touch-cpu4', eve: true, touch: true, cpu: 4 }, { name: 'eve-touch-slow-pictures', eve: true, touch: true, slow: 1500 },
  { name: 'eve-touch-spam', eve: true, touch: true, spam: true }, { name: 'eve-touch-pause', eve: true, touch: true, pauseIn: true },
  { name: 'eve-touch-rotate', eve: true, touch: true, rotate: true }, { name: 'eve-touch-blur', eve: true, touch: true, blur: true },
  { name: 'eve-touch-edge', eve: true, touch: true, edge: true },
  // DEV 0.0.8: EPISODE 07, from the night street to the chapter screen: slow, pictures late,
  // panels hammered, the phone's buttons hammered, refreshed while it rings and in the ending, touch
  { name: 'night-plain', night: true }, { name: 'night-cpu4', night: true, cpu: 4 }, { name: 'night-slow-pictures', night: true, slow: 1500 },
  { name: 'night-rapid', night: true, rapid: true }, { name: 'night-refresh', night: true, reload: true },
  { name: 'night-everything', night: true, cpu: 4, slow: 800, rapid: true, reload: true, spam: true },
  ...Array.from({ length: 6 }, (_, i) => ({ name: `night-touch-${i + 1}`, night: true, touch: true })),
  { name: 'night-touch-spam', night: true, touch: true, spam: true }, { name: 'night-touch-cpu4', night: true, touch: true, cpu: 4 },
  // the whole story from a new save: by keys, by touch only, refreshed at every place
  { name: 'story-keys', story: true }, { name: 'story-touch', story: true, touch: true }, { name: 'story-refresh', story: true, refresh: true },
  // DEV 0.0.8 release: a new story to CHAPTER 01's end — B: leaving out all that can be left out;
  // D: refreshed at every main place; E: touch only, on a phone held sideways
  { name: 'path-B-new-story-skip', story: true, skip: true }, { name: 'path-D-new-story-refresh', story: true, refresh: true }, { name: 'path-E-new-story-touch', story: true, touch: true },
  // DEV 0.0.9: the polish: panels opened and shut, places and their music changed, the settings
  // changed over and over, a phone tapped and turned, the ending again and again with a reconnect
  // after the chapter, a long stay; listeners, live sounds, audio contexts and memory watched
  { name: 'polish-ui', polish: 'ui' }, { name: 'polish-ui-cpu4', polish: 'ui', cpu: 4 },
  { name: 'polish-scenes', polish: 'scenes' }, { name: 'polish-scenes-slow-pictures', polish: 'scenes', slow: 1500 },
  { name: 'polish-settings', polish: 'settings' }, { name: 'polish-settings-touch', polish: 'settings', touch: true },
  { name: 'polish-tap-667', polish: 'tap', touch: true, size: [667, 375] }, { name: 'polish-tap-740-cpu4', polish: 'tap', touch: true, size: [740, 360], cpu: 4 },
  { name: 'polish-tap-932', polish: 'tap', touch: true, size: [932, 430] },
  { name: 'polish-ending', polish: 'ending', skip: true }, { name: 'polish-ending-touch', polish: 'ending', skip: true, touch: true },
  { name: 'polish-long', polish: 'long', long: 180 },
]
const results = []
for (const run of RUNS) {
  slow = run.slow || 0
  const ctx = await browser.newContext(run.touch ? { viewport: run.size ? { width: run.size[0], height: run.size[1] } : { width: 844, height: 390 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 } : { viewport: { width: 1280, height: 720 } })
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.fulfill({ status: 200, contentType: 'text/css', body: '' }))
  const p = await ctx.newPage()
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('console', (m) => m.type() === 'error' && !/ERR_TUNNEL|fonts/.test(m.text()) && errors.push(m.text()))
  if (run.cpu) await (await ctx.newCDPSession(p)).send('Emulation.setCPUThrottlingRate', { rate: run.cpu })
  const log = { run: run.name, wrongOpen: [], drawerShown: false, done: false, errors, ms: 0 }
  const t0 = Date.now()
  const tap = async (sel) => {
    try {
      return await (run.touch ? p.tap(sel) : p.click(sel))
    } catch (e) {
      // what the page showed when a tap could not land (for the log)
      log.tapFail = await p.evaluate((q) => ({ sel: q, found: document.querySelectorAll(q.startsWith('text=') ? 'button' : q).length, mode: document.querySelector('.nh-stage')?.dataset.mode, line: document.querySelector('.nh-talk__text')?.textContent || null, choices: [...document.querySelectorAll('[data-choice]')].map((c) => c.dataset.choice) }), sel).catch(() => null)
      throw e
    }
  }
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


  // ---- DEV 0.0.5: the bus stop, the 23, the company
  const progressOf = async () => (await p.evaluate((k) => JSON.parse(localStorage.getItem(k)), KEY)).progress
  // -> the stop's bus as the page left it (it saves on the way out)
  const reloadContinue = async () => {
    await p.reload()
    await p.waitForSelector('.nh-stage[data-mode="title"]', { timeout: 60000 })
    const left = await p.evaluate((k) => JSON.parse(localStorage.getItem(k)).progress.objects?.['bus-stop']?.bus || null, KEY)
    await tap('text=이어하기')
    await playing()
    await p.waitForFunction(() => Number(document.querySelector('.nh-cover').style.opacity) === 0)
    return left
  }
  // stand at a thing and press E there; E landing on something else is a failure
  const standAt = async (id, dir) => {
    const n = log.wrongOpen.length
    await stand(id, dir)
    if (log.wrongOpen.length > n) throw new Error(`E at ${id} opened ${JSON.stringify(log.wrongOpen.at(-1))}`)
  }
  async function busRun(fromStreet = false) {
    if (fromStreet) return busOn()
    const prog = { scene: 'neighborhood', era: '2026', player: { x: 2324, facing: 1 }, stage: 'free', flags: { 'street:intro': true, 'street:been': true, 'street:bus': true, 'episode1:title': true, openedPhone: true }, time: { minutes: 430, light: 20 }, puzzles: { 'going-out': 'x' }, items: { 'door-key': { at: '', when: '', used: true } } }
    await p.goto(`${SITE}?r=${run.name}#/game/nothing-happened`)
    await p.waitForSelector('.nh-stage[data-mode="title"]', { timeout: 60000 })
    await p.evaluate(([k, v]) => localStorage.setItem(k, JSON.stringify({ version: 3, progress: v })), [KEY, prog])
    await p.reload()
    await p.waitForSelector('.nh-stage[data-mode="title"]', { timeout: 60000 })
    await tap('text=이어하기')
    await playing()
    return busOn()
  }
  async function busOn() {
    const toStop = async () => {
      if (run.story) await standS('to-bus-stop', 'right')
      else await standAt('to-bus-stop', 'right')
      await p.waitForFunction((k) => JSON.parse(localStorage.getItem(k)).progress.scene === 'bus_stop', KEY, { timeout: 30000 })
      await p.waitForFunction(() => Number(document.querySelector('.nh-cover').style.opacity) === 0)
    }
    await toStop()
    await p.waitForSelector('.nh-stage[data-mode="dialogue"]', { timeout: 20000 })
    await talkThrough()
    await playing()
    // in and out of the stop again and again
    for (let t = 0; t < (run.trips || 0); t++) {
      if ((await scene()) === 'bus_stop') {
        await standAt('to-street', 'left')
        await p.waitForFunction((k) => JSON.parse(localStorage.getItem(k)).progress.scene === 'neighborhood', KEY, { timeout: 30000 })
        await p.waitForFunction(() => Number(document.querySelector('.nh-cover').style.opacity) === 0)
        await talkThrough()
      } else await toStop()
      await playing()
    }
    if ((await scene()) !== 'bus_stop') await toStop()
    // the route map, open and shut again and again
    await standAt('route-map', 'right')
    for (let k = 0; k < (run.rapid ? 12 : 5); k++) {
      await closeAll()
      await press('e', '[data-touch="interact"]')
      await p.waitForSelector('.nh-stage[data-panel="inspect"]', { timeout: 5000 })
    }
    await closeAll()
    // keys hammered through a talk on the bench
    await standAt('stop-bench', 'right')
    await p.waitForSelector('[data-choice="sit"]', { timeout: 8000 })
    await p.waitForTimeout(500)
    await tap('[data-choice="sit"]')
    for (let k = 0; k < 20; k++) await press('Space', '.nh-talk__text').catch(() => {})
    await talkThrough('up')
    await playing()
    // a bus on its way in when the page goes: it is there after
    await standAt('stop-sign', 'right')
    await talkThrough('wait')
    await playing()
    if (run.reload) {
      // a bus on its way in, or standing there, when the page goes: standing there after, the same one
      await p.waitForTimeout(run.cpu ? 9000 : 6000) // the one standing there has gone; the next is on its way in
      const left = await reloadContinue()
      await p.waitForTimeout(5600) // the autosave has it
      const b = (await progressOf()).objects['bus-stop'].bus
      if (left && ['APPROACHING', 'ARRIVING', 'STOPPED'].includes(left.state) && !(b?.state === 'STOPPED' && b.route === left.route)) throw new Error(`a ${left.state} ${left.route} came back as ${JSON.stringify(b)}`)
      log.refreshBus = { left: left && `${left.route} ${left.state}`, after: b && `${b.route} ${b.state}` }
    }
    // the 23: "a little longer" until it stands there
    for (let i = 0; i < 10; i++) {
      for (let k = 0; k < 40; k++) {
        const b = (await progressOf()).objects?.['bus-stop']?.bus
        if (b?.state === 'STOPPED') break
        await p.waitForTimeout(300)
      }
      await p.waitForTimeout(5600)
      const b = (await progressOf()).objects?.['bus-stop']?.bus
      if (process.env.DBG) console.log('bus', i, new Date().toISOString(), await p.evaluate((k) => JSON.parse(localStorage.getItem(k)).savedAt, KEY), await p.evaluate(() => document.querySelector('.nh-stage').dataset.mode), JSON.stringify((await progressOf()).objects?.['bus-stop']), await prompt(), (await progressOf()).player)
      if (b?.state === 'STOPPED' && b.route === '23') break
      // the open bus door is right by the pole: Q to the pole
      for (let k = 0; k < 4 && (await prompt()) !== 'stop-sign'; k++) (await press('q', '[data-touch="next"]'), await p.waitForTimeout(150))
      if ((await prompt()) !== 'stop-sign') throw new Error(`not at the pole: ${await prompt()}`)
      await press('e', '[data-touch="interact"]')
      await talkThrough('wait')
      await playing()
    }
    await standAt('bus-door', 'left')
    for (let k = 0; k < 20 && !(await p.locator('[data-choice="board"]').count()); k++) (await press('Space', '.nh-talk__text').catch(() => {}), await p.waitForTimeout(350))
    await p.waitForTimeout(500)
    await tap('[data-choice="board"]')
    for (let k = 0; k < 10; k++) await press('e', '[data-touch="interact"]').catch(() => {}) // board pressed again and again
    await p.waitForFunction((k) => JSON.parse(localStorage.getItem(k)).progress.scene === 'city_bus', KEY, { timeout: 30000 })
    await p.waitForFunction(() => Number(document.querySelector('.nh-cover').style.opacity) === 0)
    if (run.reload) await reloadContinue() // right after getting on
    await talkThrough()
    await playing()
    // pause again and again on the way
    for (let k = 0; k < (run.rapid ? 20 : 8); k++) (await p.keyboard.press('Escape'), await p.waitForTimeout(60))
    if (await p.locator('.nh-pause').count()) await p.keyboard.press('Escape')
    await p.evaluate(() => dispatchEvent(new Event('blur')))
    if (run.rotate) {
      await p.setViewportSize({ width: 390, height: 844 })
      await p.waitForTimeout(600)
      await p.setViewportSize({ width: 844, height: 390 })
      await p.waitForTimeout(600)
    }
    // "go to my stop", the announcement, the bell again and again, the back door
    await standAt('route-board', 'left')
    await tap('[data-spot="skip"]')
    await talkThrough('go')
    for (let k = 0; k < 10; k++) {
      await talkThrough()
      if ((await progressOf()).objects?.['city-bus']?.stage === 'announced') break
      await p.waitForTimeout(600)
    }
    await playing()
    await standAt('bus-bell', 'left')
    for (let k = 0; k < 8; k++) (await press('e', '[data-touch="interact"]').catch(() => {}), await p.waitForTimeout(80))
    await p.waitForFunction((k) => JSON.parse(localStorage.getItem(k)).progress.objects['city-bus'].stage === 'arrived', KEY, { timeout: 30000 }).catch(async () => {
      await talkThrough()
      await p.waitForFunction((k) => JSON.parse(localStorage.getItem(k)).progress.objects['city-bus'].stage === 'arrived', KEY, { timeout: 20000 })
    })
    await talkThrough()
    await playing()
    await standAt('back-door', 'left')
    await p.waitForFunction((k) => JSON.parse(localStorage.getItem(k)).progress.scene === 'industrial_district_stop', KEY, { timeout: 30000 })
    await p.waitForFunction(() => Number(document.querySelector('.nh-cover').style.opacity) === 0)
    await p.waitForTimeout(2500)
    await talkThrough()
    await playing()
    await standAt('company-door', 'right')
    await talkThrough()
    // (EPISODE 05: in to work, no makers' note any more)
    await p.waitForFunction((k) => JSON.parse(localStorage.getItem(k)).progress.scene === 'company_lobby', KEY, { timeout: 30000 })
    if (run.story) return
    log.done = true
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
    await standAt('radio', 'left')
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
      await standAt('radio', 'left')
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
  // ---- DEV 0.0.7: the evening with Minseok
  const eveSave = (scene, x, extra = {}) => ({
    scene, era: '2026', player: { x, facing: 1 }, stage: 'free', time: { minutes: 1060, light: 0 }, puzzles: { 'going-out': 'x' },
    flags: { 'street:intro': true, 'street:been': true, 'episode1:title': true, openedPhone: true, 'street:bus': true, 'stop:been': true, 'company:stop': true, 'company:arrived': true, 'evening:start': true, 'evening:intro': true, 'minseok:met': true, 'minseok:with': true, 'minseok:photo': true, 'food:asked': true, ...(extra.flags || {}) },
    items: { 'door-key': { at: '', when: '', used: true }, 'old-photo': { at: '', when: '', used: false } },
    clues: { 'old-photo': 'x', 'now-tank': 'x', 'now-stairs': 'x' },
    choices: { 'minseok-evening': { id: 'meet', first: 'meet' } },
    events: { event_minseok_meet_2026: { state: 'met', history: [] }, event_street_food_2026: { state: 'together', history: [] }, event_old_photo_2026: { state: 'shown', history: [] }, ...(extra.events || {}) },
    objects: { companion: { with: true, barks: {}, chat: 0 }, ...(extra.objects || {}) },
  })
  const talkThroughE = async (picks = []) => {
    for (let i = 0; i < 40; i++) {
      if (!(await p.locator('.nh-talk').count())) {
        await p.waitForTimeout(250)
        if (!(await p.locator('.nh-talk').count())) return
      }
      if (await p.locator('[data-choice]').count()) {
        let done = false
        for (const c of picks) if (!done && (await p.locator(`[data-choice="${c}"]`).count())) (await p.waitForTimeout(500), await tap(`[data-choice="${c}"]`), (done = true))
        if (!done) (await p.waitForTimeout(500), await tap('[data-choice]'))
      } else if (run.touch) await p.tap('.nh-talk__text')
      else await p.keyboard.press('Space')
      await p.waitForTimeout(300)
    }
  }
  const sceneIs = (id) => p.waitForFunction(([k, s]) => JSON.parse(localStorage.getItem(k)).progress.scene === s, [KEY, id], { timeout: 30000 })
  const settledE = () => p.waitForFunction(() => Number(document.querySelector('.nh-cover').style.opacity) === 0, null, { timeout: 30000 })
  // he may say something as they pass (a dialogue stops the walk): read it, walk on
  const standE = async (id, dir) => {
    for (let k = 0; ; k++) {
      try {
        return await stand(id, dir)
      } catch (e) {
        if (k >= 3 || !String(e.message).startsWith('walked past')) throw e
        await talkThroughE(['river', 'short', 'stay'])
        const x = (await progressOf()).player.x
        const at = { 'to-crossing': 1752, 'to-shops': 46, crossing: 940, 'hill-view': 560 }[id]
        if (at !== undefined) dir = x < at ? 'right' : 'left'
      }
    }
  }

  // DEV 0.0.8: EPISODE 07, the night street to the chapter screen
  const nightRun = async () => {
    const save = eveSave('neighborhood', 1300, {
      flags: { 'minseok:with': false, 'home:done': true, 'ep7:start': true, 'ep7:title': true, 'office:done': true },
      events: { event_grandmother_photo_2026: { state: 'completed', history: [] } },
      objects: { companion: { with: false, barks: {}, chat: 0 }, radio: { fixed: true, power: true, volume: 6, station: 987 } },
    })
    save.time = { minutes: 1180, light: 0 }
    await p.goto(`${SITE}?r=${run.name}`)
    await p.evaluate(([k, v]) => localStorage.setItem(k, JSON.stringify({ version: 3, progress: v })), [KEY, save])
    await p.goto(`${SITE}?r=${run.name}${run.touch ? '&m' : ''}#/game/nothing-happened`)
    await p.waitForSelector('.nh-stage[data-mode="title"]', { timeout: 60000 })
    await settledE()
    await tap('text=이어하기')
    await playing()
    await settledE()
    await nightOn()
  }
  // from the night street to the chapter screen (after a night save, or after the whole story);
  // run.skip: nothing on the way that can be left out (no shop, no grandma, no window, the call later)
  const nightOn = async () => {
    const again = async () => {
      if (!run.reload && !run.refresh) return
      await p.waitForTimeout(5600)
      await p.reload()
      await p.waitForSelector('.nh-stage[data-mode="title"]', { timeout: 60000 })
      await settledE()
      await tap('text=이어하기')
      await p.waitForSelector('.nh-stage:is([data-mode="play"], [data-mode="dialogue"], [data-mode="call"], [data-mode="ending"], [data-mode="chapter"])', { timeout: 30000 })
      await settledE().catch(() => {})
    }
    const hammer = async () => {
      if (!run.rapid) return
      for (let i = 0; i < 6; i++) for (const [k, sel] of [['i', '[data-touch="inventory"]'], ['n', '[data-touch="notebook"]'], ['h', '[data-touch="hint"]']]) (run.touch ? null : await p.keyboard.press(k), await p.waitForTimeout(40))
      await closeAll()
    }
    const callNow = async () => {
      if ((await p.evaluate(() => document.querySelector('.nh-stage')?.dataset.mode)) !== 'call') return false
      if (run.spam) for (let i = 0; i < 4; i++) await tap('[data-call="answer"]').catch(() => {})
      else await tap('[data-call="answer"]')
      await talkThroughE(['nothing', 'night'])
      return true
    }
    const read = async (picks) => {
      for (let i = 0; i < 4; i++) (await callNow(), await talkThroughE(picks))
    }
    await again()
    if (!run.skip) {
      await standE('store-door', 'left')
      await sceneIs('convenience_store')
      await settledE()
      await p.waitForSelector('.nh-stage[data-mode="dialogue"]', { timeout: 10000 })
      await talkThroughE(['radio', 'drink'])
      await again()
      await hammer()
      await standE('store-door', 'left')
      await talkThroughE()
      await sceneIs('neighborhood')
      await settledE()
      await talkThroughE()
    }
    await standE('building', 'left')
    await talkThroughE()
    await sceneIs('hallway')
    await settledE()
    await again()
    await standE('home-door', 'left')
    await sceneIs('bedroom')
    await settledE()
    await p.waitForTimeout(1200)
    await talkThroughE()
    await hammer()
    // the call: within a quarter of a minute; refreshed while it rings, it rings again
    await p.waitForSelector('.nh-stage[data-mode="call"]', { timeout: 30000 })
    if (run.reload || run.refresh) (await again(), await p.waitForSelector('.nh-stage[data-mode="call"]', { timeout: 10000 }))
    if (run.skip) {
      await tap('[data-call="later"]')
      await talkThroughE()
      const ev = (await progressOf()).events.event_mother_call_night_2026?.state
      if (ev !== 'later') throw new Error(`the call: ${ev}`)
    } else {
      await callNow()
      await read()
      const ev = (await progressOf()).events.event_mother_call_night_2026?.state
      if (ev !== 'talked') throw new Error(`the call: ${ev}`)
    }
    if (!run.skip) await nightWindow()
    await nightBed()
  }
  const nightWindow = async () => {
    await standE('window', 'left')
    for (let i = 0; i < 20 && !(await p.locator('[data-choice="look"]').count()); i++) (run.touch ? await p.tap('.nh-talk__text') : await p.keyboard.press('Space'), await p.waitForTimeout(300))
    await p.waitForTimeout(500)
    await tap('[data-choice="look"]')
    await p.waitForSelector('.nh-scenic[data-ready="yes"]', { timeout: 15000 })
    if (run.spam) for (let i = 0; i < 5; i++) await tap('[data-scenic="exit"]').catch(() => {})
    else if (run.touch) await p.tap('[data-scenic="exit"]')
    else await p.keyboard.press('Escape')
    for (let i = 0; i < 4; i++) await talkThroughE()
  }
  const nightBed = async () => {
    const again = async () => {
      if (!run.reload && !run.refresh) return
      await p.waitForTimeout(5600)
      await p.reload()
      await p.waitForSelector('.nh-stage[data-mode="title"]', { timeout: 60000 })
      await settledE()
      await tap('text=이어하기')
      await p.waitForSelector('.nh-stage:is([data-mode="play"], [data-mode="dialogue"], [data-mode="call"], [data-mode="ending"], [data-mode="chapter"])', { timeout: 30000 })
      await settledE().catch(() => {})
    }
    await standE('bed', 'left')
    for (let i = 0; i < 20 && !(await p.locator('[data-choice="sleep"]').count()); i++) (run.touch ? await p.tap('.nh-talk__text') : await p.keyboard.press('Space'), await p.waitForTimeout(300))
    await p.waitForTimeout(500)
    await tap('[data-choice="sleep"]')
    await p.waitForSelector('.nh-sleep', { timeout: 10000 })
    await tap('.nh-sleep button:has-text("이제 잠든다")')
    if (run.spam) await tap('.nh-sleep button:has-text("이제 잠든다")').catch(() => {})
    await p.waitForSelector('.nh-stage[data-mode="ending"]', { timeout: 10000 })
    if (run.reload || run.refresh) (await p.waitForTimeout(2000), await again(), await p.waitForSelector('.nh-stage[data-mode="ending"]', { timeout: 10000 }))
    await p.waitForTimeout(1500)
    for (let i = 0; i < (run.spam ? 5 : 1); i++) (run.touch ? await p.tap('.nh-skip').catch(() => {}) : await p.keyboard.press('e'), await p.waitForTimeout(60))
    await p.waitForSelector('.nh-stage[data-mode="chapter"]', { timeout: 15000 })
    await again()
    if (run.reload || run.refresh) await p.waitForSelector('.nh-stage[data-mode="chapter"]', { timeout: 15000 })
    const end = await progressOf()
    if (!end.objects.chapter_01?.chapterCompleted || !end.objects.chapter_01.endingSeen) throw new Error('the chapter did not end')
    const mems = Object.keys(end.memories)
    const want = run.skip ? ['memory_road_back_home', 'memory_ordinary_day'] : ['memory_road_back_home', 'memory_store_before_closing', 'memory_mothers_voice', 'memory_night_outside_window', 'memory_ordinary_day']
    for (const m of want) if (!mems.includes(m)) throw new Error(`no ${m}`)
    if (run.skip) for (const m of ['memory_store_before_closing', 'memory_mothers_voice', 'memory_night_outside_window']) if (mems.includes(m)) throw new Error(`${m}: nothing was skipped`)
    if (mems.length !== new Set(mems).size) throw new Error('a memory twice')
    log.chapter = { completed: true, endingSeen: true, callState: end.objects.chapter_01.motherCallState.state }
    log.memories = mems.length
    log.backups = await p.evaluate((k) => Object.keys(localStorage).filter((x) => x.startsWith(`${k}:backup-chapter01`)).length, KEY)
    if (log.backups !== 1) throw new Error(`${log.backups} chapter backups`)
    log.done = true
  }
  // ---- DEV 0.0.9: the polish runs (see RUNS)
  const polishRun = async () => {
    await p.addInitScript(() => {
      const live = (window.__eve = { sources: 0, listeners: 0, contexts: 0 })
      const AC = window.AudioContext
      if (AC) {
        window.AudioContext = class extends AC {
          constructor(...a) {
            super(...a)
            live.contexts++
            const close = this.close.bind(this)
            this.close = (...b) => (live.contexts--, close(...b))
          }
        }
        const make = AC.prototype.createBufferSource
        AC.prototype.createBufferSource = function () {
          const s = make.call(this)
          const start = s.start.bind(s)
          s.start = (...a) => (live.sources++, s.addEventListener('ended', () => live.sources--), start(...a))
          return s
        }
      }
      const add = EventTarget.prototype.addEventListener
      const remove = EventTarget.prototype.removeEventListener
      EventTarget.prototype.addEventListener = function (...a) {
        if (this === window || this === document) live.listeners++
        return add.apply(this, a)
      }
      EventTarget.prototype.removeEventListener = function (...a) {
        if (this === window || this === document) live.listeners--
        return remove.apply(this, a)
      }
    })
    const save = eveSave('neighborhood', 1300, {
      flags: { 'minseok:with': false, 'home:done': true, 'ep7:start': true, 'ep7:title': true, 'office:done': true },
      events: { event_grandmother_photo_2026: { state: 'completed', history: [] } },
      objects: { companion: { with: false, barks: {}, chat: 0 }, radio: { fixed: true, power: true, volume: 6, station: 987 } },
    })
    save.time = { minutes: 1180, light: 0 }
    await p.goto(`${SITE}?r=${run.name}`)
    await p.evaluate(([k, v]) => localStorage.setItem(k, JSON.stringify({ version: 3, progress: v })), [KEY, save])
    await p.goto(`${SITE}?r=${run.name}${run.touch ? '&m' : ''}#/game/nothing-happened`)
    await p.waitForSelector('.nh-stage[data-mode="title"]', { timeout: 60000 })
    await settledE()
    await tap('text=이어하기')
    await playing()
    await settledE()
    await talkThroughE()
    const cdp = await ctx.newCDPSession(p)
    await cdp.send('Performance.enable')
    const metrics = async () => Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((m) => [m.name, m.value]))
    const sample = async () => {
      await p.evaluate(() => window.gc?.())
      const m = await metrics()
      return { t: Math.round((Date.now() - t0) / 1000), heapMB: +(m.JSHeapUsedSize / 1048576).toFixed(1), domNodes: m.Nodes, ...(await p.evaluate(() => ({ ...window.__eve }))) }
    }
    const modeNow = () => p.evaluate(() => document.querySelector('.nh-stage')?.dataset.mode)
    await p.waitForTimeout(1500)
    log.samples = [await sample()]
    const kind = run.polish
    if (kind === 'ui') {
      // every panel, opened and shut, forty times; the game is back to walking each time
      for (let i = 0; i < 40; i++) {
        for (const k of ['i', 'n', 'Tab', 'Escape']) {
          await p.keyboard.press(k)
          await p.waitForTimeout(run.cpu ? 120 : 60)
          await closeAll()
        }
        if (i % 10 === 9) {
          if ((await modeNow()) !== 'play') throw new Error(`left in ${await modeNow()} after the panels`)
          log.samples.push(await sample())
        }
      }
    } else if (kind === 'scenes') {
      // into the shop and out again, twelve times: the place and its music change each time
      for (let i = 0; i < 12; i++) {
        await standE('store-door', 'left')
        await sceneIs('convenience_store')
        await settledE()
        await talkThroughE(['radio', 'drink'])
        await standE('store-door', 'left')
        await talkThroughE()
        await sceneIs('neighborhood')
        await settledE()
        await talkThroughE()
        if (i % 4 === 3) log.samples.push(await sample())
      }
      log.trips = 12
    } else if (kind === 'settings') {
      // the settings changed thirty times in the pause menu: what is shown is what is kept
      await press('Escape', '[data-touch="pause"]')
      await p.waitForSelector('.nh-pause')
      await tap('.nh-pause button:has-text("설정")')
      for (let i = 0; i < 30; i++) {
        await tap('.nh-pause button:has-text("대사 속도")')
        await tap('.nh-pause button:has-text("글자 크기")')
        if (i % 3 === 0) await p.locator('.nh-pause input[type="range"]').first().fill(String((i * 7) % 101)).catch(() => {})
      }
      const shown = await p.evaluate(() => [...document.querySelectorAll('.nh-pause button')].map((b) => b.innerText).join('|'))
      const kept = await p.evaluate((k) => JSON.parse(localStorage.getItem(k)).settings, KEY)
      const LABEL = { slow: '느리게', normal: '보통', fast: '빠르게', instant: '바로' }
      log.settings = { textSpeed: kept.textSpeed, textSize: kept.textSize }
      if (!['slow', 'normal', 'fast', 'instant'].includes(kept.textSpeed) || !['normal', 'large', 'larger'].includes(kept.textSize)) throw new Error(`settings kept as ${JSON.stringify(kept)}`)
      const cls = await p.evaluate(() => document.querySelector('.nh').className)
      if (!cls.includes(`nh--text-${kept.textSize}`)) throw new Error(`text size ${kept.textSize} not on the page (${cls})`)
      if (!shown.includes(`대사 속도: ${LABEL[kept.textSpeed]}`)) throw new Error(`shown ${shown}, kept ${kept.textSpeed}`)
      await closeAll()
      for (let i = 0; i < 3 && (await modeNow()) !== 'play'; i++) await press('Escape', '[data-touch="pause"]')
      // and after a refresh the same
      await p.reload()
      await p.waitForSelector('.nh-stage[data-mode="title"]', { timeout: 60000 })
      const again = await p.evaluate((k) => JSON.parse(localStorage.getItem(k)).settings, KEY)
      if (again.textSpeed !== kept.textSpeed || again.textSize !== kept.textSize) throw new Error('the settings did not survive a refresh')
      await settledE()
      await tap('text=이어하기')
      await playing()
      await settledE()
    } else if (kind === 'tap') {
      // a phone: the buttons hammered, then turned round six times; nothing keeps walking
      const btns = ['left', 'right', 'interact', 'next', 'inventory', 'notebook']
      for (let i = 0; i < 150; i++) {
        const b = btns[(i * 7) % btns.length]
        const el = p.locator(`[data-touch="${b}"]`)
        if (await el.count()) await el.first().tap({ timeout: 2000 }).catch(() => {})
        if (i % 15 === 14) (await closeAll(), await talkThroughE())
      }
      await closeAll()
      await talkThroughE()
      const [w, h] = run.size
      for (let i = 0; i < 6; i++) {
        const right = p.locator('[data-touch="right"]')
        if (i % 2 === 0 && (await right.count())) await right.dispatchEvent('pointerdown', { pointerId: 30 + i, pointerType: 'touch', isPrimary: true })
        await p.setViewportSize(i % 2 === 0 ? { width: h, height: w } : { width: w, height: h })
        await p.evaluate(() => dispatchEvent(new Event('orientationchange')))
        await p.waitForTimeout(700)
      }
      await p.setViewportSize({ width: w, height: h })
      await p.evaluate(() => dispatchEvent(new Event('orientationchange')))
      await p.waitForTimeout(1500)
      await closeAll()
      await talkThroughE()
      const x0 = (await progressOf()).player.x
      await p.waitForTimeout(5600)
      const x1 = (await progressOf()).player.x
      if (x0 !== x1) throw new Error(`still walking after the taps and turns: ${x0} -> ${x1}`)
      const off = await p.evaluate(([W, H]) => [...document.querySelectorAll('.nh-touch button')].filter((b) => b.offsetParent).map((b) => b.getBoundingClientRect()).filter((r) => r.right > W + 1 || r.bottom > H + 1 || r.width < 43.5 || r.height < 43.5).length, [w, h])
      if (off) throw new Error(`${off} touch buttons off screen or under 44 px`)
    } else if (kind === 'ending') {
      // to the chapter's end, then the ending again ten times and a reconnect three times
      await nightOn()
      log.done = false
      const mems = Object.keys((await progressOf()).memories).sort().join()
      log.samples.push(await sample())
      for (let i = 0; i < 10; i++) {
        await tap('.nh-chapter button:has-text("엔딩 다시 보기")')
        await p.waitForSelector('.nh-stage[data-mode="ending"]', { timeout: 10000 })
        await p.waitForTimeout(i % 3 === 0 ? 9000 : 2500)
        if (run.touch) await p.tap('.nh-skip')
        else await p.keyboard.press('e')
        await p.waitForSelector('.nh-stage[data-mode="chapter"]', { timeout: 15000 })
        if (i % 5 === 4) log.samples.push(await sample())
      }
      for (let i = 0; i < 3; i++) {
        await p.reload()
        await p.waitForSelector('.nh-stage[data-mode="title"]', { timeout: 60000 })
        await settledE()
        const state = await p.locator('.nh-title__state').innerText()
        if (!state.includes('완료')) throw new Error(`the title does not say the chapter is done: ${state}`)
        await tap('text=이어하기')
        await p.waitForSelector('.nh-stage[data-mode="chapter"]', { timeout: 15000 })
      }
      if (Object.keys((await progressOf()).memories).sort().join() !== mems) throw new Error('the memories changed with the ending again')
      const backups = await p.evaluate((k) => Object.keys(localStorage).filter((x) => x.startsWith(`${k}:backup-chapter01`)).length, KEY)
      if (backups !== 1) throw new Error(`${backups} chapter backups`)
      log.replays = 10
    } else if (kind === 'long') {
      // a long stay on the night street, walking now and then
      for (let i = 0; i < run.long / 20; i++) {
        const k = i % 2 ? 'a' : 'd'
        await p.keyboard.down(k)
        await p.waitForTimeout(1500)
        await p.keyboard.up(k)
        await talkThroughE()
        await p.waitForTimeout(18000)
        if (i % 3 === 2) log.samples.push(await sample())
      }
    }
    log.samples.push(await sample())
    const errs = errors.length
    const [a, z] = [log.samples[0], log.samples.at(-1)]
    if (z.listeners > a.listeners + 2) throw new Error(`listeners grew ${a.listeners} -> ${z.listeners}`)
    if (z.sources > 12) throw new Error(`${z.sources} sounds still live`)
    if (z.contexts > 1) throw new Error(`${z.contexts} audio contexts live`)
    if (z.heapMB > a.heapMB + 40) throw new Error(`memory grew ${a.heapMB} -> ${z.heapMB} MB`)
    if (errs) throw new Error(`${errs} page errors`)
    log.done = true
  }
  const eveRun = async () => {
    // live sound sources, and listeners, counted in the page (what a long stay could leave behind)
    await p.addInitScript(() => {
      const live = (window.__eve = { sources: 0, listeners: 0 })
      const AC = window.AudioContext
      if (AC) {
        const make = AC.prototype.createBufferSource
        AC.prototype.createBufferSource = function () {
          const s = make.call(this)
          const start = s.start.bind(s)
          s.start = (...a) => (live.sources++, s.addEventListener('ended', () => live.sources--), start(...a))
          return s
        }
      }
      const add = EventTarget.prototype.addEventListener
      const remove = EventTarget.prototype.removeEventListener
      EventTarget.prototype.addEventListener = function (...a) {
        if (this === window || this === document) live.listeners++
        return add.apply(this, a)
      }
      EventTarget.prototype.removeEventListener = function (...a) {
        if (this === window || this === document) live.listeners--
        return remove.apply(this, a)
      }
    })
    const start = run.hill ? eveSave('sunset_hill', 560, { flags: { 'hill:arrived': true }, events: { event_just_beautiful_2026: { state: 'watched', history: [] } }, objects: { sunset: { t: 0.2 } } }) : eveSave('evening_shopping_street', 1500)
    await p.goto(`${SITE}?r=${run.name}#/`)
    await p.evaluate(([k, v]) => localStorage.setItem(k, JSON.stringify({ version: 3, progress: v })), [KEY, start])
    await p.goto(`${SITE}?r=${run.name}#/game/nothing-happened`)
    await p.waitForSelector('.nh-stage[data-mode="title"]', { timeout: 60000 })
    await tap('text=이어하기')
    await p.waitForSelector('.nh-stage[data-mode="play"], .nh-stage[data-mode="dialogue"]', { timeout: 30000 })
    await settledE()
    await talkThroughE()
    if (run.hill) {
      // five minutes on the hill: the evening goes all the way by; the view now and then
      const cdp = await ctx.newCDPSession(p)
      await cdp.send('Performance.enable')
      const metrics = async () => Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((m) => [m.name, m.value]))
      const sample = async () => ({ t: Math.round((Date.now() - t0) / 1000), heapMB: +((await metrics()).JSHeapUsedSize / 1048576).toFixed(1), domNodes: (await metrics()).Nodes, ...(await p.evaluate(() => ({ ...window.__eve }))) })
      log.samples = [await sample()]
      for (let i = 0; i < run.hill / 30; i++) {
        await p.waitForTimeout(24000)
        if (await p.locator('.nh-prompt[data-target="hill-view"]').count()) {
          await press('e', '[data-touch="interact"]')
          await p.waitForTimeout(4000)
          if (run.touch) await p.tap('[data-scenic="exit"]')
          else await p.keyboard.press('e')
        } else await p.waitForTimeout(4000)
        await p.waitForTimeout(2000)
        await talkThroughE(['stay'])
        log.samples.push(await sample())
      }
      const prog = await progressOf()
      log.sunset = prog.objects.sunset.t
      if (prog.objects.sunset.t < 4) throw new Error(`the evening did not go by: ${prog.objects.sunset.t}`)
      if (prog.scene !== 'sunset_hill') throw new Error('sent away from the hill')
      const [a, z] = [log.samples[1], log.samples.at(-1)]
      if (z.listeners > a.listeners + 2) throw new Error(`listeners grew ${a.listeners} -> ${z.listeners}`)
      if (z.sources > 12) throw new Error(`${z.sources} sounds still live`)
      log.done = true
      return
    }
    // trips: the shops and the crossing, back and forth, him along every time
    for (let i = 0; i < (run.trips || 4); i++) {
      if (i % 2 === 0) (await standE('to-crossing', 'right'), await sceneIs('railway_crossing'))
      else (await standE('to-shops', 'left'), await sceneIs('evening_shopping_street'))
      await settledE()
      await talkThroughE(['river'])
      const prog = await progressOf()
      if (!prog.flags['minseok:with']) throw new Error('he was left behind')
    }
    if ((await progressOf()).scene !== 'railway_crossing') (await standE('to-crossing', 'right'), await sceneIs('railway_crossing'), await settledE(), await talkThroughE())
    // the photo and its comparison, opened and shut again and again
    for (let i = 0; i < 10; i++) {
      await press('i', '[data-touch="inventory"]')
      await p.waitForSelector('[data-item="old-photo"]')
      if ((await p.locator('[data-item="old-photo"]').getAttribute('aria-pressed')) !== 'true') await tap('[data-item="old-photo"]')
      await tap('[data-do="look"]')
      await p.waitForSelector('[data-inspect="old-photo"]')
      await tap('.nh-spot[data-spot="compare"]')
      await p.waitForSelector('.nh-compare')
      await tap('[data-photo-spot="tank"]')
      if (run.touch) await p.waitForTimeout(150)
      await tap('[data-now="now-tank"]')
      await closeAll()
    }
    // refreshed with a train going by: the gates are up again after
    if (run.reload) {
      for (let i = 0; i < 160 && (await progressOf()).objects.crossing?.state !== 'DOWN'; i++) await p.waitForTimeout(250)
      await p.waitForTimeout(5500)
      await reloadContinue()
      await talkThroughE()
      const st = (await progressOf()).objects.crossing.state
      await p.waitForTimeout(5500)
      if ((await progressOf()).objects.crossing.state === 'DOWN' && st !== 'UP') throw new Error('the gates stayed down after a refresh')
    }
    // up the stairs; the moment, the view, and the view again
    // (a train may come just then: "wait for it", and again once it has gone)
    for (let tries = 0; tries < 4 && (await progressOf()).scene !== 'sunset_hill'; tries++) {
      for (let i = 0; i < 160 && (await progressOf()).objects.crossing?.state !== 'UP'; i++) await p.waitForTimeout(250)
      await p.waitForTimeout(900)
      await talkThroughE() // (he may say something as the train goes)
      if ((await prompt()) !== 'crossing') await standE('crossing', (await progressOf()).player.x < 940 ? 'right' : 'left')
      else await press('e', '[data-touch="interact"]')
      await p.waitForTimeout(400)
      await talkThroughE(['short'])
      await p.waitForTimeout(3500)
    }
    await sceneIs('sunset_hill')
    await settledE()
    await p.waitForTimeout(2600)
    await talkThroughE()
    await standE('hill-view', 'right')
    // ---- the view, by the exact state of the page (data-mode, the buttons' data-ready), never by guessing a wait
    const modeNow = () => p.evaluate(() => document.querySelector('.nh-stage')?.dataset.mode || null)
    const menuNow = () => p.evaluate(() => document.querySelector('.nh-stage')?.dataset.menu || null)
    const untilMode = (fn, ms = 20000) => p.waitForFunction((f) => new Function('m', `return ${f}`)(document.querySelector('.nh-stage')?.dataset.mode), fn, { timeout: ms })
    const lineNow = () => p.evaluate(() => document.querySelector('.nh-talk__text')?.textContent || '')
    // one line on (or a choice): then the line has changed, or the talk is over
    const readOn = async (picks) => {
      const before = await lineNow()
      const choice = await p.locator('[data-choice]').count()
      if (choice) {
        let done = false
        for (const c of picks) if (!done && (await p.locator(`[data-choice="${c}"]`).count())) (await tap(`[data-choice="${c}"]`), (done = true))
        if (!done) await tap('[data-choice]')
      } else if (run.touch) {
        try {
          await p.tap('.nh-talk__text', { timeout: 10000 })
        } catch (e) {
          // what was under the finger, for the log
          log.tapMiss = await p.evaluate(() => {
            const t = document.querySelector('.nh-talk__text')
            if (!t) return 'no line'
            const r = t.getBoundingClientRect()
            const at = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)
            return { rect: [r.x, r.y, r.width, r.height].map(Math.round), at: at && (at.className || at.tagName), mode: document.querySelector('.nh-stage')?.dataset.mode }
          })
          throw e
        }
      } else await p.keyboard.press('Space')
      await p.waitForFunction((b) => document.querySelector('.nh-stage')?.dataset.mode !== 'dialogue' || (document.querySelector('.nh-talk__text')?.textContent || '') !== b || !!document.querySelector('[data-choice]'), before, { timeout: 8000 }).catch(() => {})
    }
    const readAll = async (picks = ['stay']) => {
      for (let k = 0; k < 40 && (await modeNow()) === 'dialogue'; k++) await readOn(picks)
    }
    log.views = 0
    const enterView = async () => {
      for (let j = 0; j < 40 && (await modeNow()) !== 'scenic'; j++) {
        const m = await modeNow()
        if (await menuNow()) await tap('text=계속하기')
        else if (m === 'dialogue') await readAll(['stay'])
        else if (m === 'play' && (await prompt()) === 'hill-view') {
          await press('e', '[data-touch="interact"]')
          // exactly one of these comes: the view, or his line (the moment) if it began just then
          await untilMode("m === 'scenic' || m === 'dialogue'", 4000).catch(() => {})
        } else if (m === 'play') await standE('hill-view', (await progressOf()).player.x < 560 ? 'right' : 'left')
        else await p.waitForTimeout(150)
      }
      await untilMode("m === 'scenic'", 5000)
      log.views++
    }
    const leaveView = async (i) => {
      // the way back is offered once it works (disabled until then); taps before that do nothing
      if (run.spam) for (let k = 0; k < 6; k++) await p.locator('[data-scenic="exit"]').dispatchEvent('click').catch(() => {})
      await p.waitForSelector('.nh-scenic[data-ready="yes"] [data-scenic="exit"]:not([disabled])', { timeout: 10000 })
      if (run.pauseIn && i === 2) {
        // the page hidden while looking: paused; back: still the view
        await p.evaluate(() => (Object.defineProperty(document, 'hidden', { value: true, configurable: true }), document.dispatchEvent(new Event('visibilitychange'))))
        await p.waitForSelector('.nh-stage[data-menu="pause"]', { timeout: 5000 })
        await p.evaluate(() => (Object.defineProperty(document, 'hidden', { value: false, configurable: true }), document.dispatchEvent(new Event('visibilitychange'))))
        await tap('text=계속하기')
        await p.waitForFunction(() => !document.querySelector('.nh-stage')?.dataset.menu, null, { timeout: 5000 })
        if ((await modeNow()) !== 'scenic') throw new Error('the view was lost to a pause')
      }
      if (run.blur && i === 1) await p.evaluate(() => window.dispatchEvent(new Event('blur')))
      if (run.rotate && i === 3) {
        await p.setViewportSize({ width: 390, height: 844 })
        await p.waitForTimeout(300)
        await p.setViewportSize({ width: 844, height: 390 })
        await p.waitForTimeout(300)
        const r = await p.locator('[data-scenic="exit"]').boundingBox()
        if (!r || r.x + r.width > 845 || r.y + r.height > 391) throw new Error('the way back went off the screen after turning')
      }
      if (run.touch) await p.tap('[data-scenic="exit"]', { timeout: 5000 })
      else await p.keyboard.press(i % 2 ? 'Escape' : 'e')
      await untilMode("m !== 'scenic'", 5000)
      if (run.edge) {
        // right as the view ends his "shall we go?" may come: a tap on its first frame, then on as usual
        await p.waitForTimeout(16)
        if ((await modeNow()) === 'dialogue') await readOn(['stay'])
      }
      await readAll(['stay'])
    }
    for (let i = 0; i < (run.views || 8); i++) {
      await enterView()
      await leaveView(i)
    }
    if (run.reload) {
      const before = (await progressOf()).objects.sunset.t
      await p.waitForTimeout(5500)
      await reloadContinue()
      const after = (await progressOf()).objects.sunset.t
      if (after + 0.2 < before) throw new Error(`the sunset went back: ${before} -> ${after}`)
    }
    if (await p.locator('.nh-stage[data-menu="pause"]').count()) throw new Error('Esc opened the pause menu from the view')
    log.done = true
  }
  // ---- the whole story from a new save (EPISODE 01 -> 06): the escape room above, then on
  // from the hallway: the street, the 23, the office day (only what it needs), the evening
  // skipped, home. run.refresh: the page reloaded at every place on the way.
  const placed = async (id) => {
    await p.waitForFunction(([k, s]) => JSON.parse(localStorage.getItem(k)).progress.scene === s, [KEY, id], { timeout: 40000 })
    await p.waitForFunction(() => Number(document.querySelector('.nh-cover').style.opacity) === 0, null, { timeout: 30000 })
    log.places = [...(log.places || []), id]
    if (run.refresh) {
      await p.waitForTimeout(5600) // the autosave
      // (not reloadContinue: some places talk at once, so there may be no 'play' to wait for)
      await p.reload()
      await p.waitForSelector('.nh-stage[data-mode="title"]', { timeout: 60000 })
      await tap('text=이어하기')
      await p.waitForSelector('.nh-stage:is([data-mode="play"], [data-mode="dialogue"])', { timeout: 30000 })
      await p.waitForFunction(() => Number(document.querySelector('.nh-cover').style.opacity) === 0, null, { timeout: 30000 })
      if ((await scene()) !== id) throw new Error(`refreshed at ${id}, came back at ${await scene()}`)
    }
  }
  const readAllS = async (picks = []) => {
    for (let k = 0; k < 60; k++) {
      await p.waitForTimeout(250)
      if (!(await p.locator('.nh-talk').count())) {
        await p.waitForTimeout(400)
        if (!(await p.locator('.nh-talk').count())) return
      }
      let done = false
      if (await p.locator('[data-choice]').count()) {
        for (const c of picks) if (!done && (await p.locator(`[data-choice="${c}"]`).count())) (await tap(`[data-choice="${c}"]`), (done = true))
        if (!done) await tap('[data-choice]')
      } else if (run.touch) await p.tap('.nh-talk__text')
      else await p.keyboard.press('Space')
    }
  }
  const spotS = async (id) => (await tap(`.nh-spot[data-spot="${id}"]`), await p.waitForTimeout(200))
  const turnS = async (id) => (await tap(`[data-turn="${id}"]`), await p.waitForTimeout(200))
  const connectS = async (a, b) => {
    await press('n', '[data-touch="notebook"]')
    await tap(`[data-clue="${a}"]`)
    await tap(`[data-clue="${b}"]`)
    await tap('[data-do="connect"]')
    await p.waitForSelector('.nh-board .is-ok', { timeout: 5000 })
    await closeAll()
  }
  // a line on the way stops the walk (the end of the street, a remark): read it, walk on
  const standS = async (id, dir) => {
    const other = dir === 'right' ? 'left' : 'right'
    for (const [k, d] of [[0, dir], [1, dir], [2, other], [3, dir]]) {
      try {
        return await standAt(id, d)
      } catch (e) {
        if (k >= 3 || !String(e.message).startsWith('walked past')) throw e
        await readAllS()
      }
    }
  }
  async function storyOn() {
    await placed('hallway')
    await readAllS()
    await standS('stairs', 'right')
    await readAllS()
    await placed('neighborhood')
    await readAllS()
    await busRun(true)
    // EPISODE 05
    await placed('company_lobby')
    await p.waitForTimeout(2600)
    await readAllS()
    await standS('lobby-lift', 'right')
    await readAllS()
    await placed('company_office')
    await readAllS()
    await standS('my-desk', 'right')
    await readAllS()
    await p.waitForSelector('[data-inspect="work-pc"]', { timeout: 10000 })
    await spotS('mail')
    await closeAll()
    await standS('npc:yuna', 'right')
    await readAllS()
    await standS('my-desk', 'left')
    await spotS('data')
    await spotS('raw')
    await turnS('data')
    await turnS('desktop')
    await spotS('report')
    await turnS('desktop')
    await spotS('history')
    await closeAll()
    await connectS('report-table', 'data-raw')
    await connectS('numbers-off', 'history-blank-row')
    await standS('my-desk', 'left')
    await spotS('report')
    await spotS('fix')
    await spotS('print')
    await closeAll()
    await standS('printer', 'right')
    await spotS('cover')
    await spotS('paper')
    await spotS('close')
    await readAllS()
    await standS('meeting-door', 'right')
    await placed('company_meeting_room')
    await readAllS(['shift', 'desk'])
    await placed('company_office')
    await readAllS()
    await standS('my-desk', 'left')
    for (const k of ['minutes', 'final', 'retest']) await spotS(k)
    await readAllS()
    const st = await progressOf()
    if (!st.flags['office:done']) throw new Error('the working day did not end')
    await standS('office-lift', 'left')
    await readAllS()
    await placed('company_lobby')
    await standS('lobby-door', 'left')
    await readAllS()
    // EPISODE 06: his message comes; straight home tonight
    await placed('industrial_district_stop')
    await p.waitForTimeout(2600)
    await readAllS()
    await standS('go-home', 'left')
    await readAllS(['home'])
    // (DEV 0.0.8: the ride home and EPISODE 07, where 0.0.7 showed a note)
    await placed('neighborhood')
    const end = await progressOf()
    if (!end.flags['ep7:start']) throw new Error('not home')
    if (!end.flags['evening:start'] || !end.flags['home:done']) throw new Error('the evening did not come round')
    // DEV 0.0.8: on through EPISODE 07 to CHAPTER 01's end, in the same play
    await p.waitForSelector('.nh-stage[data-mode="play"], .nh-stage[data-mode="dialogue"]', { timeout: 40000 })
    for (let i = 0; i < 3; i++) (await p.waitForTimeout(1500), await readAllS())
    await nightOn()
  }
  try {
    if (run.shop) {
      await shop()
      throw null // done: the escape room is not this run's
    }
    if (run.bus) {
      await busRun()
      throw null
    }
    if (run.eve) {
      await eveRun()
      throw null
    }
    if (run.night) {
      await nightRun()
      throw null
    }
    if (run.polish) {
      await polishRun()
      throw null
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
    await standAt('desk', 'right')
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
    await standAt('sketchbook', 'right')
    await tap('[data-turn="page"]')
    await tap('[data-turn="last"]')
    await closeAll()
    await press('n', '[data-touch="notebook"]')
    await tap('[data-clue="photo-date"]')
    await tap('[data-clue="box-number"]')
    await tap('[data-do="connect"]')
    await p.waitForSelector('.nh-board .is-ok')
    await closeAll()
    await standAt('box', 'left')
    await tap('[data-spot="dial"]')
    for (const k of ['0', '9', '0', '5', 'enter']) await tap(`[data-key="${k}"]`)
    await p.waitForSelector('[data-view="inside"]', { timeout: 15000 })
    await tap('[data-spot="door-key"]')
    await closeAll()
    await stand('door', 'right')
    await p.waitForSelector('.nh-stage[data-mode="dialogue"]')
    for (let i = 0; i < 6 && (await p.locator('.nh-talk').count()); i++) (run.touch ? await p.tap('.nh-talk__text') : await p.keyboard.press('Space'), await p.waitForTimeout(400))
    await p.waitForFunction((k) => JSON.parse(localStorage.getItem(k)).progress.scene === 'hallway', KEY, { timeout: 30000 })
    if (run.story) await storyOn()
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
console.log(`night runs done ${results.filter((r, i) => RUNS[i].night && r.done).length}/${RUNS.filter((r) => r.night).length}`)
console.log(`evening runs done ${results.filter((r, i) => RUNS[i].eve && r.done).length}/${RUNS.filter((r) => r.eve).length}`)
console.log(`done ${results.filter((r) => r.done).length}/${results.length}, drawer shown ${results.filter((r) => r.drawerShown).length}/${RUNS.filter((r) => !r.shop && !r.bus && !r.eve && !r.night).length} escape-room runs, shop runs done ${results.filter((r, i) => RUNS[i].shop && r.done).length}/${RUNS.filter((r) => r.shop).length}, bus runs done ${results.filter((r, i) => RUNS[i].bus && r.done).length}/${RUNS.filter((r) => r.bus).length}, E opened something else ${results.reduce((n, r) => n + r.wrongOpen.length, 0)} times, page errors ${results.reduce((n, r) => n + r.errors.length, 0)}`)
await browser.close()
server.close()
process.exit(results.every((r) => r.done) ? 0 : 1)

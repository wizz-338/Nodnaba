// Build with npm run build. Exercise the actual UI with a stepped browser animation clock.
//   npm run build && node scripts/san-gun-hojo-e2e.mjs [outDir] [--url=https://…/Nodnaba/]
import { createRequire } from 'node:module'
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'

const require = createRequire(import.meta.url)
let chromium
try {
  ;({ chromium } = require('playwright'))
} catch {
  ;({ chromium } = require('/opt/node22/lib/node_modules/playwright'))
}

const args = process.argv.slice(2)
const out = path.resolve(args.find((a) => !a.startsWith('--')) ?? 'hojo-e2e')
const urlArg = args.find((a) => a.startsWith('--url='))?.slice(6)
fs.mkdirSync(out, { recursive: true })

const dist = path.resolve('dist')
const types = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.json': 'application/json',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ogg': 'audio/ogg',
  '.mp3': 'audio/mpeg',
  '.jpg': 'image/jpeg',
}
let server, base
if (urlArg) base = urlArg.endsWith('/') ? urlArg : urlArg + '/'
else {
  if (!fs.existsSync(path.join(dist, 'games/san-gun-hojo/index.html'))) {
    console.error('build first: npm run build')
    process.exit(2)
  }
  server = http.createServer((q, r) => {
    const u = decodeURIComponent(q.url.split('?')[0])
    if (!u.startsWith('/Nodnaba/')) {
      r.writeHead(404)
      return r.end()
    }
    let f = path.join(dist, u.slice('/Nodnaba/'.length))
    if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html')
    if (!fs.existsSync(f)) {
      r.writeHead(404)
      return r.end('not found')
    }
    r.writeHead(200, { 'content-type': types[path.extname(f)] ?? 'application/octet-stream' })
    fs.createReadStream(f).pipe(r)
  })
  await new Promise((res) => server.listen(0, res))
  base = `http://localhost:${server.address().port}/Nodnaba/`
}
const GAME = base + 'games/san-gun-hojo/'
import assert from 'node:assert/strict'
const browser = await chromium.launch()
try {
  for (const [width, height, phone] of [
    [390, 844, true],
    [960, 540, false],
    [844, 390, true],
  ]) {
    const page = await browser.newPage({ viewport: { width, height }, hasTouch: phone })
    const errors = []
    page.on('pageerror', (err) => errors.push(err.message))
    page.on('response', (res) => {
      if (res.status() >= 400) errors.push(res.url())
    })
    await page.addInitScript(() => {
      // Step RAF only. Gameplay input is sent by the browser, never by editing game state.
      let queue = [],
        now = 0
      window.requestAnimationFrame = (f) => queue.push(f)
      window.advanceFrames = (n, until) => {
        for (let i = 0; i < n; i++) {
          const callbacks = queue.splice(0)
          now += 66.667
          for (const cb of callbacks) cb(now)
          const d = window.__hojo.dir
          if (until && (d.ready || d.mode !== 'fight' || d.sim?.result === 'open')) break
        }
      }
    })
    await page.goto(GAME)
    await page.waitForFunction(() => window.__hojo, {}, { polling: 100, timeout: 15000 })
    const step = async (n = 1, until = false) =>
      page.evaluate(([n, u]) => window.advanceFrames(n, u), [n, until])
    const state = () =>
      page.evaluate(() => {
        const d = window.__hojo.dir
        return {
          scene: d.scene,
          mode: d.mode,
          phase: d.phase,
          ready: d.ready,
          result: d.sim?.result,
          x: d.party[0].x,
          pose: d.party[0].stride,
          paused: window.__hojo.paused,
        }
      })
    const tap = async (selector) => {
      const r = await page.locator(selector).boundingBox()
      assert(r, selector + ' not visible')
      const x = r.x + r.width / 2,
        y = r.y + r.height / 2
      if (phone) await page.touchscreen.tap(x, y)
      else await page.mouse.click(x, y)
    }
    const shot = (name) => page.screenshot({ path: path.join(out, width + '-' + name + '.png') })
    const cdp = await page.context().newCDPSession(page)
    async function move(n, check = false) {
      const ev = (type, x) =>
        cdp.send('Input.dispatchTouchEvent', { type, touchPoints: x ? [{ x, y: height * 0.84 }] : [] })
      if (phone) {
        await ev('touchStart', 48)
        await ev('touchMove', 125)
      } else await page.keyboard.down('ArrowRight')
      if (check) {
        await step(2)
        const a = await state()
        await step(2)
        const b = await state()
        assert(b.x > a.x && Math.floor(b.pose) !== Math.floor(a.pose), 'walk cycle')
      }
      await step(n)
      if (phone) await ev('touchEnd')
      else await page.keyboard.up('ArrowRight')
    }
    await step()
    await shot('start')
    await tap('#go')
    await step()
    await shot('walk')
    if (width === 390) {
      await page.setViewportSize({ width: 844, height: 390 })
      await step(2)
      assert.equal((await state()).mode, 'walk')
      await page.setViewportSize({ width, height })
      await step(2)
    }
    await move(20, true)
    assert.equal((await state()).mode, 'line')
    await shot('line')
    await tap('#pauseBtn')
    assert((await state()).paused)
    await tap('#resume')
    if (width === 844) {
      await tap('#pauseBtn')
      await tap('#pause .home')
      await tap('#quick')
      await step(28)
      await shot('fight')
      await step(640)
      assert.equal((await state()).mode, 'lost')
      await tap('#again')
      assert.equal((await state()).scene, 3)
      console.log(width, 'quick start, defeat, retry OK')
    } else {
      const seen = new Set()
      let counters = 0
      for (let i = 0; i < 95; i++) {
        const st = await state()
        if (!seen.has(st.scene)) {
          seen.add(st.scene)
          await shot('scene' + st.scene)
        }
        assert.notEqual(st.mode, 'lost')
        if (st.mode === 'end') break
        if (st.mode === 'line') {
          if (phone) await tap('#say')
          else await page.keyboard.press('Enter')
          await step()
        } else if (st.mode === 'walk' || st.result === 'open') await move(78)
        else if (st.mode === 'fight') {
          if (st.ready) {
            if (!counters) await shot('cue')
            if (phone) await tap('#b-parry')
            else await page.keyboard.press('j')
            await step(18)
            counters++
          } else await step(130, true)
        } else await step(26)
      }
      assert.equal((await state()).mode, 'end')
      assert.deepEqual([...seen], [1, 2, 3, 4, 5, 6])
      assert(counters >= 4)
      console.log(width, 'complete S01-S06, counters', counters)
    }
    assert.deepEqual(errors, [])
    await page.close()
  }
} finally {
  await browser.close()
  server?.close()
}

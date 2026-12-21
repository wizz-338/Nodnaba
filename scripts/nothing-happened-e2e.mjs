// NOTHING HAPPENED in a real browser, against the production build served the
// way GitHub Pages does (under /Nodnaba/).
//
//   npm run build && npm run test:nothing:e2e [folder for screenshots]
//
// Needs Playwright, which is not one of the site's packages:
//   npm i --no-save playwright && npx playwright install chromium
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, readFileSync, statSync } from 'node:fs'
import { createServer } from 'node:http'
import { createRequire } from 'node:module'
import { extname, join, normalize } from 'node:path'
import { fileURLToPath } from 'node:url'

let chromium
try {
  ;({ chromium } = createRequire(import.meta.url)('playwright'))
} catch {
  console.error('Playwright is not installed: npm i --no-save playwright && npx playwright install chromium')
  process.exit(2)
}
const dist = fileURLToPath(new URL('../dist/', import.meta.url))
if (!existsSync(join(dist, 'index.html'))) {
  console.error('No build: run npm run build first')
  process.exit(2)
}
const shots = process.argv[2]
if (shots) mkdirSync(shots, { recursive: true })

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.json': 'application/json', '.webmanifest': 'application/json', '.ico': 'image/x-icon' }
const server = createServer((req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://x').pathname)
  let file = path.startsWith('/Nodnaba/') && normalize(join(dist, path.slice('/Nodnaba/'.length)))
  if (file && file.startsWith(dist) && existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html')
  if (!file || !file.startsWith(dist) || !existsSync(file)) return res.writeHead(404).end()
  res.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream' }).end(readFileSync(file))
})
await new Promise((r) => server.listen(0, '127.0.0.1', r))
const SITE = `http://127.0.0.1:${server.address().port}/Nodnaba/`
const GAME = '#/game/nothing-happened'
const KEY = 'nodnaba:nothing-happened:save:v1'
const OTHERS = { 'nodnaba:manorun:best': '4321', 'other-game': '{"keep":"me"}' }

const browser = await chromium.launch()
const problems = []
async function open(size = { width: 1920, height: 1080 }, opts = {}) {
  const ctx = await browser.newContext({ viewport: size, ...opts })
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.fulfill({ status: 200, contentType: 'text/css', body: '' }))
  await ctx.addInitScript(() => {
    // counts live listeners and animation loops, to see what a page leaves behind
    const live = (window.__live = { listeners: 0, frames: new Set() })
    const seen = new Map()
    const wrap = (obj) => {
      const { addEventListener: add, removeEventListener: remove } = EventTarget.prototype
      obj.addEventListener = function (t, f, o) {
        const k = seen.get(f) || seen.set(f, new Set()).get(f)
        if (!k.has(t)) (k.add(t), live.listeners++)
        return add.call(this, t, f, o)
      }
      obj.removeEventListener = function (t, f, o) {
        if (seen.get(f)?.delete(t)) live.listeners--
        return remove.call(this, t, f, o)
      }
    }
    wrap(window)
    wrap(document)
    const raf = window.requestAnimationFrame.bind(window)
    window.requestAnimationFrame = (f) => raf((now) => (live.frames.add(f), f(now)))
  })
  const page = await ctx.newPage()
  // (the home page's WebGL sky makes a browser without a GPU print performance notes)
  page.on('console', (m) => ['error', 'warning'].includes(m.type()) && !m.text().includes('GL Driver Message') && problems.push(`${m.type()}: ${m.text()}`))
  page.on('pageerror', (e) => problems.push(`page error: ${e.message}`))
  page.on('response', (r) => r.status() >= 400 && problems.push(`${r.status()} ${r.url()}`))
  return page
}
const shot = (page, name) => shots && page.screenshot({ path: join(shots, `${name}.png`) })
const stage = (page) => page.locator('.nh-stage')
const mode = (page, m, timeout = 15000) => page.waitForSelector(`.nh-stage[data-mode="${m}"]`, { timeout })
const saved = (page) => page.evaluate((k) => JSON.parse(localStorage.getItem(k)), KEY)
const frame = (page) => page.evaluate(() => document.querySelector('.nh-canvas').toDataURL())
const settled = (page) => page.waitForFunction(() => Number(document.querySelector('.nh-cover').style.opacity) === 0)
async function walk(page, key, until) {
  await page.keyboard.down(key)
  await page.waitForSelector(`.nh-prompt[data-target="${until}"]`, { timeout: 20000 })
  await page.keyboard.up(key)
  await page.waitForTimeout(350)
}

let passed = 0
const failed = []
async function test(name, fn) {
  try {
    await fn()
    passed++
    console.log(`  ok   ${name}`)
  } catch (e) {
    failed.push(name)
    console.log(`  FAIL ${name}\n       ${String(e.stack).split('\n').slice(0, 5).join('\n       ')}`)
  }
}

const page = await open()
await test('the home page opens', async () => {
  await page.goto(SITE)
  await page.evaluate((o) => Object.entries(o).forEach(([k, v]) => localStorage.setItem(k, v)), OTHERS)
  await page.waitForSelector('.boot', { state: 'detached' })
  assert.ok(await page.locator('.header').isVisible())
  await shot(page, '01-home')
})
await test('ARTIST from the menu: all 12 artists', async () => {
  await page.click('.burger')
  await page.click('#menu a[href="#/artist"]')
  await page.waitForSelector('.artist-tile')
  assert.equal(await page.locator('.artist-tile').count(), 12)
  await page.waitForTimeout(1500)
})
await test('Tizzzz: the picture is kept, the card has all its parts; no other artist has it', async () => {
  await page.click('.artist-tile--mano button')
  assert.equal(await page.locator('.nh-card').count(), 0)
  await page.keyboard.press('Escape')
  await page.waitForSelector('.artist-view', { state: 'detached' })
  await page.click('.artist-tile--tizzzz button')
  assert.ok(await page.locator('.artist-view__img[alt^="Tizzzz"]').isVisible())
  const text = await page.locator('.nh-card').innerText()
  for (const t of ['아무 일도 없었다', 'NOTHING HAPPENED', 'DEVELOPMENT', 'DEV 0.0.1', 'PLAY', '몽환적 심리 어드벤처 게임', '돌아보게 한다']) assert.ok(text.includes(t), t)
  await page.waitForFunction(() => document.querySelector('.nh-card__img').naturalWidth > 0)
  await page.waitForTimeout(500)
  await shot(page, '02-tizzzz-card')
})
await test('PLAY opens the title; "continue" is off without a save', async () => {
  await page.click('.nh-card__play')
  await mode(page, 'title')
  assert.ok(page.url().endsWith(GAME))
  await settled(page)
  assert.deepEqual(await page.locator('.nh-menu button').allInnerTexts(), ['새로운 이야기', '이어하기', '설정', '홈페이지로 돌아가기'])
  assert.ok(await page.locator('.nh-menu button', { hasText: '이어하기' }).isDisabled())
  assert.equal(await page.locator('.nh-title footer').innerText(), 'DEV 0.0.1')
  assert.deepEqual(await page.locator('.nh-canvas').evaluate((c) => [c.width, c.height]), [1920, 1080])
  await page.waitForTimeout(2200)
  await shot(page, '03-title')
})
await test('the title moves by itself', async () => {
  const a = await frame(page)
  await page.waitForTimeout(700)
  assert.notEqual(a, await frame(page))
})
await test('volumes: four sliders, saved at once', async () => {
  await page.click('text=설정')
  assert.equal(await page.locator('.nh-volumes input').count(), 4)
  await page.locator('[data-volume="bgm"]').fill('30')
  assert.equal((await saved(page)).settings.audio.bgm, 0.3)
  assert.equal((await saved(page)).progress, null)
  await page.waitForTimeout(600)
  await shot(page, '04-settings')
  await page.keyboard.press('Escape')
  assert.equal(await page.locator('.nh-volumes').count(), 0)
})
await test('new story: the two lines, the light, the alarm', async () => {
  await page.click('text=새로운 이야기')
  await mode(page, 'intro')
  await page.waitForSelector('.nh-intro p:nth-child(2).is-on')
  assert.deepEqual(await page.locator('.nh-intro p').allInnerTexts(), ['2026년 12월 18일.', '별다를 것 없는 금요일이었다.'])
  await page.waitForTimeout(1500)
  await shot(page, '05-intro')
  await mode(page, 'alarm')
  await page.waitForTimeout(300)
  await shot(page, '06-alarm')
  await page.keyboard.press('e')
  await mode(page, 'play')
})
await test('phone: Tab opens it; three threads; an answer to mother; saved', async () => {
  await page.keyboard.press('Tab')
  await page.waitForSelector('.nh-phone')
  assert.deepEqual(await page.locator('.nh-apps button').evaluateAll((b) => b.map((x) => x.dataset.app)), ['messages', 'photos', 'calendar', 'settings'])
  await page.waitForTimeout(500)
  await shot(page, '07-phone')
  await page.click('[data-app="messages"]')
  assert.equal(await page.locator('.nh-threads li').count(), 3)
  await page.click('[data-thread="mom"]')
  assert.deepEqual(await page.locator('.nh-bubble').allInnerTexts(), ['일어낫니', '오늘 춥대', '옷좀 두껍게입어라'])
  assert.deepEqual(await page.locator('.nh-replies button').allInnerTexts(), ['응 일어났어.', '알았어. 엄마도 따뜻하게 입어.', '나중에 답장한다.'])
  await page.waitForTimeout(400)
  await shot(page, '08-messages')
  await page.click('[data-reply="later"]')
  await page.click('.nh-phone header button')
  await page.click('[data-thread="mom"]')
  await page.click('[data-reply="warm-too"]')
  assert.equal(await page.locator('.nh-bubble--me').innerText(), '알았어. 엄마도 따뜻하게 입어.')
  const p = (await saved(page)).progress
  assert.deepEqual(p.choices['mom-morning'], { id: 'warm-too', first: 'later' })
  assert.equal(p.messages.read.mom, true)
  await page.click('.nh-phone header button')
  for (const [id, text] of [['minseok', '야 오늘 시간되냐ㅋㅋ'], ['work', '오늘 오전 회의 예정입니다.']]) {
    await page.click(`[data-thread="${id}"]`)
    assert.equal(await page.locator('.nh-bubble').innerText(), text)
    await page.click('.nh-phone header button')
  }
})
await test('phone: photos, calendar, settings; arrows do not walk; Tab closes it', async () => {
  await page.click('.nh-phone header button')
  await page.click('[data-app="photos"]')
  assert.ok(await page.locator('.nh-photos img').evaluateAll((l) => l.length === 4 && l.every((i) => i.naturalWidth)))
  await page.waitForTimeout(300)
  await shot(page, '09-photos')
  await page.click('.nh-phone header button')
  await page.click('[data-app="calendar"]')
  assert.equal(await page.locator('.is-today').innerText(), '18')
  await page.waitForTimeout(300)
  await shot(page, '10-calendar')
  await page.click('.nh-phone header button')
  await page.click('[data-app="settings"]')
  assert.equal(await page.locator('.nh-phone .nh-volumes input').count(), 4)
  const x = (await saved(page)).progress.player.x
  await page.keyboard.down('d')
  await page.waitForTimeout(500)
  await page.keyboard.up('d')
  await page.keyboard.press('Tab')
  assert.equal(await page.locator('.nh-phone').count(), 0)
  assert.equal((await saved(page)).progress.player.x, x)
})
await test('walking right: window, clock, sketchbook, note, door, each with its line', async () => {
  const lines = { window: ['오늘은 하늘이 맑다.'], clock: ['오전 7시 10분.'], sketchbook: ['언젠가 다시 그림을 그려야겠다.'], fridge: ['밥 꼭 챙겨 먹기!', '어머니가 남겨둔 손글씨 메모.'], door: ['아직 나갈 준비가 되지 않았다.'] }
  for (const [id, texts] of Object.entries(lines)) {
    await walk(page, id === 'clock' ? 'd' : 'ArrowRight', id)
    if (id === 'window') await shot(page, '11-room')
    await page.keyboard.press('e')
    for (const t of texts) {
      assert.equal(await page.locator('.nh-talk .nh-sr').innerText(), t)
      await page.waitForSelector('.nh-talk__next.is-on')
      if (['window', 'fridge', 'door'].includes(id)) {
        await page.waitForTimeout(350)
        await shot(page, `12-${id}-${texts.indexOf(t)}`)
      }
      await page.keyboard.press('Space')
    }
    await mode(page, 'play')
  }
})
await test('Esc: the picture stands still; settings; back to the game', async () => {
  await page.keyboard.press('Escape')
  await page.waitForSelector('.nh-pause')
  await page.waitForTimeout(400)
  await shot(page, '13-pause')
  const a = await frame(page)
  await page.waitForTimeout(600)
  assert.equal(a, await frame(page))
  assert.deepEqual(await page.locator('.nh-pause .nh-menu button').allInnerTexts(), ['계속하기', '설정', '타이틀로 돌아가기', '홈페이지로 돌아가기'])
  await page.click('.nh-pause >> text=설정')
  await page.locator('[data-volume="ambient"]').fill('10')
  await page.keyboard.press('Escape')
  await page.click('text=계속하기')
  assert.equal(await page.locator('.nh-pause').count(), 0)
  await page.waitForTimeout(300)
  assert.notEqual(a, await frame(page))
})
await test('refresh, then "continue": same place, same settings', async () => {
  const x = (await saved(page)).progress.player.x
  await page.reload()
  await mode(page, 'title')
  await settled(page)
  const s = await saved(page)
  assert.deepEqual([s.settings.audio.bgm, s.settings.audio.ambient], [0.3, 0.1])
  await page.click('text=이어하기')
  await mode(page, 'play')
  await page.keyboard.press('Escape').catch(() => {})
  await page.waitForTimeout(700)
  if (!(await page.locator('.nh-pause').count())) await page.keyboard.press('Escape')
  assert.ok(Math.abs((await saved(page)).progress.player.x - x) < 1)
})
await test('back to the title; a new story asks first when there is a save', async () => {
  await page.click('text=타이틀로 돌아가기')
  await mode(page, 'title')
  await settled(page)
  await page.click('text=새로운 이야기')
  await page.waitForSelector('text=처음부터 다시 시작할까요?')
  await page.click('.nh-pane >> text=돌아가기')
  assert.equal((await saved(page)).progress.stage, 'free')
})
await test('back to the site', async () => {
  await page.click('text=홈페이지로 돌아가기')
  await page.waitForSelector('.nh', { state: 'detached' })
  await page.waitForSelector('.header')
})
await test('in and out four times: no listener or animation loop is left', async () => {
  const visit = async () => {
    await page.evaluate((h) => (location.hash = h), GAME)
    await mode(page, 'title')
    await page.waitForTimeout(300)
    await page.evaluate(() => (location.hash = '#/artist'))
    await page.waitForSelector('.nh', { state: 'detached' })
    await page.waitForSelector('.artist-tile')
    await page.waitForTimeout(700)
    return page.evaluate(async () => {
      window.__live.frames.clear()
      await new Promise((r) => setTimeout(r, 300))
      return [window.__live.listeners, window.__live.frames.size]
    })
  }
  const first = await visit()
  await visit()
  await visit()
  assert.deepEqual(await visit(), first)
  assert.equal(await page.evaluate(() => document.documentElement.style.overflow + document.body.style.overflow), '')
})
await test("other games' saves are as they were", async () => {
  assert.deepEqual(await page.evaluate((ks) => Object.fromEntries(ks.map((k) => [k, localStorage.getItem(k)])), Object.keys(OTHERS)), OTHERS)
})
await test('the other games and pages still open', async () => {
  for (const [hash, sel] of [['#/game/mano-run', '.mr-canvas'], ['#/game/mano-colony', 'canvas'], ['#/game/mano-survivor-pc', '[class^="ms"]'], ['#/news', 'main'], ['#/visitor', 'main']]) {
    const p = await open({ width: 1280, height: 800 })
    await p.goto(SITE + hash)
    await p.waitForSelector('.boot', { state: 'detached' })
    await p.waitForSelector(sel, { state: 'attached' })
    assert.equal(await p.locator('.nh').count(), 0)
    await p.context().close()
  }
  const p = await open()
  const res = await p.goto(`${SITE}games/mordy/`)
  assert.equal(res.status(), 200)
  await p.context().close()
})
await test('other screens: 16:9 is kept, and the card fits', async () => {
  for (const [w, h] of [[1280, 720], [1366, 1024], [2560, 1080], [844, 390], [390, 844]]) {
    const p = await open({ width: w, height: h })
    await p.goto(SITE + GAME)
    await mode(p, 'title')
    const b = await stage(p).boundingBox()
    assert.ok(Math.abs(b.width / b.height - 16 / 9) < 0.01 && b.width <= w + 1 && b.height <= h + 1, `${w}x${h}`)
    await p.waitForTimeout(2600)
    await shot(p, `20-title-${w}x${h}`)
    if (w === 390 || w === 1280) {
      await p.evaluate(() => (location.hash = '#/artist'))
      await p.waitForTimeout(1600)
      await p.click('.artist-tile--tizzzz button')
      await p.locator('.nh-card__play').scrollIntoViewIfNeeded()
      assert.ok(await p.locator('.nh-card__play').isVisible())
      assert.ok(await p.evaluate(() => document.querySelector('.artist-view').scrollWidth <= innerWidth))
      const hit = await p.evaluate(() => {
        const c = document.querySelector('.artist-view__box').getBoundingClientRect()
        return [...document.querySelectorAll('.artist-view__step')].some((b) => {
          const r = b.getBoundingClientRect()
          return r.left < c.right && r.right > c.left && r.top < c.bottom && r.bottom > c.top
        })
      })
      assert.equal(hit, false, 'the arrows cover the card')
      await p.waitForTimeout(400)
      await shot(p, `21-card-${w}x${h}`)
    }
    await p.context().close()
  }
})
await test('no error, warning or missing file on the way', async () => assert.deepEqual([...new Set(problems)], []))

await browser.close()
server.close()
console.log(`\n${passed} passed, ${failed.length} failed`)
process.exit(failed.length ? 1 : 0)

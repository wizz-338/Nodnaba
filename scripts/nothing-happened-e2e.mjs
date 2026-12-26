// NOTHING HAPPENED in a real browser, against the production build served the
// way GitHub Pages does (under /Nodnaba/).
//
//   npm run build && npm run test:nothing:e2e [folder for screenshots]
//
// Against the public site instead of the local build (the same tests):
//   NH_SITE=https://wizz-338.github.io/Nodnaba/ npm run test:nothing:e2e [folder]
// With a folder, report.json is written there too: counts, failures, console
// problems, performance numbers and the screenshots taken.
//
// Needs Playwright, which is not one of the site's packages:
//   npm i --no-save playwright && npx playwright install chromium
import assert from 'node:assert/strict'
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { createRequire } from 'node:module'
import { extname, join, normalize } from 'node:path'
import { fileURLToPath } from 'node:url'
import { VERSION } from '../src/nothing-happened/data/gameConfig.js'

let chromium
try {
  ;({ chromium } = createRequire(import.meta.url)('playwright'))
} catch {
  console.error('Playwright is not installed: npm i --no-save playwright && npx playwright install chromium')
  process.exit(2)
}
const REMOTE = process.env.NH_SITE ? process.env.NH_SITE.replace(/\/?$/, '/') : null
const dist = fileURLToPath(new URL('../dist/', import.meta.url))
if (!REMOTE && !existsSync(join(dist, 'index.html'))) {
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
if (!REMOTE) await new Promise((r) => server.listen(0, '127.0.0.1', r))
const SITE = REMOTE || `http://127.0.0.1:${server.address().port}/Nodnaba/`
const perf = {} // filled by the performance test, written to report.json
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
  page.on('pageerror', (e) => problems.push(`page error: ${e.stack.split('\n').slice(0, 4).join(' | ')}`))
  page.on('response', (r) => r.status() >= 400 && problems.push(`${r.status()} ${r.url()}`))
  return page
}
const taken = []
const shot = (page, name) => shots && (taken.push(`${name}.png`), page.screenshot({ path: join(shots, `${name}.png`) }))
const stage = (page) => page.locator('.nh-stage')
const mode = (page, m, timeout = 15000) => page.waitForSelector(`.nh-stage[data-mode="${m}"]`, { timeout })
const saved = (page) => page.evaluate((k) => JSON.parse(localStorage.getItem(k)), KEY)
const frame = (page) => page.evaluate(() => document.querySelector('.nh-canvas').toDataURL())
const settled = (page) => page.waitForFunction(() => Number(document.querySelector('.nh-cover').style.opacity) === 0)
async function walk(page, key, until, timeout = 20000) {
  await page.keyboard.down(key)
  // polled: waitForSelector could miss a prompt shown for a fraction of a second
  const at = () => page.evaluate(() => document.querySelector('.nh-prompt')?.dataset.target || null)
  for (const t0 = Date.now(); (await at()) !== until; await page.waitForTimeout(25)) if (Date.now() - t0 > timeout) throw new Error(`walked past ${until}`)
  await page.keyboard.up(key)
  await page.waitForTimeout(350)
  // a slow machine may let go a moment late: a step or two back
  const back = key === 'd' ? 'a' : key === 'a' ? 'd' : null
  for (let i = 0; back && i < 30 && !(await page.locator(`.nh-prompt[data-target="${until}"]`).count()); i++) {
    await page.keyboard.down(back)
    await page.waitForTimeout(40)
    await page.keyboard.up(back)
    await page.waitForTimeout(120)
  }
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
  for (const t of ['아무 일도 없었다', 'NOTHING HAPPENED', 'DEVELOPMENT', VERSION, 'PLAY', '몽환적 심리 어드벤처 게임', '돌아보게 한다', 'PC · 모바일 플레이 지원']) assert.ok(text.includes(t), t)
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
  assert.equal(await page.locator('.nh-title footer').innerText(), VERSION)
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
  await page.waitForSelector('.nh-caption')
  await page.waitForTimeout(2000)
  await shot(page, '06b-episode')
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
  for (const [id, texts] of [['minseok', ['야 오늘 시간되냐ㅋㅋ', '어제 네가 그 작은 열쇠 책상에 올려놨잖아ㅋㅋ']], ['work', ['오늘 오전 회의 예정입니다.']]]) {
    await page.click(`[data-thread="${id}"]`)
    assert.deepEqual(await page.locator('.nh-bubble').allInnerTexts(), texts)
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
const panel = (page, t) => page.waitForSelector(`.nh-stage[data-panel="${t}"]`)
const say = (page) => page.locator('.nh-close__say').evaluate((e) => e.firstChild.textContent)
const stand = async (page, id, key = 'ArrowRight') => {
  await walk(page, key, id)
  await page.keyboard.press('e')
}
await test('walking right: window, box, clock, desk, sketchbook, note, door', async () => {
  await stand(page, 'window')
  await page.waitForSelector('.nh-talk__next.is-on')
  assert.equal(await page.locator('.nh-talk .nh-sr').innerText(), '오늘은 하늘이 맑다.')
  await shot(page, '11-window')
  await page.keyboard.press('Space')
  for (const [id, line] of [['box', '이사할 때마다 따라온 보관함. 숫자 자물쇠가 달려 있다.'], ['clock', '오전 7시 10분.'], ['desk', '어젯밤에 읽다 만 책이 그대로 있다.'], ['sketchbook', '언젠가 다시 그림을 그려야겠다.'], ['fridge', '어머니가 남겨둔 손글씨 메모.']]) {
    await stand(page, id, id === 'clock' ? 'd' : 'ArrowRight')
    await panel(page, 'inspect')
    assert.equal(await say(page), line)
    await page.waitForTimeout(500)
    await shot(page, `12-${id}`)
    if (id === 'fridge') {
      await page.click('[data-turn="back"]')
      assert.ok((await page.locator('.nh-hand').innerText()).includes('두부'))
      await page.click('.nh-x')
    } else await page.keyboard.press('Escape')
  }
  await stand(page, 'door')
  for (const t of ['아직 나갈 준비가 되지 않았다.', '집 열쇠가 보이지 않는다. 문을 잠그지 않고 나갈 수는 없다.', '어제 어디에 뒀더라...']) {
    assert.equal(await page.locator('.nh-talk .nh-sr').innerText(), t)
    await page.waitForSelector('.nh-talk__next.is-on')
    await page.keyboard.press('Space')
  }
  await mode(page, 'play')
  await page.waitForTimeout(400)
  await shot(page, '13-room-right')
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
await test('EPISODE 01 by mouse: hint, book, key, drawer, photo, notebook, number, letter, door', async () => {
  await page.click('text=이어하기')
  await mode(page, 'play')
  await settled(page)
  // hints: nothing until asked
  await page.click('[data-tool="hint"]')
  assert.equal(await page.locator('.nh-hints li').count(), 0)
  await page.click('[data-do="ask"]')
  await page.click('[data-do="ask"]')
  await page.click('[data-do="ask"]')
  assert.deepEqual(await page.locator('.nh-hints li').allInnerTexts(), ['어제의 대화를 다시 확인해 볼까?', '친구가 책상에 대해 이야기했던 것 같다.', '책상 위의 책을 들어 올려 보자.'])
  await page.waitForTimeout(900)
  await shot(page, '30-hint')
  await page.keyboard.press('h')
  // the desk
  await stand(page, 'desk', 'a')
  await panel(page, 'inspect')
  assert.equal(await page.locator('[data-spot="brass-key"]').count(), 0)
  await page.click('[data-spot="drawer"]')
  assert.equal(await say(page), '잠겨 있다. 작은 열쇠 구멍이 있다.')
  await page.click('[data-spot="book"]')
  await page.waitForTimeout(400)
  await shot(page, '31-key-found')
  await page.click('[data-spot="brass-key"]')
  await page.waitForSelector('[data-toast="item"]')
  assert.equal(await page.locator('[data-spot="brass-key"]').count(), 0)
  // refreshed right after picking it up
  await page.reload()
  await mode(page, 'title')
  await settled(page)
  await page.click('text=이어하기')
  await mode(page, 'play')
  await page.click('[data-tool="inventory"]')
  assert.equal(await page.locator('.nh-bag li').count(), 1)
  await page.click('[data-do="hold"]')
  await page.keyboard.press('i')
  assert.ok((await page.locator('.nh-held').innerText()).includes('작은 황동 열쇠'))
  await page.waitForSelector('.nh-prompt[data-target="desk"]')
  await page.waitForTimeout(400)
  await shot(page, '32-in-hand')
  await page.locator('.nh-prompt').click({ force: true }) // (it sways with the camera)
  await page.waitForSelector('[data-view="drawer"]')
  await page.waitForTimeout(500)
  await shot(page, '33-drawer')
  await page.click('[data-spot="photo"]')
  await page.waitForSelector('[data-inspect="photo"][data-view="front"]')
  await page.waitForTimeout(500)
  await shot(page, '34-photo')
  await page.click('[data-turn="back"]')
  assert.equal((await page.locator('.nh-hand').innerText()).replace(/\n/g, ' '), '9월 5일, 우리 아이의 생일.')
  await page.waitForTimeout(500)
  await shot(page, '35-photo-back')
  await page.keyboard.press('Escape')
  await page.click('[data-spot="note"]')
  await page.waitForTimeout(500)
  await shot(page, '36-note')
  await page.keyboard.press('Escape')
  await page.click('[data-spot="notebook"]')
  await page.waitForSelector('.nh-glow')
  await page.waitForTimeout(1300)
  await shot(page, '37-memory')
  await page.keyboard.press('Escape')
  await page.keyboard.press('Escape')
  await stand(page, 'sketchbook', 'd')
  await page.click('[data-turn="page"]')
  await page.waitForTimeout(500)
  await shot(page, '38-sketch')
  await page.click('[data-turn="last"]')
  assert.equal((await page.locator('.nh-hand').innerText()).replace(/\n/g, ' '), '보관함 번호는 내 생일. 이것까지 잊어버리지는 않겠지.')
  await page.waitForTimeout(500)
  await shot(page, '39-sketch-last')
  await page.keyboard.press('Escape')
  // the bag, and two things that do not go together
  await page.keyboard.press('i')
  await page.click('[data-item="family-photo"]')
  await page.click('[data-do="pick-mix"]')
  await page.click('[data-item="hand-note"]')
  await page.click('[data-do="mix"]')
  assert.equal(await page.locator('.nh-bag__say').innerText(), '서로 맞는 물건은 아닌 것 같다.')
  assert.equal(await page.locator('.nh-bag li').count(), 4)
  await shot(page, '40-bag')
  // the notebook takes its place; a wrong pair, then the right one
  await page.keyboard.press('n')
  await panel(page, 'notebook')
  assert.equal(await page.locator('.nh-bag').count(), 0)
  assert.equal(await page.locator('[data-clue]').count(), 5)
  await page.click('[data-clue="photo-date"]')
  await page.click('[data-clue="friend-message"]')
  await page.click('[data-do="connect"]')
  assert.ok((await page.locator('.nh-board span').innerText()).startsWith('아직은 이어지지 않는다'))
  await page.click('[data-clue="photo-date"]')
  await page.click('[data-clue="box-number"]')
  await page.waitForTimeout(400)
  await shot(page, '41-clues')
  await page.click('[data-do="connect"]')
  assert.equal(await page.locator('.nh-board .is-ok').innerText(), '보관함의 비밀번호는 0905일 가능성이 높다.')
  for (const id of ['memories', 'deductions', 'puzzles']) {
    await page.click(`[data-page="${id}"]`)
    assert.ok((await page.locator('[data-entry]').count()) > 0)
    await page.waitForTimeout(450)
    await shot(page, `42-${id}`)
  }
  await page.keyboard.press('Escape')
  // the box: wrong by keyboard, refreshed, right by mouse
  await stand(page, 'box', 'a')
  await page.click('[data-spot="dial"]')
  await page.keyboard.type('12345')
  await page.keyboard.press('Backspace')
  assert.equal((await page.locator('.nh-lock__dials').innerText()).replace(/\s/g, ''), '123')
  await page.keyboard.type('9')
  await page.keyboard.press('Enter')
  await page.waitForSelector('[data-state="wrong"]')
  await page.waitForTimeout(500)
  await shot(page, '43-lock-wrong')
  await page.reload()
  await mode(page, 'title')
  await settled(page)
  await page.click('text=이어하기')
  await mode(page, 'play')
  assert.deepEqual((await saved(page)).progress.locks.box, { open: false, tries: 1 })
  await page.waitForSelector('.nh-prompt[data-target="box"]')
  await page.keyboard.press('e')
  await page.click('[data-spot="dial"]')
  for (const k of ['7', 'clear', '0', '9', '0', '5']) await page.click(`[data-key="${k}"]`)
  await page.click('[data-key="enter"]')
  await page.waitForSelector('[data-state="open"]')
  await page.waitForTimeout(600)
  await shot(page, '44-lock-open')
  await page.waitForSelector('[data-view="inside"]')
  await page.waitForTimeout(500)
  await shot(page, '45-box')
  await page.click('[data-spot="letter"]')
  await page.waitForSelector('.nh-glow')
  assert.equal((await page.locator('.nh-hand').innerText()).replace(/\n/g, ' '), '네가 어른이 되어서도 지금처럼 사소한 것에 웃을 수 있었으면 좋겠다.')
  await page.waitForTimeout(1300)
  await shot(page, '46-letter')
  await page.keyboard.press('Escape')
  await page.click('[data-spot="drawing"]')
  await page.waitForTimeout(500)
  await shot(page, '47-drawing')
  await page.keyboard.press('Space')
  assert.equal(await say(page), '그때는 그게 이상하지 않았다.')
  await page.keyboard.press('Escape')
  await page.click('[data-spot="door-key"]')
  await page.keyboard.press('Escape')
  assert.deepEqual(Object.keys((await saved(page)).progress.memories).sort(), ['ordinary-days', 'small-laughs'])
})
await test('out of the door, the hallway, home again, the stairs', async () => {
  await stand(page, 'door', 'd')
  assert.equal(await page.locator('.nh-talk .nh-sr').innerText(), '아, 여기 있었구나.')
  await page.waitForSelector('.nh-talk__next.is-on')
  await page.keyboard.press('Space')
  await mode(page, 'cut')
  await page.waitForTimeout(1200)
  await shot(page, '50-door-open')
  await page.waitForSelector('.nh-cover--light')
  await mode(page, 'play')
  await settled(page)
  assert.equal((await saved(page)).progress.scene, 'hallway')
  await page.waitForTimeout(500)
  await shot(page, '51-hallway')
  await page.keyboard.press('e') // home
  await page.waitForFunction((k) => JSON.parse(localStorage.getItem(k)).progress.scene === 'bedroom', KEY)
  await page.waitForTimeout(700)
  await settled(page)
  await page.waitForSelector('.nh-prompt[data-target="door"]')
  await page.keyboard.press('e')
  await page.waitForFunction((k) => JSON.parse(localStorage.getItem(k)).progress.scene === 'hallway', KEY)
  await page.waitForTimeout(1500)
  await settled(page)
  await page.reload()
  await mode(page, 'title')
  await settled(page)
  await page.click('text=이어하기')
  await mode(page, 'play')
  // since DEV 0.0.3 walking to the wall ends nothing: the stairs are taken with E
  await walk(page, 'd', 'stairs')
  await page.keyboard.press('e')
  await mode(page, 'dialogue')
  assert.equal(await page.locator('.nh-talk .nh-sr').innerText(), '오늘도 별다를 것 없는 하루가 시작된다.')
  await page.waitForSelector('.nh-talk__next.is-on')
  await shot(page, '52-stairs')
  await page.keyboard.press('Space')
  await page.waitForFunction((k) => JSON.parse(localStorage.getItem(k)).progress.scene === 'neighborhood', KEY)
})

// ---------------------------------------------------------------- DEV 0.0.3: the street
const talkOn = async (p, until) => {
  for (let i = 0; i < 40 && !(await until()); i++) {
    if (await p.locator('.nh-talk').count()) await p.keyboard.press('Space')
    await p.waitForTimeout(450)
  }
  assert.ok(await until())
}
await test('the street, the first time: down into the sky, a line, back to the door', async () => {
  await mode(page, 'cut')
  assert.equal(await page.locator('.nh-skip').count(), 1)
  await mode(page, 'dialogue', 20000)
  assert.equal(await page.locator('.nh-talk .nh-sr').innerText(), '오늘은 하늘이 맑네.')
  await page.waitForTimeout(900)
  await shot(page, '60-sky-and-clouds')
  await page.keyboard.press('Space')
  await page.keyboard.press('Space')
  await mode(page, 'play', 10000)
  assert.equal(await page.locator('.nh-caption h2').innerText(), '잠깐이면 되는데')
  assert.equal(await page.locator('.nh-touch').count(), 0) // no touch buttons with a mouse
  await page.waitForTimeout(5500)
  await shot(page, '61-building-front')
})
await test('grandma: talk, choose, a wrong photo, the right one, the memory, the notebook', async () => {
  await walk(page, 'd', 'npc:grandma', 30000)
  assert.equal(await page.locator('.nh-prompt--npc small').innerText(), '할머니')
  await shot(page, '62-store-front')
  // people walk by: if someone else stepped in first, say good morning and try again
  for (let i = 0; i < 4; i++) {
    if (!(await page.locator('.nh-prompt[data-target="npc:grandma"]').count())) await walk(page, 'd', 'npc:grandma', 30000)
    await page.keyboard.press('e')
    await mode(page, 'dialogue')
    await page.waitForTimeout(900)
    if ((await page.locator('.nh-talk__who').innerText()) === '할머니') break
    await talkOn(page, async () => (await page.locator('.nh-stage[data-mode="play"]').count()) > 0)
  }
  assert.equal(await page.locator('.nh-talk__who').innerText(), '할머니')
  await shot(page, '63-grandma-talk')
  await talkOn(page, () => page.locator('[data-choice="help"]').count())
  await page.waitForTimeout(600)
  await page.click('[data-choice="help"]')
  await talkOn(page, () => page.locator('.nh-album').count())
  assert.equal(await page.locator('.nh-album__grid button').count(), 9)
  await page.click('[data-photo="red-umbrella"]')
  assert.match(await page.locator('.nh-album__big figcaption').innerText(), /빨간 우산/)
  await page.click('[data-pick]')
  assert.match(await page.locator('.nh-album__say').innerText(), /아니, 그 사진 말고/)
  await page.click('text=다른 사진 보기')
  await page.click('[data-photo="yellow-umbrella"]')
  await page.waitForTimeout(400)
  await shot(page, '64-photo-puzzle')
  await page.click('[data-pick]')
  await mode(page, 'dialogue')
  await talkOn(page, async () => (await page.locator('.nh-stage[data-mode="play"]').count()) > 0)
  await page.waitForSelector('.nh-glow')
  const s = await saved(page)
  assert.deepEqual([s.progress.events.event_grandmother_photo_2026.state, !!s.progress.memories.memory_yellow_umbrella], ['completed', true])
  await page.waitForTimeout(4800)
  await page.keyboard.press('n')
  await panel(page, 'notebook')
  await page.click('text=수집한 기억')
  await page.waitForTimeout(500)
  await shot(page, '65-notebook')
  await page.keyboard.press('Escape')
})
// DEV 0.0.5: the makers' note at the end of the street is gone; the way goes on to the bus stop
await test('the playground, the sky looked at, the end of the street: a line, the way on to the bus stop, never a forced end', async () => {
  await walk(page, 'd', 'sky')
  await page.keyboard.press('e')
  await mode(page, 'gaze')
  await page.waitForTimeout(3500)
  assert.equal(await page.locator('.nh-talk').count(), 0) // no line is forced on the sky
  await page.keyboard.press('e')
  await mode(page, 'play')
  await page.waitForTimeout(2200)
  await walk(page, 'd', 'swing')
  await shot(page, '66-playground')
  await page.keyboard.down('d')
  await mode(page, 'dialogue', 20000)
  await page.keyboard.up('d')
  assert.equal(await page.locator('.nh-talk .nh-sr').innerText(), '이제 슬슬 가야겠다.')
  await page.waitForSelector('.nh-talk__next.is-on')
  await page.keyboard.press('Space')
  await mode(page, 'play')
  assert.equal(await page.locator('.nh-stage[data-panel="notice"]').count(), 0)
  // to the end of the street (someone else may be in reach there too: Q)
  await page.keyboard.down('d')
  await page.waitForTimeout(2500)
  await page.keyboard.up('d')
  await page.waitForTimeout(400)
  for (let i = 0; i < 4 && (await page.locator('.nh-prompt').getAttribute('data-target')) !== 'to-bus-stop'; i++) (await page.keyboard.press('q'), await page.waitForTimeout(150))
  assert.equal(await page.locator('.nh-prompt').getAttribute('data-target'), 'to-bus-stop')
  await shot(page, '67-way-to-bus-stop')
  assert.equal((await saved(page)).progress.scene, 'neighborhood') // not taken there by itself
})
await test('back along the street and into the building; then to the title', async () => {
  await walk(page, 'a', 'building', 45000)
  await shot(page, '68-street-overview')
  await page.keyboard.press('e')
  await page.waitForFunction((k) => JSON.parse(localStorage.getItem(k)).progress.scene === 'hallway', KEY)
  await page.waitForTimeout(1500)
  await settled(page)
  await page.keyboard.press('Escape')
  await page.click('text=타이틀로 돌아가기')
  await mode(page, 'title')
  await settled(page)
})
await test('a phone held sideways: touch to walk, nothing sticks, the photos by finger', async () => {
  const p = await open({ width: 844, height: 390 }, { isMobile: true, hasTouch: true, deviceScaleFactor: 2 })
  await p.goto(SITE)
  const prog = { scene: 'neighborhood', era: '2026', player: { x: 980, facing: 1 }, stage: 'free', flags: { 'street:intro': true, 'street:been': true, 'episode1:title': true, openedPhone: true }, time: { minutes: 430, light: 20 }, puzzles: { 'going-out': 'x' } }
  await p.evaluate(([k, v]) => localStorage.setItem(k, JSON.stringify({ version: 3, progress: v })), [KEY, prog])
  await p.goto(`${SITE}?m${GAME}`)
  await mode(p, 'title')
  await settled(p)
  await p.tap('text=이어하기')
  await mode(p, 'play')
  await settled(p)
  assert.ok(await p.locator('.nh-touch').isVisible())
  assert.equal(await p.locator('.nh-tools').count() && (await p.locator('.nh-tools').isVisible()), false)
  const x = async () => (await p.evaluate(() => new Promise((r) => setTimeout(r, 5400)).then(() => 0)), (await saved(p)).progress.player.x)
  const right = p.locator('[data-touch="right"]')
  await right.dispatchEvent('pointerdown', { pointerId: 7, pointerType: 'touch', isPrimary: true })
  await p.waitForTimeout(1200)
  await right.dispatchEvent('pointerup', { pointerId: 7, pointerType: 'touch', isPrimary: true })
  const a = await x()
  assert.ok(a > 1040, String(a))
  assert.equal(await x(), a) // let go: it stopped
  // held while the phone is turned: the walk stops, a note suggests sideways
  await right.dispatchEvent('pointerdown', { pointerId: 8, pointerType: 'touch', isPrimary: true })
  await p.waitForTimeout(300)
  await p.setViewportSize({ width: 390, height: 844 })
  await p.evaluate(() => dispatchEvent(new Event('orientationchange')))
  const b = await x()
  await p.waitForTimeout(600)
  assert.equal(await x(), b)
  assert.ok(await p.locator('.nh-turn').isVisible())
  await shot(p, '71-mobile-portrait')
  await p.tap('.nh-turn button')
  await right.dispatchEvent('pointercancel', { pointerId: 8, pointerType: 'touch', isPrimary: true })
  await p.setViewportSize({ width: 844, height: 390 })
  // grandma, the album, by finger
  const left = p.locator('[data-touch="left"]')
  for (let i = 0; i < 40 && !(await p.locator('.nh-prompt[data-target="npc:grandma"]').count()); i++) {
    const to = (await saved(p)).progress.player.x > 1150 ? left : right
    await to.dispatchEvent('pointerdown', { pointerId: 9, pointerType: 'touch' })
    await p.waitForTimeout(120)
    await to.dispatchEvent('pointerup', { pointerId: 9, pointerType: 'touch' })
    await p.waitForTimeout(150)
  }
  // someone walking by can come into reach at the same moment (the nearest wins): Q to her
  for (let i = 0; i < 4 && !(await p.locator('.nh-prompt[data-target="npc:grandma"]').count()); i++) (await p.tap('[data-touch="next"]'), await p.waitForTimeout(150))
  await p.tap('[data-touch="interact"]')
  await mode(p, 'dialogue')
  await p.waitForTimeout(800)
  await shot(p, '70-mobile-talk')
  for (let i = 0; i < 20 && !(await p.locator('[data-choice="help"]').count()); i++) (await p.tap('.nh-talk__text'), await p.waitForTimeout(400))
  await p.waitForTimeout(600)
  await p.tap('[data-choice="help"]')
  for (let i = 0; i < 30 && !(await p.locator('.nh-album').count()); i++) (await p.tap('.nh-talk__text'), await p.waitForTimeout(400))
  await p.tap('[data-photo="yellow-umbrella"]')
  await p.waitForTimeout(400)
  await shot(p, '72-mobile-album')
  await p.tap('[data-pick]')
  await mode(p, 'dialogue')
  assert.equal((await saved(p)).progress.events.event_grandmother_photo_2026.state, 'completed')
  await p.context().close()
})
// ---------------------------------------------------------------- DEV 0.0.4: the corner shop
const SHOP_FLAGS = { 'street:intro': true, 'street:been': true, 'episode1:title': true, openedPhone: true }
const shopProgress = (extra = {}) => ({ scene: 'neighborhood', era: '2026', player: { x: 1224, facing: -1 }, stage: 'free', flags: SHOP_FLAGS, time: { minutes: 430, light: 20 }, puzzles: { 'going-out': 'x' }, items: { 'door-key': { at: '', when: '', used: true } }, ...extra })
// E on a thing; Q first if someone else is in reach of the same spot
async function useAt(p, id) {
  await p.waitForSelector('.nh-prompt', { timeout: 15000 })
  for (let i = 0; i < 5 && (await p.locator('.nh-prompt').getAttribute('data-target')) !== id; i++) (await p.keyboard.press('q'), await p.waitForTimeout(120))
  assert.equal(await p.locator('.nh-prompt').getAttribute('data-target'), id)
  await p.keyboard.press('e')
}
const talkTill = async (p, sel) => {
  for (let i = 0; i < 50 && !(await p.locator(sel).count()); i++) {
    if (await p.locator('.nh-talk').count()) await p.keyboard.press('Space')
    await p.waitForTimeout(300)
  }
  assert.ok(await p.locator(sel).count(), sel)
  await p.waitForTimeout(500) // choices take a moment before they answer
}
const talkDone = async (p) => {
  for (let i = 0; i < 60 && (await p.locator('.nh-talk').count()); i++) {
    if (await p.locator('[data-choice]').count()) break
    await p.keyboard.press('Space')
    await p.waitForTimeout(300)
  }
}
const spot = (p, id) => p.click(`.nh-spot[data-spot="${id}"]`)
// small steps until a thing is in reach (a busy machine can let a held key run past a narrow spot)
async function stepTo(p, key, id, steps = 140) {
  for (let i = 0; i < steps; i++) {
    if ((await p.locator(`.nh-prompt[data-target="${id}"]`).count()) || (await p.locator('.nh-prompt[data-target] em').count() && await reachable(p, id))) return
    await p.keyboard.down(key)
    await p.waitForTimeout(100)
    await p.keyboard.up(key)
    await p.waitForTimeout(90)
  }
  assert.fail(`never reached ${id}`)
}
// another one in reach of the same spot: Q until it is this one
async function reachable(p, id) {
  for (let i = 0; i < 4; i++) {
    if ((await p.locator('.nh-prompt').getAttribute('data-target')) === id) return true
    await p.keyboard.press('q')
    await p.waitForTimeout(100)
  }
  return false
}
const radioState = async (p) => (await saved(p)).progress.objects.radio || {}
await test('the shop: in from the street, his hello, the radio repaired by keyboard and mouse, the ledger, out again', async () => {
  const p = await open({ width: 1920, height: 1080 })
  try {
  await p.goto(SITE)
  await p.evaluate(([k, v]) => localStorage.setItem(k, JSON.stringify({ version: 3, progress: v })), [KEY, shopProgress()])
  await p.goto(`${SITE}${GAME}`)
  await mode(p, 'title')
  await settled(p)
  await p.click('text=이어하기')
  await mode(p, 'play')
  await settled(p)
  await useAt(p, 'store-door')
  await p.waitForFunction((k) => JSON.parse(localStorage.getItem(k)).progress.scene === 'convenience_store', KEY)
  await p.waitForSelector('.nh-caption', { timeout: 8000 })
  assert.equal(await p.locator('.nh-caption h2').innerText(), '고장 난 라디오')
  await settled(p)
  await shot(p, 'S01-store-overview')
  await mode(p, 'dialogue', 8000)
  await p.waitForTimeout(900)
  await shot(p, 'S03-owner-talk')
  await talkTill(p, '[data-choice="fix"]')
  assert.equal(await p.locator('[data-choice]').count(), 3)
  await p.click('[data-choice="fix"]')
  await talkDone(p)
  await mode(p, 'play')
  // the batteries, by his leave
  await stepTo(p, 'd', 'battery-rack')
  await useAt(p, 'battery-rack')
  await panel(p, 'inspect')
  await spot(p, 'aa-1')
  await spot(p, 'aa-2')
  await p.keyboard.press('Escape')
  await stepTo(p, 'd', 'radio')
  await shot(p, 'S02-counter')
  await useAt(p, 'radio')
  await panel(p, 'inspect')
  await spot(p, 'power')
  assert.match(await say(p), /아무 반응이 없다/)
  await p.waitForTimeout(400)
  await shot(p, 'S04-radio-front')
  await p.click('[data-turn="back"]')
  await spot(p, 'memo')
  await p.waitForTimeout(400)
  await shot(p, 'S05-radio-back')
  await p.keyboard.press('Escape')
  await stepTo(p, 'd', 'toolbox')
  await useAt(p, 'toolbox')
  await panel(p, 'inspect')
  await spot(p, 'screwdriver')
  await spot(p, 'cotton-swab')
  await p.keyboard.press('Escape')
  await stepTo(p, 'd', 'coffee-corner')
  await useAt(p, 'coffee-corner')
  await panel(p, 'inspect')
  await spot(p, 'cloth')
  await p.keyboard.press('Escape')
  // the bag: two recipes, one of them the wrong way first
  await p.keyboard.press('i')
  await panel(p, 'inventory')
  await p.click('[data-item="screwdriver"]')
  await p.click('[data-do="pick-mix"]')
  await p.click('[data-item="dry-cloth"]')
  await p.click('[data-do="mix"]')
  assert.match(await p.locator('.nh-bag__say').innerText(), /맞는 물건은 아닌/)
  await p.click('[data-item="cotton-swab"]')
  await p.click('[data-do="pick-mix"]')
  await p.click('[data-item="dry-cloth"]')
  await shot(p, 'S07-combining')
  await p.click('[data-do="mix"]')
  assert.match(await p.locator('.nh-bag__say').innerText(), /면봉 끝에 천을/)
  await p.click('[data-item="aa-battery-1"]')
  await p.click('[data-do="pick-mix"]')
  await p.click('[data-item="aa-battery-2"]')
  await p.click('[data-do="mix"]')
  const items = Object.keys((await saved(p)).progress.items)
  for (const i of ['cleaning-kit', 'battery-set', 'screwdriver']) assert.ok(items.includes(i), i)
  await p.keyboard.press('i')
  // the back, the bay: old ones out, wiped, new ones in, one turned round
  await stepTo(p, 'a', 'radio')
  await useAt(p, 'radio')
  await panel(p, 'inspect')
  await p.click('[data-turn="back"]')
  await spot(p, 'cover')
  await spot(p, 'bay')
  await panel(p, 'radio')
  await p.click('[data-do="removeOld"]')
  await p.click('[data-do="clean"]')
  await p.click('[data-slot="slot1"] [data-do="insert"]')
  await p.click('[data-slot="slot2"] [data-do="insert"]')
  await p.click('[data-do="closeCover"]')
  await p.click('[data-mode="front"]')
  await p.click('[data-do="power"]')
  assert.match(await p.locator('.nh-radio__say').innerText(), /방향/)
  assert.equal((await radioState(p)).power, false)
  await p.click('[data-mode="bay"]')
  await p.click('[data-do="openCover"]')
  await p.click('[data-slot="slot2"] [data-do="flip"]')
  assert.equal(await p.locator('[data-slot="slot2"]').getAttribute('data-dir'), 'L')
  await shot(p, 'S06-battery')
  await p.click('[data-do="closeCover"]')
  await p.click('[data-mode="antenna"]')
  await p.click('[data-do="antenna"]')
  await p.click('[data-mode="front"]')
  await p.keyboard.press('p')
  await p.waitForSelector('.nh-radio[data-playing="yes"]')
  // by keys: Shift+← a whole MHz, ← a tenth
  await p.keyboard.press('Shift+ArrowLeft')
  await p.keyboard.press('Shift+ArrowLeft')
  await p.waitForTimeout(300)
  assert.equal(await p.locator('.nh-radio__freq b').innerText(), '99.2')
  await shot(p, 'S08-tuning')
  for (let k = 0; k < 5; k++) await p.keyboard.press('ArrowLeft')
  assert.equal(await p.locator('.nh-radio__freq b').innerText(), '98.7')
  assert.match(await p.locator('.nh-radio__freq small').innerText(), /아침의 음악/)
  await mode(p, 'dialogue', 8000)
  assert.equal(await p.locator('.nh-radio').count(), 0)
  await p.waitForTimeout(1200)
  await shot(p, 'S11-repair-complete')
  await talkTill(p, '[data-choice="listen"]')
  await p.click('[data-choice="listen"]')
  await talkDone(p)
  await mode(p, 'play', 15000)
  let prog = (await saved(p)).progress
  assert.equal(prog.events.event_radio_repair_2026.state, 'repaired')
  for (const m of ['memory_unknown_song', 'memory_short_morning']) assert.ok(prog.memories[m], m)
  await p.keyboard.press('n')
  await panel(p, 'notebook')
  await p.waitForTimeout(500)
  for (const tab of await p.locator('[data-page]').all()) if ((await tab.innerText()).includes('기억')) await tab.click()
  await p.waitForTimeout(400)
  await shot(p, 'S10-notebook')
  assert.ok((await p.locator('.nh-panel').innerText()).includes('이름 모를 노래'))
  await p.keyboard.press('n')
  // the ledger
  await stepTo(p, 'a', 'npc:owner')
  await useAt(p, 'npc:owner')
  await talkTill(p, '[data-choice="ledger"]')
  await p.click('[data-choice="ledger"]')
  await talkDone(p)
  await mode(p, 'play')
  await stepTo(p, 'd', 'ledger')
  await useAt(p, 'ledger')
  await panel(p, 'inspect')
  await p.click('[data-turn="receipts"]')
  await p.click('[data-turn="page"]')
  await spot(p, 'fix')
  await panel(p, 'lock')
  for (const k of '5500') await p.keyboard.press(`Digit${k}`)
  await p.keyboard.press('Enter')
  await p.waitForSelector('.nh-lock[data-state="wrong"]')
  for (const k of '6000') await p.keyboard.press(`Digit${k}`)
  await shot(p, 'S09-ledger')
  await p.keyboard.press('Enter')
  await mode(p, 'dialogue', 8000)
  await talkDone(p)
  await mode(p, 'play', 10000)
  prog = (await saved(p)).progress
  assert.equal(prog.events.event_store_ledger_2026.state, 'completed')
  assert.ok(prog.memories.memory_handwritten_ledger)
  // out: his goodbye, the street
  await stepTo(p, 'a', 'store-door')
  await useAt(p, 'store-door')
  await mode(p, 'dialogue')
  assert.equal(await p.locator('.nh-talk .nh-sr').innerText(), '고마워. 조심해서 가.')
  await talkDone(p)
  await p.waitForFunction((k) => JSON.parse(localStorage.getItem(k)).progress.scene === 'neighborhood', KEY, { timeout: 10000 })
  await settled(p)
  await p.keyboard.press('Escape')
  await p.click('text=홈페이지로 돌아가기')
  await p.waitForSelector('.header')
  } finally {
    // a failed step must not leave a game running under the tests after it
    await p.context().close()
  }
})
await test('the shop on a phone held sideways: the radio dial, the battery bay and the ledger by finger, nothing cut off', async () => {
  const p = await open({ width: 844, height: 390 }, { isMobile: true, hasTouch: true, deviceScaleFactor: 2 })
  try {
  await p.goto(SITE)
  const prog = shopProgress({
    scene: 'convenience_store', player: { x: 690, facing: 1 },
    flags: { ...SHOP_FLAGS, 'store:been': true, 'store:greeted': true, 'store:permission': true },
    items: { 'door-key': { at: '', when: '', used: true }, 'battery-set': { at: 'x', when: 'x', used: false }, 'cleaning-kit': { at: 'x', when: 'x', used: false }, screwdriver: { at: 'x', when: 'x', used: false } },
    events: { event_store_ledger_2026: { state: 'asked', history: [], choice: null, solved: false, declined: false, era: '2026', place: 'convenience_store', npc: 'owner', tries: 0 } },
  })
  await p.evaluate(([k, v]) => localStorage.setItem(k, JSON.stringify({ version: 3, progress: v })), [KEY, prog])
  await p.goto(`${SITE}${GAME}`)
  await mode(p, 'title')
  await settled(p)
  await p.tap('text=이어하기')
  await mode(p, 'play')
  await settled(p)
  await p.waitForSelector('.nh-prompt[data-target="radio"]')
  await p.tap('[data-touch="interact"]')
  await panel(p, 'inspect')
  await p.tap('[data-turn="back"]')
  await p.tap('.nh-spot[data-spot="cover"]')
  await p.tap('.nh-spot[data-spot="bay"]')
  await panel(p, 'radio')
  const fits = async () => {
    const vw = 844
    const vh = 390
    for (const b of await p.locator('.nh-radio button, .nh-radio input').all()) {
      const r = await b.boundingBox()
      if (!r) continue
      assert.ok(r.x >= 0 && r.y >= 0 && r.x + r.width <= vw + 1 && r.y + r.height <= vh + 1, `cut off: ${await b.innerText()} ${JSON.stringify(r)}`)
      assert.ok(r.height >= 40 || (await b.getAttribute('type')) === 'range', `too small: ${await b.innerText()} ${r.height}`)
    }
  }
  for (const sel of ['[data-do="removeOld"]', '[data-do="clean"]', '[data-slot="slot1"] [data-do="insert"]', '[data-slot="slot2"] [data-do="insert"]', '[data-slot="slot2"] [data-do="flip"]']) {
    await fits()
    await p.tap(sel)
    await p.waitForTimeout(150)
  }
  await p.tap('[data-do="closeCover"]')
  await p.tap('[data-mode="antenna"]')
  await fits()
  await p.tap('[data-do="antenna"]')
  await p.tap('[data-mode="front"]')
  await fits()
  await p.tap('[data-do="power"]')
  await p.waitForSelector('.nh-radio[data-playing="yes"]')
  await p.tap('[data-tune="-10"]')
  await p.tap('[data-tune="-10"]')
  await p.waitForTimeout(300)
  await shot(p, 'S12-mobile')
  for (let k = 0; k < 5; k++) (await p.tap('[data-tune="-1"]'), await p.waitForTimeout(60))
  await mode(p, 'dialogue', 8000)
  assert.equal((await radioState(p)).freq, 987)
  for (let i = 0; i < 40 && !(await p.locator('[data-choice]').count()); i++) (await p.tap('.nh-talk__text'), await p.waitForTimeout(350))
  await p.waitForTimeout(600)
  await p.tap('[data-choice="useful"]')
  for (let i = 0; i < 20 && (await p.locator('.nh-talk').count()); i++) (await p.tap('.nh-talk__text'), await p.waitForTimeout(350))
  await mode(p, 'play', 10000)
  // the ledger by finger
  for (let i = 0; i < 40 && !(await p.locator('.nh-prompt[data-target="ledger"]').count()); i++) {
    const to = p.locator('[data-touch="right"]')
    await to.dispatchEvent('pointerdown', { pointerId: 5, pointerType: 'touch' })
    await p.waitForTimeout(90)
    await to.dispatchEvent('pointerup', { pointerId: 5, pointerType: 'touch' })
    await p.waitForTimeout(120)
  }
  await p.tap('[data-touch="interact"]')
  await panel(p, 'inspect')
  await p.tap('.nh-spot[data-spot="fix"]')
  await panel(p, 'lock')
  for (const k of '6000') (await p.tap(`.nh-lock__keys [data-key="${k}"]`), await p.waitForTimeout(80))
  await p.tap('.nh-lock [data-key="enter"]')
  await mode(p, 'dialogue', 8000)
  assert.equal((await saved(p)).progress.events.event_store_ledger_2026.state, 'completed')
  } finally {
    // a failed step must not leave a game running under the tests after it
    await p.context().close()
  }
})
// ---------------------------------------------------------------- DEV 0.0.5: the bus stop, the 23, the company
const BUS_FLAGS = { ...SHOP_FLAGS, 'street:bus': true }
const busProgress = (extra = {}) => shopProgress({ player: { x: 2320, facing: 1 }, flags: BUS_FLAGS, ...extra })
const pick = async (p, id) => (await p.waitForTimeout(500), await p.click(`[data-choice="${id}"]`))
const stopState = async (p) => (await saved(p)).progress.objects?.['bus-stop'] || {}
// "wait a little longer" at the pole until this bus stands there, doors open
async function waitForBus(p, route) {
  for (let i = 0; i < 8; i++) {
    for (let k = 0; k < 60; k++) {
      const s = await stopState(p)
      if (s.bus?.state === 'STOPPED' && (await p.locator('.nh-prompt[data-target="bus-door"]').count()) + 1) break
      await p.waitForTimeout(250)
    }
    await p.waitForTimeout(5600) // the autosave (5 s) catches up with where the bus is
    const s = await stopState(p)
    if (s.bus?.state === 'STOPPED' && s.bus.route === String(route)) return
    await stepTo(p, 'd', 'stop-sign')
    await useAt(p, 'stop-sign')
    await talkTill(p, '[data-choice="wait"]')
    await p.click('[data-choice="wait"]')
    await talkDone(p)
    await p.waitForTimeout(1500)
  }
  assert.fail(`no ${route}`)
}
await test('the people who wait: the stop, the phone, the route map, the wallet, the bench, the sky, the 23, the ride, the company', async () => {
  const p = await open({ width: 1920, height: 1080 })
  try {
    await p.goto(SITE)
    await p.evaluate(([k, v]) => localStorage.setItem(k, JSON.stringify({ version: 3, progress: v })), [KEY, busProgress()])
    await p.goto(`${SITE}${GAME}`)
    await mode(p, 'title')
    await settled(p)
    await p.click('text=이어하기')
    await mode(p, 'play')
    await settled(p)
    await useAt(p, 'to-bus-stop')
    await p.waitForSelector('.nh-caption', { timeout: 8000 })
    assert.equal(await p.locator('.nh-caption h2').innerText(), '기다리는 사람들')
    await mode(p, 'dialogue', 8000)
    await talkDone(p)
    await mode(p, 'play')
    await p.waitForTimeout(1500)
    await shot(p, 'B01-bus-stop')
    // the address, on the phone
    await p.keyboard.press('Tab')
    await p.click('[data-app="messages"]')
    await p.click('[data-thread="office"]')
    assert.ok((await p.locator('.nh-thread').innerText()).includes('한빛산업단지 3로 12'))
    await p.keyboard.press('Tab')
    await stepTo(p, 'd', 'route-map')
    await shot(p, 'B02-stop-people')
    await useAt(p, 'route-map')
    await panel(p, 'inspect')
    const map = await p.locator('.nh-panel').innerText()
    for (const w of ['17번', '23번', '41번', '한빛산업단지']) assert.ok(map.includes(w), w)
    await p.waitForTimeout(400)
    await shot(p, 'B03-route-map')
    await p.keyboard.press('Escape')
    // the wallet under the bench
    await stepTo(p, 'd', 'wallet-spot')
    await useAt(p, 'wallet-spot')
    await talkTill(p, '[data-choice="pick"]')
    await p.click('[data-choice="pick"]')
    await talkDone(p)
    await mode(p, 'play')
    await p.keyboard.press('i')
    await panel(p, 'inventory')
    if ((await p.locator('[data-item="wallet"]').getAttribute('aria-pressed')) !== 'true') await p.click('[data-item="wallet"]')
    await p.click('[data-do="look"]')
    await panel(p, 'inspect')
    await spot(p, 'scratch')
    await spot(p, 'inside')
    await spot(p, 'cat')
    await p.waitForTimeout(400)
    await shot(p, 'B04-wallet')
    for (let i = 0; i < 4 && (await p.locator('.nh-stage[data-panel]').count()) && (await p.locator('.nh-stage').getAttribute('data-panel')); i++) await p.keyboard.press('Escape')
    // whose: he says what it is like, then it goes back
    await stepTo(p, 'a', 'npc:commuter-man')
    await useAt(p, 'npc:commuter-man')
    await talkTill(p, '[data-choice="describe"]')
    await p.click('[data-choice="describe"]')
    await talkDone(p)
    await mode(p, 'play')
    await useAt(p, 'npc:commuter-man')
    await talkTill(p, '[data-choice="return"]')
    await p.click('[data-choice="return"]')
    for (let i = 0; i < 6; i++) (await p.keyboard.press('Space'), await p.waitForTimeout(300))
    await shot(p, 'B05-wallet-owner')
    await talkDone(p)
    await mode(p, 'play', 15000)
    assert.equal((await saved(p)).progress.events.event_lost_wallet_2026.state, 'returned')
    // the bench by the old man
    await stepTo(p, 'd', 'stop-bench')
    await useAt(p, 'stop-bench')
    await talkTill(p, '[data-choice="sit"]')
    await p.click('[data-choice="sit"]')
    for (let i = 0; i < 3; i++) (await p.keyboard.press('Space'), await p.waitForTimeout(300))
    await shot(p, 'B06-bench')
    await talkTill(p, '[data-choice="up"]')
    await p.click('[data-choice="up"]')
    await talkDone(p)
    await mode(p, 'play')
    // the sky
    await stepTo(p, 'd', 'stop-sky')
    await useAt(p, 'stop-sky')
    await mode(p, 'gaze')
    await p.waitForSelector('.nh-gaze-line', { timeout: 8000 })
    assert.equal(await p.locator('.nh-gaze-line').innerText(), '구름이 참 크네.')
    await p.waitForTimeout(800)
    await shot(p, 'B07-winter-sky')
    await p.keyboard.press('e')
    await mode(p, 'play')
    // the buses: wait for the 23, see it come in
    await stepTo(p, 'a', 'stop-sign')
    await useAt(p, 'stop-sign')
    await talkTill(p, '[data-choice="wait"]')
    await p.click('[data-choice="wait"]')
    await talkDone(p)
    let caught = false
    for (let i = 0; i < 80 && !caught; i++) {
      await p.waitForTimeout(100)
      // the canvas shows it: a frame while it slows into the stop
      if (i === 30) (await shot(p, 'B08-bus-arriving'), (caught = true))
    }
    await waitForBus(p, 23)
    await stepTo(p, 'a', 'bus-door')
    await useAt(p, 'bus-door')
    await talkTill(p, '[data-choice="board"]')
    await p.click('[data-choice="board"]')
    await p.waitForTimeout(400)
    await shot(p, 'B09-boarding')
    await p.waitForFunction((k) => JSON.parse(localStorage.getItem(k)).progress.scene === 'city_bus', KEY, { timeout: 15000 })
    await settled(p)
    await mode(p, 'dialogue', 8000)
    await talkDone(p)
    await mode(p, 'play')
    await p.waitForTimeout(800)
    await shot(p, 'B10-bus-inside')
    await stepTo(p, 'a', 'bus-window')
    await useAt(p, 'bus-window')
    await mode(p, 'gaze')
    await p.waitForTimeout(3600)
    await shot(p, 'B11-window')
    await p.keyboard.press('e')
    await mode(p, 'play')
    await stepTo(p, 'a', 'bus-seat')
    await useAt(p, 'bus-seat')
    await talkTill(p, '[data-choice="sit"]')
    await p.click('[data-choice="sit"]')
    await talkDone(p)
    for (let i = 0; i < 80 && !(await p.locator('[data-choice="yield"]').count()); i++) {
      if (await p.locator('.nh-talk').count()) await p.keyboard.press('Space')
      await p.waitForTimeout(300)
    }
    await p.waitForTimeout(600)
    await shot(p, 'B12-seat')
    await p.click('[data-choice="yield"]')
    await talkDone(p)
    await mode(p, 'play', 15000)
    // to the end: the route board's "go to my stop", the announcement in words, the bell, the back door
    await stepTo(p, 'd', 'route-board')
    await useAt(p, 'route-board')
    await panel(p, 'inspect')
    await spot(p, 'skip')
    await talkTill(p, '[data-choice="go"]')
    await p.click('[data-choice="go"]')
    for (let i = 0; i < 30 && !(await p.locator('.nh-talk').innerText().catch(() => '')).includes('한빛산업단지'); i++) {
      if (await p.locator('.nh-talk').count()) await p.keyboard.press('Space')
      await p.waitForTimeout(300)
    }
    assert.ok((await p.locator('.nh-talk').innerText()).includes('이번 정류장은 한빛산업단지입니다.'))
    await talkDone(p)
    await mode(p, 'play')
    await stepTo(p, 'a', 'bus-bell')
    await useAt(p, 'bus-bell')
    await talkDone(p)
    await p.waitForFunction((k) => JSON.parse(localStorage.getItem(k)).progress.objects['city-bus'].stage === 'arrived', KEY, { timeout: 20000 })
    await p.waitForTimeout(800)
    await talkDone(p)
    await stepTo(p, 'a', 'back-door')
    await useAt(p, 'back-door')
    await p.waitForFunction((k) => JSON.parse(localStorage.getItem(k)).progress.scene === 'industrial_district_stop', KEY, { timeout: 15000 })
    await settled(p)
    await p.waitForTimeout(2500)
    await talkDone(p)
    await shot(p, 'B13-company-stop')
    await stepTo(p, 'd', 'company-door')
    await useAt(p, 'company-door')
    await talkDone(p)
    await panel(p, 'notice')
    assert.ok((await p.locator('.nh-notice').innerText()).includes('EPISODE 05 — 오늘도 출근'))
    await p.keyboard.press('Escape')
    await p.keyboard.press('n')
    await panel(p, 'notebook')
    for (const tab of await p.locator('[data-page]').all()) if ((await tab.innerText()).includes('기억')) await tab.click()
    await p.waitForTimeout(400)
    await shot(p, 'B14-notebook')
    const book = await p.locator('.nh-panel').innerText()
    for (const t of ['누군가의 지갑', '같이 기다리던 시간', '겨울 하늘', '작은 빈자리', '창밖으로 지나가던 것들']) assert.ok(book.includes(t), t)
    await p.keyboard.press('n')
    // the sway setting, then home
    await p.keyboard.press('Escape')
    await p.click('text=설정')
    await p.click('[data-menu="motion"]')
    assert.ok((await p.locator('[data-menu="motion"]').innerText()).includes('끔'))
    assert.equal((await saved(p)).settings.motion, 'calm')
    await p.click('text=돌아가기')
    await p.click('text=홈페이지로 돌아가기')
    await p.waitForSelector('.header')
  } finally {
    await p.context().close()
  }
})
await test('the stop and the bus on a phone held sideways: the route map, the wallet, Q, the seat and the window by finger', async () => {
  const p = await open({ width: 844, height: 390 }, { isMobile: true, hasTouch: true, deviceScaleFactor: 2 })
  try {
    await p.goto(SITE)
    const prog = busProgress({ scene: 'bus_stop', player: { x: 650, facing: 1 }, flags: { ...BUS_FLAGS, 'stop:been': true } })
    await p.evaluate(([k, v]) => localStorage.setItem(k, JSON.stringify({ version: 3, progress: v })), [KEY, prog])
    await p.goto(`${SITE}${GAME}`)
    await mode(p, 'title')
    await settled(p)
    await p.tap('text=이어하기')
    await mode(p, 'play')
    await settled(p)
    await p.waitForSelector('.nh-prompt[data-target]')
    for (let i = 0; i < 4 && (await p.locator('.nh-prompt').getAttribute('data-target')) !== 'route-map'; i++) (await p.tap('[data-touch="next"]'), await p.waitForTimeout(150))
    assert.equal(await p.locator('.nh-prompt').getAttribute('data-target'), 'route-map')
    await p.tap('[data-touch="interact"]')
    await panel(p, 'inspect')
    // the route numbers readable on the small screen: no smaller than 11 px
    const small = await p.evaluate(() => Math.min(...[...document.querySelectorAll('.nh-hand')].map((e) => parseFloat(getComputedStyle(e).fontSize))))
    assert.ok(small >= 11, `text ${small}px`)
    await shot(p, 'B15-mobile-stop')
    for (const b of await p.locator('.nh-panel button').all()) {
      const r = await b.boundingBox()
      if (r) assert.ok(r.x >= 0 && r.y >= 0 && r.x + r.width <= 845 && r.y + r.height <= 391, 'cut off')
    }
    await p.tap('.nh-x')
    await p.context().close()
  } catch (e) {
    await p.context().close()
    throw e
  }
  const q = await open({ width: 844, height: 390 }, { isMobile: true, hasTouch: true, deviceScaleFactor: 2 })
  try {
    await q.goto(SITE)
    const prog = busProgress({ scene: 'city_bus', player: { x: 470, facing: -1 }, flags: { ...BUS_FLAGS, 'stop:been': true, 'bus:in': true, 'bus:boarded': true } })
    await q.evaluate(([k, v]) => localStorage.setItem(k, JSON.stringify({ version: 3, progress: v })), [KEY, prog])
    await q.goto(`${SITE}${GAME}`)
    await mode(q, 'title')
    await settled(q)
    await q.tap('text=이어하기')
    await mode(q, 'play')
    await settled(q)
    await q.waitForSelector('.nh-prompt[data-target]')
    for (let i = 0; i < 4 && (await q.locator('.nh-prompt').getAttribute('data-target')) !== 'bus-window'; i++) (await q.tap('[data-touch="next"]').catch(() => {}), await q.waitForTimeout(150))
    await q.tap('[data-touch="interact"]')
    await mode(q, 'gaze')
    await q.waitForTimeout(1800)
    await q.tap('.nh-stage canvas').catch(() => {})
    await q.tap('[data-touch="interact"]').catch(() => {})
    await mode(q, 'play', 8000)
    await shot(q, 'B16-mobile-bus')
    for (const b of await q.locator('[data-touch]').all()) {
      const r = await b.boundingBox()
      if (r) assert.ok(r.x >= 0 && r.y >= 0 && r.x + r.width <= 845 && r.y + r.height <= 391, 'touch button cut off')
    }
  } finally {
    await q.context().close()
  }
})
await test('a DEV 0.0.1 save in the browser goes on; a new story clears this game only', async () => {
  const p = await open({ width: 1280, height: 720 })
  await p.goto(SITE)
  await p.evaluate(([k, o]) => {
    Object.entries(o).forEach(([a, b]) => localStorage.setItem(a, b))
    localStorage.setItem(k, JSON.stringify({ version: 1, game: 'DEV 0.0.1', settings: { audio: { master: 0.5, bgm: 0.3, sfx: 0.8, ambient: 0.1 } }, progress: { scene: 'bedroom', era: '2026', player: { x: 836, facing: 1 }, stage: 'free', flags: { openedPhone: true }, time: { minutes: 430, light: 3 }, messages: { read: { mom: true, minseok: true, work: true } }, choices: { 'mom-morning': { id: 'awake', first: 'awake' } } } }))
  }, [KEY, OTHERS])
  await p.goto(`${SITE}?1${GAME}`)
  await mode(p, 'title')
  await settled(p)
  await p.click('text=이어하기')
  await mode(p, 'play')
  await p.waitForSelector('.nh-prompt[data-target="desk"]')
  const s = await saved(p)
  assert.deepEqual([s.version, s.settings.audio.bgm, s.progress.choices['mom-morning'].id], [3, 0.3, 'awake'])
  assert.equal(JSON.parse(await p.evaluate((k) => localStorage.getItem(`${k}:backup-v1`), KEY)).game, 'DEV 0.0.1')
  await p.keyboard.press('Tab')
  assert.equal(await p.locator('.nh-app b').innerText(), '1') // Minseok's new message
  await p.keyboard.press('Tab')
  await p.keyboard.press('Escape')
  await p.click('text=타이틀로 돌아가기')
  await mode(p, 'title')
  await settled(p)
  await p.click('text=새로운 이야기')
  await p.click('text=새로 시작하기')
  await mode(p, 'intro')
  assert.deepEqual((await saved(p)).progress.choices, {})
  assert.deepEqual(await p.evaluate((ks) => Object.fromEntries(ks.map((k) => [k, localStorage.getItem(k)])), Object.keys(OTHERS)), OTHERS)
  await p.context().close()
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
await test('performance: frames per second walking in the room, the street and the shop (measured, not judged)', async () => {
  await page.goto('about:blank') // the home page's animated sky would share the CPU with the measurement
  for (const [scene, x] of [['bedroom', 600], ['neighborhood', 1300], ['convenience_store', 300]]) {
    for (const [w, h] of [[1920, 1080], [1280, 720]]) {
      const p = await open({ width: w, height: h })
      await p.goto(SITE)
      const prog = { scene, era: '2026', player: { x, facing: 1 }, stage: 'free', flags: { 'street:intro': true, 'street:been': true, 'episode1:title': true, openedPhone: true, 'store:been': true, 'store:greeted': true }, time: { minutes: 430, light: 20 } }
      // the shop with its radio playing (the heaviest it gets)
      if (scene === 'convenience_store') prog.objects = { radio: { cover: 'closed', old: 'out', contacts: 'clean', slot1: 'R', slot2: 'L', power: true, antenna: 'up', freq: 987, fixed: true, volume: 6 } }
      await p.evaluate(([k, v]) => localStorage.setItem(k, JSON.stringify({ version: 3, progress: v })), [KEY, prog])
      await p.goto(`${SITE}?perf${GAME}`)
      await mode(p, 'title', 60000)
      await settled(p)
      const t0 = Date.now()
      await p.click('text=이어하기')
      await mode(p, 'play')
      await settled(p)
      const enter = Date.now() - t0
      await p.keyboard.down('d')
      const ts = await p.evaluate(() => new Promise((done) => {
        const t = []
        const f = (now) => (t.push(now), t.length < 300 ? requestAnimationFrame(f) : done(t))
        requestAnimationFrame(f)
      }))
      await p.keyboard.up('d')
      const d = ts.slice(1).map((v, i) => v - ts[i]).sort((a, b) => a - b)
      const r = { fps: +(d.length / ((ts.at(-1) - ts[0]) / 1000)).toFixed(1), medianMs: +d[d.length >> 1].toFixed(1), p95Ms: +d[Math.floor(d.length * 0.95)].toFixed(1), enterMs: enter }
      perf[`${scene} ${w}x${h}`] = r
      console.log(`       ${scene} ${w}x${h}: ${r.fps} fps, frame median ${r.medianMs} ms, p95 ${r.p95Ms} ms, shown ${r.enterMs} ms after "continue"`)
      await p.context().close()
    }
  }
})
await test('no error, warning or missing file on the way', async () => assert.deepEqual([...new Set(problems)], []))

await browser.close()
if (!REMOTE) server.close()
console.log(`\n${passed} passed, ${failed.length} failed`)
if (shots) {
  const report = { site: SITE, when: new Date().toISOString(), total: passed + failed.length, passed, failed, consoleProblems: [...new Set(problems)], performance: perf, screenshots: taken, note: 'performance is from headless Chromium without a GPU (software rendering): a floor, not a real device' }
  writeFileSync(join(shots, 'report.json'), JSON.stringify(report, null, 2))
}
process.exit(failed.length ? 1 : 0)

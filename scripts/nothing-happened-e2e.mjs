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
  // ONLY=<part of a name>: just those (for working on one; the full run has none)
  if (process.env.ONLY && !process.env.ONLY.split('|').some((o) => name.includes(o))) return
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
  for (const t of ['아직 나갈 준비가 되지 않았다.', '집 열쇠가 보이지 않는다. 문을 잠그지 않고 나갈 수는 없다.', '어제 어디에 뒀더라…']) {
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
// (to someone who may have walked off between reaching them and pressing E: after them again;
// they must still be spoken to, so a third miss fails as before)
async function meetNpc(p, key, id) {
  for (let i = 0; ; i++) {
    await goTo(p, key, id)
    if (await p.locator(`.nh-prompt[data-target="${id}"]`).count()) return useAt(p, id)
    if (i >= 2) return useAt(p, id)
  }
}
async function useAt(p, id) {
  // (a companion's remark can open between reaching a thing and pressing E: it hides the prompt
  // until it is read; it is read here, its choices never answered, and the thing must still be in reach)
  for (let t0 = Date.now(); Date.now() - t0 < 15000 && !(await p.locator('.nh-prompt').count()); await p.waitForTimeout(200)) {
    if ((await p.locator('.nh-talk').count()) && !(await p.locator('[data-choice]').count())) await p.keyboard.press('Space')
  }
  await p.waitForSelector('.nh-prompt', { timeout: 1000 })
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
    // (a line said in passing can take the prompt away mid-check: then it is not in reach yet)
    const at = await p.locator('.nh-prompt').getAttribute('data-target', { timeout: 1500 }).catch(() => null)
    if (at === null) return false
    if (at === id) return true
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
    // EPISODE 05: the door leads in to work now (no makers' note): the lobby and its title
    await p.waitForFunction((k) => JSON.parse(localStorage.getItem(k)).progress.scene === 'company_lobby', KEY, { timeout: 15000 })
    await p.waitForSelector('.nh-caption', { timeout: 10000 })
    assert.equal(await p.locator('.nh-caption h2').innerText(), '오늘도 출근')
    assert.equal(await p.locator('.nh-notice').count(), 0)
    await talkTill(p, '.nh-talk')
    await talkDone(p)
    await mode(p, 'play')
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
// ---- DEV 0.0.7: EPISODE 06, the evening after work
// (the evening now starts on leaving the office: a save from just out of the lobby door)
const EVE_FLAGS = { ...BUS_FLAGS, 'stop:been': true, 'company:stop': true, 'company:arrived': true, 'office:in': true, 'office:done': true, 'office:left': true, 'evening:start': true }
const eveProgress = (extra = {}) => busProgress({ scene: 'industrial_district_stop', player: { x: 1030, facing: -1 }, ...extra, flags: { ...EVE_FLAGS, ...(extra.flags || {}) } })
// walking with him, the photo given (each part of the evening starts from such a save)
const along = (scene, x, extra = {}) => eveProgress({
  scene, player: { x, facing: 1 }, ...extra,
  flags: { 'evening:start': true, 'evening:intro': true, 'minseok:met': true, 'minseok:with': true, 'minseok:photo': true, 'food:asked': true, ...(extra.flags || {}) },
  items: { 'door-key': { at: '', when: '', used: true }, 'old-photo': { at: '', when: '', used: false } },
  clues: { 'old-photo': 'x', 'guess-stationery': 'x', ...(extra.clues || {}) },
  choices: { 'minseok-evening': { id: 'meet', first: 'meet' } },
  events: { event_minseok_meet_2026: { state: 'met', history: [] }, event_street_food_2026: { state: 'together', history: [] }, event_old_photo_2026: { state: 'shown', history: [] }, ...(extra.events || {}) },
  objects: { companion: { with: true, barks: {}, chat: 0 }, ...(extra.objects || {}) },
})
async function openAt(p, prog) {
  await p.goto(SITE)
  await p.evaluate(([k, v]) => localStorage.setItem(k, JSON.stringify({ version: 3, progress: v })), [KEY, prog])
  await p.goto(`${SITE}${GAME}`)
  await mode(p, 'title')
  await settled(p)
  await p.click('text=이어하기')
  await p.waitForSelector('.nh-stage[data-mode="play"], .nh-stage[data-mode="dialogue"]')
  await settled(p)
}
const placeIs = async (p, id) => {
  for (let i = 0; i < 40 && (await saved(p))?.progress.scene !== id; i++) await p.waitForTimeout(150)
  assert.equal((await saved(p)).progress.scene, id)
  await settled(p)
}
const memories = async (p) => Object.keys((await saved(p)).progress.memories)
await test('EPISODE 06: after work, his message, the shopping street, meeting him, fishcake, the old photo and the comparison', async () => {
  const p = await open({ width: 1920, height: 1080 })
  try {
    await openAt(p, eveProgress())
    await p.waitForSelector('.nh-caption', { timeout: 10000 })
    assert.equal(await p.locator('.nh-caption h2').innerText(), '그냥 예뻐서')
    await p.waitForTimeout(600)
    await shot(p, 'D01-after-work')
    await talkTill(p, '.nh-talk')
    await talkDone(p)
    await mode(p, 'play')
    await p.keyboard.press('Tab')
    await p.click('[data-app="messages"]')
    await p.click('[data-thread="minseok-evening"]')
    assert.ok((await p.locator('.nh-thread').innerText()).includes('그냥 얼굴이나 보자.'))
    await p.click('[data-reply="meet"]')
    await p.waitForTimeout(500)
    assert.ok((await p.locator('.nh-thread').innerText()).includes('상점거리 어묵집 앞'))
    await shot(p, 'D02-minseok-message')
    await p.keyboard.press('Tab')
    await walk(p, 'd', 'to-shops')
    await useAt(p, 'to-shops')
    await talkDone(p)
    await placeIs(p, 'evening_shopping_street')
    await p.waitForTimeout(800)
    await shot(p, 'D03-shopping-street')
    await walk(p, 'd', 'npc:friend_minseok', 40000)
    await useAt(p, 'npc:friend_minseok')
    await talkTill(p, '[data-choice="together"]')
    await shot(p, 'D04-meeting-minseok')
    await p.click('[data-choice="together"]')
    await talkTill(p, '[data-choice="fishcake"]')
    await p.click('[data-choice="fishcake"]')
    for (let i = 0; i < 3; i++) (await p.keyboard.press('Space'), await p.waitForTimeout(350))
    await shot(p, 'D05-fishcake')
    await talkDone(p)
    await mode(p, 'play')
    assert.ok((await memories(p)).includes('memory_warm_fishcake_soup'))
    assert.ok((await memories(p)).includes('memory_contact_without_reason'))
    // a little further on: the photo
    await p.keyboard.down('d')
    await p.waitForSelector('.nh-stage[data-mode="dialogue"]', { timeout: 15000 })
    await p.keyboard.up('d')
    await talkTill(p, '.nh-talk')
    await talkDone(p)
    await mode(p, 'play')
    await p.keyboard.press('i')
    await panel(p, 'inventory')
    if ((await p.locator('[data-item="old-photo"]').getAttribute('aria-pressed')) !== 'true') await p.click('[data-item="old-photo"]')
    await p.click('[data-do="look"]')
    await panel(p, 'inspect')
    await spot(p, 'tank')
    await p.waitForTimeout(400)
    await shot(p, 'D06-old-photo')
    assert.ok((await memories(p)).includes('memory_old_photo'))
    await spot(p, 'compare')
    await panel(p, 'photo-compare')
    await p.click('[data-photo-spot="tank"]')
    await p.click('[data-compare-hint]')
    await p.waitForTimeout(300)
    assert.ok((await p.locator('.nh-compare .nh-close__say').innerText()).includes('모양'))
    await shot(p, 'D07-photo-compare')
    for (let i = 0; i < 4 && (await p.locator('.nh-stage').getAttribute('data-panel')); i++) await p.keyboard.press('Escape')
    await mode(p, 'play')
    // he walks along: never far
    const st = await saved(p)
    assert.ok(st.progress.flags['minseok:with'])
    assert.ok(Math.abs(st.progress.objects.companion.x - st.progress.player.x) < 200)
  } finally {
    await p.context().close()
  }
})
await test('the wrong road, the crossing and its train, the florist, the long way round, the river and an ordinary talk', async () => {
  const p = await open({ width: 1920, height: 1080 })
  try {
    await openAt(p, along('evening_shopping_street', 560))
    await walk(p, 'd', 'alley-in')
    await useAt(p, 'alley-in')
    await placeIs(p, 'back_alley_lot')
    await p.keyboard.down('d')
    await p.waitForSelector('.nh-stage[data-mode="dialogue"]', { timeout: 15000 })
    await p.keyboard.up('d')
    for (let i = 0; i < 3; i++) (await p.keyboard.press('Space'), await p.waitForTimeout(350))
    await shot(p, 'D08-wrong-road')
    await talkDone(p)
    assert.ok((await memories(p)).includes('memory_different_road'))
    await walk(p, 'a', 'to-shops')
    await useAt(p, 'to-shops')
    await placeIs(p, 'evening_shopping_street')
    await walk(p, 'd', 'to-crossing', 40000)
    await useAt(p, 'to-crossing')
    await placeIs(p, 'railway_crossing')
    await walk(p, 'd', 'florist')
    await useAt(p, 'florist')
    await panel(p, 'inspect')
    await spot(p, 'old-letters')
    await p.waitForTimeout(400)
    await shot(p, 'D09-florist-sign')
    await p.keyboard.press('Escape')
    await mode(p, 'play')
    await walk(p, 'd', 'crossing-sign')
    // the train comes soon the first time he is here with you
    for (let i = 0; i < 80 && (await saved(p)).progress.objects.crossing?.state !== 'DOWN'; i++) await p.waitForTimeout(250)
    await p.waitForTimeout(1800)
    await shot(p, 'D10-train')
    for (let i = 0; i < 80 && !(await p.locator('.nh-talk').count()); i++) await p.waitForTimeout(250)
    await talkDone(p)
    await mode(p, 'play')
    await shot(p, 'D11-crossing')
    await walk(p, 'd', 'crossing')
    await useAt(p, 'crossing')
    await talkTill(p, '[data-choice="river"]')
    await shot(p, 'D12-long-way-choice')
    await p.click('[data-choice="river"]')
    await talkDone(p)
    await placeIs(p, 'riverside_walk')
    await p.waitForTimeout(800)
    await shot(p, 'D13-riverside')
    await p.keyboard.down('d')
    await p.waitForSelector('.nh-stage[data-mode="dialogue"]', { timeout: 20000 })
    await p.keyboard.up('d')
    for (let i = 0; i < 4; i++) (await p.keyboard.press('Space'), await p.waitForTimeout(400))
    await shot(p, 'D14-casual-talk')
    await talkDone(p)
    assert.ok((await memories(p)).includes('memory_casual_conversation'))
    // at the end of the long way he says it was worth it (the walk stops for it), then the way up
    await p.keyboard.down('d')
    await p.waitForSelector('.nh-stage[data-mode="dialogue"]', { timeout: 40000 })
    await p.keyboard.up('d')
    await talkDone(p)
    await mode(p, 'play')
    await walk(p, 'd', 'to-hill', 20000)
    assert.ok((await memories(p)).includes('memory_take_long_way'))
    assert.equal((await saved(p)).progress.events.event_take_long_way_2026.state, 'walked')
  } finally {
    await p.context().close()
  }
})
await test('the sunset hill: "그냥 예뻐서", the scenic view zooming out, five times of evening, a photo, then parting and the next episode', async () => {
  const p = await open({ width: 1920, height: 1080 })
  try {
    await openAt(p, along('sunset_hill', 150, { objects: { sunset: { t: 1 } } }))
    await talkTill(p, '.nh-talk')
    await shot(p, 'D15-hill-arrive')
    await talkDone(p)
    await mode(p, 'play')
    await walk(p, 'd', 'hill-view')
    await p.waitForTimeout(5200) // standing still a while where the sky opens
    await talkTill(p, '.nh-talk')
    for (let i = 0; i < 4; i++) (await p.keyboard.press('Space'), await p.waitForTimeout(450))
    await shot(p, 'D16-just-beautiful')
    await talkDone(p)
    await mode(p, 'scenic')
    await p.waitForTimeout(4500)
    // no game UI over the view; one quiet way back and a photo button
    assert.equal(await p.locator('.nh-tools, .nh-prompt, .nh-talk').count(), 0)
    await shot(p, 'D17-scenic-view')
    await p.click('[data-scenic="photo"]')
    await p.waitForTimeout(500)
    const shotsSaved = await p.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('nodnaba:nothing-happened:photos:v1') || '{}')).length)
    assert.equal(shotsSaved, 1)
    await shot(p, 'D18-photo-taken')
    await p.keyboard.press('Escape')
    await talkTill(p, '[data-choice="go"]')
    assert.ok((await memories(p)).includes('memory_just_beautiful'))
    await shot(p, 'D19-shall-we-go')
    await p.click('[data-choice="go"]')
    await placeIs(p, 'evening_shopping_street')
    await talkTill(p, '[data-choice="contact"]')
    await shot(p, 'D20-farewell')
    await p.click('[data-choice="contact"]')
    await talkDone(p)
    await mode(p, 'play')
    assert.ok((await memories(p)).includes('memory_see_you_again'))
    await p.keyboard.press('n')
    await panel(p, 'notebook')
    await p.click('[data-page="memories"]')
    await p.waitForTimeout(300)
    await shot(p, 'D21-notebook-memories')
    await p.click('[data-page="photos"]')
    await p.waitForTimeout(300)
    assert.equal(await p.locator('.nh-note__photo').count(), 1)
    await shot(p, 'D22-notebook-photos')
    await p.keyboard.press('Escape')
    await mode(p, 'play')
    await walk(p, 'a', 'go-home', 40000)
    await useAt(p, 'go-home')
    await talkTill(p, '[data-choice="home"]')
    await p.click('[data-choice="home"]')
    await talkDone(p)
    // (DEV 0.0.8: home, where 0.0.7 showed the next episode's note: the ride, then EPISODE 07)
    await p.waitForFunction((k) => JSON.parse(localStorage.getItem(k))?.progress.scene === 'neighborhood', KEY, { timeout: 30000 })
    await p.waitForSelector('.nh-caption', { timeout: 20000 })
    assert.ok((await p.locator('.nh-caption').innerText()).includes('EPISODE 07'))
    assert.equal(await p.locator('.nh-notice').count(), 0)
    await shot(p, 'D23-next-episode')
  } finally {
    await p.context().close()
  }
  // the times of the evening, from saves: each one drawn, the sky changing
  const looks = {}
  for (const [t, name] of [[1, 'D24-golden'], [2.2, 'D25-pink-purple'], [3.8, 'D26-city-lights']]) {
    const q = await open({ width: 1920, height: 1080 })
    try {
      await openAt(q, along('sunset_hill', 560, { flags: { 'hill:arrived': true }, events: { event_just_beautiful_2026: { state: 'watched', history: [] } }, objects: { sunset: { t } } }))
      await talkDone(q)
      await useAt(q, 'hill-view')
      await mode(q, 'scenic')
      await q.waitForTimeout(3600)
      await q.addStyleTag({ content: '.nh-scenic__bar { display: none !important }' })
      looks[t] = await frame(q)
      await shot(q, name)
    } finally {
      await q.context().close()
    }
  }
  assert.equal(new Set(Object.values(looks)).size, 3)
})
await test('the evening on a phone held sideways: the comparison in tabs, the scenic view left by a 44 px button', async () => {
  const p = await open({ width: 844, height: 390 }, { isMobile: true, hasTouch: true, deviceScaleFactor: 2 })
  try {
    await p.goto(SITE)
    await p.evaluate(([k, v]) => localStorage.setItem(k, JSON.stringify({ version: 3, progress: v })), [KEY, along('railway_crossing', 700, { clues: { 'now-tank': 'x', 'now-stairs': 'x' } })])
    await p.goto(`${SITE}${GAME}`)
    await mode(p, 'title')
    await settled(p)
    await p.tap('text=이어하기')
    await mode(p, 'play')
    await settled(p)
    await p.tap('[data-touch="inventory"]')
    await panel(p, 'inventory')
    if ((await p.locator('[data-item="old-photo"]').getAttribute('aria-pressed')) !== 'true') await p.tap('[data-item="old-photo"]')
    await p.tap('[data-do="look"]')
    await panel(p, 'inspect')
    await p.tap('.nh-spot[data-spot="compare"]')
    await panel(p, 'photo-compare')
    await p.tap('[data-photo-spot="tank"]')
    await p.waitForTimeout(300)
    assert.equal(await p.locator('.nh-compare').getAttribute('data-tab'), 'now')
    await p.tap('[data-now="now-tank"]')
    await p.waitForTimeout(300)
    assert.ok((await saved(p)).progress.clues['match-tank'] !== undefined)
    await shot(p, 'D27-mobile-compare')
    for (const b of await p.locator('.nh-compare button').all()) {
      const r = await b.boundingBox()
      if (r) assert.ok(r.x >= 0 && r.y >= 0 && r.x + r.width <= 845 && r.y + r.height <= 391, 'a button off the screen')
    }
    await p.tap('.nh-x')
    await mode(p, 'play')
  } finally {
    await p.context().close()
  }
  const q = await open({ width: 844, height: 390 }, { isMobile: true, hasTouch: true, deviceScaleFactor: 2 })
  try {
    await q.goto(SITE)
    await q.evaluate(([k, v]) => localStorage.setItem(k, JSON.stringify({ version: 3, progress: v })), [KEY, along('sunset_hill', 560, { flags: { 'hill:arrived': true }, events: { event_just_beautiful_2026: { state: 'watched', history: [] } }, objects: { sunset: { t: 2 } } })])
    await q.goto(`${SITE}${GAME}`)
    await mode(q, 'title')
    await settled(q)
    await q.tap('text=이어하기')
    await mode(q, 'play')
    await settled(q)
    await q.waitForSelector('.nh-prompt[data-target="hill-view"]')
    await q.tap('[data-touch="interact"]')
    await mode(q, 'scenic')
    await q.waitForTimeout(3800)
    assert.equal(await q.locator('.nh-touch').count(), 0)
    const r = await q.locator('[data-scenic="exit"]').boundingBox()
    assert.ok(r.width >= 44 && r.height >= 44, `${r.width}x${r.height}`)
    await shot(q, 'D28-mobile-scenic')
    await q.tap('[data-scenic="exit"]')
    await mode(q, 'play')
  } finally {
    await q.context().close()
  }
})
// ---- EPISODE 05 (added after DEV 0.0.7): a day at the office
const morningProgress = (extra = {}) => busProgress({ scene: 'industrial_district_stop', player: { x: 1000, facing: 1 }, ...extra, flags: { ...BUS_FLAGS, 'stop:been': true, 'company:stop': true, ...(extra.flags || {}) } })
const connect = async (p, a, b) => {
  await p.keyboard.press('n')
  await panel(p, 'notebook')
  await p.click(`[data-clue="${a}"]`)
  await p.click(`[data-clue="${b}"]`)
  await p.click('[data-do="connect"]')
  await p.waitForTimeout(300)
  const said = await p.locator('.nh-board span, .nh-board .is-ok').first().innerText()
  await p.keyboard.press('Escape')
  await p.waitForTimeout(200)
  return said
}
const pcSpot = async (p, id) => (await spot(p, id), await p.waitForTimeout(250))
await test('EPISODE 05: in to work, the PC, the mail, the data from 유나, the report, comparing files, the history, the notebook, the printer', async () => {
  const p = await open({ width: 1920, height: 1080 })
  try {
    await openAt(p, morningProgress())
    await walk(p, 'd', 'company-door')
    await useAt(p, 'company-door')
    await talkDone(p)
    await placeIs(p, 'company_lobby')
    await p.waitForSelector('.nh-caption', { timeout: 10000 })
    assert.equal(await p.locator('.nh-caption h2').innerText(), '오늘도 출근')
    await shot(p, 'E01-lobby-episode05')
    await talkTill(p, '.nh-talk')
    await talkDone(p)
    await mode(p, 'play')
    await walk(p, 'd', 'lobby-lift')
    await useAt(p, 'lobby-lift')
    await talkDone(p)
    await placeIs(p, 'company_office')
    await talkTill(p, '.nh-talk')
    await talkDone(p)
    await mode(p, 'play')
    await shot(p, 'E02-office')
    await walk(p, 'd', 'my-desk')
    await useAt(p, 'my-desk')
    await talkDone(p)
    await panel(p, 'inspect')
    await shot(p, 'E03-work-pc')
    await pcSpot(p, 'mail')
    await shot(p, 'E04-mail')
    await p.click('[data-turn="desktop"]').catch(async () => p.locator('.nh-close button:has-text("바탕화면")').click())
    await pcSpot(p, 'data')
    await pcSpot(p, 'empty')
    for (let i = 0; i < 4 && (await p.locator('.nh-stage').getAttribute('data-panel')); i++) await p.keyboard.press('Escape')
    await mode(p, 'play')
    // 유나: the original data, shared
    await walk(p, 'd', 'npc:yuna')
    await useAt(p, 'npc:yuna')
    await talkDone(p)
    await mode(p, 'play')
    assert.ok((await saved(p)).progress.flags['office:data-shared'])
    await walk(p, 'a', 'my-desk')
    await useAt(p, 'my-desk')
    await panel(p, 'inspect')
    await pcSpot(p, 'data')
    await pcSpot(p, 'raw')
    await shot(p, 'E05-test-data')
    await p.locator('.nh-close button:has-text("폴더로")').click()
    await p.locator('.nh-close button:has-text("바탕화면")').click()
    await pcSpot(p, 'report')
    await shot(p, 'E06-report-table')
    await p.locator('.nh-close button:has-text("바탕화면")').click()
    await pcSpot(p, 'compare')
    await shot(p, 'E07-document-compare')
    await p.locator('.nh-close button:has-text("바탕화면")').click()
    await pcSpot(p, 'history')
    await shot(p, 'E08-file-history')
    for (let i = 0; i < 4 && (await p.locator('.nh-stage').getAttribute('data-panel')); i++) await p.keyboard.press('Escape')
    // a wrong pair costs nothing; the right ones work it out
    assert.ok((await connect(p, 'lead-mail', 'data-raw')).startsWith('아직은 이어지지 않는다'))
    assert.equal(await connect(p, 'report-table', 'data-raw'), '표 3의 값이 원본과 한 줄씩 어긋나 있다.')
    await p.keyboard.press('n')
    await panel(p, 'notebook')
    await p.click('[data-clue="numbers-off"]')
    await p.click('[data-clue="history-blank-row"]')
    await shot(p, 'E09-notebook-report')
    await p.click('[data-do="connect"]')
    await p.waitForTimeout(300)
    assert.ok((await p.locator('.nh-board .is-ok').innerText()).startsWith('어제 표 3의 빈 줄을 지울 때'))
    await p.keyboard.press('Escape')
    assert.ok(Object.keys((await saved(p)).progress.memories).includes('memory_numbers_off'))
    // fixed and printed: the printer jams
    await useAt(p, 'my-desk')
    await panel(p, 'inspect')
    await pcSpot(p, 'report')
    await pcSpot(p, 'fix')
    await pcSpot(p, 'print')
    for (let i = 0; i < 4 && (await p.locator('.nh-stage').getAttribute('data-panel')); i++) await p.keyboard.press('Escape')
    await walk(p, 'd', 'printer', 40000)
    await useAt(p, 'printer')
    await panel(p, 'inspect')
    await shot(p, 'E10-printer-jam')
    await pcSpot(p, 'cover')
    await shot(p, 'E11-printer-open')
    await pcSpot(p, 'paper')
    await pcSpot(p, 'close')
    await talkTill(p, '.nh-talk')
    await talkDone(p)
    await mode(p, 'play')
    const st = (await saved(p)).progress
    assert.ok(st.flags['office:printed'])
    assert.ok(Object.keys(st.memories).includes('memory_broken_again'))
  } finally {
    await p.context().close()
  }
})
const officeAt = (scene, x, extra = {}) => morningProgress({
  scene, player: { x, facing: 1 }, time: { minutes: extra.minutes || 532, light: 0 },
  flags: { 'company:arrived': true, 'office:in': true, 'office:gate': true, 'office:floor': true, 'office:desk': true, 'office:data-shared': true, 'office:fixed': true, 'office:printed': true, ...(extra.flags || {}) },
  clues: { 'lead-mail': 'x', 'report-table': 'x', 'data-raw': 'x', 'numbers-off': 'x', 'history-blank-row': 'x' },
  puzzles: { 'going-out': 'x', puzzle_office_report_2026: 'x' },
  events: { event_office_report_2026: { state: 'fixed', history: [] }, event_office_printer_2026: { state: 'fixed', history: [] }, ...(extra.events || {}) },
  objects: extra.objects || {},
})
await test('EPISODE 05: the meeting, lunch, coffee for two, the roof, the afternoon, "수고했어", and out into EPISODE 06', async () => {
  const p = await open({ width: 1920, height: 1080 })
  try {
    await openAt(p, officeAt('company_office', 1200))
    await walk(p, 'd', 'meeting-door')
    await useAt(p, 'meeting-door')
    await placeIs(p, 'company_meeting_room')
    await talkTill(p, '[data-choice="shift"]')
    await shot(p, 'E12-meeting')
    await p.click('[data-choice="shift"]')
    await talkTill(p, '[data-choice="stew"]')
    await shot(p, 'E13-lunch-menu')
    await p.click('[data-choice="stew"]')
    await talkDone(p)
    await placeIs(p, 'company_office')
    assert.equal((await saved(p)).progress.time.minutes, 780)
    assert.ok(Object.keys((await saved(p)).progress.memories).includes('memory_what_to_eat'))
    await walk(p, 'a', 'break-door', 30000)
    await useAt(p, 'break-door')
    await placeIs(p, 'company_break_room')
    await talkTill(p, '.nh-talk')
    await talkDone(p)
    await walk(p, 'd', 'npc:yuna')
    await useAt(p, 'npc:yuna')
    await talkTill(p, '[data-choice="make"]')
    await p.click('[data-choice="make"]')
    await talkDone(p)
    await shot(p, 'E14-break-room-coffee')
    assert.ok(Object.keys((await saved(p)).progress.memories).includes('memory_two_coffees'))
    await walk(p, 'a', 'break-out')
    await useAt(p, 'break-out')
    await placeIs(p, 'company_office')
    await walk(p, 'a', 'roof-door')
    await useAt(p, 'roof-door')
    await placeIs(p, 'company_rooftop')
    await talkTill(p, '.nh-talk')
    await talkDone(p)
    await walk(p, 'd', 'roof-rail')
    await useAt(p, 'roof-rail')
    await talkDone(p)
    await shot(p, 'E15-rooftop')
    assert.ok(Object.keys((await saved(p)).progress.memories).includes('memory_rooftop_break'))
    await walk(p, 'a', 'roof-out')
    await useAt(p, 'roof-out')
    await placeIs(p, 'company_office')
    await walk(p, 'd', 'my-desk')
    await useAt(p, 'my-desk')
    await panel(p, 'inspect')
    assert.equal(await p.locator('[data-inspect="work-pc"]').count() + (await p.locator('.nh-close').count()) > 0, true)
    await shot(p, 'E16-afternoon-tasks')
    for (const id of ['minutes', 'final', 'retest']) await pcSpot(p, id)
    await talkTill(p, '.nh-talk')
    // the afternoon goes by; 팀장님 says it from her desk
    for (let i = 0; i < 30 && !(await p.locator('.nh-talk__text').innerText().catch(() => '')).includes('수고했어'); i++) (await p.keyboard.press('Space'), await p.waitForTimeout(300))
    await p.waitForTimeout(600)
    await shot(p, 'E17-good-work')
    await talkDone(p)
    await mode(p, 'play')
    const st = (await saved(p)).progress
    assert.ok(st.flags['office:done'])
    assert.ok(Object.keys(st.memories).includes('memory_good_work'))
    await walk(p, 'a', 'office-lift', 40000)
    await useAt(p, 'office-lift')
    await talkDone(p)
    await placeIs(p, 'company_lobby')
    await walk(p, 'a', 'lobby-door', 30000)
    await useAt(p, 'lobby-door')
    await talkDone(p)
    await placeIs(p, 'industrial_district_stop')
    await p.waitForSelector('.nh-caption', { timeout: 10000 })
    assert.equal(await p.locator('.nh-caption h2').innerText(), '그냥 예뻐서')
    await shot(p, 'E18-leaving-work')
    await talkTill(p, '.nh-talk')
    await talkDone(p)
    assert.ok((await saved(p)).progress.flags['evening:start'])
  } finally {
    await p.context().close()
  }
})
await test('EPISODE 05 on a phone held sideways: the PC and the printer by touch, an old DEV 0.0.7 evening save left as it was', async () => {
  const p = await open({ width: 844, height: 390 }, { isMobile: true, hasTouch: true, deviceScaleFactor: 2 })
  try {
    await p.goto(SITE)
    await p.evaluate(([k, v]) => localStorage.setItem(k, JSON.stringify({ version: 3, progress: v })), [KEY, officeAt('company_office', 500, { flags: { 'office:fixed': false, 'office:printed': false }, events: { event_office_report_2026: { state: 'found', history: [] }, event_office_printer_2026: { state: 'not_started', history: [] } } })])
    await p.goto(`${SITE}${GAME}`)
    await mode(p, 'title')
    await settled(p)
    await p.tap('text=이어하기')
    await mode(p, 'play')
    await settled(p)
    await p.waitForSelector('.nh-prompt[data-target="my-desk"]')
    await p.tap('[data-touch="interact"]')
    await panel(p, 'inspect')
    await p.tap('.nh-spot[data-spot="report"]')
    await p.tap('.nh-spot[data-spot="fix"]')
    await p.tap('.nh-spot[data-spot="print"]')
    await shot(p, 'E19-mobile-pc')
    for (const b of await p.locator('.nh-close button').all()) {
      const r = await b.boundingBox()
      if (r) assert.ok(r.x >= 0 && r.y >= 0 && r.x + r.width <= 845 && r.y + r.height <= 391, 'a button off the screen')
    }
    await p.tap('.nh-x')
    await mode(p, 'play')
    assert.ok((await saved(p)).progress.flags['office:fixed'])
  } finally {
    await p.context().close()
  }
  // a DEV 0.0.7 save on the hill with him (no office in it): it goes on there, nothing of the office given
  const q = await open({ width: 1280, height: 720 })
  try {
    const old = along('sunset_hill', 600, { flags: { 'hill:arrived': true }, events: { event_just_beautiful_2026: { state: 'watched', history: [] } }, objects: { sunset: { t: 2.6 } } })
    for (const f of Object.keys(old.flags)) if (f.startsWith('office:')) delete old.flags[f] // as DEV 0.0.7 saved it: no office yet
    await openAt(q, old)
    await talkDone(q)
    const st = (await saved(q)).progress
    assert.equal(st.scene, 'sunset_hill')
    assert.ok(st.flags['office:missed'] && !st.flags['office:done'])
    assert.ok(!Object.keys(st.memories).some((m) => ['memory_bad_joke', 'memory_good_work', 'memory_numbers_off'].includes(m)))
    assert.ok(Math.abs(st.objects.sunset.t - 2.6) < 0.2)
    await shot(q, 'E20-old-hill-save')
  } finally {
    await q.context().close()
  }
})
// ---------------------------------------------------------------- the whole story, played (DEV 0.0.7 release)
// Two paths from a new story to the end of EPISODE 06, by keyboard and mouse, no save written
// on the way: A takes everything that can be taken; C answers wrong, says no and goes the
// wrong way first, then on. PATHS_KEEP=<dir> keeps a save after each part, PATHS_FROM=<part>
// starts there (only for working on one part; the full run starts every path from nothing).
const PATH_PARTS = ['room', 'street', 'shop', 'stop', 'bus', 'office', 'evening', 'hill', 'night']
const pathLog = {}
const inScene = async (p, id, timeout = 20000) => {
  await p.waitForFunction(([k, s]) => JSON.parse(localStorage.getItem(k))?.progress.scene === s, [KEY, id], { timeout })
  await settled(p)
}
const nowMode = (p) => p.evaluate(() => document.querySelector('.nh-stage')?.dataset.mode)
const choicesNow = (p) => p.locator('[data-choice]').evaluateAll((b) => b.map((x) => x.dataset.choice))
// read on until play; answers are given only as asked: a choice nobody asked for fails the path
async function readTo(p, picks = [], { allow = [] } = {}) {
  let gazed = 0
  for (let i = 0; i < 120; i++) {
    const m = await nowMode(p)
    if (m === 'play' && !(await p.locator('.nh-talk').count())) {
      await p.waitForTimeout(350)
      if ((await nowMode(p)) === 'play' && !(await p.locator('.nh-talk').count())) return
      continue
    }
    if (await p.locator('[data-choice]').count()) {
      const offered = await choicesNow(p)
      const pick = picks.find((c) => offered.includes(c)) || allow.find((c) => offered.includes(c))
      if (!pick) throw new Error(`a choice nobody asked for: ${offered.join(', ')} ("${await p.locator('.nh-talk .nh-sr').innerText().catch(() => '')}")`)
      await p.waitForTimeout(500) // answers take a moment before they answer
      await p.click(`[data-choice="${pick}"]`)
      const at = picks.indexOf(pick)
      if (at >= 0) picks.splice(at, 1) // each asked-for answer is used once
      await p.waitForTimeout(250)
      continue
    }
    if (m === 'call' && !(await p.locator('.nh-talk').count())) {
      // (DEV 0.0.8) mother rings while something else goes on: the path says what to do
      await (p.onCall ? p.onCall() : answerCall(p))
      continue
    }
    if (await p.locator('.nh-talk').count()) await p.keyboard.press('Space')
    else if (m === 'gaze') {
      // a sky looked at: a moment, then back (E)
      gazed++
      if (gazed > 8) (await p.keyboard.press('e'), (gazed = 0))
    } else if (m === 'scenic') {
      // the view again ("a little longer"): back out once the way back is offered
      if (await p.locator('.nh-scenic[data-ready="yes"] [data-scenic="exit"]:not([disabled])').count()) (gazed++, gazed > 6 && (await p.keyboard.press('Escape'), (gazed = 0)))
    } else if (m === 'cut') await p.waitForTimeout(200)
    await p.waitForTimeout(260)
  }
  throw new Error(`the talk never ended (mode ${await nowMode(p)})`)
}
// talks that come by themselves on the way (him, a passer-by): read through, then walk on
async function goTo(p, key, id, timeout = 100000) {
  const t0 = Date.now()
  let tries = 0
  const at = () => p.evaluate(() => document.querySelector('.nh-prompt')?.dataset.target || null)
  for (;;) {
    if (Date.now() - t0 > timeout) throw new Error(`never reached ${id}`)
    if (await p.locator('.nh-stage').getAttribute('data-panel')) await closePanels(p)
    if ((await nowMode(p)) !== 'play') {
      await readTo(p, [], { allow: ['stay', 'river', 'together'] })
      continue
    }
    // 24 s of walking one way, uninterrupted, is more than the longest place (2400 px at
    // about 180 px/s): it is behind
    if (tries >= 6) (key = key === 'd' ? 'a' : 'd'), (tries = 0)
    await p.keyboard.down(key)
    let hit = false
    let whole = true
    for (const t1 = Date.now(); Date.now() - t1 < 4000; await p.waitForTimeout(25)) {
      if ((await at()) === id) {
        hit = true
        break
      }
      if ((await nowMode(p)) !== 'play') {
        whole = false
        break
      }
    }
    if (whole && !hit) tries++
    await p.keyboard.up(key)
    await p.waitForTimeout(300)
    if (hit || (await p.locator(`.nh-prompt[data-target="${id}"]`).count())) return
    if ((await nowMode(p)) === 'play' && (await p.locator('.nh-prompt em').count()) && (await reachable(p, id))) return
    // went past it (a slow frame): small steps back
    const back = key === 'd' ? 'a' : 'd'
    for (let i = 0; i < 8 && (await nowMode(p)) === 'play'; i++) {
      if ((await at()) === id || ((await p.locator('.nh-prompt em').count()) && (await reachable(p, id)))) return
      await p.keyboard.down(back)
      await p.waitForTimeout(60)
      await p.keyboard.up(back)
      await p.waitForTimeout(140)
    }
  }
}
const useOn = async (p, key, id) => (await goTo(p, key, id), await useAt(p, id))
const closePanels = async (p) => {
  for (let i = 0; i < 5 && (await p.locator('.nh-stage').getAttribute('data-panel')); i++) (await p.keyboard.press('Escape'), await p.waitForTimeout(200))
}
const mem = async (p) => Object.keys((await saved(p)).progress.memories || {})
const ev = async (p, id) => (await saved(p)).progress.events?.[id]?.state
const flagOf = async (p, f) => !!(await saved(p)).progress.flags?.[f]
const pickInBag = async (p, item) => {
  if ((await p.locator(`[data-item="${item}"]`).getAttribute('aria-pressed')) !== 'true') await p.click(`[data-item="${item}"]`)
}
const mixInBag = async (p, a, b) => (await pickInBag(p, a), await p.click('[data-do="pick-mix"]'), await p.click(`[data-item="${b}"]`), await p.click('[data-do="mix"]'))
const linkNotes = async (p, a, b) => {
  await p.click(`[data-clue="${a}"]`)
  await p.click(`[data-clue="${b}"]`)
  await p.click('[data-do="connect"]')
  await p.waitForTimeout(300)
}

// ---------------------------------------------------------------- EPISODE 07 (DEV 0.0.8)
// From the ride home to the chapter screen, one way of several:
//   all: everything there is; skip: straight home and to bed; wrong: a "not now" and a wrong
//   order first; refresh: the page reloaded at each step; touch: a phone held sideways (844x390)
const NIGHT_MEMS = ['memory_road_back_home', 'memory_store_before_closing', 'memory_mothers_voice', 'memory_fragments_of_today', 'memory_night_outside_window', 'memory_ordinary_day']
const { MOMENTS } = await import('../src/nothing-happened/systems/DayReflectionSystem.js')
const rankOf = (id) => MOMENTS.find((m) => m.id === id)?.rank ?? 99
const CALL_TOPICS = ['grandma', 'radio', 'office', 'roof', 'sky', 'minseok', 'hill', 'nothing']
async function answerCall(p, answer = 'night', topic) {
  await p.click('[data-call="answer"]')
  await p.waitForTimeout(400)
  await readTo(p, [topic, answer].filter(Boolean), { allow: [...CALL_TOPICS, 'love', 'night', 'tomorrow'] })
}
const reloadGame = async (p) => {
  await p.waitForTimeout(5600) // the autosave
  await p.reload()
  await mode(p, 'title')
  await settled(p)
  await p.click('text=이어하기')
  await p.waitForSelector('.nh-stage:is([data-mode="play"], [data-mode="dialogue"], [data-mode="call"], [data-mode="ending"], [data-mode="chapter"], [data-mode="cut"])', { timeout: 20000 })
  await settled(p).catch(() => {})
}
// by touch: the on-screen arrows, the E button, a tap on the words
// (the arrows go away while a call or a talk is on: a release then has nothing to release)
const touchHold = (p, side, type) =>
  p.evaluate(([s, t]) => document.querySelector(`[data-touch="${s}"]`)?.dispatchEvent(new PointerEvent(t, { pointerId: 31, pointerType: 'touch', isPrimary: true, bubbles: true })), [side, type])
async function touchRead(p, picks = [], allow = []) {
  for (let i = 0; i < 160; i++) {
    const m = await nowMode(p)
    if (m === 'play' && !(await p.locator('.nh-talk').count())) {
      await p.waitForTimeout(350)
      if ((await nowMode(p)) === 'play' && !(await p.locator('.nh-talk').count())) return
      continue
    }
    if (await p.locator('[data-choice]').count()) {
      const offered = await choicesNow(p)
      const pick = picks.find((c) => offered.includes(c)) || allow.find((c) => offered.includes(c))
      if (!pick) throw new Error(`touch: a choice nobody asked for: ${offered}`)
      await p.waitForTimeout(500)
      await p.tap(`[data-choice="${pick}"]`)
      if (picks.includes(pick)) picks.splice(picks.indexOf(pick), 1)
    } else if (m === 'call' && !(await p.locator('.nh-talk').count())) {
      await (p.onCall ? p.onCall() : p.tap('[data-call="later"]'))
    } else if (await p.locator('.nh-talk').count()) await p.tap('.nh-talk__text').catch(() => {})
    await p.waitForTimeout(300)
  }
  throw new Error(`touch: the talk never ended (${await nowMode(p)})`)
}
async function touchGo(p, side, id, timeout = 90000) {
  const t0 = Date.now()
  const at = () => p.evaluate(() => document.querySelector('.nh-prompt')?.dataset.target || null)
  let flips = 0
  for (;;) {
    if (Date.now() - t0 > timeout) throw new Error(`touch: never reached ${id}`)
    if ((await nowMode(p)) !== 'play') {
      await touchRead(p, [], ['nothing', 'night', 'stay'])
      continue
    }
    if (await at() === id) return
    await touchHold(p, side, 'pointerdown')
    let whole = true
    for (const t1 = Date.now(); Date.now() - t1 < 5000; await p.waitForTimeout(25)) {
      if ((await at()) === id) break
      if ((await nowMode(p)) !== 'play') (whole = false)
      if (!whole) break
    }
    await touchHold(p, side, 'pointerup')
    await p.waitForTimeout(300)
    if ((await at()) === id) return
    for (let i = 0; i < 4 && (await p.locator('.nh-prompt em').count()); i++) {
      await p.tap('[data-touch="next"]')
      await p.waitForTimeout(150)
      if ((await at()) === id) return
    }
    if (whole && ++flips % 3 === 0) side = side === 'right' ? 'left' : 'right'
  }
}
const NIGHT_START = {} // path A's own save at the night street (B, D, E go on from it)
async function nightPlay(p, how, log = {}, name = how, { fromStreet = false } = {}) {
  const touch = how === 'touch'
  const all = how === 'all'
  const wrong = how === 'wrong'
  const refresh = how === 'refresh'
  const N = (log.night = { how, steps: [], refreshed: [] })
  const step = (s) => N.steps.push(s)
  const F = async (no, label) => all && (await shot(p, `F${no}-${label}`))
  const go = touch ? (k, id) => touchGo(p, k === 'd' ? 'right' : 'left', id) : (k, id) => goTo(p, k, id)
  const use = async (k, id) => (await go(k, id), touch ? await p.tap('[data-touch="interact"]') : await useAt(p, id))
  const read = (picks = [], allow = []) => (touch ? touchRead(p, picks, allow) : readTo(p, picks, { allow }))
  const tapOr = (sel) => (touch ? p.tap(sel) : p.click(sel))
  const again = async (where) => {
    if (!refresh) return
    await reloadGame(p)
    N.refreshed.push(where)
  }
  // mother's call, whenever it comes: by the path's way
  let calls = 0
  p.onCall = async () => {
    calls++
    if (all) {
      await F('11', 'night-call-ring')
      await p.click('[data-call="answer"]')
      await p.waitForTimeout(700)
      await F('12', 'night-call-talk')
      await readTo(p, ['grandma', 'love'], { allow: CALL_TOPICS })
      step('call: answered')
    } else if (wrong) {
      await p.click('[data-call="decline"]')
      step('call: not today')
    } else if (refresh && !N.refreshed.includes('ringing')) {
      await reloadGame(p) // the same call rings again, once
      N.refreshed.push('ringing')
      await mode(p, 'call', 8000)
      await p.click('[data-call="later"]')
      step('call: rang again after a refresh; later')
    } else if (touch) {
      await p.tap('[data-call="answer"]')
      await touchRead(p, ['nothing', 'night'], CALL_TOPICS)
      step('call: answered by touch')
    } else {
      await p.click('[data-call="later"]')
      step('call: later')
    }
  }
  try {
    // the ride: words on a dark screen, then the street at night and its title, once
    // (watched from the start: the title comes and goes while the ride is still being waited for)
    const title = fromStreet ? null : p.waitForSelector('.nh-caption:has-text("EPISODE 07")', { timeout: 60000 })
    title?.catch(() => {})
    for (let i = 0; i < 60 && !(await flagOf(p, 'ep7:start')); i++) {
      if ((await p.locator('.nh-talk').count()) && !(await p.locator('[data-choice]').count())) await p.keyboard.press('Space')
      await p.waitForTimeout(400)
    }
    assert.ok(await flagOf(p, 'ep7:start'), 'never went home')
    await inScene(p, 'neighborhood', 30000)
    if (all) (await p.waitForSelector('[data-passage="home"]', { timeout: 8000 }).catch(() => {}), await F('01', 'night-ride'))
    if (!fromStreet) {
      await title
      await F('02', 'night-title')
      await p.waitForTimeout(2800)
    }
    await read()
    step(fromStreet ? 'the street at night (from path A\'s save)' : 'home: the ride, EPISODE 07')
    await F('03', 'night-street')
    if (all) {
      await p.waitForTimeout(5600)
      NIGHT_START.save = await saved(p)
      if (process.env.PATHS_KEEP) writeFileSync(join(process.env.PATHS_KEEP, 'A-night-street.json'), JSON.stringify(NIGHT_START.save))
    }
    await again('street')
    if (!['skip'].includes(how)) {
      // the shop before it closes
      await use('a', 'store-door')
      await inScene(p, 'convenience_store')
      await mode(p, 'dialogue', 12000)
      await p.waitForTimeout(700)
      await F('04', 'night-store-hello')
      if (refresh) {
        await readTo(p, ['drink'], { allow: ['snack', 'radio', 'bye'] })
        await again('shop')
      } else await read(wrong ? ['bye'] : touch ? ['snack'] : ['radio'], ['drink', 'snack', 'bye'])
      await F('05', 'night-store-after')
      if (all) for (const id of ['store-mop', 'radio', 'ledger']) (await use('d', id), await p.waitForTimeout(300), await closePanels(p), await read())
      step(`the shop: ${(await saved(p)).progress.events.event_night_store_2026?.state}`)
      await use('a', 'store-door')
      await read()
      await inScene(p, 'neighborhood')
      await read()
    }
    if (all || wrong || touch) {
      await go('a', 'npc:grandma')
      if (touch) await p.tap('[data-touch="interact"]')
      else await useAt(p, 'npc:grandma')
      await p.waitForTimeout(800)
      await F('06', 'night-grandma')
      await read()
      step('grandma at night')
    }
    await use('a', 'building')
    await read()
    await inScene(p, 'hallway')
    await read()
    await F('07', 'night-hallway')
    if (all) (await use('a', 'window'), await read())
    await use('a', 'home-door')
    await read()
    await inScene(p, 'bedroom')
    await p.waitForTimeout(1200)
    await read()
    await F('08', 'night-room-arrive')
    assert.equal(await p.locator('.nh-stage[data-panel="lock"]').count(), 0)
    step('home: "다녀왔습니다."')
    if (all) {
      for (const [k, id, picks] of [['a', 'light-switch'], ['a', 'fridge', ['drink']], ['a', 'bag-drop'], ['a', 'coat-hang']]) {
        await use(k, id)
        await p.waitForTimeout(300)
        await read(picks || [], ['drink', 'leave'])
        if (id === 'light-switch') await F('09', 'night-room-light')
      }
      await use('d', 'light-switch') // and off again: the lamp is enough
      await read()
      await use('a', 'desk')
      await read(['lamp-on'], ['leave'])
      await p.waitForTimeout(800)
      await F('10', 'night-room-lamp')
      step('the room: light, water, bag, coat, lamp')
    }
    // the call comes within a quarter of a minute of coming in, if not already
    for (let i = 0; i < 60 && !calls && (await ev(p, 'event_mother_call_night_2026')) === 'not_started'; i++) {
      if ((await nowMode(p)) === 'call') await p.onCall()
      else await p.waitForTimeout(500)
    }
    if ((await nowMode(p)) === 'call') await p.onCall()
    await read()
    if (all) await F('13', 'night-call-goodbye')
    if (wrong) {
      // "not today", then from the phone after all
      await use('a', 'phone')
      await read(['call', 'nothing', 'tomorrow'], CALL_TOPICS)
      assert.equal(await ev(p, 'event_mother_call_night_2026'), 'talked')
      step('call: called back from the phone')
    }
    await again('room')
    if (all || touch) {
      await use('a', 'window')
      // (not read(): it would also step out of the view)
      for (let i = 0; i < 30 && !(await p.locator('[data-choice="look"]').count()); i++) (touch ? await p.tap('.nh-talk__text').catch(() => {}) : await p.keyboard.press('Space'), await p.waitForTimeout(300))
      await p.waitForTimeout(500)
      await tapOr('[data-choice="look"]')
      await mode(p, 'scenic', 8000)
      await p.waitForSelector('.nh-scenic[data-ready="yes"]', { timeout: 10000 })
      await p.waitForTimeout(1500)
      await F('14', 'night-window-view')
      assert.equal(await p.locator('[data-scenic="photo"]').count(), 0, 'no photo of the night view')
      if (touch) await p.tap('[data-scenic="exit"]')
      else await p.keyboard.press('e')
      await read()
      step('the window at night')
    }
    if (all || wrong) {
      await use('d', 'sketchbook')
      await read(['record', all ? 'view' : 'nothing'], ['people', 'nothing', 'view'])
      await panel(p, 'sketch-page')
      await F('15', 'night-sketch-page')
      await closePanels(p)
      await read()
      await use('d', 'sketchbook')
      await read(['trace'])
      await panel(p, 'day-trace')
      await F('16', 'night-trace')
      const ids = (await p.locator('[data-moment]').evaluateAll((b) => b.map((x) => x.dataset.moment))).sort((a, b) => rankOf(a) - rankOf(b))
      if (wrong) {
        // later before earlier first: only "try again", nothing lost
        await p.click(`[data-moment="${ids.at(-1)}"]`)
        await p.click(`[data-moment="${ids[0]}"]`)
        await p.click('[data-do="trace"]')
        await p.waitForTimeout(300)
        assert.equal(await ev(p, 'event_day_reflection_2026'), 'tried')
        await p.click('[data-do="trace-clear"]')
        log.wrongs?.push('the day: out of order first')
      }
      const pick = ids.length <= 4 ? ids : [ids[0], ids[Math.floor(ids.length / 3)], ids[Math.floor((2 * ids.length) / 3)], ids.at(-1)]
      for (const id of pick) await p.click(`[data-moment="${id}"]`)
      await p.click('[data-do="trace"]')
      await p.waitForTimeout(600)
      await F('17', 'night-trace-done')
      assert.equal(await ev(p, 'event_day_reflection_2026'), 'kept')
      await closePanels(p)
      await read()
      step(`the day in order: ${pick.join(' > ')}`)
    }
    if (all) {
      await p.keyboard.press('n')
      await panel(p, 'notebook')
      await p.click('[data-page="today"]')
      await p.waitForSelector('[data-today]')
      assert.ok((await p.locator('[data-today] [data-entry]').count()) >= 5)
      await p.waitForTimeout(900)
      await F('18', 'night-notebook-today')
      await closePanels(p)
      step('the notebook: today')
    }
    // to bed
    await use('a', 'bed')
    await read(['sleep'], [])
    await panel(p, 'sleep')
    await F('19', 'night-sleep-ask')
    if (wrong) {
      await tapOr('.nh-sleep button:has-text("조금 더 있다가 잔다")')
      await read()
      assert.ok(!(await saved(p)).progress.objects.chapter_01, 'not asleep')
      await use('a', 'bed')
      await read(['sleep'], [])
      await panel(p, 'sleep')
      log.refused?.push('sleep: "a little longer" first')
    }
    await tapOr('.nh-sleep button:has-text("이제 잠든다")')
    await mode(p, 'ending', 8000)
    step('asleep')
    const keys = await p.evaluate((k) => Object.keys(localStorage).filter((x) => x.startsWith(`${k}:backup-chapter01`)), KEY)
    assert.ok(keys.length >= 1, 'a copy of the save before the ending')
    if (refresh) {
      await p.waitForTimeout(3000)
      await reloadGame(p)
      N.refreshed.push('ending')
      await mode(p, 'ending', 8000)
    }
    if (all) {
      const t0 = Date.now()
      for (const [no, st, label] of [['22', 'date', 'ending-date'], ['23', 'line', 'ending-line'], ['24', 'end', 'ending-end'], ['25', 'next', 'ending-next']]) {
        if (st === 'date') (await p.waitForTimeout(2500), await F('20', 'ending-room'), await p.waitForTimeout(8000), await F('21', 'ending-window'))
        await p.waitForSelector(`[data-ending="${st}"]`, { timeout: 30000 })
        await p.waitForTimeout(2600)
        await F(no, label)
      }
      await mode(p, 'chapter', 30000)
      N.endingSeconds = Math.round((Date.now() - t0) / 1000)
      assert.ok(N.endingSeconds >= 20 && N.endingSeconds <= 55, `the ending took ${N.endingSeconds} s`)
      assert.equal(await p.locator('text=AI ON').count(), 0)
    } else {
      await p.waitForTimeout(1500)
      if (touch) await p.tap('.nh-skip')
      else await p.keyboard.press('e')
      await mode(p, 'chapter', 10000)
    }
    step('the chapter screen')
    await p.waitForTimeout(1300)
    await F('26', 'chapter-complete')
    assert.ok(await p.locator('.nh-chapter button:has-text("2029")').isDisabled())
    if (all) {
      await p.click('.nh-chapter button:has-text("오늘의 기록 보기")')
      await panel(p, 'day-record')
      await p.waitForTimeout(900)
      await F('27', 'day-record')
      await closePanels(p)
      await p.click('.nh-chapter button:has-text("엔딩 다시 보기")')
      await mode(p, 'ending', 8000)
      await p.waitForTimeout(1500)
      await p.keyboard.press('e')
      await mode(p, 'chapter', 10000)
      step('the ending again, skipped')
    }
    await again('chapter')
    if (refresh) await mode(p, 'chapter', 10000)
    const end = (await saved(p)).progress
    const mems = Object.keys(end.memories).filter((m) => NIGHT_MEMS.includes(m))
    N.memories = mems
    const want = { all: NIGHT_MEMS, skip: ['memory_road_back_home', 'memory_ordinary_day'], wrong: ['memory_road_back_home', 'memory_store_before_closing', 'memory_mothers_voice', 'memory_fragments_of_today', 'memory_ordinary_day'] }[how]
    if (want) assert.deepEqual(mems.slice().sort(), want.slice().sort(), `${how}: ${mems}`)
    assert.ok(end.objects.chapter_01.chapterCompleted && end.objects.chapter_01.endingSeen)
    for (const [k, v] of Object.entries(OTHERS)) assert.equal(await p.evaluate((a) => localStorage.getItem(a), k), v)
    if (!all) await shot(p, `P-night-${name}-chapter`)
    return N
  } finally {
    p.onCall = null
  }
}
async function pathPlay(name, wrong) {
  const p = await open({ width: 1920, height: 1080 })
  const log = (pathLog[name] = { parts: [], memories: 0, wrongs: [], refused: [], errors: [] })
  const from = process.env.PATHS_FROM ? PATH_PARTS.indexOf(process.env.PATHS_FROM) : 0
  const part = async (id, fn) => {
    if (PATH_PARTS.indexOf(id) < from) return
    await fn()
    log.parts.push(id)
    if (process.env.PATHS_KEEP) {
      await p.waitForTimeout(5600) // the autosave
      writeFileSync(join(process.env.PATHS_KEEP, `${name}-${id}.json`), JSON.stringify(await saved(p)))
    }
  }
  try {
    await p.goto(SITE)
    await p.evaluate(([o, k]) => { for (const [a, b] of Object.entries(o)) localStorage.setItem(a, b); localStorage.removeItem(k) }, [OTHERS, KEY])
    if (from > 0) {
      const keep = JSON.parse(readFileSync(join(process.env.PATHS_KEEP, `${name}-${PATH_PARTS[from - 1]}.json`), 'utf8'))
      await p.evaluate(([k, v]) => localStorage.setItem(k, JSON.stringify(v)), [KEY, keep])
      await p.goto(`${SITE}${GAME}`)
      await mode(p, 'title')
      await settled(p)
      await p.click('text=이어하기')
      await p.waitForSelector('.nh-stage:is([data-mode="play"], [data-mode="dialogue"])', { timeout: 20000 })
      await settled(p)
    } else {
      await p.goto(`${SITE}${GAME}`)
      await mode(p, 'title')
      await settled(p)
      await p.click('text=새로운 이야기')
      await mode(p, 'intro')
      await mode(p, 'alarm', 20000)
      await p.waitForTimeout(300)
      await p.keyboard.press('e')
      await mode(p, 'play')
      await settled(p)
    }
    // ---- EPISODE 01 평범한 아침
    await part('room', async () => {
      if (!wrong) {
        // the phone: an answer to mother
        await p.keyboard.press('Tab')
        await p.waitForSelector('.nh-phone')
        await p.click('[data-app="messages"]')
        const threads = await p.locator('[data-thread]').evaluateAll((t) => t.map((x) => x.dataset.thread))
        await p.click(`[data-thread="${threads.includes('mother') ? 'mother' : threads[0]}"]`)
        if (await p.locator('[data-reply]').count()) await p.click('[data-reply]')
        await p.keyboard.press('Tab')
        // hints, all three
        await p.click('[data-tool="hint"]')
        for (let i = 0; i < 3; i++) await p.click('[data-do="ask"]')
        await p.keyboard.press('h')
        for (const [k, id] of [['a', 'bed'], ['d', 'phone'], ['d', 'window'], ['d', 'box'], ['d', 'clock']]) {
          await useOn(p, k, id)
          await p.waitForTimeout(400)
          await closePanels(p)
          await readTo(p)
        }
      }
      await useOn(p, 'd', 'desk')
      await panel(p, 'inspect')
      await spot(p, 'drawer')
      await spot(p, 'book')
      await spot(p, 'brass-key')
      await closePanels(p)
      await p.keyboard.press('i')
      await panel(p, 'inventory')
      await pickInBag(p, 'brass-key')
      await p.click('[data-do="hold"]')
      await p.keyboard.press('i')
      await useAt(p, 'desk')
      await p.waitForSelector('[data-view="drawer"]')
      for (const s of ['photo']) await spot(p, s)
      await p.click('[data-turn="back"]')
      await p.keyboard.press('Escape')
      await spot(p, 'note')
      await p.keyboard.press('Escape')
      await spot(p, 'notebook')
      await closePanels(p)
      await useOn(p, 'd', 'sketchbook')
      await p.click('[data-turn="page"]')
      await p.click('[data-turn="last"]')
      await closePanels(p)
      if (!wrong) (await useOn(p, 'd', 'fridge'), await p.waitForTimeout(300), await closePanels(p), await readTo(p))
      await p.keyboard.press('i')
      await panel(p, 'inventory')
      if (wrong) {
        await mixInBag(p, 'family-photo', 'hand-note')
        assert.match(await p.locator('.nh-bag__say').innerText(), /맞는 물건은 아닌/)
        log.wrongs.push('room: two things that do not go together')
      }
      await p.keyboard.press('n')
      await panel(p, 'notebook')
      if (wrong) {
        const other = (await p.locator('[data-clue]').evaluateAll((c) => c.map((x) => x.dataset.clue))).find((c) => !['photo-date', 'box-number'].includes(c))
        await linkNotes(p, 'photo-date', other)
        assert.ok((await p.locator('.nh-board span').innerText()).startsWith('아직은 이어지지 않는다'))
        log.wrongs.push('room: a wrong pair of notes')
      }
      await linkNotes(p, 'photo-date', 'box-number')
      await p.waitForSelector('.nh-board .is-ok')
      await closePanels(p)
      await useOn(p, 'a', 'box')
      await spot(p, 'dial')
      if (wrong) {
        for (const k of '1234') await p.keyboard.press(`Digit${k}`)
        await p.keyboard.press('Enter')
        await p.waitForSelector('[data-state="wrong"]')
        log.wrongs.push('room: the box, a wrong number')
        await p.waitForTimeout(900)
      }
      for (const k of '0905') await p.keyboard.press(`Digit${k}`)
      await p.keyboard.press('Enter')
      await p.waitForSelector('[data-view="inside"]', { timeout: 10000 })
      await spot(p, 'letter')
      await p.keyboard.press('Escape')
      await spot(p, 'drawing')
      await p.keyboard.press('Space')
      await p.keyboard.press('Escape')
      await spot(p, 'door-key')
      await closePanels(p)
      await useOn(p, 'd', 'door')
      await readTo(p)
      await inScene(p, 'hallway', 30000)
      if (!wrong) {
        await useOn(p, 'd', 'neighbour')
        await p.waitForTimeout(300)
        await closePanels(p)
        await readTo(p)
        await useOn(p, 'd', 'window')
        await p.waitForTimeout(300)
        await closePanels(p)
        await readTo(p)
      } else {
        // the wrong way: back home first, then out again
        await useOn(p, 'a', 'home-door')
        await inScene(p, 'bedroom')
        await useAt(p, 'door')
        await inScene(p, 'hallway')
        log.wrongs.push('hallway: back home, out again')
      }
      await useOn(p, 'd', 'stairs')
      await readTo(p)
      await inScene(p, 'neighborhood', 30000)
    })
    // ---- EPISODE 02 잠깐이면 되는데
    await part('street', async () => {
      await readTo(p)
      if (!wrong) for (const id of ['mailbox', 'alley', 'pole-notice', 'laundry-sign']) (await useOn(p, 'd', id), await p.waitForTimeout(300), await closePanels(p), await readTo(p))
      for (let i = 0; i < 4; i++) {
        await meetNpc(p, 'd', 'npc:grandma')
        await mode(p, 'dialogue')
        await p.waitForTimeout(700)
        if ((await p.locator('.nh-talk__who').innerText()) === '할머니') break
        await readTo(p, [], { allow: ['whale', 'bye', 'nothing'] })
      }
      if (wrong) {
        await readTo(p, ['decline'])
        log.refused.push('grandma: no, the first time')
        await p.keyboard.down('d')
        await p.waitForTimeout(500)
        await p.keyboard.up('d')
        await meetNpc(p, 'a', 'npc:grandma')
        await talkTill(p, '[data-choice="help"]')
        await p.click('[data-choice="help"]')
      } else {
        await talkTill(p, '[data-choice="what"]')
        await p.click('[data-choice="what"]')
        await talkTill(p, '[data-choice="help"]')
        await p.click('[data-choice="help"]')
      }
      await talkTill(p, '.nh-album')
      if (wrong) {
        await p.click('[data-photo="red-umbrella"]')
        await p.click('[data-pick]')
        assert.match(await p.locator('.nh-album__say').innerText(), /아니, 그 사진 말고/)
        await p.click('text=다른 사진 보기')
        log.wrongs.push('grandma: the wrong photo')
      }
      await p.click('[data-photo="yellow-umbrella"]')
      await p.click('[data-pick]')
      await readTo(p)
      assert.equal(await ev(p, 'event_grandmother_photo_2026'), 'completed')
    })
    // ---- EPISODE 03 고장 난 라디오
    await part('shop', async () => {
      await useOn(p, 'd', 'store-door')
      await inScene(p, 'convenience_store')
      await mode(p, 'dialogue', 12000) // his hello comes a moment after the door
      await p.waitForTimeout(700)
      if (wrong) {
        await readTo(p, ['busy'])
        log.refused.push('the shop: "busy", no help with the radio at first')
        await goTo(p, 'd', 'npc:owner').catch(async () => goTo(p, 'a', 'npc:owner'))
        await useAt(p, 'npc:owner')
        await readTo(p, ['radio-again', 'fix'])
      } else await readTo(p, ['old', 'fix'])
      if (!wrong) for (const id of ['store-window', 'store-clock', 'store-shelf', 'store-photo']) (await useOn(p, 'd', id), await p.waitForTimeout(300), await closePanels(p), await readTo(p))
      await useOn(p, 'd', 'battery-rack')
      await panel(p, 'inspect')
      await spot(p, 'aa-1')
      await spot(p, 'aa-2')
      await closePanels(p)
      await useOn(p, 'd', 'radio')
      await panel(p, 'inspect')
      await spot(p, 'power')
      await p.click('[data-turn="back"]')
      await spot(p, 'memo')
      await closePanels(p)
      await useOn(p, 'd', 'toolbox')
      await panel(p, 'inspect')
      await spot(p, 'screwdriver')
      await spot(p, 'cotton-swab')
      await closePanels(p)
      await useOn(p, 'd', 'coffee-corner')
      await panel(p, 'inspect')
      await spot(p, 'cloth')
      await closePanels(p)
      await p.keyboard.press('i')
      await panel(p, 'inventory')
      if (wrong) (await mixInBag(p, 'screwdriver', 'dry-cloth'), log.wrongs.push('the shop: screwdriver and cloth'))
      await mixInBag(p, 'cotton-swab', 'dry-cloth')
      await mixInBag(p, 'aa-battery-1', 'aa-battery-2')
      await closePanels(p)
      await useOn(p, 'a', 'radio')
      await panel(p, 'inspect')
      await p.click('[data-turn="back"]')
      await spot(p, 'cover')
      await spot(p, 'bay')
      await panel(p, 'radio')
      await p.click('[data-do="removeOld"]')
      await p.click('[data-do="clean"]')
      await p.click('[data-slot="slot1"] [data-do="insert"]')
      await p.click('[data-slot="slot2"] [data-do="insert"]')
      if (wrong) {
        // a battery the wrong way round: no power, until it is turned
        await p.click('[data-do="closeCover"]')
        await p.click('[data-mode="front"]')
        await p.click('[data-do="power"]')
        assert.match(await p.locator('.nh-radio__say').innerText(), /방향/)
        await p.click('[data-mode="bay"]')
        await p.click('[data-do="openCover"]')
        log.wrongs.push('the radio: a battery the wrong way round')
      }
      if ((await p.locator('[data-slot="slot2"]').getAttribute('data-dir')) !== 'L') await p.click('[data-slot="slot2"] [data-do="flip"]')
      await p.click('[data-do="closeCover"]')
      await p.click('[data-mode="antenna"]')
      await p.click('[data-do="antenna"]')
      await p.click('[data-mode="front"]')
      await p.keyboard.press('p')
      await p.waitForSelector('.nh-radio[data-playing="yes"]')
      for (let k = 0; k < 7; k++) await p.keyboard.press(k < 2 ? 'Shift+ArrowLeft' : 'ArrowLeft')
      await mode(p, 'dialogue', 10000)
      await readTo(p, [wrong ? 'long' : 'listen'], { allow: ['listen'] })
      assert.equal(await ev(p, 'event_radio_repair_2026'), 'repaired')
      if (!wrong) {
        await meetNpc(p, 'a', 'npc:owner')
        await readTo(p, ['photo'])
        log.parts.push('shop: the photo talk')
      }
      await meetNpc(p, 'a', 'npc:owner')
      await readTo(p, ['ledger'])
      await useOn(p, 'd', 'ledger')
      await panel(p, 'inspect')
      await p.click('[data-turn="receipts"]')
      await p.click('[data-turn="page"]')
      await spot(p, 'fix')
      await panel(p, 'lock')
      if (wrong) {
        for (const k of '5500') await p.keyboard.press(`Digit${k}`)
        await p.keyboard.press('Enter')
        await p.waitForSelector('.nh-lock[data-state="wrong"]')
        log.wrongs.push('the ledger: 5500')
        await p.waitForTimeout(900)
      }
      for (const k of '6000') await p.keyboard.press(`Digit${k}`)
      await p.keyboard.press('Enter')
      await mode(p, 'dialogue', 8000)
      await readTo(p)
      assert.equal(await ev(p, 'event_store_ledger_2026'), 'completed')
      await useOn(p, 'a', 'store-door')
      await readTo(p)
      await inScene(p, 'neighborhood')
      await readTo(p)
    })
    // ---- the rest of the street, and EPISODE 04 기다리는 사람들 (the stop)
    await part('stop', async () => {
      if (!wrong) {
        await useOn(p, 'd', 'sky')
        await mode(p, 'gaze')
        await p.waitForTimeout(2500)
        await p.keyboard.press('e')
        await mode(p, 'play')
        await useOn(p, 'd', 'swing')
        await p.waitForTimeout(400)
        await closePanels(p)
        await readTo(p)
      }
      await useOn(p, 'd', 'to-bus-stop')
      await inScene(p, 'bus_stop')
      await readTo(p)
      if (wrong) {
        // the wrong way: back to the street, then here again
        await useOn(p, 'a', 'to-street')
        await inScene(p, 'neighborhood')
        await readTo(p)
        await useOn(p, 'd', 'to-bus-stop')
        await inScene(p, 'bus_stop')
        await readTo(p)
        log.wrongs.push('the stop: back to the street first')
      }
      if (!wrong) {
        await p.keyboard.press('Tab')
        await p.click('[data-app="messages"]')
        await p.click('[data-thread="office"]')
        await p.keyboard.press('Tab')
      }
      await useOn(p, 'd', 'route-map')
      await panel(p, 'inspect')
      await closePanels(p)
      await useOn(p, 'd', 'wallet-spot')
      if (wrong) {
        await readTo(p, ['leave'])
        log.refused.push('the wallet: left where it was')
        await p.waitForTimeout(600)
        await useAt(p, 'wallet-spot')
        await readTo(p, ['pick'])
      } else await readTo(p, ['pick'])
      if (!wrong) {
        await p.keyboard.press('i')
        await panel(p, 'inventory')
        await pickInBag(p, 'wallet')
        await p.click('[data-do="look"]')
        await panel(p, 'inspect')
        for (const s of ['scratch', 'inside', 'cat']) await spot(p, s)
        await closePanels(p)
      }
      await meetNpc(p, 'a', 'npc:commuter-man')
      // he has to say what it looks like before it is handed back
      await readTo(p, ['describe'], { allow: ['return'] })
      if (!(await saved(p)).progress.items?.wallet?.used) {
        await meetNpc(p, 'a', 'npc:commuter-man')
        await readTo(p, ['return'])
      }
      assert.ok(!(await saved(p)).progress.items?.wallet || (await saved(p)).progress.items.wallet.used, 'the wallet went back')
      await useOn(p, 'd', 'stop-bench')
      if (wrong) (await readTo(p, ['stand']), log.refused.push('the bench: stood'))
      else await readTo(p, ['sit', 'more', 'up'], { allow: ['up'] })
      if (!wrong) (await useOn(p, 'd', 'stop-sky'), await mode(p, 'gaze'), await p.waitForTimeout(2500), await p.keyboard.press('e'), await mode(p, 'play'))
      await useOn(p, wrong ? 'd' : 'a', 'stop-sign')
      await readTo(p, ['wait'])
      // a bus that is not the 23 may come first: not boarded
      for (let i = 0; i < 10; i++) {
        const s = await stopState(p)
        if (s.bus?.state === 'STOPPED' && (await p.locator('.nh-prompt').count())) break
        await p.waitForTimeout(1000)
      }
      await waitForBus(p, 23)
      await useOn(p, 'a', 'bus-door')
      if (wrong) {
        await readTo(p, ['wait'])
        log.refused.push('the 23: not yet (waited for the next one)')
        await waitForBus(p, 23)
        await goTo(p, 'a', 'bus-door').catch(() => goTo(p, 'd', 'bus-door'))
        await useAt(p, 'bus-door')
      }
      await readTo(p, ['board'])
      await inScene(p, 'city_bus')
      await readTo(p)
    })
    await part('bus', async () => {
      if (!wrong) {
        await useOn(p, 'a', 'bus-window')
        await mode(p, 'gaze')
        await p.waitForTimeout(2500)
        await p.keyboard.press('e')
        await mode(p, 'play')
      }
      await useOn(p, 'a', 'bus-seat')
      if (wrong) (await readTo(p, ['stand']), log.refused.push('the seat: stood'))
      else {
        await readTo(p, ['sit'])
        for (let i = 0; i < 80 && !(await p.locator('[data-choice="yield"]').count()); i++) {
          if (await p.locator('.nh-talk').count()) await p.keyboard.press('Space')
          await p.waitForTimeout(300)
        }
        await readTo(p, ['yield'])
      }
      await useOn(p, 'd', 'route-board')
      await panel(p, 'inspect')
      await spot(p, 'skip')
      await readTo(p, ['go'])
      await useOn(p, 'a', 'bus-bell')
      await readTo(p)
      await p.waitForFunction((k) => JSON.parse(localStorage.getItem(k)).progress.objects['city-bus'].stage === 'arrived', KEY, { timeout: 30000 })
      await readTo(p)
      await useOn(p, 'a', 'back-door')
      await inScene(p, 'industrial_district_stop')
      await p.waitForTimeout(2500)
      await readTo(p)
      if (!wrong) for (const [k, id] of [['a', 'industrial-sign'], ['d', 'estate-sky'], ['d', 'estate-map']]) (await useOn(p, k, id), await p.waitForTimeout(300), await closePanels(p), await readTo(p))
      await useOn(p, 'd', 'company-door')
      await readTo(p)
      await inScene(p, 'company_lobby')
    })
    // ---- EPISODE 05 오늘도 출근
    await part('office', async () => {
      await p.waitForTimeout(2600)
      await readTo(p)
      if (!wrong) for (const id of ['lobby-window', 'lobby-desk', 'lobby-board']) (await useOn(p, 'd', id), await p.waitForTimeout(300), await closePanels(p), await readTo(p))
      if (wrong) {
        // out again before the day: not yet
        await useOn(p, 'a', 'lobby-door')
        await readTo(p)
        if ((await saved(p)).progress.scene !== 'company_lobby') throw new Error('let out before work')
        log.wrongs.push('the lobby: out before work (not yet)')
      }
      await useOn(p, 'd', 'lobby-lift')
      await readTo(p)
      await inScene(p, 'company_office')
      await readTo(p)
      // 지훈 and his joke
      await meetNpc(p, 'd', 'npc:jihoon')
      await readTo(p, [wrong ? 'later' : 'why'])
      if (wrong) log.refused.push('지훈: "later" (no joke)')
      if (!wrong) for (const [k, id] of [['a', 'office-whiteboard'], ['a', 'office-water'], ['d', 'office-plant'], ['d', 'office-clock']]) (await useOn(p, k, id), await p.waitForTimeout(300), await closePanels(p), await readTo(p))
      if (wrong) {
        // the meeting room before anything is printed: not yet
        await useOn(p, 'd', 'meeting-door')
        await readTo(p)
        if ((await saved(p)).progress.scene === 'company_meeting_room') await inScene(p, 'company_meeting_room')
        if ((await saved(p)).progress.scene === 'company_meeting_room') (await readTo(p), await useOn(p, 'a', 'meeting-out'), await inScene(p, 'company_office'), await readTo(p))
        log.wrongs.push('the meeting room before the report')
        // the roof before lunch: locked
        await useOn(p, 'a', 'roof-door')
        await readTo(p)
        assert.equal((await saved(p)).progress.scene, 'company_office')
        log.wrongs.push('the roof before lunch (locked)')
      }
      await useOn(p, wrong ? 'd' : 'a', 'my-desk')
      await readTo(p)
      await panel(p, 'inspect')
      await pcSpot(p, 'mail')
      await p.click('[data-turn="desktop"]').catch(async () => p.locator('.nh-close button:has-text("바탕화면")').click())
      await pcSpot(p, 'data')
      await closePanels(p)
      await readTo(p)
      await meetNpc(p, 'd', 'npc:yuna')
      await readTo(p)
      await useOn(p, 'a', 'my-desk')
      await panel(p, 'inspect')
      await pcSpot(p, 'data')
      await pcSpot(p, 'raw')
      await p.locator('.nh-close button:has-text("폴더로")').click()
      await p.locator('.nh-close button:has-text("바탕화면")').click()
      await pcSpot(p, 'report')
      await p.locator('.nh-close button:has-text("바탕화면")').click()
      if (wrong) {
        // fixing before knowing why: not yet
        await pcSpot(p, 'report')
        log.wrongs.push('the report: fix before knowing why')
        await p.locator('.nh-close button:has-text("바탕화면")').click().catch(() => {})
      }
      await pcSpot(p, 'compare')
      await p.locator('.nh-close button:has-text("바탕화면")').click()
      await pcSpot(p, 'history')
      await closePanels(p)
      await readTo(p)
      if (!wrong) {
        await meetNpc(p, 'd', 'npc:seojun')
        await readTo(p, ['okay'])
      }
      await p.keyboard.press('n')
      await panel(p, 'notebook')
      await linkNotes(p, 'report-table', 'data-raw')
      if (wrong) {
        await linkNotes(p, 'numbers-off', 'lead-mail')
        assert.ok(!(await p.locator('.nh-board .is-ok').count()) || (await p.locator('.nh-board span').innerText()).startsWith('아직은'), 'a wrong pair was taken')
        log.wrongs.push('the notebook: numbers and the mail (no)')
      }
      await linkNotes(p, 'numbers-off', wrong ? 'history-blank-row' : 'seojun-said')
      await closePanels(p)
      await readTo(p)
      await useOn(p, wrong ? 'a' : 'a', 'my-desk').catch(async () => useOn(p, 'd', 'my-desk'))
      await panel(p, 'inspect')
      await pcSpot(p, 'report')
      await pcSpot(p, 'fix')
      await pcSpot(p, 'print')
      await closePanels(p)
      await readTo(p)
      await useOn(p, 'd', 'printer')
      await panel(p, 'inspect')
      if (wrong) {
        // opened and shut again with the paper still caught: still jammed
        await pcSpot(p, 'cover')
        await pcSpot(p, 'close')
        await readTo(p)
        assert.notEqual(await ev(p, 'event_office_printer_2026'), 'fixed')
        log.wrongs.push('the printer: shut with the paper still in')
        if (!(await p.locator('.nh-stage').getAttribute('data-panel'))) await useOn(p, 'd', 'printer')
      }
      await pcSpot(p, 'cover')
      await pcSpot(p, 'paper')
      await pcSpot(p, 'close')
      await readTo(p)
      assert.equal(await ev(p, 'event_office_printer_2026'), 'fixed')
      await useOn(p, 'd', 'meeting-door')
      await inScene(p, 'company_meeting_room')
      await readTo(p, [wrong ? 'row' : 'shift', wrong ? 'desk' : 'stew'])
      await inScene(p, 'company_office')
      await readTo(p)
      if (!wrong) {
        await useOn(p, 'a', 'break-door')
        await inScene(p, 'company_break_room')
        await readTo(p)
        for (const id of ['break-board', 'break-window', 'break-fridge', 'break-vending']) (await useOn(p, 'd', id), await p.waitForTimeout(300), await closePanels(p), await readTo(p))
        await meetNpc(p, 'a', 'npc:yuna')
        await readTo(p, ['make'])
        await useOn(p, 'a', 'break-out')
        await inScene(p, 'company_office')
        await readTo(p)
        await useOn(p, 'a', 'roof-door')
        await inScene(p, 'company_rooftop')
        await readTo(p)
        for (const id of ['roof-unit', 'roof-rail', 'roof-chair', 'roof-pots']) (await useOn(p, 'd', id), await p.waitForTimeout(300), await closePanels(p), await readTo(p))
        await useOn(p, 'a', 'roof-out')
        await inScene(p, 'company_office')
        await readTo(p)
      } else {
        await useOn(p, 'a', 'break-door')
        await inScene(p, 'company_break_room')
        await readTo(p)
        await meetNpc(p, 'd', 'npc:yuna')
        await readTo(p, ['no'])
        log.refused.push('유나: no coffee')
        await useOn(p, 'a', 'break-out')
        await inScene(p, 'company_office')
        await readTo(p)
      }
      await useOn(p, 'd', 'my-desk')
      await panel(p, 'inspect')
      for (const id of ['minutes', 'final', 'retest']) await pcSpot(p, id)
      await closePanels(p)
      await readTo(p)
      for (let i = 0; i < 20 && !(await flagOf(p, 'office:done')); i++) await p.waitForTimeout(500)
      assert.ok(await flagOf(p, 'office:done'), 'the working day ended')
      await useOn(p, 'a', 'office-lift')
      await readTo(p)
      await inScene(p, 'company_lobby')
      await useOn(p, 'a', 'lobby-door')
      await readTo(p)
      await inScene(p, 'industrial_district_stop')
    })
    // ---- EPISODE 06 그냥 예뻐서
    await part('evening', async () => {
      // the title (already gone if this part was started from a kept save after a pause)
      if (await p.locator('.nh-caption h2').count()) assert.equal(await p.locator('.nh-caption h2').innerText(), '그냥 예뻐서')
      assert.ok(await flagOf(p, 'evening:start'))
      await readTo(p)
      await p.keyboard.press('Tab')
      await p.click('[data-app="messages"]')
      await p.click('[data-thread="minseok-evening"]')
      if (wrong) log.refused.push('his message: not answered')
      else await p.click('[data-reply="meet"]')
      await p.keyboard.press('Tab')
      await useOn(p, 'd', 'to-shops')
      await readTo(p)
      await inScene(p, 'evening_shopping_street')
      await readTo(p)
      if (!wrong) for (const id of ['restaurant', 'old-stationery']) (await useOn(p, 'd', id), await p.waitForTimeout(300), await closePanels(p), await readTo(p))
      await meetNpc(p, 'd', 'npc:friend_minseok')
      await readTo(p, [wrong ? 'walk' : 'together', 'fishcake', 'together'], { allow: ['together'] })
      // the old photo comes with him
      await p.keyboard.down('d')
      await p.waitForSelector('.nh-stage[data-mode="dialogue"]', { timeout: 20000 }).catch(() => {})
      await p.keyboard.up('d')
      await readTo(p)
      await p.keyboard.press('i')
      await panel(p, 'inventory')
      await pickInBag(p, 'old-photo')
      await p.click('[data-do="look"]')
      await panel(p, 'inspect')
      await spot(p, 'tank')
      await spot(p, 'compare')
      await panel(p, 'photo-compare')
      await p.click('[data-photo-spot="tank"]')
      if (await p.locator('[data-compare-hint]').count()) await p.click('[data-compare-hint]')
      await closePanels(p)
      await readTo(p)
      if (!(await flagOf(p, 'minseok:with'))) throw new Error('he is not along')
      // the wrong road (both paths take it: C on purpose first, A to see it)
      await useOn(p, 'a', 'alley-in').catch(async () => useOn(p, 'd', 'alley-in'))
      await inScene(p, 'back_alley_lot')
      await p.keyboard.down('d')
      await p.waitForSelector('.nh-stage[data-mode="dialogue"]', { timeout: 15000 }).catch(() => {})
      await p.keyboard.up('d')
      await readTo(p)
      if (wrong) log.wrongs.push('the evening: the wrong road (the lot)')
      await useOn(p, 'a', 'to-shops')
      await inScene(p, 'evening_shopping_street')
      await readTo(p)
      await useOn(p, 'd', 'to-crossing')
      await inScene(p, 'railway_crossing')
      await readTo(p)
      if (!wrong) (await useOn(p, 'd', 'florist'), await panel(p, 'inspect'), await spot(p, 'old-letters'), await closePanels(p), await readTo(p))
      await goTo(p, 'd', 'crossing-sign')
      await readTo(p)
      await useOn(p, 'd', 'crossing')
      // the train passes between two halves of the talk: read on until the river
      const picks = ['river']
      for (let i = 0; i < 120 && (await saved(p)).progress.scene !== 'riverside_walk'; i++) {
        if ((await p.locator('.nh-talk').count()) || (await nowMode(p)) !== 'play') await readTo(p, picks)
        else if (await p.locator('.nh-prompt[data-target="crossing"]').count()) (await p.keyboard.press('e'), await p.waitForTimeout(400))
        else await p.waitForTimeout(250)
      }
      await inScene(p, 'riverside_walk', 30000)
      await readTo(p)
      if (!wrong) (await useOn(p, 'd', 'water-look'), await p.waitForTimeout(300), await closePanels(p), await readTo(p))
      await useOn(p, 'd', 'to-hill')
      await readTo(p)
      await inScene(p, 'sunset_hill', 30000)
    })
    await part('hill', async () => {
      await readTo(p)
      await goTo(p, (await saved(p)).progress.player.x > 560 ? 'a' : 'd', 'hill-view')
      // "그냥 예뻐서": standing here a little, the moment comes and the view with it
      for (let i = 0; i < 80 && (await nowMode(p)) !== 'scenic'; i++) {
        const m = await nowMode(p)
        if (m === 'dialogue') await readTo(p, [], { allow: ['stay'] }).catch(() => {})
        else if (m === 'play' && i > 30 && (await p.locator('.nh-prompt[data-target="hill-view"]').count())) await p.keyboard.press('e')
        await p.waitForTimeout(250)
      }
      await mode(p, 'scenic', 5000)
      await p.waitForSelector('.nh-scenic[data-ready="yes"]', { timeout: 10000 })
      if (!wrong) {
        await p.click('[data-scenic="photo"]')
        await p.waitForTimeout(800)
      }
      await p.keyboard.press('Escape')
      await readTo(p, wrong ? ['stay', 'go'] : ['go'], { allow: ['go'] })
      if (wrong) log.refused.push('the hill: "a little longer" first')
      for (let i = 0; i < 40 && (await saved(p)).progress.scene === 'sunset_hill'; i++) {
        if ((await nowMode(p)) === 'play' && (await p.locator('.nh-prompt[data-target="hill-view"]').count())) await p.keyboard.press('e')
        await readTo(p, ['go'], { allow: ['go', 'stay'] }).catch(() => {})
        await p.waitForTimeout(400)
      }
      await inScene(p, 'evening_shopping_street', 30000)
      await talkTill(p, '[data-choice="contact"]') // the goodbye comes a moment after
      await readTo(p, [wrong ? 'careful' : 'contact'])
      await useOn(p, 'a', 'go-home')
      if (wrong) {
        await readTo(p, ['stay'])
        log.refused.push('going home: "not yet" first')
        await useAt(p, 'go-home')
      }
      // "home": the rest (the ride, the title) is EPISODE 07's
      await talkTill(p, '[data-choice="home"]')
      await p.click('[data-choice="home"]')
    })
    // ---- EPISODE 07 별다를 것 없는 하루 (DEV 0.0.8): home, the night, CHAPTER 01's end
    await part('night', async () => {
      await nightPlay(p, wrong ? 'wrong' : 'all', log, name, { fromStreet: !!(await saved(p)).progress.flags['ep7:title'] })
    })
    const end = (await saved(p)).progress
    log.memories = Object.keys(end.memories).length
    log.memoryIds = Object.keys(end.memories)
    log.photos = await p.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('nodnaba:nothing-happened:photos:v1') || '{}')).length)
    for (const f of ['office:done', 'office:left', 'evening:start', 'home:done', 'ep7:start', 'chapter01:done']) assert.ok(end.flags[f], f)
    assert.ok(end.objects.chapter_01?.chapterCompleted && end.objects.chapter_01.endingSeen, 'the chapter ended')
    assert.ok(!end.flags['office:missed'], 'a played office day is not "missed"')
    // the other games' saves were never touched
    for (const [k, v] of Object.entries(OTHERS)) assert.equal(await p.evaluate((a) => localStorage.getItem(a), k), v)
    await shot(p, `P-${name}-end`)
    return log
  } catch (e) {
    await shot(p, `P-${name}-failed`).catch(() => {})
    log.errors.push(String(e.message).slice(0, 300))
    log.at = (await saved(p).catch(() => null))?.progress?.scene
    throw e
  } finally {
    await p.context().close()
  }
}
await test('DEV 0.0.9 phones (667x375, 740x360, 932x430): the title, its settings, the pause menu and its settings fit, every button at least 44 px and on screen', async () => {
  for (const size of [{ width: 667, height: 375 }, { width: 740, height: 360 }, { width: 932, height: 430 }]) {
    const p = await open(size, { isMobile: true, hasTouch: true, deviceScaleFactor: 2 })
    try {
      const fits = async (where) => {
        const boxes = await p.evaluate(() => [...document.querySelectorAll('.nh .nh-menu button, .nh .nh-settings button, .nh-title button, .nh-pause button, .nh-touch button')]
          .filter((b) => b.offsetParent && getComputedStyle(b).visibility !== 'hidden')
          .map((b) => { b.scrollIntoView({ block: 'nearest' }); const r = b.getBoundingClientRect(); return { t: b.innerText.trim() || b.getAttribute('aria-label'), x: r.x, y: r.y, w: r.width, h: r.height } }))
        assert.ok(boxes.length > 2, `${where}: no buttons`)
        for (const b of boxes) {
          assert.ok(b.h >= 43.5 && b.w >= 43.5, `${size.width}x${size.height} ${where}: "${b.t}" is ${b.w.toFixed(0)}x${b.h.toFixed(0)}`)
          assert.ok(b.x >= -1 && b.y >= -1 && b.x + b.w <= size.width + 1 && b.y + b.h <= size.height + 1, `${size.width}x${size.height} ${where}: "${b.t}" off screen`)
        }
        return boxes.length
      }
      await p.goto(SITE)
      await p.evaluate(([k, v]) => localStorage.setItem(k, JSON.stringify({ version: 3, progress: v })), [KEY, { scene: 'neighborhood', era: '2026', player: { x: 980, facing: 1 }, stage: 'free', flags: { 'street:intro': true, 'street:been': true, 'episode1:title': true }, time: { minutes: 430, light: 20 } }])
      await p.goto(`${SITE}?m${GAME}`)
      await mode(p, 'title')
      await settled(p)
      await fits('title')
      await p.tap('.nh-menu button:has-text("설정")')
      await p.waitForTimeout(300)
      await fits('title settings')
      await shot(p, `09-phone-${size.width}-settings`)
      await p.tap('.nh-menu button:has-text("돌아가기"), .nh-settings button:has-text("돌아가기")')
      await p.tap('text=이어하기')
      await mode(p, 'play')
      await settled(p)
      await fits('playing')
      await p.tap('[data-touch="pause"]')
      await p.waitForSelector('.nh-pause')
      await fits('pause')
      await p.tap('.nh-pause button:has-text("설정")')
      await p.waitForTimeout(300)
      await fits('pause settings')
      await shot(p, `09-phone-${size.width}-pause-settings`)
    } finally {
      await p.context().close()
    }
  }
})
await test('the whole story, path A: a new story to the end of EPISODE 06, everything that can be taken, by keyboard and mouse', async () => {
  const log = await pathPlay('A', false)
  console.log(`       path A: ${log.parts.length} parts, ${log.memories} memories, ${log.photos} photos`)
  // every office memory, and none twice (memories are keyed: a count of ids is the count of memories)
  for (const m of ['memory_bad_joke', 'memory_numbers_off', 'memory_broken_again', 'memory_two_coffees', 'memory_what_to_eat', 'memory_rooftop_break', 'memory_good_work']) assert.ok(log.memoryIds.includes(m), m)
})
// EPISODE 07 by other ways, each to the chapter screen. B, D, E go on from path A's own save at
// the night street (a played day, not a made-up one); F and G start from DEV 0.0.7 saves.
const NIGHT_END = {}
async function nightFrom(how, size, opts, prog) {
  const p = await open(size, opts)
  try {
    await p.goto(SITE)
    await p.evaluate((o) => { for (const [a, b] of Object.entries(o)) localStorage.setItem(a, b) }, OTHERS)
    if (prog) {
      await p.evaluate(([k, v]) => localStorage.setItem(k, JSON.stringify({ version: 3, progress: v })), [KEY, prog])
      await p.goto(`${SITE}${opts?.hasTouch ? '?m' : ''}${GAME}`)
      await mode(p, 'title')
      await settled(p)
      await (opts?.hasTouch ? p.tap('text=이어하기') : p.click('text=이어하기'))
      await p.waitForSelector('.nh-stage:is([data-mode="play"], [data-mode="dialogue"], [data-mode="cut"])', { timeout: 20000 })
      await settled(p)
    }
    const log = await nightPlay(p, how, {}, how, { fromStreet: !!prog?.flags?.['ep7:title'] })
    // DEV 0.0.9: the whole store at the chapter's end, for path H
    NIGHT_END[how] = await p.evaluate(() => Object.fromEntries(Object.keys(localStorage).map((k) => [k, localStorage.getItem(k)])))
    return { p, log }
  } catch (e) {
    await shot(p, `P-night-${how}-failed`).catch(() => {})
    throw e
  } finally {
    await p.context().close()
  }
}
const fromA = () => {
  // (working on one path: PATHS_KEEP keeps path A's save at the night street)
  const kept = process.env.PATHS_KEEP && join(process.env.PATHS_KEEP, 'A-night-street.json')
  if (!NIGHT_START.save && kept && existsSync(kept)) NIGHT_START.save = JSON.parse(readFileSync(kept, 'utf8'))
  assert.ok(NIGHT_START.save, 'path A never reached the night street (its save is where B, D and E start)')
  return NIGHT_START.save.progress
}
pathLog.night = {}
await test('EPISODE 07, path B: straight home and to bed, nothing else; the ending skipped; the chapter ends all the same', async () => {
  const { log } = await nightFrom('skip', { width: 1920, height: 1080 }, {}, fromA())
  pathLog.night.B = log
})
await test('DEV 0.0.9, path H: a DEV 0.0.8 save after the chapter: the title says so, continuing opens the chapter screen, the ending plays again and nothing changes', async () => {
  const end = NIGHT_END.skip
  assert.ok(end, 'path B never reached the chapter screen (its save is where H starts)')
  const doc = JSON.parse(end[KEY])
  doc.game = 'DEV 0.0.8' // as the public 0.0.8 wrote it; settings without the 0.0.9 text options
  delete doc.settings.textSpeed
  delete doc.settings.textSize
  const before = { ...end, [KEY]: JSON.stringify(doc) }
  const p = await open({ width: 1280, height: 720 })
  try {
    await p.goto(SITE)
    await p.evaluate((o) => { localStorage.clear(); for (const [a, b] of Object.entries(o)) localStorage.setItem(a, b) }, before)
    await p.goto(`${SITE}${GAME}`)
    await mode(p, 'title')
    await settled(p)
    const state = await p.locator('.nh-title__state').innerText()
    assert.ok(state.includes('CHAPTER 01') && state.includes('완료'), state)
    assert.ok((await p.locator('.nh-stage').innerText()).includes('DEV 0.0.9'))
    await p.click('text=이어하기')
    await mode(p, 'chapter', 15000)
    await shot(p, 'H-chapter')
    await p.click('.nh-chapter button:has-text("엔딩 다시 보기")')
    await mode(p, 'ending', 8000)
    await p.waitForTimeout(6000)
    await shot(p, 'H-ending')
    await p.keyboard.press('e')
    await mode(p, 'chapter', 10000)
    const after = await p.evaluate(() => Object.fromEntries(Object.keys(localStorage).map((k) => [k, localStorage.getItem(k)])))
    const was = JSON.parse(before[KEY]).progress
    const now = JSON.parse(after[KEY]).progress
    assert.deepEqual(Object.keys(now.memories).sort(), Object.keys(was.memories).sort())
    assert.ok(now.objects.chapter_01.chapterCompleted && now.objects.chapter_01.endingSeen)
    for (const [k, v] of Object.entries(before)) if (k !== KEY) assert.equal(after[k], v, `${k} changed`)
    assert.ok(Object.keys(after).some((k) => k.includes(':backup-chapter01')), 'the chapter backup is gone')
  } finally {
    await p.context().close()
  }
})
await test('EPISODE 07, path D: the page reloaded on the street, in the shop, while the phone rings, in the ending and on the chapter screen', async () => {
  const { log } = await nightFrom('refresh', { width: 1280, height: 720 }, {}, fromA())
  pathLog.night.D = log
  // (whether the phone rings before or after the room's own reload depends on how long the way in
  // took: each of the six is reloaded once, in either order for those two)
  assert.deepEqual(log.refreshed.slice().sort(), ['chapter', 'ending', 'ringing', 'room', 'shop', 'street'])
  assert.deepEqual([log.refreshed[0], log.refreshed[1], ...log.refreshed.slice(-2)], ['street', 'shop', 'ending', 'chapter'])
})
await test('EPISODE 07, path E: a phone held sideways (844x390), touch only, to the chapter screen', async () => {
  const { log } = await nightFrom('touch', { width: 844, height: 390 }, { isMobile: true, hasTouch: true, deviceScaleFactor: 2 }, fromA())
  pathLog.night.E = log
})
await test('EPISODE 07, path F: a DEV 0.0.7 save stopped at the "next episode" note goes home by itself and on to the end', async () => {
  const old = eveProgress({ scene: 'industrial_district_stop', player: { x: 600, facing: -1 }, flags: { 'evening:start': true, 'evening:intro': true, 'home:done': true, 'office:missed': true } })
  old.time = { minutes: 1110, light: 0 }
  const { log } = await nightFrom('skip', { width: 1920, height: 1080 }, {}, old)
  pathLog.night.F = log
})
await test('EPISODE 07, path G: an old save plays the missed office day first, then goes home and to the chapter\'s end', async () => {
  const p = await open({ width: 1920, height: 1080 })
  try {
    const old = along('industrial_district_stop', 900, { flags: { 'hill:arrived': true, 'hill:done': true, 'minseok:with': false, 'farewell:done': true }, events: { event_just_beautiful_2026: { state: 'watched', history: [] } }, objects: { companion: { with: false, barks: {}, chat: 0 } } })
    for (const f of Object.keys(old.flags)) if (f.startsWith('office:')) delete old.flags[f]
    old.time = { minutes: 1110, light: 0 }
    old.memories = { memory_just_beautiful: '18:20', memory_warm_fishcake_soup: '17:58' }
    await p.goto(SITE)
    await p.evaluate((o) => { for (const [a, b] of Object.entries(o)) localStorage.setItem(a, b) }, OTHERS)
    await openAt(p, old)
    await readTo(p)
    await useOn(p, 'd', 'company-door')
    await talkTill(p, '[data-choice="go"]')
    await p.click('[data-choice="go"]')
    await inScene(p, 'company_lobby', 30000)
    await officeDayShort(p, null)
    await inScene(p, 'industrial_district_stop', 30000)
    await readTo(p)
    assert.ok(!(await flagOf(p, 'office:replay')))
    await useOn(p, 'a', 'go-home')
    await readTo(p, ['home'])
    pathLog.night.G = await nightPlay(p, 'skip', {}, 'G')
    const end = (await saved(p)).progress
    for (const m of ['memory_numbers_off', 'memory_good_work', 'memory_just_beautiful', 'memory_ordinary_day']) assert.ok(end.memories[m], m)
  } catch (e) {
    await shot(p, 'P-night-G-failed').catch(() => {})
    throw e
  } finally {
    await p.context().close()
  }
})
await test('the whole story, path C: wrong answers, no for an answer, the wrong way first; on again each time', async () => {
  const log = await pathPlay('C', true)
  console.log(`       path C: ${log.wrongs.length} wrong turns, ${log.refused.length} refusals, ${log.memories} memories`)
  for (const m of ['memory_two_coffees', 'memory_rooftop_break', 'memory_bad_joke']) assert.ok(!log.memoryIds.includes(m), `${m} given without being lived`)
  for (const m of ['memory_numbers_off', 'memory_good_work']) assert.ok(log.memoryIds.includes(m), m)
})
// ---- an old DEV 0.0.7 evening save (the office never played) plays the missed day in the browser
async function officeDayShort(p, refreshAt) {
  const refresh = async (where) => {
    if (refreshAt !== where) return
    await p.waitForTimeout(5600) // the autosave
    await p.reload()
    await mode(p, 'title')
    await settled(p)
    await p.click('text=이어하기')
    await p.waitForSelector('.nh-stage:is([data-mode="play"], [data-mode="dialogue"])', { timeout: 20000 })
    await settled(p)
    assert.equal((await saved(p)).progress.scene, where, `refreshed in ${where}`)
    assert.ok(await flagOf(p, 'office:replay'), 'still replaying after a refresh')
  }
  await p.waitForTimeout(2600)
  await readTo(p)
  await refresh('company_lobby')
  await useOn(p, 'd', 'lobby-lift')
  await readTo(p)
  await inScene(p, 'company_office')
  await readTo(p)
  await refresh('company_office')
  await useOn(p, 'd', 'my-desk')
  await readTo(p)
  await panel(p, 'inspect')
  await pcSpot(p, 'mail')
  await p.click('[data-turn="desktop"]').catch(async () => p.locator('.nh-close button:has-text("바탕화면")').click())
  await pcSpot(p, 'data')
  await closePanels(p)
  await readTo(p)
  await meetNpc(p, 'd', 'npc:yuna')
  await readTo(p)
  await useOn(p, 'a', 'my-desk')
  await panel(p, 'inspect')
  await pcSpot(p, 'data')
  await pcSpot(p, 'raw')
  await p.locator('.nh-close button:has-text("폴더로")').click()
  await p.locator('.nh-close button:has-text("바탕화면")').click()
  await pcSpot(p, 'report')
  await p.locator('.nh-close button:has-text("바탕화면")').click()
  await pcSpot(p, 'history')
  await closePanels(p)
  await readTo(p)
  await p.keyboard.press('n')
  await panel(p, 'notebook')
  await linkNotes(p, 'report-table', 'data-raw')
  await linkNotes(p, 'numbers-off', 'history-blank-row')
  await closePanels(p)
  await readTo(p)
  await useOn(p, 'a', 'my-desk')
  await panel(p, 'inspect')
  for (const s of ['report', 'fix', 'print']) await pcSpot(p, s)
  await closePanels(p)
  await readTo(p)
  await useOn(p, 'd', 'printer')
  await panel(p, 'inspect')
  for (const s of ['cover', 'paper', 'close']) await pcSpot(p, s)
  await readTo(p)
  await useOn(p, 'd', 'meeting-door')
  await inScene(p, 'company_meeting_room')
  await readTo(p, ['shift', 'cafeteria'])
  await inScene(p, 'company_office')
  await readTo(p)
  await useOn(p, 'a', 'my-desk')
  await panel(p, 'inspect')
  for (const s of ['minutes', 'final', 'retest']) await pcSpot(p, s)
  await closePanels(p)
  await readTo(p)
  for (let i = 0; i < 20 && !(await flagOf(p, 'office:done')); i++) await p.waitForTimeout(500)
  await useOn(p, 'a', 'office-lift')
  await readTo(p)
  await inScene(p, 'company_lobby')
  await useOn(p, 'a', 'lobby-door')
  await readTo(p)
}
await test('the missed office day, from an old DEV 0.0.7 evening save: backup first, a refresh in the lobby and the office, back to the evening as it was', async () => {
  const p = await open({ width: 1920, height: 1080 })
  try {
    const old = along('industrial_district_stop', 900, {
      flags: { 'hill:arrived': true, 'hill:done': true, 'minseok:with': false, 'farewell:done': true },
      events: { event_just_beautiful_2026: { state: 'watched', history: [] } },
      objects: { companion: { with: false, barks: {}, chat: 0 }, photos: { list: [{ id: 'photo-1', place: 'sunset_hill', era: '2026', phase: 'pink', minutes: 1100, image: true }], taken: 1 } },
    })
    for (const f of Object.keys(old.flags)) if (f.startsWith('office:')) delete old.flags[f]
    old.time = { minutes: 1110, light: 0 }
    old.memories = { memory_just_beautiful: '18:20', memory_warm_fishcake_soup: '17:58' }
    const PHOTOS = 'nodnaba:nothing-happened:photos:v1'
    const photos = JSON.stringify({ 'photo-1': 'data:image/png;base64,iVBORw0KGgo=' })
    await p.goto(SITE)
    await p.evaluate(([k, v, pk, pv, o]) => {
      localStorage.setItem(k, JSON.stringify({ version: 3, progress: v }))
      localStorage.setItem(pk, pv)
      localStorage.setItem(`${k}:backup-office-replay`, '{"an":"older backup"}') // one already there: never overwritten
      for (const [a, b] of Object.entries(o)) localStorage.setItem(a, b)
    }, [KEY, old, PHOTOS, photos, OTHERS])
    await p.goto(`${SITE}${GAME}`)
    await mode(p, 'title')
    await settled(p)
    await p.click('text=이어하기')
    await p.waitForSelector('.nh-stage:is([data-mode="play"], [data-mode="dialogue"])', { timeout: 20000 })
    await settled(p)
    await readTo(p)
    const before = (await saved(p)).progress
    assert.equal(before.scene, 'industrial_district_stop', 'not taken to the office')
    assert.ok(before.flags['office:missed'], 'the missed day is marked')
    for (const m of ['memory_bad_joke', 'memory_good_work', 'memory_numbers_off']) assert.ok(!before.memories[m], `${m} given for nothing`)
    // the day, played: chosen at the company door
    await useOn(p, 'd', 'company-door')
    await talkTill(p, '[data-choice="go"]')
    await p.click('[data-choice="go"]')
    await inScene(p, 'company_lobby', 30000)
    const store = await p.evaluate((k) => Object.fromEntries(Object.keys(localStorage).filter((x) => x.startsWith(k)).map((x) => [x, localStorage.getItem(x)])), KEY)
    assert.equal(store[`${KEY}:backup-office-replay`], '{"an":"older backup"}', 'the older backup was overwritten')
    const copy = JSON.parse(store[`${KEY}:backup-office-replay-2`])
    assert.equal(copy.progress.scene, 'industrial_district_stop')
    assert.equal(copy.progress.time.minutes, 1110)
    assert.equal((await saved(p)).progress.time.minutes, 532)
    await officeDayShort(p, 'company_lobby')
    await inScene(p, 'industrial_district_stop', 30000)
    await readTo(p)
    const after = (await saved(p)).progress
    assert.equal(after.time.minutes, 1110, 'back at the evening hour')
    assert.ok(!after.flags['office:missed'] && !after.flags['office:replay'])
    for (const f of ['evening:start', 'minseok:met', 'hill:arrived', 'hill:done']) assert.ok(after.flags[f], `${f} kept`)
    assert.ok(after.memories.memory_just_beautiful, 'the evening memory kept')
    for (const m of ['memory_numbers_off', 'memory_good_work', 'memory_what_to_eat']) assert.ok(after.memories[m], m)
    assert.equal(await p.evaluate((k) => localStorage.getItem(k), PHOTOS), photos, 'the photo picture kept')
    assert.deepEqual(after.objects.photos.list.map((x) => x.id), ['photo-1'], 'the photo record kept')
    // a second time at the door: an ordinary evening line, no replay, no new backup
    await useOn(p, 'd', 'company-door')
    await readTo(p)
    assert.equal((await saved(p)).progress.scene, 'industrial_district_stop')
    const keys = await p.evaluate((k) => Object.keys(localStorage).filter((x) => x.startsWith(`${k}:backup-office-replay`)).sort(), KEY)
    assert.deepEqual(keys, [`${KEY}:backup-office-replay`, `${KEY}:backup-office-replay-2`])
    // and a second run with a refresh in the office itself, from the backup it left
    // (out of the game first: leaving it saves, and would write over the restored save)
    await p.goto(SITE)
    await p.waitForSelector('.header')
    await p.evaluate(([k, v]) => localStorage.setItem(k, v), [KEY, store[`${KEY}:backup-office-replay-2`]])
    await p.goto(`${SITE}${GAME}`)
    await mode(p, 'title')
    await settled(p)
    await p.click('text=이어하기')
    await p.waitForSelector('.nh-stage:is([data-mode="play"], [data-mode="dialogue"])', { timeout: 20000 })
    await settled(p)
    await readTo(p)
    await useOn(p, 'd', 'company-door')
    await talkTill(p, '[data-choice="go"]')
    await p.click('[data-choice="go"]')
    await inScene(p, 'company_lobby', 30000)
    await officeDayShort(p, 'company_office')
    await inScene(p, 'industrial_district_stop', 30000)
    const again = (await saved(p)).progress
    assert.equal(again.time.minutes, 1110)
    const ids = Object.keys(again.memories)
    assert.equal(ids.length, new Set(ids).size)
    for (const [k, v] of Object.entries(OTHERS)) assert.equal(await p.evaluate((a) => localStorage.getItem(a), k), v)
    pathLog.replay = { backups: keys, memoriesBefore: Object.keys(before.memories).length, memoriesAfter: Object.keys(after.memories).length, photosKept: true }
    await shot(p, 'P-replay-back')
  } finally {
    await p.context().close()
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
await test('performance: frames per second walking in the room, the street, the shop and the evening (measured, not judged)', async () => {
  await page.goto('about:blank') // the home page's animated sky would share the CPU with the measurement
  for (const [scene, x] of [['bedroom', 600], ['neighborhood', 1300], ['convenience_store', 300], ['evening_shopping_street', 300], ['back_alley_lot', 200], ['railway_crossing', 300], ['riverside_walk', 300], ['sunset_hill', 200], ['company_lobby', 150], ['company_office', 150], ['company_meeting_room', 120], ['company_break_room', 120], ['company_rooftop', 150]]) {
    for (const [w, h] of ['bedroom', 'neighborhood', 'convenience_store'].includes(scene) ? [[1920, 1080], [1280, 720]] : [[1920, 1080], [1280, 720], [844, 390]]) {
      const p = await open({ width: w, height: h })
      await p.goto(SITE)
      const prog = { scene, era: '2026', player: { x, facing: 1 }, stage: 'free', flags: { 'street:intro': true, 'street:been': true, 'episode1:title': true, openedPhone: true, 'store:been': true, 'store:greeted': true, 'evening:start': true, 'evening:intro': true, 'hill:arrived': true, 'seen:night-shops': true, 'office:in': true, 'office:floor': true, 'office:break': true, 'office:roof': true, 'office:lunch': true }, time: { minutes: 430, light: 20 } }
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
// DEV 0.0.8: the same places by day and at night, three sizes; the night view and the ending
const NIGHT_FLAGS = { 'street:intro': true, 'street:been': true, 'episode1:title': true, openedPhone: true, 'store:been': true, 'store:greeted': true, 'evening:start': true, 'evening:intro': true, 'home:done': true, 'ep7:start': true, 'ep7:title': true, 'night:store': true, 'home:in': true, 'home:arrived': true }
const nightProgress = (scene, x, extra = {}) => ({ scene, era: '2026', player: { x, facing: 1 }, stage: 'free', flags: NIGHT_FLAGS, time: { minutes: 1200, light: 0 }, puzzles: { 'going-out': 'x' }, items: { 'door-key': { at: '', when: '', used: true } }, objects: { box: { state: 'open' }, door: { state: 'open' }, room: { lamp: 'on' } }, events: { event_mother_call_night_2026: { state: 'talked', history: [] } }, ...extra })
async function framesOf(p, n = 300) {
  const ts = await p.evaluate((count) => new Promise((done) => {
    const t = []
    const f = (now) => (t.push(now), t.length < count ? requestAnimationFrame(f) : done(t))
    requestAnimationFrame(f)
  }), n)
  const d = ts.slice(1).map((v, i) => v - ts[i]).sort((a, b) => a - b)
  return { fps: +(d.length / ((ts.at(-1) - ts[0]) / 1000)).toFixed(1), medianMs: +d[d.length >> 1].toFixed(1), p95Ms: +d[Math.floor(d.length * 0.95)].toFixed(1) }
}
await test('performance at night: the street, the shop and the room by day and at night, the night view and the ending, three sizes (measured, not judged)', async () => {
  await page.goto('about:blank')
  perf.night = {}
  for (const [w, h] of [[1920, 1080], [1280, 720], [844, 390]]) {
    for (const [label, scene, x, night] of [['street day', 'neighborhood', 1300, false], ['street night', 'neighborhood', 1300, true], ['shop day', 'convenience_store', 300, false], ['shop night', 'convenience_store', 300, true], ['room day', 'bedroom', 600, false], ['room night', 'bedroom', 600, true], ['night view', 'bedroom', 520, true], ['ending', 'bedroom', 120, true]]) {
      const p = await open({ width: w, height: h })
      await p.goto(SITE)
      const prog = night ? nightProgress(scene, x) : { scene, era: '2026', player: { x, facing: 1 }, stage: 'free', flags: { 'street:intro': true, 'street:been': true, 'episode1:title': true, openedPhone: true, 'store:been': true, 'store:greeted': true }, time: { minutes: 430, light: 20 }, puzzles: { 'going-out': 'x' } }
      await p.evaluate(([k, v]) => localStorage.setItem(k, JSON.stringify({ version: 3, progress: v })), [KEY, prog])
      await p.goto(`${SITE}?perf${GAME}`)
      await mode(p, 'title', 60000)
      await settled(p)
      const t0 = Date.now()
      await p.click('text=이어하기')
      await p.waitForSelector('.nh-stage:is([data-mode="play"], [data-mode="dialogue"])')
      await settled(p)
      const enter = Date.now() - t0
      for (let i = 0; i < 10 && (await nowMode(p)) === 'dialogue'; i++) (await p.keyboard.press('Space'), await p.waitForTimeout(250))
      if (label === 'night view' || label === 'ending') {
        await goTo(p, label === 'ending' ? 'a' : 'd', label === 'ending' ? 'bed' : 'window')
        await useAt(p, label === 'ending' ? 'bed' : 'window')
        await talkTill(p, `[data-choice="${label === 'ending' ? 'sleep' : 'look'}"]`)
        await p.click(`[data-choice="${label === 'ending' ? 'sleep' : 'look'}"]`)
        if (label === 'ending') (await p.click('.nh-sleep button:has-text("이제 잠든다")'), await mode(p, 'ending'), await p.waitForTimeout(8000))
        else await p.waitForSelector('.nh-scenic[data-ready="yes"]', { timeout: 10000 })
      } else await p.keyboard.down('d')
      const r = { ...(await framesOf(p)), enterMs: enter }
      await p.keyboard.up('d')
      perf.night[`${label} ${w}x${h}`] = r
      console.log(`       ${label} ${w}x${h}: ${r.fps} fps, median ${r.medianMs} ms, p95 ${r.p95Ms} ms, shown ${r.enterMs} ms after "continue"`)
      await p.context().close()
    }
  }
})
await test('five minutes at night: walking the street, in and out of the shop, the room; frames, memory and listeners do not run away (measured)', async () => {
  const p = await open({ width: 1280, height: 720 })
  await p.goto(SITE)
  await p.evaluate(([k, v]) => localStorage.setItem(k, JSON.stringify({ version: 3, progress: v })), [KEY, nightProgress('neighborhood', 1500, { events: {} })])
  await p.goto(`${SITE}?perf${GAME}`)
  await mode(p, 'title', 60000)
  await settled(p)
  await p.click('text=이어하기')
  await mode(p, 'play')
  await settled(p)
  const samples = []
  const t0 = Date.now()
  let k = 0
  while (Date.now() - t0 < 300000) {
    const key = k++ % 2 ? 'a' : 'd'
    await p.keyboard.down(key)
    const fr = await framesOf(p, 120)
    await p.keyboard.up(key)
    for (let i = 0; i < 10 && (await nowMode(p)) !== 'play'; i++) (await p.keyboard.press('Space'), await p.waitForTimeout(250))
    // every minute: into the shop and out again
    if (k % 8 === 0) {
      await goTo(p, 'a', 'store-door').catch(() => {})
      if ((await p.locator('.nh-prompt[data-target="store-door"]').count())) {
        await useAt(p, 'store-door')
        await p.waitForTimeout(3000)
        await readTo(p, ['bye'], { allow: ['drink', 'snack', 'radio'] }).catch(() => {})
        await useOn(p, 'a', 'store-door').catch(() => {})
        await p.waitForTimeout(3000)
        await readTo(p).catch(() => {})
      }
    }
    const live = await p.evaluate(() => ({ heapMB: performance.memory ? +(performance.memory.usedJSHeapSize / 1048576).toFixed(1) : null, listeners: window.__live?.listeners ?? null }))
    samples.push({ s: Math.round((Date.now() - t0) / 1000), ...fr, ...live })
  }
  perf.nightFiveMinutes = samples
  const first = samples.slice(0, 3)
  const last = samples.slice(-3)
  const avg = (a, f) => a.reduce((n, x) => n + x[f], 0) / a.length
  console.log(`       5 min at night: fps ${avg(first, 'fps').toFixed(1)} -> ${avg(last, 'fps').toFixed(1)}, heap ${first[0].heapMB} -> ${last.at(-1).heapMB} MB, listeners ${first[0].listeners} -> ${last.at(-1).listeners}`)
  assert.ok(last.at(-1).listeners <= first[0].listeners + 20, 'listeners keep growing')
  await p.context().close()
})
// DEV 0.0.8 release checks: saves the paths do not make on their own
await test('release: a save whose photo files are gone; mother\'s call refreshed mid-talk; after the chapter a new story asked and cancelled', async () => {
  const p = await open({ width: 1280, height: 720 })
  try {
    // photo records with no pictures left (cleared storage, another browser): nothing breaks, nothing is made up
    const prog = nightProgress('bedroom', 900, {
      events: {},
      memories: { memory_just_beautiful: '2026년 12월 18일 오후 6시 20분', memory_road_back_home: '2026년 12월 18일 오후 7시 40분' },
      objects: { box: { state: 'open' }, door: { state: 'open' }, photos: { taken: 2, list: [{ id: 'photo-1', image: true, place: 'sunset_hill', memory: 'memory_just_beautiful' }, { id: 'photo-2', image: true, place: 'sunset_hill' }] } },
    })
    await p.goto(SITE)
    await p.evaluate((o) => { for (const [a, b] of Object.entries(o)) localStorage.setItem(a, b) }, OTHERS)
    await p.evaluate(([k, v]) => (localStorage.setItem(k, JSON.stringify({ version: 3, progress: v })), localStorage.removeItem('nodnaba:nothing-happened:photos:v1')), [KEY, prog])
    await p.goto(`${SITE}${GAME}`)
    await mode(p, 'title')
    await settled(p)
    await p.click('text=이어하기')
    await p.waitForSelector('.nh-stage:is([data-mode="play"], [data-mode="dialogue"])')
    await settled(p)
    await readTo(p)
    await p.keyboard.press('Tab')
    await p.waitForSelector('.nh-phone')
    await p.click('[data-app="photos"]').catch(() => {})
    await p.waitForTimeout(500)
    assert.equal(await p.locator('.nh-phone img[alt="오늘 찍은 사진"]').count(), 0, 'no picture is shown for a photo that is gone')
    await shot(p, 'R01-photos-gone')
    await closePanels(p)
    await p.keyboard.press('n')
    await panel(p, 'notebook')
    await p.click('[data-page="today"]')
    await p.waitForSelector('[data-today]')
    await p.waitForTimeout(500)
    await shot(p, 'R02-notebook-photo-gone')
    await closePanels(p)
    assert.deepEqual((await saved(p)).progress.objects.photos.list.map((x) => x.id), ['photo-1', 'photo-2'], 'the records are kept')
    // mother rings; refreshed two lines into the call: she rings again; finished once
    await mode(p, 'call', 30000)
    await p.click('[data-call="answer"]')
    await p.waitForSelector('.nh-talk')
    for (let i = 0; i < 2; i++) (await p.keyboard.press('Space'), await p.waitForTimeout(350), await p.keyboard.press('Space'), await p.waitForTimeout(350))
    assert.equal(await ev(p, 'event_mother_call_night_2026'), 'ringing')
    await reloadGame(p)
    await mode(p, 'call', 10000)
    await shot(p, 'R03-call-again-after-refresh')
    await p.click('[data-call="answer"]')
    await readTo(p, ['nothing', 'love'], { allow: CALL_TOPICS })
    let end = (await saved(p)).progress
    assert.equal(end.events.event_mother_call_night_2026.state, 'talked')
    assert.ok(end.memories.memory_mothers_voice)
    // to sleep; the ending skipped; refreshed at once on the chapter screen
    await goTo(p, 'a', 'bed')
    await useAt(p, 'bed')
    await talkTill(p, '[data-choice="sleep"]')
    await p.click('[data-choice="sleep"]')
    await p.click('.nh-sleep button:has-text("이제 잠든다")')
    await mode(p, 'ending')
    await p.waitForTimeout(1200)
    await p.keyboard.press('e')
    await mode(p, 'chapter', 10000)
    end = (await saved(p)).progress
    assert.ok(end.objects.chapter_01.chapterCompleted && end.objects.chapter_01.endingSeen && end.memories.memory_ordinary_day, 'skipped, and still all kept')
    await p.reload()
    await mode(p, 'title')
    await settled(p)
    await p.click('text=이어하기')
    await mode(p, 'chapter', 15000)
    // a new story, asked and cancelled: the finished chapter stays
    await p.click('.nh-chapter button:has-text("타이틀로")')
    await mode(p, 'title')
    await settled(p)
    await p.click('text=새로운 이야기')
    await p.waitForSelector('text=처음부터 다시 시작할까요?')
    await p.click('.nh-pane >> text=돌아가기')
    await p.waitForTimeout(400)
    const after = (await saved(p)).progress
    assert.ok(after.objects.chapter_01.chapterCompleted && after.objects.chapter_01.endingSeen)
    assert.equal(Object.keys(after.memories).length, Object.keys(end.memories).length)
    assert.equal(await p.evaluate((k) => Object.keys(localStorage).filter((x) => x.startsWith(`${k}:backup-chapter01`)).length, KEY), 1)
    await p.click('text=이어하기')
    await mode(p, 'chapter', 15000)
    await shot(p, 'R04-chapter-after-cancel')
    for (const [k, v] of Object.entries(OTHERS)) assert.equal(await p.evaluate((a) => localStorage.getItem(a), k), v)
  } finally {
    await p.context().close()
  }
})
await test('no error, warning or missing file on the way', async () => assert.deepEqual([...new Set(problems)], []))

await browser.close()
if (!REMOTE) server.close()
console.log(`\n${passed} passed, ${failed.length} failed`)
if (shots) {
  const report = { site: SITE, when: new Date().toISOString(), total: passed + failed.length, passed, failed, consoleProblems: [...new Set(problems)], performance: perf, paths: pathLog, screenshots: taken, note: 'performance is from headless Chromium without a GPU (software rendering): a floor, not a real device' }
  writeFileSync(join(shots, 'report.json'), JSON.stringify(report, null, 2))
}
process.exit(failed.length ? 1 : 0)

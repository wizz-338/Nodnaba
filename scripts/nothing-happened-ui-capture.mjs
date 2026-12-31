// NOTHING HAPPENED (DEV 0.0.9): pictures of the interface from a built site, for before/after.
//   node scripts/nothing-happened-ui-capture.mjs <dist dir> <save.json> <out dir> [WxH] [--touch]
// The title (no save, a save, a finished chapter), its settings, a talk with choices, the phone,
// the notebook, the bag, the pause settings, the larger reading size.
import { createRequire } from 'node:module'
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT || 'playwright')
const [dist, savePath, out, size = '1280x720'] = process.argv.slice(2)
const touch = process.argv.includes('--touch')
const [W, H] = size.split('x').map(Number)
fs.mkdirSync(out, { recursive: true })
const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json', '.woff2': 'font/woff2', '.ogg': 'audio/ogg', '.jpg': 'image/jpeg' }
const root = path.resolve(dist)
const server = http.createServer((q, r) => {
  let f = path.normalize(path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/^\/Nodnaba\//, '')))
  if (!f.startsWith(root)) return r.writeHead(404).end()
  if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html')
  if (!fs.existsSync(f)) return r.writeHead(404).end()
  r.writeHead(200, { 'content-type': T[path.extname(f)] || 'application/octet-stream' }).end(fs.readFileSync(f))
})
await new Promise((res) => server.listen(0, '127.0.0.1', res))
const SITE = `http://127.0.0.1:${server.address().port}/Nodnaba/`
const GAME = `${touch ? '?m' : ''}#/game/nothing-happened`
const KEY = 'nodnaba:nothing-happened:save:v1'
const base = JSON.parse(fs.readFileSync(savePath, 'utf8')).progress
const day = { ...base, flags: Object.fromEntries(Object.entries(base.flags).filter(([k]) => !/^(ep7|home:|evening:|chapter01)/.test(k))), scene: 'neighborhood', player: { x: 700, facing: 1 }, time: { minutes: 450, light: 0 }, stage: 'free' }
const done = { ...base, scene: 'bedroom', player: { x: 300, facing: 1 }, objects: { ...base.objects, chapter_01: { chapterId: 'chapter_01', era: '2026', chapterCompleted: true, endingSeen: true } } }
const browser = await chromium.launch()
const shots = []
async function page(prog, settings) {
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, ...(touch ? { hasTouch: true, isMobile: true, deviceScaleFactor: 2 } : {}) })
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.fulfill({ status: 200, contentType: 'text/css', body: '' }))
  const p = await ctx.newPage()
  await p.goto(SITE)
  if (prog) await p.evaluate(([k, v, s]) => localStorage.setItem(k, JSON.stringify({ version: 3, settings: s, progress: v })), [KEY, prog, settings || {}])
  await p.goto(SITE + GAME)
  await p.waitForSelector('.nh-stage[data-mode="title"]', { timeout: 60000 })
  await p.waitForTimeout(2200)
  return p
}
const snap = async (p, name) => (await p.screenshot({ path: path.join(out, `${name}.png`) }), shots.push(name))
const press = (p, k) => p.keyboard.press(k)
const mode = (p) => p.evaluate(() => document.querySelector('.nh-stage')?.dataset.mode)
async function play(p) {
  await p.click('text=이어하기')
  await p.waitForSelector('.nh-stage:is([data-mode="play"], [data-mode="dialogue"], [data-mode="chapter"])', { timeout: 30000 })
  await p.waitForTimeout(2500)
  for (let i = 0; i < 20 && (await mode(p)) === 'dialogue'; i++) (await press(p, 'Space'), await p.waitForTimeout(300))
}
try {
  let p = await page(null)
  await snap(p, '01-title-no-save')
  await p.click('text=설정')
  await p.waitForTimeout(600)
  await snap(p, '02-title-settings')
  await p.context().close()
  p = await page(day)
  await snap(p, '03-title-saved')
  await play(p)
  // a talk with choices: grandma (or whoever is near), else the first thing in reach
  await press(p, 'e')
  await p.waitForTimeout(700)
  for (let i = 0; i < 12 && (await mode(p)) === 'dialogue' && !(await p.locator('[data-choice]').count()); i++) {
    if (i === 1) await snap(p, '04-talk')
    await press(p, 'Space')
    await p.waitForTimeout(350)
  }
  if (await p.locator('[data-choice]').count()) (await p.waitForTimeout(500), await snap(p, '05-talk-choices'))
  for (let i = 0; i < 20 && (await mode(p)) === 'dialogue'; i++) {
    if (await p.locator('[data-choice]').count()) await p.locator('[data-choice]').last().click()
    else await press(p, 'Space')
    await p.waitForTimeout(300)
  }
  await press(p, 'Tab')
  await p.waitForTimeout(700)
  await snap(p, '06-phone')
  await p.click('[data-app="messages"]').catch(() => {})
  await p.waitForTimeout(500)
  await snap(p, '07-phone-messages')
  await press(p, 'Escape')
  await press(p, 'Escape')
  await p.waitForTimeout(500)
  await press(p, 'n')
  await p.waitForTimeout(700)
  await snap(p, '08-notebook')
  await press(p, 'Escape')
  await p.waitForTimeout(400)
  await press(p, 'i')
  await p.waitForTimeout(700)
  await snap(p, '09-bag')
  await press(p, 'Escape')
  await p.waitForTimeout(400)
  await press(p, 'Escape')
  await p.waitForTimeout(600)
  await snap(p, '10-pause')
  await p.click('.nh-menu >> text=설정').catch(() => {})
  await p.waitForTimeout(600)
  await snap(p, '11-pause-settings')
  await p.context().close()
  p = await page(done)
  await snap(p, '12-title-complete')
  await p.context().close()
  // the larger reading size (DEV 0.0.9; older builds ignore the setting)
  p = await page(day, { textSize: 'larger', textSpeed: 'instant' })
  await play(p)
  await press(p, 'e')
  await p.waitForTimeout(900)
  await snap(p, '13-talk-larger-text')
  await p.context().close()
} catch (e) {
  console.log('stopped:', String(e).slice(0, 300))
}
await browser.close()
server.close()
console.log(`${shots.length} pictures in ${out}`)

// DEV 0.0.8: promotional pictures of EPISODE 07, taken from the real game (built site, headless
// Chromium, 1920x1080): node scripts/nothing-happened-promo-night.mjs <save.json> <out dir> [--video]
//   <save.json>: a save at the night street (e.g. path A's, kept with PATHS_KEEP)
//   nothing-happened-night-street.png   the street at night, walking past the shop
//   nothing-happened-night-room.png     the room with the desk lamp on
//   nothing-happened-night-keyvisual.png the chapter's last line over the moon (a frame of the ending)
//   --video: nothing-happened-night.webm, about 20 s of the night street and the room (no ending)
// The game's own buttons and prompts are hidden for the pictures; nothing is painted over them.
import { createRequire } from 'node:module'
import { createServer } from 'node:http'
import { existsSync, mkdirSync, readFileSync, renameSync, statSync, readdirSync } from 'node:fs'
import { extname, join, normalize } from 'node:path'
import { fileURLToPath } from 'node:url'

const { chromium } = createRequire(import.meta.url)('playwright')
const [savePath, out] = process.argv.slice(2)
const video = process.argv.includes('--video')
mkdirSync(out, { recursive: true })
const dist = fileURLToPath(new URL('../dist/', import.meta.url))
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.json': 'application/json', '.ogg': 'audio/ogg' }
const server = createServer((req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://x').pathname)
  let file = path.startsWith('/Nodnaba/') && normalize(join(dist, path.slice(9)))
  if (file && existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html')
  if (!file || !file.startsWith(dist) || !existsSync(file)) return res.writeHead(404).end()
  res.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream' }).end(readFileSync(file))
})
await new Promise((r) => server.listen(0, '127.0.0.1', r))
const SITE = `http://127.0.0.1:${server.address().port}/Nodnaba/`
const KEY = 'nodnaba:nothing-happened:save:v1'
const base = JSON.parse(readFileSync(savePath, 'utf8')).progress
const browser = await chromium.launch()
const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 }, ...(video ? { recordVideo: { dir: out, size: { width: 1280, height: 720 } } } : {}) })
await ctx.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.fulfill({ status: 200, contentType: 'text/css', body: '' }))
const p = await ctx.newPage()
const mode = () => p.evaluate(() => document.querySelector('.nh-stage')?.dataset.mode)
const clean = () => p.addStyleTag({ content: '.nh-tools,.nh-prompt,.nh-skip,.nh-hint,.nh-caption{display:none!important}' })
async function at(progress) {
  await p.goto(SITE)
  await p.evaluate(([k, v]) => localStorage.setItem(k, JSON.stringify({ version: 3, progress: v })), [KEY, progress])
  await p.goto(`${SITE}#/game/nothing-happened`)
  await p.waitForSelector('text=이어하기', { timeout: 60000 })
  await p.waitForTimeout(800)
  await p.click('text=이어하기')
  await p.waitForTimeout(3000)
  for (let i = 0; i < 30 && (await mode()) !== 'play'; i++) (await p.keyboard.press('Space'), await p.waitForTimeout(300))
}
const walk = async (key, ms) => (await p.keyboard.down(key), await p.waitForTimeout(ms), await p.keyboard.up(key), await p.waitForTimeout(600))
// the street: from the bus stop towards the shop's light
await at({ ...base, scene: 'neighborhood', player: { x: 1700, facing: -1 } })
await clean()
if (video) await walk('a', 6000)
else await walk('a', 1500)
await p.screenshot({ path: join(out, 'nothing-happened-night-street.png') })
// the room: the lamp on, the curtain open, nothing ringing (the call already had)
const room = {
  ...base,
  scene: 'bedroom',
  player: { x: 760, facing: -1 },
  flags: { ...base.flags, 'home:in': true, 'home:arrived': true },
  objects: { ...base.objects, room: { lamp: 'on', coat: 'hung', bag: 'down' } },
  events: { ...base.events, event_mother_call_night_2026: { state: 'talked', history: [] } },
}
await at(room)
await clean()
await walk('a', video ? 3000 : 400)
await p.screenshot({ path: join(out, 'nothing-happened-night-room.png') })
// the key visual: a frame of the ending (its last line), not played further in the video
if (video) await walk('d', 2500)
let kv = p
if (video) {
  // the ending stays out of the video: closing this page ends the recording
  await p.close()
  const c2 = await browser.newContext({ viewport: { width: 1920, height: 1080 } })
  await c2.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.fulfill({ status: 200, contentType: 'text/css', body: '' }))
  kv = await c2.newPage()
}
await kv.goto(SITE)
await kv.evaluate(([k, v]) => localStorage.setItem(k, JSON.stringify({ version: 3, progress: v })), [KEY, room])
await kv.goto(`${SITE}#/game/nothing-happened`)
await kv.waitForSelector('text=이어하기', { timeout: 60000 })
await kv.waitForTimeout(800)
await kv.click('text=이어하기')
await kv.waitForTimeout(3000)
for (let i = 0; i < 30 && (await kv.evaluate(() => document.querySelector('.nh-stage')?.dataset.mode)) !== 'play'; i++) (await kv.keyboard.press('Space'), await kv.waitForTimeout(300))
await kv.addStyleTag({ content: '.nh-tools,.nh-prompt,.nh-skip,.nh-hint{display:none!important}' })
await kv.keyboard.down('a')
for (let i = 0; i < 200 && (await kv.evaluate(() => document.querySelector('.nh-prompt')?.dataset.target)) !== 'bed'; i++) await kv.waitForTimeout(40)
await kv.keyboard.up('a')
await kv.keyboard.press('e')
await kv.waitForSelector('[data-choice="sleep"]', { timeout: 15000 })
await kv.waitForTimeout(600)
await kv.click('[data-choice="sleep"]')
await kv.waitForSelector('.nh-sleep')
await kv.click('.nh-sleep button:has-text("이제 잠든다")')
await kv.waitForSelector('[data-ending="line"]', { timeout: 40000 })
await kv.waitForTimeout(3200)
await kv.screenshot({ path: join(out, 'nothing-happened-night-keyvisual.png') })
await browser.close()
if (video) {
  const webm = readdirSync(out).filter((f) => f.endsWith('.webm') && !f.startsWith('nothing-happened'))
  if (webm[0]) renameSync(join(out, webm[0]), join(out, 'nothing-happened-night.webm'))
}
server.close()
console.log('done', readdirSync(out).join(' '))

// NOTHING HAPPENED (DEV 0.0.9): pictures of every place from a built site, for before/after.
//   node scripts/nothing-happened-capture.mjs <dist dir> <save.json> <out dir> [WxH] [--ui] [--only a,b]
// <save.json>: a save with the whole day's flags (path A's, kept with PATHS_KEEP). Each shot puts the
// player at a fixed x of a place at a fixed time; the game's prompts and buttons are hidden unless
// --ui. The same shot list on two builds gives pictures with the same camera, time and save.
import { createRequire } from 'node:module'
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'

const require = createRequire(import.meta.url)
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright')
const [dist, savePath, out, size = '1280x720'] = process.argv.slice(2)
const ui = process.argv.includes('--ui')
const only = (process.argv[process.argv.indexOf('--only') + 1] || '').split(',').filter((x) => process.argv.includes('--only') && x)
const [W, H] = size.split('x').map(Number)
fs.mkdirSync(out, { recursive: true })
const T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.json': 'application/json', '.woff2': 'font/woff2', '.ogg': 'audio/ogg', '.jpg': 'image/jpeg' }
const root = path.resolve(dist)
const server = http.createServer((q, r) => {
  const u = decodeURIComponent(q.url.split('?')[0])
  let f = path.normalize(path.join(root, u.replace(/^\/Nodnaba\//, '')))
  if (!f.startsWith(root)) return r.writeHead(404).end()
  if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html')
  if (!fs.existsSync(f)) return r.writeHead(404).end()
  r.writeHead(200, { 'content-type': T[path.extname(f)] || 'application/octet-stream' }).end(fs.readFileSync(f))
})
await new Promise((res) => server.listen(0, '127.0.0.1', res))
const SITE = `http://127.0.0.1:${server.address().port}/Nodnaba/`
const KEY = 'nodnaba:nothing-happened:save:v1'
const base = JSON.parse(fs.readFileSync(savePath, 'utf8')).progress
const LATE = ['ep7:start', 'ep7:title', 'home:done', 'home:in', 'home:arrived', 'chapter01:done']
const EVE = ['evening:start', 'evening:intro']
function at(scene, x, when) {
  const flags = { ...base.flags, 'minseok:with': false }
  if (when !== 'night') for (const f of LATE) delete flags[f]
  if (when === 'morning' || when === 'work') for (const f of EVE) delete flags[f]
  const minutes = { morning: 435, work: 620, evening: 1080, sunset: 1110, dusk: 1135, night: 1200 }[when]
  const objects = { ...base.objects, companion: { with: false, barks: {}, chat: 0 } }
  if (when === 'night') objects.chapter_01 = undefined
  const events = { ...base.events, event_mother_call_night_2026: { state: 'talked', history: [] } }
  return { ...base, scene, stage: 'free', player: { x, facing: 1 }, flags, objects, events, time: { minutes, light: 0 } }
}
export const SHOTS = [
  ['01-morning-room', 'bedroom', 600, 'morning'],
  ['02-hallway', 'hallway', 500, 'morning'],
  ['03-villas', 'neighborhood', 320, 'morning'],
  ['04-street', 'neighborhood', 1300, 'morning'],
  ['05-playground', 'neighborhood', 1950, 'morning'],
  ['06-store', 'convenience_store', 420, 'morning'],
  ['07-bus-stop', 'bus_stop', 800, 'morning'],
  ['08-bus', 'city_bus', 380, 'morning'],
  ['09-industrial', 'industrial_district_stop', 700, 'work'],
  ['10-lobby', 'company_lobby', 550, 'work'],
  ['11-office', 'company_office', 700, 'work'],
  ['12-meeting', 'company_meeting_room', 400, 'work'],
  ['13-break', 'company_break_room', 400, 'work'],
  ['14-rooftop', 'company_rooftop', 500, 'work'],
  ['15-shops', 'evening_shopping_street', 900, 'evening'],
  ['16-alley', 'back_alley_lot', 450, 'evening'],
  ['17-crossing', 'railway_crossing', 1000, 'evening'],
  ['18-river', 'riverside_walk', 1200, 'evening'],
  ['19-hill-sunset', 'sunset_hill', 700, 'sunset'],
  ['20-hill-dusk', 'sunset_hill', 700, 'dusk'],
  ['21-night-street', 'neighborhood', 1300, 'night'],
  ['22-night-villas', 'neighborhood', 400, 'night'],
  ['23-night-store', 'convenience_store', 420, 'night'],
  ['24-night-room', 'bedroom', 600, 'night'],
]
const browser = await chromium.launch()
const mode = (p) => p.evaluate(() => document.querySelector('.nh-stage')?.dataset.mode)
const hide = '.nh-tools,.nh-prompt,.nh-skip,.nh-hint,.nh-caption,.nh-touch,.nh-hud,.nh-clock{display:none!important}'
const done = []
for (const [name, scene, x, when] of SHOTS) {
  if (only.length && !only.some((o) => name.startsWith(o))) continue
  const ctx = await browser.newContext({ viewport: { width: W, height: H } })
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.fulfill({ status: 200, contentType: 'text/css', body: '' }))
  const p = await ctx.newPage()
  try {
    await p.goto(SITE)
    await p.evaluate(([k, v]) => localStorage.setItem(k, JSON.stringify({ version: 3, progress: v })), [KEY, at(scene, x, when)])
    await p.goto(`${SITE}#/game/nothing-happened`)
    await p.waitForSelector('.nh-stage[data-mode="title"]', { timeout: 60000 })
    await p.waitForTimeout(1200)
    await p.click('text=이어하기')
    await p.waitForSelector('.nh-stage:is([data-mode="play"], [data-mode="dialogue"], [data-mode="cut"])', { timeout: 30000 })
    await p.waitForTimeout(2600)
    for (let i = 0; i < 20 && (await mode(p)) !== 'play'; i++) (await p.keyboard.press('Space'), await p.waitForTimeout(300))
    await p.waitForTimeout(1200)
    if (!ui) await p.addStyleTag({ content: hide })
    await p.waitForTimeout(300)
    await p.screenshot({ path: path.join(out, `${name}.png`) })
    done.push(name)
  } catch (e) {
    console.log('failed', name, String(e).slice(0, 200))
  } finally {
    await ctx.close()
  }
}
await browser.close()
server.close()
console.log(`${done.length} pictures in ${out}`)

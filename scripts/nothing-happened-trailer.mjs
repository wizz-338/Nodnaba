// NOTHING HAPPENED (DEV 0.0.9): a trailer draft recorded from the real game (built site,
// headless Chromium), cut and scored with ffmpeg. Nothing is drawn that the game does not draw;
// the chapter's last line and anything after 2026 are left out.
//   node scripts/nothing-happened-trailer.mjs <dist dir> <save.json> <out dir>
// Writes NH-trailer-60s.mp4 and NH-trailer-30s.mp4 (1280x720, H.264, the game's own theme).
import { createRequire } from 'node:module'
import { execFileSync } from 'node:child_process'
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT || 'playwright')
const [dist, savePath, out] = process.argv.slice(2)
fs.mkdirSync(out, { recursive: true })
const tmp = fs.mkdtempSync(path.join(out, 'clips-'))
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
const KEY = 'nodnaba:nothing-happened:save:v1'
const base = JSON.parse(fs.readFileSync(savePath, 'utf8')).progress
const LATE = /^(ep7|home:|chapter01|farewell|hill:done|minseok:left)/
const dayFlags = Object.fromEntries(Object.entries(base.flags).filter(([k]) => !LATE.test(k) && !k.startsWith('evening:')))
const eveFlags = Object.fromEntries(Object.entries(base.flags).filter(([k]) => !LATE.test(k)))
const at = (scene, x, minutes, flags, extra = {}) => ({ ...base, flags: { ...flags, 'minseok:with': false }, objects: { ...base.objects, companion: { with: false, barks: {}, chat: 0 }, chapter_01: undefined, ...(extra.objects || {}) }, events: { ...base.events, event_mother_call_night_2026: { state: 'talked', history: [] }, ...(extra.events || {}) }, scene, stage: 'free', player: { x, facing: extra.facing || 1 }, time: { minutes, light: 0 } })
const night = { ...base.flags, 'home:in': true, 'home:arrived': true }
// [name, save (null: a new story), what to do, seconds kept]
const SHOTS = [
  ['alarm', null, 'new', 5],
  ['street', at('neighborhood', 260, 440, dayFlags), 'walk-d', 6],
  ['grandma', at('neighborhood', 560, 445, { ...dayFlags }, { facing: 1 }), 'walk-d', 5],
  ['store', at('convenience_store', 520, 470, dayFlags), 'walk-d', 5],
  ['bus', at('city_bus', 380, 500, dayFlags), 'stand', 6],
  ['office', at('company_office', 600, 640, dayFlags), 'walk-d', 4],
  ['rooftop', at('company_rooftop', 300, 760, dayFlags), 'walk-d', 5],
  ['river', at('riverside_walk', 900, 1095, { ...eveFlags, 'minseok:met': true }, { objects: { companion: { with: true, barks: {}, chat: 0 } } }), 'walk-d', 6],
  ['hill', at('sunset_hill', 1000, 1112, eveFlags), 'bench', 8],
  ['night', at('bedroom', 900, 1200, night), 'walk-a', 5],
  ['title', null, 'title', 5],
]
const browser = await chromium.launch()
const clips = {}
for (const [name, save, how, keep] of SHOTS) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, recordVideo: { dir: tmp, size: { width: 1280, height: 720 } } })
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.fulfill({ status: 200, contentType: 'text/css', body: '' }))
  const t0 = Date.now()
  const p = await ctx.newPage()
  const mode = () => p.evaluate(() => document.querySelector('.nh-stage')?.dataset.mode)
  let from = 0
  try {
    await p.goto(SITE)
    if (save) await p.evaluate(([k, v]) => localStorage.setItem(k, JSON.stringify({ version: 3, progress: v })), [KEY, save])
    await p.goto(`${SITE}#/game/nothing-happened`)
    await p.waitForSelector('.nh-stage[data-mode="title"]', { timeout: 60000 })
    await p.waitForTimeout(1500)
    if (how === 'title') {
      from = (Date.now() - t0) / 1000
      await p.waitForTimeout(keep * 1000 + 300)
    } else {
      await p.click(how === 'new' ? 'text=새로운 이야기' : 'text=이어하기')
      await p.waitForSelector('.nh-stage:not([data-mode="title"])', { timeout: 30000 })
      await p.addStyleTag({ content: '.nh-tools,.nh-prompt,.nh-hint,.nh-skip{display:none!important}' })
      if (how === 'new') {
        from = (Date.now() - t0) / 1000 + 0.5
        await p.waitForTimeout(keep * 1000 + 800)
      } else {
        await p.waitForTimeout(2600)
        for (let i = 0; i < 16 && (await mode()) === 'dialogue'; i++) (await p.keyboard.press('Space'), await p.waitForTimeout(300))
        if (how === 'bench') {
          for (const k of ['a', 'd']) {
            await p.keyboard.down(k)
            for (let i = 0; i < 300 && (await p.evaluate(() => document.querySelector('.nh-prompt')?.dataset.target)) !== 'hill-bench'; i++) await p.waitForTimeout(30)
            await p.keyboard.up(k)
            if ((await p.evaluate(() => document.querySelector('.nh-prompt')?.dataset.target)) === 'hill-bench') break
          }
          await p.keyboard.press('e')
          for (let i = 0; i < 30 && (await mode()) !== 'scenic'; i++) (await p.keyboard.press('Space'), await p.waitForTimeout(350))
          await p.addStyleTag({ content: '.nh-scenic,.nh-gaze-line,.nh-quiet{display:none!important}' })
          await p.waitForTimeout(1500)
          from = (Date.now() - t0) / 1000
          await p.waitForTimeout(keep * 1000 + 300)
        } else {
          const key = how === 'walk-d' ? 'd' : how === 'walk-a' ? 'a' : null
          from = (Date.now() - t0) / 1000
          if (key) await p.keyboard.down(key)
          await p.waitForTimeout(keep * 1000 + 300)
          if (key) await p.keyboard.up(key)
        }
      }
    }
  } catch (e) {
    console.log('shot', name, 'stopped:', String(e).slice(0, 160))
  }
  const video = p.video()
  await ctx.close()
  const src = await video.path()
  const clip = path.join(tmp, `${name}.mp4`)
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-ss', from.toFixed(2), '-i', src, '-t', String(keep), '-vf', 'fps=30,format=yuv420p', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', '-an', clip])
  clips[name] = [clip, keep]
}
await browser.close()
server.close()
const theme = path.resolve(dist, '..', 'src', 'nothing-happened', 'assets', 'temp', 'audio', 'theme_unknown_song.ogg')
function cut(file, names, fade = 0.5) {
  const list = names.filter((n) => clips[n])
  const inputs = list.flatMap((n) => ['-i', clips[n][0]])
  let t = 0
  const parts = list.map((n, i) => {
    const d = clips[n][1]
    t += d
    return `[${i}:v]fade=t=in:st=0:d=${fade},fade=t=out:st=${d - fade}:d=${fade},setpts=PTS-STARTPTS[v${i}]`
  })
  const total = t
  const filter = `${parts.join(';')};${list.map((_, i) => `[v${i}]`).join('')}concat=n=${list.length}:v=1:a=0[v];[${list.length}:a]atrim=0:${total},afade=t=in:st=0:d=1.5,afade=t=out:st=${total - 2.5}:d=2.5,volume=0.9[a]`
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...inputs, '-stream_loop', '-1', '-i', theme, '-filter_complex', filter, '-map', '[v]', '-map', '[a]', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', '-c:a', 'aac', '-b:a', '160k', '-shortest', path.join(out, file)])
  return total
}
const t60 = cut('NH-trailer-60s.mp4', SHOTS.map((s) => s[0]))
const t30 = cut('NH-trailer-30s.mp4', ['street', 'store', 'bus', 'river', 'hill'], 0.4)
console.log(`60 s version: ${t60} s, 30 s version: ${t30} s; clips in ${tmp}`)

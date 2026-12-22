// NOTHING HAPPENED: checks the public site after a deploy, without a person
// clicking anything.
//
//   npm run build && npm run test:nothing:public [folder for screenshots and report]
//   NH_PUBLIC=https://example.github.io/Nodnaba/ ...   (another address)
//
// 1. Can a headless browser reach the public site from here? If so, the whole
//    browser test suite (scripts/nothing-happened-e2e.mjs) runs against it.
// 2. Whatever the answer, it also checks what can be checked from the outside:
//    the last GitHub Actions deploy of main, that it built the commit main is
//    at now, the version in the local production build of that commit, and,
//    when the site is reachable, that the game file served publicly is
//    byte-for-byte the one built here.
// Anything it could not check is listed as UNVERIFIED, never as passed.
import { execFileSync, spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const SITE = (process.env.NH_PUBLIC || 'https://wizz-338.github.io/Nodnaba/').replace(/\/?$/, '/')
const GAME = `${SITE}#/game/nothing-happened`
const REPO = process.env.NH_REPO || 'wizz-338/Nodnaba'
const root = fileURLToPath(new URL('../', import.meta.url))
const dist = join(root, 'dist')
const out = process.argv[2] || null
if (out) mkdirSync(out, { recursive: true })

const results = [] // { check, status: 'ok' | 'fail' | 'unverified', detail }
const note = (check, status, detail = '') => {
  results.push({ check, status, detail })
  console.log(`  ${{ ok: 'ok  ', fail: 'FAIL', unverified: '??? ' }[status]} ${check}${detail ? ` — ${detail}` : ''}`)
}
const run = (cmd, args) => {
  try {
    return execFileSync(cmd, args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim()
  } catch {
    return null
  }
}

// ---- the version and the game file in the local production build
const VERSION = readFileSync(join(root, 'src/nothing-happened/data/gameConfig.js'), 'utf8').match(/VERSION = '([^']+)'/)?.[1]
let gameChunk = null
if (existsSync(join(dist, 'assets'))) {
  gameChunk = readdirSync(join(dist, 'assets')).find((f) => f.endsWith('.js') && readFileSync(join(dist, 'assets', f), 'utf8').includes('event_grandmother_photo_2026'))
  note('local production build has the game', gameChunk ? 'ok' : 'fail', gameChunk || 'no game file in dist/assets')
  if (gameChunk) note(`local build shows ${VERSION}`, readFileSync(join(dist, 'assets', gameChunk), 'utf8').includes(VERSION) || readdirSync(join(dist, 'assets')).some((f) => f.endsWith('.js') && readFileSync(join(dist, 'assets', f), 'utf8').includes(VERSION)) ? 'ok' : 'fail')
} else note('local production build', 'fail', 'no dist/: run npm run build first')

// ---- the deploy: GitHub Actions and the commit it built
const mainSha = run('git', ['ls-remote', 'origin', 'refs/heads/main'])?.split(/\s/)[0] || null
const builtSha = run('git', ['rev-parse', 'HEAD'])
const runs = run('gh', ['run', 'list', '-R', REPO, '--branch', 'main', '--workflow', 'deploy.yml', '-L', '1', '--json', 'status,conclusion,headSha,databaseId,createdAt,url'])
let deploy = null
try {
  deploy = JSON.parse(runs || '[]')[0] || null
} catch {
  deploy = null
}
if (!deploy) note('last GitHub Actions deploy of main', 'unverified', 'gh could not read the runs')
else {
  note('last GitHub Actions deploy of main', deploy.status === 'completed' && deploy.conclusion === 'success' ? 'ok' : 'fail', `${deploy.databaseId} ${deploy.status}/${deploy.conclusion} ${deploy.createdAt}`)
  if (mainSha) note('the deploy built the commit main is at', deploy.headSha === mainSha ? 'ok' : 'fail', `${deploy.headSha.slice(0, 7)} vs main ${mainSha.slice(0, 7)}`)
}
if (mainSha && builtSha) {
  const sameTree = run('git', ['diff', '--quiet', builtSha, mainSha, '--', 'src', 'public', 'index.html', 'package.json', 'vite.config.js']) !== null
  note('the local build is of the same code as main', sameTree ? 'ok' : 'unverified', sameTree ? builtSha.slice(0, 7) : `local ${builtSha.slice(0, 7)} differs from main ${mainSha.slice(0, 7)} (or main is not fetched)`)
}

// ---- the public site itself, with a headless browser
let chromium = null
try {
  ;({ chromium } = createRequire(import.meta.url)('playwright'))
} catch {
  note('headless browser', 'unverified', 'Playwright is not installed: npm i --no-save playwright && npx playwright install chromium')
}
let reachable = false
if (chromium) {
  const browser = await chromium.launch()
  const page = await browser.newPage()
  try {
    const res = await page.goto(SITE, { timeout: 30000 })
    reachable = !!res && res.ok()
    note('public site answers', reachable ? 'ok' : 'fail', `${res?.status()} ${SITE}`)
  } catch (e) {
    note('public site answers', 'unverified', `not reachable from this machine (${e.message.split('\n')[0]})`)
  }
  if (reachable && gameChunk) {
    const res = await page.request.get(`${SITE}assets/${gameChunk}`)
    const same = res.ok() && createHash('sha256').update(await res.body()).digest('hex') === createHash('sha256').update(readFileSync(join(dist, 'assets', gameChunk))).digest('hex')
    note('public game file is the one built here', same ? 'ok' : 'fail', `assets/${gameChunk} ${res.status()}`)
    await page.goto(GAME)
    const title = await page.waitForSelector('.nh-title footer', { timeout: 60000 }).then((e) => e.innerText()).catch(() => null)
    note(`public title shows ${VERSION}`, title === VERSION ? 'ok' : 'fail', title || 'title not shown')
  }
  await browser.close()
}

// ---- the full browser suite against the public site
if (reachable) {
  const e2e = spawnSync(process.execPath, [join(root, 'scripts/nothing-happened-e2e.mjs'), ...(out ? [join(out, 'public-e2e')] : [])], { cwd: root, env: { ...process.env, NH_SITE: SITE }, encoding: 'utf8' })
  const line = (e2e.stdout || '').match(/(\d+) passed, (\d+) failed/)
  process.stdout.write(e2e.stdout || '')
  note('browser test suite on the public site', e2e.status === 0 ? 'ok' : 'fail', line ? line[0] : 'did not finish')
} else {
  for (const what of ['browser test suite on the public site', 'public HTML and files answer', 'public game file is the one built here', 'console errors on the public site', 'mobile emulation on the public site']) note(what, 'unverified', 'the public site cannot be reached from here')
}

const count = (s) => results.filter((r) => r.status === s).length
console.log(`\n${count('ok')} ok, ${count('fail')} failed, ${count('unverified')} unverified`)
if (out) writeFileSync(join(out, 'public-report.json'), JSON.stringify({ site: SITE, when: new Date().toISOString(), version: VERSION, mainSha, builtSha, deploy, results }, null, 2))
process.exit(count('fail') ? 1 : 0)

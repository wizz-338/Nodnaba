// NOTHING HAPPENED: every automated check in one go, with one summary.
//
//   npm run test:nothing:all [folder]            logic, build, browser, the other games
//   npm run test:nothing:all [folder] -- --stress   + the escape-room stress run
//   npm run test:nothing:all [folder] -- --public   + the public-site check
//
// The folder (default ./nh-check) gets the screenshots, report.json from the
// browser tests and summary.json / summary.md. Playwright is not a package of
// the site: if it is missing, the browser steps say so and count as not run.
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
const args = process.argv.slice(2)
const out = resolve(args.find((a) => !a.startsWith('--')) || join(root, 'nh-check'))
mkdirSync(out, { recursive: true })

// Playwright may be installed globally rather than in the project
const env = { ...process.env }
const globalRoot = spawnSync('npm', ['root', '-g'], { encoding: 'utf8' }).stdout?.trim()
if (globalRoot && existsSync(join(globalRoot, 'playwright'))) env.NODE_PATH = [env.NODE_PATH, globalRoot].filter(Boolean).join(':')

const steps = [
  ['NOTHING HAPPENED logic', 'npm', ['run', 'test:nothing']],
  ['production build', 'npm', ['run', 'build']],
  ['NOTHING HAPPENED browser', 'node', ['scripts/nothing-happened-e2e.mjs', join(out, 'e2e')]],
  ...(args.includes('--stress') ? [['NOTHING HAPPENED stress', 'node', ['scripts/nothing-happened-stress.mjs', join(out, 'stress')]]] : []),
  ['MANO RUN', 'npm', ['run', 'test:game']],
  ['MANO COLONY', 'npm', ['run', 'test:colony']],
  ['MANO SURVIVOR', 'npm', ['run', 'test:survivor']],
  ['MORDY typecheck', 'npm', ['run', 'typecheck:mordy']],
  ...(args.includes('--public') ? [['public site', 'node', ['scripts/nothing-happened-public.mjs', join(out, 'public')]]] : []),
]

const summary = []
for (const [name, cmd, a] of steps) {
  const t0 = Date.now()
  console.log(`\n=== ${name}`)
  const r = spawnSync(cmd, a, { cwd: root, env, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
  const text = `${r.stdout || ''}${r.stderr || ''}`
  process.stdout.write(text.split('\n').slice(-12).join('\n'))
  const counts = text.match(/(\d+) passed, (\d+) failed/) || text.match(/(\d+) ok, (\d+) failed/)
  summary.push({
    step: name,
    result: r.status === 0 ? 'passed' : r.status === 2 ? 'not run' : 'failed',
    passed: counts ? +counts[1] : null,
    failed: counts ? +counts[2] : null,
    seconds: Math.round((Date.now() - t0) / 1000),
    failures: text.split('\n').filter((l) => /^\s*FAIL\b/.test(l)).map((l) => l.trim()),
  })
  writeFileSync(join(out, `${name.replace(/\W+/g, '-')}.log`), text)
}

const e2eReport = join(out, 'e2e', 'report.json')
const browser = existsSync(e2eReport) ? JSON.parse(readFileSync(e2eReport, 'utf8')) : null
const tests = summary.reduce((n, s) => n + (s.passed || 0) + (s.failed || 0), 0)
const failedTests = summary.reduce((n, s) => n + (s.failed || 0), 0)
const md = [
  '# NOTHING HAPPENED — automated check',
  '',
  `- when: ${new Date().toISOString()}`,
  `- tests counted: ${tests} (${tests - failedTests} passed, ${failedTests} failed)`,
  `- console problems in the browser tests: ${browser ? browser.consoleProblems.length : 'not run'}`,
  '',
  '| step | result | passed | failed | seconds |',
  '| --- | --- | --- | --- | --- |',
  ...summary.map((s) => `| ${s.step} | ${s.result} | ${s.passed ?? '-'} | ${s.failed ?? '-'} | ${s.seconds} |`),
  '',
  ...(browser ? ['## performance (headless, no GPU)', '', ...Object.entries(browser.performance).map(([k, v]) => `- ${k}: ${v.fps} fps, median ${v.medianMs} ms, p95 ${v.p95Ms} ms`), ''] : []),
  ...summary.filter((s) => s.failures.length).flatMap((s) => [`## failures: ${s.step}`, '', ...s.failures.map((f) => `- ${f}`), '']),
].join('\n')
writeFileSync(join(out, 'summary.md'), md)
writeFileSync(join(out, 'summary.json'), JSON.stringify({ summary, browser }, null, 2))
console.log(`\n\n${md}\n\nwritten to ${out}`)
process.exit(summary.some((s) => s.result !== 'passed') ? 1 : 0)

// Puts one version (a hash of the game's files) on every module, picture and
// table 《차별 종족의 불법 무기창고》 asks for, so a browser never runs a new
// page with old parts. Run after any change under public/games/warehouse:
//   node scripts/warehouse-stamp.mjs          (--check: only say whether it is current)
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
const root = path.resolve(import.meta.dirname, '../public/games/warehouse'), html = path.join(root, 'index.html')
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)])).sort()
const files = walk(root).filter((f) => f !== html), h = crypto.createHash('sha256')
for (const f of files) h.update(path.relative(root, f).split(path.sep).join('/')).update(fs.readFileSync(f))
const v = h.digest('hex').slice(0, 10), mods = files.filter((f) => f.endsWith('.js')).map((f) => './' + path.relative(root, f).split(path.sep).join('/'))
const block = `<!-- stamp:begin -->\n<link rel="stylesheet" href="./style.css?v=${v}">\n<script type="importmap">${JSON.stringify({ imports: Object.fromEntries(mods.map((m) => [m, `${m}?v=${v}`])) })}</script>\n<script type="module" src="./src/main.js?v=${v}"></script>\n<!-- stamp:end -->`
const was = fs.readFileSync(html, 'utf8'), now = was.replace(/<!-- stamp:begin -->[\s\S]*<!-- stamp:end -->/, block)
if (process.argv.includes('--check')) { console.log(was === now ? `current (${v})` : 'run node scripts/warehouse-stamp.mjs'); process.exit(was === now ? 0 : 1) }
fs.writeFileSync(html, now); console.log(v, mods.length, 'modules')

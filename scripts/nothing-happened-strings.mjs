// NOTHING HAPPENED: where the Korean text is (DEV 0.0.9, for a future English version).
//   node scripts/nothing-happened-strings.mjs [out.json]
// Counts quoted strings holding Hangul in the game's data files (already apart from the code) and
// in its code and components (written into the code: these need moving out before a translation).
import { readFileSync, readdirSync, writeFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
const root = new URL('../src/nothing-happened/', import.meta.url).pathname
const walk = (d) => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? (f === 'assets' ? [] : walk(join(d, f))) : [join(d, f)]))
const HANGUL = /[\uac00-\ud7a3]/
const STR = /'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"|`((?:[^`\\]|\\.)*)`|>([^<>{}\n]*[\uac00-\ud7a3][^<>{}\n]*)</g
const files = walk(root).filter((f) => /\.(js|jsx)$/.test(f))
const out = { data: {}, code: {}, totals: { dataStrings: 0, dataChars: 0, codeStrings: 0, codeChars: 0 } }
for (const f of files) {
  const src = readFileSync(f, 'utf8').replace(/^\s*\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '')
  const found = [...src.matchAll(STR)].map((m) => m[1] ?? m[2] ?? m[3] ?? m[4]).filter((s) => HANGUL.test(s))
  if (!found.length) continue
  const rel = f.slice(root.length)
  const kind = rel.startsWith('data/') ? 'data' : 'code'
  const chars = found.reduce((n, s) => n + [...s].length, 0)
  out[kind][rel] = { strings: found.length, chars, sample: found.slice(0, 3) }
  out.totals[`${kind}Strings`] += found.length
  out.totals[`${kind}Chars`] += chars
}
const fileOut = process.argv[2]
if (fileOut) writeFileSync(fileOut, JSON.stringify(out, null, 2))
console.log(JSON.stringify(out.totals))
for (const [k, v] of Object.entries(out.code).sort((a, b) => b[1].strings - a[1].strings)) console.log(`code  ${k}: ${v.strings}`)
for (const [k, v] of Object.entries(out.data).sort((a, b) => b[1].strings - a[1].strings)) console.log(`data  ${k}: ${v.strings}`)

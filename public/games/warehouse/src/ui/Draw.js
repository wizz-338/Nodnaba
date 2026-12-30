import { round } from '../core/util.js'
// the few shapes the game's own panels are made of
export const FONT = '"Noto Sans CJK KR","Apple SD Gothic Neo","Malgun Gothic",system-ui,sans-serif'
export function px(g, x, y, w, h, c) { g.fillStyle = c; g.fillRect(round(x), round(y), round(w), round(h)) }
export function text(g, s, x, y, size, color, align = 'center') { g.font = `bold ${size}px ${FONT}`; g.textAlign = align; g.textBaseline = 'middle'; g.fillStyle = color; g.fillText(s, x, y) }
export function panel(g, x, y, w, h) {                // a steel plate like the hall's own
  px(g, x, y + 4, w, h, '#050c18aa'); px(g, x, y, w, h, '#0b1728'); px(g, x + 3, y + 3, w - 6, h - 6, '#122b43'); px(g, x + 3, y + 3, w - 6, 3, '#a74d70'); px(g, x + 3, y + h - 6, w - 6, 3, '#0e2035')
  for (const [a, b] of [[10, 13], [w - 14, 13], [10, h - 15], [w - 14, h - 15]]) { px(g, x + a, y + b, 4, 4, '#5a3450'); px(g, x + a, y + b, 2, 2, '#f08088') }
}
const G = ['.###.|#...#|#...#|#...#|.###.', '#####|.#.#.|..#..|.#.#.|#####', '..#..|.###.|#####|..#..|..#..', '#...#|.#.#.|..#..|.#.#.|#...#', '#####|#...#|#.#.#|#...#|#####', '..#..|.#.#.|#...#|.#.#.|..#..'].map((s) => s.split('|'))
export function glyph(g, i, x, y, s, c) { G[i].forEach((r, b) => [...r].forEach((q, a) => q === '#' && px(g, x - 2.5 * s + a * s, y - 2.5 * s + b * s, s, s, c))) }

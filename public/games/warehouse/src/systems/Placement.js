import { round } from '../core/util.js'
import * as Snd from '../core/Audio.js'

// what the published game already let one lay down: floor boards and the mat.
// (Free furniture is a later stage.)
export const LIMIT = 16
export class Placement {
  constructor(S, col) { this.S = S; this.col = col }
  static cell(u, w) { return [round(u / 84) * 84, round(w / 74) * 74] }
  // → a word to show when it cannot be, else null
  plank(u, w) {
    const P = this.S.panels, [a, b] = Placement.cell(u, w), i = P.findIndex((p) => p[0] === a && p[1] === b)
    if (i >= 0) P.splice(i, 1)
    else if (!this.col.free(a, b, 43, 39)) return '시설과 겹쳐서 놓을 수 없어'
    else if (P.length >= LIMIT) return '깔아둔 판자를 눌러 회수할 수 있어'
    else P.push([a, b])
    Snd.sfx.plank(); return null
  }
  onPlank(x, y) { return this.S.panels.some(([a, b]) => x > a - 42 && x < a + 42 && y > b - 37 && y < b + 37) }
  matFits(x, y) { return this.col.free(x, y, 114, 53) }
}

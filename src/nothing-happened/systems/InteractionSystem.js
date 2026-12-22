// Finds the thing to use: the nearest one the person stands within reach of.
// `extra` are things that move (people in the street), given each frame.
// Standing right at a thing always reaches the thing, even with someone beside it.
export default class InteractionSystem {
  constructor(objects) {
    this.objects = objects.filter((o) => o.use)
    this.target = null
  }

  update(x, extra = []) {
    let best = null
    let bestD = Infinity
    for (const list of [this.objects, extra]) {
      for (const o of list) {
        if (o.live === false) continue
        const d = Math.abs(o.use.at - x)
        // the nearest wins; on a tie, a thing (people move on, a thing stays)
        if (d <= o.use.range && d < bestD) {
          best = o
          bestD = d
        }
      }
    }
    this.target = best
    return best
  }
}

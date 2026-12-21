// Finds the thing to use: the nearest one the person stands within reach of.
export default class InteractionSystem {
  constructor(objects) {
    this.objects = objects.filter((o) => o.use)
    this.target = null
  }

  update(x) {
    let best = null
    let bestD = Infinity
    for (const o of this.objects) {
      const d = Math.abs(o.use.at - x)
      if (d <= o.use.range && d < bestD) {
        best = o
        bestD = d
      }
    }
    this.target = best
    return best
  }
}

// Finds the thing to use: the nearest one the person stands within reach of.
// `extra` are things that move (people in the street), given each frame.
// Standing right at a thing always reaches the thing, even with someone beside it.
// DEV 0.0.4: where more than one is in reach (someone standing by the radio,
// say), Q (or the touch button) goes to the next one; the choice holds while
// it stays in reach.
export default class InteractionSystem {
  constructor(objects) {
    this.objects = objects.filter((o) => o.use)
    this.target = null
    this.near = [] // everything in reach, nearest first
    this.picked = null // the id chosen with Q
  }

  update(x, extra = []) {
    const near = []
    for (const list of [this.objects, extra]) {
      for (const o of list) {
        if (o.live === false) continue
        const d = Math.abs(o.use.at - x)
        if (d <= o.use.range) near.push({ o, d, thing: o.kind !== 'npc', after: !!o.after })
      }
    }
    // the nearest wins; on a tie, a thing (people move on, a thing stays)
    // (DEV 0.0.7: someone walking along with you comes after anything else in reach: Q reaches them)
    near.sort((a, b) => a.after - b.after || a.d - b.d || (b.thing ? 1 : 0) - (a.thing ? 1 : 0))
    this.near = near.map((n) => n.o)
    const picked = this.picked && this.near.find((o) => o.id === this.picked)
    if (!picked) this.picked = null
    this.target = picked || this.near[0] || null
    return this.target
  }

  // the next one in reach; -> it, or null
  cycle() {
    if (this.near.length < 2) return null
    const i = this.near.indexOf(this.target)
    this.target = this.near[(i + 1) % this.near.length]
    this.picked = this.target.id
    return this.target
  }
}

// Looking at one thing closely. What is open is a panel on the engine's stack,
// { type: 'inspect', id, view, say, i, offer }, so it stays as it was while the
// notebook or the bag is open over it.
export default class InspectionSystem {
  constructor(host, story, data) {
    Object.assign(this, { host, story, data })
  }

  get panel() {
    const top = this.host.top
    return top?.type === 'inspect' ? top : null
  }

  viewOf(panel) {
    return this.data[panel.id].views[panel.view]
  }

  startOf(id) {
    const { start } = this.data[id]
    return typeof start === 'string' ? start : start.find((s) => this.story.check(s.if)).view
  }

  open(id) {
    if (!this.data[id]) return
    const seen = this.story.progress.seen
    if (seen) seen[id] = (seen[id] || 0) + 1
    this.host.push({ type: 'inspect', id, ...this.fresh(id, this.startOf(id)) })
    this.host.sound('paper')
    this.story.run(this.viewOf(this.host.top).enter)
  }

  fresh(id, view) {
    return { view, say: [].concat(this.data[id].views[view].say || []), i: 0, offer: null }
  }

  // another side, page or part of the thing on top
  go(view) {
    const p = this.panel
    if (!p || !this.data[p.id].views[view]) return
    this.host.replaceTop({ ...p, ...this.fresh(p.id, view) })
    this.story.run(this.viewOf(this.panel).enter)
  }

  turn(view) {
    this.host.sound('paper')
    this.go(view)
  }

  say(lines) {
    if (this.panel) this.host.replaceTop({ ...this.panel, say: [].concat(lines), i: 0, offer: null })
  }

  get hasMore() {
    return !!this.panel && this.panel.i < this.panel.say.length - 1
  }

  next() {
    if (this.hasMore) this.host.replaceTop({ ...this.panel, i: this.panel.i + 1 })
  }

  // what can be seen and clicked now
  shown(panel = this.panel) {
    const v = this.viewOf(panel)
    const now = (list) => (list || []).filter((x) => this.story.check(x.if))
    return { art: v.art, texts: v.texts || [], layers: now(v.layers), spots: now(v.spots), turn: now(v.turn) }
  }

  spot(id) {
    return this.panel && this.shown().spots.find((s) => s.id === id)
  }

  click(id) {
    const s = this.spot(id)
    if (!s) return false
    if (!s.use) {
      this.story.run(s.do)
      return true
    }
    const { bag } = this.story
    if (bag.hand === s.use.item) return this.apply(s)
    this.say(bag.hand ? ['이건 여기에 쓰는 게 아닌 것 같다.', s.use.no] : s.use.no)
    // the right thing is in the bag: offer it here
    if (bag.usable(s.use.item)) this.host.replaceTop({ ...this.panel, offer: id })
    return true
  }

  apply(spot) {
    this.story.run(spot.use.do)
    return true
  }

  takeOffer() {
    const s = this.panel?.offer && this.spot(this.panel.offer)
    if (s && this.story.bag.usable(s.use.item)) this.apply(s)
  }
}

// Hints, one level at a time, only when asked for. `list` can come from
// anywhere with the same shape: later, AI ON can offer its own.
export default class HintSystem {
  constructor(used, list, check) {
    Object.assign(this, { used, list, check }) // used: { hint id: levels seen }, kept in the save
  }

  get current() {
    return this.list.find((h) => this.check(h.if) && !this.check(h.done)) || null
  }

  get view() {
    const h = this.current
    if (!h) return null
    const n = Math.min(this.used[h.id] || 0, h.levels.length)
    return { id: h.id, shown: h.levels.slice(0, n), more: n < h.levels.length }
  }

  ask() {
    const h = this.current
    if (h) this.used[h.id] = Math.min(h.levels.length, (this.used[h.id] || 0) + 1)
    return this.view
  }
}

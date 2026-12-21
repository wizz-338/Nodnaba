// Something found once and kept in the order it was found: clues, and memories.
// The save keeps { id: when }.
export default class ClueSystem {
  constructor(found, data) {
    Object.assign(this, { found, data })
  }

  has(id) {
    return !!this.data[id] && !!this.found[id]
  }

  // true only the first time
  add(id, when) {
    if (!this.data[id] || this.found[id]) return false
    this.found[id] = when
    return true
  }

  get list() {
    return Object.keys(this.found)
      .filter((id) => this.data[id])
      .map((id) => ({ id, when: this.found[id], ...this.data[id] }))
  }
}

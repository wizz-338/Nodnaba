// Which puzzles are solved, what state things are in, and the number locks.
export default class PuzzleSystem {
  constructor(progress, puzzles, locks) {
    Object.assign(this, { progress, puzzles, locks })
  }

  solved(id) {
    return !!this.progress.puzzles[id]
  }

  // true only the first time
  solve(id, when) {
    if (!this.puzzles[id] || this.progress.puzzles[id]) return false
    this.progress.puzzles[id] = when
    return true
  }

  get list() {
    return Object.keys(this.progress.puzzles)
      .filter((id) => this.puzzles[id])
      .map((id) => ({ id, when: this.progress.puzzles[id], ...this.puzzles[id] }))
  }

  is(thing, key, value) {
    return this.progress.objects[thing]?.[key] === value
  }

  set(thing, key, value) {
    this.progress.objects[thing] = { ...this.progress.objects[thing], [key]: value }
  }

  unlocked(id) {
    return !!this.progress.locks[id]?.open
  }

  // any number of tries; how one knows the number does not matter
  tryLock(id, digits) {
    const now = this.progress.locks[id] || { open: false, tries: 0 }
    const open = now.open || digits === this.locks[id].code
    this.progress.locks[id] = { open, tries: now.tries + 1 }
    return open
  }
}

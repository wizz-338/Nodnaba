import { ART_FOR } from '../data/art.js'

// One scene at a time, with a soft fade between two. A scene is a class with
// enter(params), update(dt), draw(ctx) and optional exit(), action(name).
// The next place's pictures are fetched while the screen fades out, and it is
// only shown once they are there (or have failed): no half-drawn street.
export default class SceneManager {
  constructor(engine, scenes, artFor = ART_FOR) {
    this.artFor = artFor
    this.engine = engine
    this.scenes = scenes
    this.id = null
    this.current = null
    this.next = null
    this.fade = 1 // 1 = covered
    this.outTime = 0.55
    this.inTime = 0.9 // both slower through a door full of light (go's `slow`)
    this.slow = 1
  }

  get busy() {
    return !!this.next
  }

  go(id, params = {}, slow = 1) {
    if (!this.scenes[id]) throw new Error(`unknown scene: ${id}`)
    if (this.next) return false
    this.slow = slow
    this.next = { id, params, art: this.artFor[id] || [] }
    this.engine.art?.load?.(this.next.art)
    if (!this.current && this.ready) this.swap()
    return true
  }

  get ready() {
    const art = this.engine.art
    return !this.next || !art?.ready || art.ready(this.next.art)
  }

  swap() {
    const { id, params } = this.next
    this.next = null
    this.current?.exit?.()
    this.id = id
    this.current = new this.scenes[id](this.engine)
    this.current.enter(params)
  }

  update(dt) {
    if (this.next) {
      this.fade = Math.min(1, this.fade + dt / (this.outTime * this.slow))
      if (this.fade >= 1 && this.ready) this.swap()
    } else if (this.fade > 0) this.fade = Math.max(0, this.fade - dt / (this.inTime * this.slow))
    this.current?.update(dt)
  }

  // how covered the screen is (the scene may keep itself dark longer)
  get cover() {
    return Math.max(this.fade, this.current?.darkness || 0)
  }

  draw(ctx) {
    this.current?.draw(ctx)
  }

  destroy() {
    this.current?.exit?.()
    this.current = null
    this.next = null
  }
}

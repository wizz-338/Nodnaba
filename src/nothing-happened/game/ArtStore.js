import { ART } from '../data/art.js'

// Loads the pictures. A missing or broken one is skipped (nothing is drawn
// there); it never stops the game. Each picture is asked for once, however
// often a place that needs it is entered.
export default class ArtStore {
  constructor(urlOf, makeImage = () => new Image()) {
    this.urlOf = urlOf
    this.makeImage = makeImage
    this.images = {}
    this.settled = new Set() // loaded, failed, or nothing to load
    this.pending = {} // key -> Promise
    this.requests = 0 // how many pictures were asked of the network (for the tests)
  }

  load(keys = Object.keys(ART)) {
    return Promise.all(keys.map((key) => this.one(key)))
  }

  one(key) {
    if (this.pending[key]) return this.pending[key]
    const url = this.urlOf(key)
    if (!url) {
      this.settled.add(key)
      return (this.pending[key] = Promise.resolve())
    }
    this.requests++
    return (this.pending[key] = new Promise((done) => {
      const img = this.makeImage()
      img.onload = () => {
        this.images[key] = img
        this.settled.add(key)
        done()
      }
      img.onerror = () => {
        console.warn(`[nothing-happened] picture not loaded: ${key}`)
        this.settled.add(key)
        done()
      }
      img.src = url
    }))
  }

  // all of these have come (or will not)
  ready(keys) {
    return keys.every((k) => this.settled.has(k))
  }

  // draws the picture `key`, or the part (sx, sy, sw, sh in logical pixels) of it
  draw(ctx, key, x, y, part) {
    const img = this.images[key]
    const size = ART[key]
    if (!img || !size) return
    const k = img.naturalWidth / size.w
    // pixel art stays crisp; a high-resolution picture is scaled smoothly
    ctx.imageSmoothingEnabled = k > 1
    const [sx, sy, sw, sh] = part || [0, 0, size.w, size.h]
    ctx.drawImage(img, sx * k, sy * k, sw * k, sh * k, x, y, sw, sh)
  }
}

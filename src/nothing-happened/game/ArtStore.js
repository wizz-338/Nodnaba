import { ART } from '../data/art.js'

// Loads the pictures. A missing or broken one is skipped (nothing is drawn
// there); it never stops the game.
export default class ArtStore {
  constructor(urlOf, makeImage = () => new Image()) {
    this.urlOf = urlOf
    this.makeImage = makeImage
    this.images = {}
  }

  load(keys = Object.keys(ART)) {
    return Promise.all(
      keys.map(
        (key) =>
          new Promise((done) => {
            const url = this.urlOf(key)
            if (!url) return done()
            const img = this.makeImage()
            img.onload = () => {
              this.images[key] = img
              done()
            }
            img.onerror = () => {
              console.warn(`[nothing-happened] picture not loaded: ${key}`)
              done()
            }
            img.src = url
          }),
      ),
    )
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

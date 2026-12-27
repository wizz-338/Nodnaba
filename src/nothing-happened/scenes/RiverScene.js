import { VIEW } from '../data/gameConfig.js'
import EveningScene, { LONG } from './EveningScene.js'

// The riverside walk (DEV 0.0.7): the long way round to the hill. The water holds the
// sky; glints come and go on it, and the reeds stir.
const WATER = { top: 262, bottom: 388 }
const REEDS_Y = 322
const STRIP = 8

export default class RiverScene extends EveningScene {
  static map = 'riverside_walk'

  enter(params) {
    super.enter(params)
    this.glints = Array.from({ length: 26 }, (_, i) => ({ x: this.rand() * this.map.width, y: WATER.top + 8 + this.rand() * (WATER.bottom - WATER.top - 16), w: 3 + Math.floor(this.rand() * 6), p: this.rand() * 6.28, s: 0.6 + this.rand() * 0.9, i }))
  }

  act_casual() {
    this.say('casual-talk')
  }

  // the long way walked to its end, with him: remembered
  act_long_way() {
    this.story.run([{ event: [LONG, 'walked'] }, { memory: 'memory_take_long_way' }])
    this.say('long-way-end')
  }

  act_to_hill() {
    this.engine.travel({ scene: 'sunset_hill', entry: 'river' })
  }

  drawHook(ctx, hook, cam, camY) {
    const { art } = this.engine
    ctx.save()
    ctx.translate(-cam, -camY)
    if (hook === 'water') {
      for (const g of this.glints) {
        const x = (((g.x - this.t * 6 * g.s) % this.map.width) + this.map.width) % this.map.width
        if (x < cam - 10 || x > cam + VIEW.w + 10) continue
        const a = 0.5 + 0.5 * Math.sin(this.t * g.s * 1.7 + g.p)
        if (a < 0.35) continue
        // warmer and more of them on the sun's side (the right)
        ctx.globalAlpha = (a - 0.35) * (0.5 + 0.5 * (x - cam) / VIEW.w)
        ctx.fillStyle = '#fff2dc'
        ctx.fillRect(Math.round(x), Math.round(g.y), g.w, 1)
      }
      ctx.globalAlpha = 1
    }
    if (hook === 'reeds') {
      const img = art.images['backgrounds/river-2026/reeds']
      if (img) {
        const k = img.naturalWidth / this.map.width
        const from = Math.max(0, Math.floor((cam - 10) / STRIP) * STRIP)
        const to = Math.min(this.map.width, cam + VIEW.w + 10)
        ctx.imageSmoothingEnabled = false
        for (let x = from; x < to; x += STRIP) {
          const sway = Math.round(Math.sin(this.t * 0.9 + x * 0.013) * 1.5 + Math.sin(this.t * 2.1 + x * 0.05) * 0.5)
          ctx.drawImage(img, x * k, 0, STRIP * k, 70 * k, x + sway, REEDS_Y, STRIP, 70)
        }
      }
    }
    ctx.restore()
  }
}

import AtmosphereSystem from '../systems/AtmosphereSystem.js'
import { drawCurtain, drawLayer } from '../game/painters.js'

const B = 'backgrounds/title/'
const HOLE = { x: 262, y: 30, w: 343, h: 239 }
const LAYERS = [
  { art: `${B}sky`, y: 0, scroll: 0 },
  { art: `${B}clouds-far`, y: 20, scroll: 0, drift: -2.4, tile: true },
  { art: `${B}clouds-near`, y: 0, scroll: 0, drift: -5.5, tile: true },
  { art: `${B}city`, y: 160, scroll: 0, tile: true },
]
const CURTAINS = [
  { art: 'objects/title-curtain-left', x: 226, y: 12, sway: 6, phase: 0.4 },
  { art: 'objects/title-curtain-right', x: 540, y: 12, sway: 5, phase: 2.2 },
]
const DUSK = 17 * 60 + 40

export default class TitleScene {
  constructor(engine) {
    this.engine = engine
    this.t = 0
    this.air = new AtmosphereSystem({ width: 640, window: HOLE, panes: [{ x: 262, w: 110 }, { x: 380, w: 106 }, { x: 494, w: 110 }], count: 36, minutes: DUSK })
  }

  enter() {
    this.engine.audio.setLoops(['bgm-title', 'wind'])
    this.engine.setUI({ mode: 'title', menu: null, stack: [], phone: false, dialogue: null, prompt: null, intro: null, hint: null })
  }

  update(dt) {
    this.t += dt
    this.air.update(dt, DUSK)
  }

  draw(ctx) {
    const { art, snap } = this.engine
    ctx.save()
    ctx.beginPath()
    ctx.rect(HOLE.x, HOLE.y, HOLE.w, HOLE.h)
    ctx.clip()
    for (const l of LAYERS) drawLayer(ctx, art, l, 0, this.t, snap)
    ctx.restore()
    art.draw(ctx, `${B}room`, 0, 0)
    for (const c of CURTAINS) drawCurtain(ctx, art, c, this.t, snap)
    this.air.draw(ctx, 0)
  }
}

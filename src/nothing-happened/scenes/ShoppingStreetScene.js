import EveningScene, { FOOD, PHOTO, MS } from './EveningScene.js'

// The shopping street after work (DEV 0.0.7): where Minseok said to meet, the cart, the
// old photo a little further on, and at the end of the evening where they part.
const CART = 1010
const ENTRANCE = 300

export default class ShoppingStreetScene extends EveningScene {
  static map = 'evening_shopping_street'

  enter(params) {
    super.enter(params)
    const p = this.progress
    const n = this.minseok
    // told "wait a moment": he waits near the way in (until they have met)
    if (n && !p.flags['minseok:met'] && p.choices['minseok-evening']?.id === 'wait' && p.choices['minseok-evening-2']?.id !== 'now') {
      n.x = ENTRANCE
      n.def = { ...n.def, home: { x: ENTRANCE, facing: 1 }, area: [ENTRANCE - 20, ENTRANCE + 20] }
      n.facing = -1
    }
    if (!p.flags['shops:been']) p.flags['shops:been'] = true
  }

  start() {
    const f = this.progress.flags
    const night = f['farewell:pending'] || f['minseok:left'] || f['hill:night']
    this.engine.audio.setLoops(night ? ['street-evening'] : this.map.sounds)
    // back from the hill together: they part here
    if (f['farewell:pending'] && f['minseok:with']) this.engine.after(1.4, () => this.engine.scenes.current === this && this.free && this.say('farewell'))
    else if (night && !f['seen:night-shops']) this.engine.after(1.2, () => this.engine.scenes.current === this && this.free && this.say('night-shops'))
    this.engine.commit()
  }

  update(dt) {
    super.update(dt)
    if (!this.free || !this.companion) return
    const p = this.progress
    const S = this.story
    const decided = S.events.is(FOOD, 'together') || S.events.is(FOOD, 'his-only') || S.events.is(FOOD, 'passed')
    // walked from the way in to the cart together: "a bite?"
    if (!decided && !p.flags['food:asked'] && Math.abs(this.player.x - CART) < 70) {
      p.flags['food:asked'] = true
      this.say('food-offer')
      return
    }
    // a little after the cart, he stops to look at his phone: the old photo
    if (decided && !p.flags['minseok:photo'] && Math.abs(this.player.x - CART) > 90 && !p.flags['farewell:pending']) {
      p.flags['minseok:photo'] = true
      this.say('minseok-photo')
    }
  }

  drawHook(ctx, hook, cam, camY) {
    if (hook === 'steam') this.drawSteam(ctx, 960, 338, cam, camY)
  }
}

export { PHOTO, MS }

import { VIEW } from '../data/gameConfig.js'
import { DIALOGUE } from '../data/dialogue.js'
import { NPCS } from '../data/npcs.js'
import CompanionSystem from '../systems/CompanionSystem.js'
import { Npc } from '../systems/NpcSystem.js'
import RoomScene from './RoomScene.js'

// DEV 0.0.7 (EPISODE 06): the walks of the evening after work. What they share:
// Minseok walking along (systems/CompanionSystem.js), the short things he says on the
// way (a map's `barks`), and what the story asks of a place ({ act: [what, arg] }).
// Nothing here moves the story on by itself without the player walking there.
const MS = 'friend_minseok'
const MEET = 'event_minseok_meet_2026'
const FOOD = 'event_street_food_2026'
const PHOTO = 'event_old_photo_2026'
const PLACE = 'event_childhood_place_2026'
const LONG = 'event_take_long_way_2026'
const HILL = 'event_just_beautiful_2026'
const BYE = 'event_see_you_again_2026'
const BARK_GAP = 22 // seconds between two things he says on his own
const BARK_LINE = 2.6 // seconds a line stays
const CHATS = ['minseok-chat', 'minseok-chat-2', 'minseok-chat-3']
const AUTO_HOLD = 5 // s: the longest a talk that starts by itself waits for a prompt to go

// DEV 0.0.8: the way home was chosen before this version had a home to go to
export const stoppedAtHome = (p) => !!p.flags['home:done'] && !p.flags['ep7:start'] && !p.flags['office:replay']

export default class EveningScene extends RoomScene {
  enter(params = {}) {
    // (before the place starts: its start() may ask whether he is along)
    this.c = this.engine.save.progress.objects.companion ||= { with: false, barks: {}, chat: 0 }
    this.queue = [] // things to say once the screen is free again: [script, then?]
    super.enter(params)
    const p = this.progress
    // the evening's light is in the pictures already: a mild warmth by day, the night after the hill
    Object.defineProperty(this.time, 'lightMinutes', { get: () => this.eveningLight(), configurable: true })
    this.air.sun = { x: 560, y: 150 }
    if (!this.c.barks) this.c.barks = {}
    this.barkLeft = 0
    this.barkLines = null
    this.sinceBark = BARK_GAP - 6
    this.companion = null
    if (p.flags['minseok:with'] && !p.flags['minseok:left']) this.join(true)
    // DEV 0.0.8: a DEV 0.0.7 save that stopped at "EPISODE 07 개발 중" goes home now, by itself
    if (stoppedAtHome(p)) this.engine.after(1.2, () => this.engine.scenes.current === this && this.free && this.say('home-going', [{ act: ['ride-home'] }]))
  }

  // ---- the light of the evening (AtmosphereSystem reads it)
  eveningLight() {
    const f = this.progress.flags
    return f['farewell:pending'] || f['minseok:left'] || f['home:done'] || f['hill:night'] ? 19 * 60 + 20 : 16 * 60 + 10
  }

  // ---- him walking along
  // arriving: whether he comes in from out of sight with the player (a change of place)
  join(arriving = false) {
    let n = this.npcs.get(MS)
    if (!n) {
      const def = { ...NPCS[MS], home: { x: this.player.x - 30 * this.player.facing, facing: this.player.facing } }
      n = this.npcs.add(new Npc(def, 3))
    }
    this.companion = new CompanionSystem(n, this.c, { bounds: this.map.bounds })
    this.c.with = true
    this.progress.flags['minseok:with'] = true
    if (arriving) this.companion.arrive(this.player, this.camera.x)
  }

  get minseok() {
    return this.npcs.get(MS)
  }

  // ---- what the story asks of this place
  act(what, arg) {
    const f = this[`act_${what.replace(/-/g, '_')}`]
    if (f) f.call(this, arg)
  }

  // talking to him: what he says depends on where things are
  act_talk_minseok() {
    const p = this.progress
    const S = this.story
    if (!p.flags['minseok:met']) return this.meet()
    if (p.flags['farewell:pending'] && this.map.id === 'evening_shopping_street') return this.say('farewell')
    if (this.map.id === 'evening_shopping_street' && !S.events.is(FOOD, 'together') && !S.events.is(FOOD, 'his-only') && !S.events.is(FOOD, 'passed')) return this.say('food-offer')
    if (S.events.is(PLACE, 'found') || S.events.is(PLACE, 'arrived')) return this.say(this.map.id === 'sunset_hill' ? 'minseok-chat-hill' : 'minseok-chat-found')
    if (this.map.id === 'sunset_hill') return this.say('minseok-chat-hill')
    if (S.clues.has('guess-railway') && !p.flags['seen:minseok-chat-guess2']) return this.say('minseok-chat-guess2')
    if (S.bag.has('old-photo') && !p.flags['seen:minseok-chat-guess']) return this.say('minseok-chat-guess')
    const id = CHATS[(this.c.chat || 0) % CHATS.length]
    this.c.chat = (this.c.chat || 0) + 1
    this.say(id)
  }

  // the first time: where depends on the answer to his message
  meet() {
    const p = this.progress
    const S = this.story
    const reply = p.choices['minseok-evening']?.id
    const now = p.choices['minseok-evening-2']?.id === 'now'
    const answered = (reply === 'meet' || reply === 'wait' || now) && !!p.choices['minseok-evening']
    p.flags['minseok:met'] = true
    S.run([{ event: [MEET, 'met'] }, { record: [MEET, 'met', this.map.id] }])
    if (answered) S.run([{ memory: 'memory_contact_without_reason' }])
    this.join()
    // told "wait a moment": he waits at the way in, and they walk to the cart together
    if (reply === 'wait' && !now) this.say('minseok-meet-entrance')
    else this.say(answered ? 'minseok-meet' : 'minseok-meet-noreply')
  }

  // ---- the shopping street's cart
  act_cart() {
    const S = this.story
    const decided = S.events.is(FOOD, 'together') || S.events.is(FOOD, 'his-only') || S.events.is(FOOD, 'passed')
    if (this.progress.flags['ate:fishcake'] && !this.progress.seen['fishcake-cup']) this.story.run([{ inspect: 'fishcake-cup' }])
    else if (this.c.with && !decided) this.say('food-offer')
    else if (decided || this.c.with) this.say('cart-later')
    else this.say('cart')
  }

  // something to eat: steam, a sizzle
  act_eat(what) {
    this.engine.audio.play('sizzle')
    this.steam = 6
    this.progress.flags[`ate:${what}`] = true
  }

  // ---- the wrong way
  act_alley() {
    if (this.story.bag.has('old-photo') && this.c.with) this.story.run([{ append: [PLACE, 'tried', 'alley', 'once'] }])
  }

  act_wrong_road() {
    const S = this.story
    if (this.c.with && S.bag.has('old-photo')) {
      if (!S.events.is(PLACE, 'found')) S.run([{ event: [PLACE, 'searching'] }])
      this.say('wrong-road')
      S.run([{ memory: 'memory_different_road' }])
    } else this.say('wrong-road-alone')
  }

  // something of today seen that could be in the photo (for the puzzle's record)
  act_seen(what) {
    this.story.run([{ append: [PLACE, 'seen', what, 'once'] }])
    if (this.story.bag.has('old-photo') && !this.story.events.is(PLACE, 'found') && !this.story.events.is(PLACE, 'arrived')) this.story.run([{ event: [PLACE, 'searching'] }])
  }

  // the place in the photo worked out (data/deductions.js)
  act_found() {
    this.progress.flags['place:found'] = true
    if (this.c.with) this.queue.push(['found-he'])
  }

  // ---- going home now (the skip path): nothing that was not lived is remembered
  act_go_home() {
    const p = this.progress
    const S = this.story
    if (!p.flags['minseok:met']) S.run([{ event: [MEET, 'skipped'] }])
    p.flags['home:done'] = true
    if (this.c.with) this.part(false)
    this.say('home-going', [{ act: ['ride-home'] }])
  }

  // DEV 0.0.8: home (EPISODE 07): the bus, then the street at night
  act_ride_home() {
    this.engine.rideHome()
  }

  // he goes his own way (after saying goodbye, or when the player goes home)
  part(said = true) {
    const p = this.progress
    p.flags['minseok:left'] = true
    p.flags['minseok:with'] = false
    p.flags['farewell:pending'] = false
    this.c.with = false
    if (this.companion) this.companion.leave(-1)
    if (said) this.queue.push(['after-bye'])
  }

  act_bye() {
    this.story.run([{ event: [BYE, 'said'] }, { memory: 'memory_see_you_again' }])
    this.part(true)
    this.engine.commit()
  }

  act_minseok_comes() {
    // answered "let's meet after all" while here: he comes to the cart, walking in if it is in view
    if (this.map.id !== 'evening_shopping_street' || this.minseok) return
    const def = NPCS[MS]
    const n = this.npcs.add(new Npc({ ...def }, 3))
    const vis = def.home.x > this.camera.x - 40 && def.home.x < this.camera.x + VIEW.w + 40
    if (vis) {
      n.x = this.camera.x + VIEW.w + 40
      n.to = def.home.x
      n.state = 'WALK'
      n.near = [def.home.x, this.map.bounds.max + 60]
      this.engine.after(12, () => (n.near = null))
    }
  }

  // the long way round, or the short (asked once, by the crossing)
  askLongWay() {
    if (this.story.events.is(LONG, 'river') || this.story.events.is(LONG, 'shortcut') || this.story.events.is(LONG, 'walked')) return false
    this.wantRiver = true
    this.say('long-way')
    return true
  }

  // ---- the walk, every frame
  update(dt) {
    super.update(dt)
    const { engine } = this
    if (this.steam > 0) this.steam -= dt
    if (this.companion) {
      const free = this.free
      if (this.companion.update(dt, this.player, free, this.camera.x)) this.hear('footstep', this.minseok.x, 220, 0.45)
      this.companion.save()
      if (this.companion.gone) {
        this.npcs.list = this.npcs.list.filter((n) => n.id !== MS)
        delete this.npcs.byId[MS]
        this.companion = null
      }
    }
    if (this.wantRiver && this.free) {
      if (this.story.events.is(LONG, 'river')) {
        this.wantRiver = false
        engine.travel({ scene: 'riverside_walk', entry: 'start' })
        return
      }
      if (this.story.events.is(LONG, 'shortcut')) this.wantRiver = false
    }
    // DEV 0.0.9: a remark he makes on his own waits a moment while something is in reach (the
    // player is about to use it; a talk there used to take the prompt away under their finger),
    // at most 5 s. What the story itself says next is never held.
    this.holdAuto = this.engine.ui.prompt ? (this.holdAuto || 0) + dt : 0
    const waitForPrompt = this.holdAuto > 0 && this.holdAuto < AUTO_HOLD
    // he never got round to the photo on the shopping street: he shows it on the way
    const f = this.progress.flags
    if (!waitForPrompt && this.free && this.companion && !f['minseok:photo'] && f['minseok:met'] && this.t > 2 && !['evening_shopping_street', 'sunset_hill'].includes(this.map.id)) {
      f['minseok:photo'] = true
      this.say('minseok-photo')
      return
    }
    if (this.free && this.queue.length && !(waitForPrompt && this.queue[0][2] === 'aside')) {
      const [id, then] = this.queue.shift()
      this.say(id, then)
    }
    this.barks(dt)
  }

  // ---- what he says on his own as they pass things: each once, never too often
  barks(dt) {
    const { engine } = this
    this.sinceBark += dt
    if (this.barkLines) {
      this.barkLeft -= dt
      if (this.barkLeft <= 0 || !this.free || !this.minseok) {
        this.barkLines.shift()
        if (this.barkLines.length && this.free && this.minseok) {
          this.barkLeft = BARK_LINE
          engine.setUI({ bark: { id: ++engine.noteId, text: this.barkLines[0] } })
        } else {
          this.barkLines = null
          engine.setUI({ bark: null })
        }
      }
      this.placeBark()
      return
    }
    if (!this.companion || !this.free || this.sinceBark < BARK_GAP || this.companion.state === 'LEAVE') return
    const b = (this.map.barks || []).find((x) => !this.c.barks[x.id] && Math.abs(this.player.x - x.x) < 50 && this.story.check(x.if))
    if (!b) return
    this.c.barks[b.id] = true
    this.sinceBark = 0
    this.barkLines = [...b.lines]
    this.barkLeft = BARK_LINE
    engine.setUI({ bark: { id: ++engine.noteId, text: this.barkLines[0] } })
    this.placeBark()
  }

  placeBark() {
    const n = this.minseok
    if (!n || !this.engine.moveBark) return
    this.engine.moveBark((n.x - this.camera.x) / VIEW.w, (this.map.floorY - 104 - this.camera.y) / VIEW.h)
  }

  exit() {
    super.exit()
    this.engine.setUI({ bark: null })
  }

  // a little steam over the fishcake cart, more after something was bought
  drawSteam(ctx, x, y, cam, camY) {
    const k = this.steam > 0 ? 1 : 0.45
    ctx.save()
    ctx.translate(-cam, -camY)
    for (let i = 0; i < 7; i++) {
      const s = (this.t * 0.35 + i / 7) % 1
      const px = x + Math.sin(this.t * 0.8 + i * 1.7) * 6 + (i - 3) * 5
      const py = y - s * 46
      ctx.globalAlpha = (1 - s) * 0.32 * k
      ctx.fillStyle = '#fff6f0'
      ctx.beginPath()
      ctx.arc(Math.round(px), Math.round(py), 4 + s * 7, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.restore()
  }
}

export { MS, MEET, FOOD, PHOTO, PLACE, LONG, HILL, BYE, DIALOGUE }

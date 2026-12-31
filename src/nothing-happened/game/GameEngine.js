import { ART_FOR } from '../data/art.js'
import { ALBUMS } from '../data/albums.js'
import { AUTOSAVE_SECONDS, START, VIEW, TEXT_SPEEDS, TEXT_SIZES } from '../data/gameConfig.js'
import { MAPS } from '../data/maps.js'
import BedroomScene from '../scenes/BedroomScene.js'
import BusStopScene from '../scenes/BusStopScene.js'
import CityBusScene from '../scenes/CityBusScene.js'
import ConvenienceStoreScene from '../scenes/ConvenienceStoreScene.js'
import IndustrialStopScene from '../scenes/IndustrialStopScene.js'
import ShoppingStreetScene from '../scenes/ShoppingStreetScene.js'
import AlleyScene from '../scenes/AlleyScene.js'
import CrossingScene from '../scenes/CrossingScene.js'
import RiverScene from '../scenes/RiverScene.js'
import HillScene from '../scenes/HillScene.js'
import { BreakRoomScene, LobbyScene, MeetingScene, RooftopScene, WorkOfficeScene } from '../scenes/OfficeScene.js'
import PhotoMemorySystem from '../systems/PhotoMemorySystem.js'
import { PHOTO_COMPARE } from '../data/photoCompare.js'
import HallwayScene from '../scenes/HallwayScene.js'
import NeighborhoodScene from '../scenes/NeighborhoodScene.js'
import TitleScene from '../scenes/TitleScene.js'
import { THREADS, findReply, replyChain, shownThreads } from '../data/phone.js'
import { clockLabel } from '../systems/TimeSystem.js'
import AudioManager from './AudioManager.js'
import InputManager from './InputManager.js'
import SaveManager from './SaveManager.js'
import SceneManager from './SceneManager.js'
import Story, { STORY_DATA } from './Story.js'

export const SCENES = { title: TitleScene, bedroom: BedroomScene, hallway: HallwayScene, neighborhood: NeighborhoodScene, convenience_store: ConvenienceStoreScene, bus_stop: BusStopScene, city_bus: CityBusScene, industrial_district_stop: IndustrialStopScene, evening_shopping_street: ShoppingStreetScene, back_alley_lot: AlleyScene, railway_crossing: CrossingScene, riverside_walk: RiverScene, sunset_hill: HillScene, company_lobby: LobbyScene, company_office: WorkOfficeScene, company_meeting_room: MeetingScene, company_break_room: BreakRoomScene, company_rooftop: RooftopScene }

const EMPTY_UI = {
  mode: 'loading', // loading | title | intro | alarm | play | dialogue | cut (a moment without input) | gaze (at the sky)
  menu: null, // settings | confirm-new (title) · pause | pause-settings (in the game)
  // open panels, the top one last; only that one is shown:
  //   phone | inventory | notebook | hint | inspect | lock | ending | album | notice
  stack: [],
  phone: false, // the phone is on top
  toasts: [], // small notes in the corner: { id, kind, text, until }
  glow: null, // a memory has come back: { id, text, until }
  caption: null, // the episode's name: { no, title, subtitle, until }
  light: false, // the next fade is morning light, not dusk
  dialogue: null,
  prompt: null,
  intro: null,
  hint: null,
  skip: false, // a moment that any key skips (the first look at the street)
  bark: null, // DEV 0.0.7: a short thing someone walking along says: { id, text }
  scenic: null, // DEV 0.0.7: the scenic view is open: { phase, photo }
}

const RADIO_ACTIONS = ['power', 'openCover', 'closeCover', 'removeOld', 'clean', 'insert', 'flip', 'take', 'antenna', 'tune', 'setFreq', 'volume']

// panels one opens from anywhere: they take each other's place
const TOOLS = ['phone', 'inventory', 'notebook', 'hint']

// The whole game without React. React (NothingHappened.jsx) only shows `ui`
// and calls the methods below; onUI tells it that `ui` or the save changed.
export default class GameEngine {
  constructor({ canvas, art, storage, audioUrls, onUI = () => {}, onFade = () => {}, onPrompt = () => {}, onBark = () => {}, win = window, doc = document, AudioContext, reducedMotion = false, storyData = STORY_DATA }) {
    Object.assign(this, { canvas, art, onUI, onFade, win, doc, reducedMotion, storyData })
    this.movePrompt = onPrompt
    this.moveBark = onBark
    this.ctx = canvas.getContext('2d')
    this.scale = 1
    this.snap = (v) => Math.round(v * this.scale) / this.scale // to a canvas pixel
    this.ui = EMPTY_UI
    this.save = new SaveManager(storage)
    this.audio = new AudioManager({ volumes: this.save.audio, urls: audioUrls, Context: AudioContext })
    this.input = new InputManager(win, (a, repeat) => this.action(a, repeat))
    this.scenes = new SceneManager(this, SCENES)
    this.story = null // game/Story.js, while there is a story to go on with
    this.waiting = [] // [seconds left, what then]
    this.noteId = 0
    this.raf = 0
    this.last = 0
    this.time = 0
    this.sinceSave = 0
    this.running = false
    this.dead = false

    this.frame = (now) => {
      this.raf = this.win.requestAnimationFrame(this.frame)
      const dt = Math.min(0.05, Math.max(0, (now - this.last) / 1000))
      this.last = now
      this.tick(dt)
    }
    this.gesture = () => this.audio.unlock()
    this.hidden = () => {
      this.input.clear()
      if (!this.doc.hidden) return
      this.pause()
      this.commit()
    }
    this.leaving = () => this.commit()
  }

  async start() {
    await this.art.load(ART_FOR.title)
    if (this.dead || this.running) return
    this.running = true
    this.input.attach()
    this.win.addEventListener('keydown', this.gesture)
    this.win.addEventListener('pointerdown', this.gesture)
    this.win.addEventListener('pagehide', this.leaving)
    this.doc.addEventListener('visibilitychange', this.hidden)
    this.scenes.go('title')
    this.last = this.win.performance.now()
    this.raf = this.win.requestAnimationFrame(this.frame)
  }

  // leaves nothing behind: no frame, no listener, no sound
  destroy() {
    if (this.dead) return
    this.dead = true
    if (this.running) {
      this.commit()
      this.win.cancelAnimationFrame(this.raf)
      this.input.detach()
      this.win.removeEventListener('keydown', this.gesture)
      this.win.removeEventListener('pointerdown', this.gesture)
      this.win.removeEventListener('pagehide', this.leaving)
      this.doc.removeEventListener('visibilitychange', this.hidden)
      this.scenes.destroy()
    }
    this.running = false
    this.audio.destroy()
  }

  get paused() {
    return this.ui.menu === 'pause' || this.ui.menu === 'pause-settings'
  }

  get inStory() {
    return !['loading', 'title'].includes(this.ui.mode)
  }

  tick(dt) {
    if (this.paused) return
    this.time += dt
    for (const w of this.waiting) w[0] -= dt
    const due = this.waiting.filter((w) => w[0] <= 0)
    this.waiting = this.waiting.filter((w) => w[0] > 0)
    for (const [, then] of due) then()
    this.fadeNotes()
    this.scenes.update(dt)
    this.onFade(this.scenes.cover)
    this.render()
    if (this.inStory) {
      this.sinceSave += dt
      if (this.sinceSave >= AUTOSAVE_SECONDS) this.commit()
    }
  }

  render() {
    const { ctx } = this
    ctx.setTransform(this.scale, 0, 0, this.scale, 0, 0)
    this.scenes.draw(ctx)
  }

  // the canvas in whole multiples of the logical screen; CSS fits it to the page
  resize(cssWidth, dpr = 1) {
    const scale = Math.min(VIEW.maxScale, Math.max(1, Math.round((cssWidth * dpr) / VIEW.w)))
    if (scale === this.scale && this.canvas.width === VIEW.w * scale) return
    this.scale = scale
    this.canvas.width = VIEW.w * scale
    this.canvas.height = VIEW.h * scale
    if (this.running) this.render()
  }

  setUI(patch) {
    this.ui = { ...this.ui, ...patch }
    if (!this.dead) this.onUI(this.ui)
  }

  commit() {
    this.sinceSave = 0
    if (this.save.hasProgress) this.save.write()
  }

  // ---- keys
  action(name, repeat) {
    if (this.scenes.busy) return true
    // DEV 0.0.7: Esc leaves the scenic view, as E does
    if (name === 'pause' && this.ui.mode === 'scenic' && !this.ui.menu && !this.ui.stack.length) {
      if (!repeat) this.scenes.current?.endScenic?.()
      return true
    }
    if (name === 'pause') {
      if (!repeat) this.back()
      return true
    }
    if (!this.inStory || this.ui.menu) return false // menus use the browser's own keys
    return !!this.scenes.current?.action?.(name, repeat)
  }

  // Esc: one step back (a menu, then the top panel), or the pause menu
  back() {
    const { menu, stack } = this.ui
    if (menu === 'pause') this.resume()
    else if (menu === 'pause-settings') this.setUI({ menu: 'pause' })
    else if (menu) this.setUI({ menu: null })
    else if (stack.length) this.pop()
    else this.pause()
  }

  // ---- what the menus call
  openMenu(menu) {
    this.setUI({ menu })
  }

  newGame() {
    if (this.scenes.busy) return
    this.save.begin()
    this.openStory()
    this.scenes.go(this.save.progress.scene)
  }

  continueGame() {
    if (this.scenes.busy || !this.save.hasProgress) return
    const p = this.save.progress
    if (!SCENES[p.scene] || p.scene === 'title') p.scene = 'bedroom'
    this.openStory()
    this.commit() // an older save is in the new form from here on
    this.scenes.go(p.scene)
  }

  openStory() {
    this.waiting = []
    this.story = new Story(this.save.progress, this, this.storyData)
    this.setUI({ menu: null, stack: [], toasts: [], glow: null, caption: null, light: false })
  }

  pause() {
    if (!this.inStory || this.ui.menu || this.scenes.busy) return
    this.input.clear()
    this.audio.hold(true)
    this.setUI({ menu: 'pause' })
    this.commit()
  }

  resume() {
    if (!this.paused) return
    this.audio.hold(false)
    this.last = this.win.performance.now()
    this.setUI({ menu: null })
  }

  toTitle() {
    this.commit()
    this.resume()
    this.waiting = []
    this.setUI({ stack: [], phone: false, toasts: [], glow: null, caption: null, light: false })
    this.scenes.go('title')
  }

  setVolume(name, value) {
    this.save.audio[name] = value
    this.audio.setVolume(name, value)
    this.save.write()
    this.setUI({})
  }

  // ---- what the story's own screens call
  press(name) {
    this.audio.unlock()
    this.action(name, false)
  }

  closePhone() {
    this.setPhone(false)
  }

  // ---- panels
  get top() {
    return this.ui.stack[this.ui.stack.length - 1] || null
  }

  setStack(stack) {
    this.setUI({ stack, phone: stack[stack.length - 1]?.type === 'phone', prompt: null, hint: this.scenes.current?.hint?.() ?? null })
  }

  push(panel) {
    this.input.clear()
    this.setStack([...this.ui.stack, panel])
  }

  pop() {
    this.audio.play('tap')
    this.setStack(this.ui.stack.slice(0, -1))
    this.commit()
  }

  replaceTop(panel) {
    this.setUI({ stack: [...this.ui.stack.slice(0, -1), panel] })
  }

  updatePanel(which, change) {
    this.setUI({ stack: this.ui.stack.map((p) => (which(p) ? change(p) : p)) })
  }

  // I, N, H, Tab: open it, close it, or put it in the place of another of them
  toggle(type) {
    if (this.ui.mode !== 'play' || this.scenes.busy || this.top?.type === 'ending' || this.top?.state === 'open') return
    if (this.top?.type === type) return this.pop()
    if (type === 'phone') this.save.progress.flags.openedPhone = true
    this.audio.play(type === 'notebook' ? 'paper' : 'tap')
    const under = TOOLS.includes(this.top?.type) ? this.ui.stack.slice(0, -1) : this.ui.stack
    this.input.clear()
    this.setStack([...under, { type }])
    this.commit()
  }

  setPhone(open) {
    if (open !== this.ui.phone) this.toggle('phone')
  }

  // ---- what the story does (Story.js calls these)
  get placeName() {
    return this.scenes.current?.placeName || ''
  }

  get when() {
    const { year, month, day } = START.date
    return `${year}년 ${month}월 ${day}일 ${clockLabel(this.save.progress.time.minutes)}`
  }

  sound(name) {
    this.audio.play(name)
  }

  changed() {
    this.commit()
    this.setUI({})
  }

  toast(kind, text) {
    this.setUI({ toasts: [...this.ui.toasts, { id: ++this.noteId, kind, text, until: this.time + 3.6 }].slice(-3) })
  }

  remember(text) {
    this.audio.play('piano')
    this.setUI({ glow: { id: ++this.noteId, text, until: this.time + 4.5 } })
  }

  caption(episode) {
    this.setUI({ caption: { ...episode, until: this.time + 5.5 } })
  }

  fadeNotes() {
    const { toasts, glow, caption } = this.ui
    const patch = {}
    if (toasts.some((t) => t.until <= this.time)) patch.toasts = toasts.filter((t) => t.until > this.time)
    if (glow && glow.until <= this.time) patch.glow = null
    if (caption && caption.until <= this.time) patch.caption = null
    if (Object.keys(patch).length) this.setUI(patch)
  }

  talk(id, then) {
    this.scenes.current.say(id, then)
  }

  after(seconds, then) {
    this.waiting.push([seconds, then])
  }

  cut(seconds, then) {
    this.input.clear()
    this.setUI({ mode: 'cut', prompt: null })
    this.after(seconds, () => this.story.run(then))
  }

  // to another place: the save already says so before the screen changes
  // dark: down the stairs, a little slower, footsteps in the dark
  travel({ scene, entry, light = false, dark = false }) {
    if (this.scenes.busy) return
    const p = this.save.progress
    this.scenes.current.remember()
    p.scene = scene
    p.player = { ...(MAPS[scene].entries[entry] || MAPS[scene].entries.start) }
    this.input.clear()
    this.setUI({ light, prompt: null })
    this.scenes.go(scene, { entry }, light ? 2 : dark ? 1.6 : 1)
    if (dark) for (const at of [0.3, 0.62, 0.94, 1.26]) this.after(at, () => this.audio.play('footstep', { gain: 0.8 }))
    this.commit()
  }

  // DEV 0.0.8: the ride home, EPISODE 07 begins. The save says so before the screen changes
  // (a refresh on the way lands on the street at night); the street keeps the screen dark
  // for two lines of the ride, then shows itself (scenes/NeighborhoodScene.js)
  rideHome() {
    if (this.scenes.busy) return
    const p = this.save.progress
    const cur = this.scenes.current
    p.flags['home:done'] = true
    p.flags['ep7:start'] = true
    // home after the evening's light has gone (whatever the clock said when the day was left)
    const minutes = Math.max(p.time.minutes, cur?.time?.minutes || 0, 19 * 60 + 10) + 30
    if (cur?.time) cur.time.minutes = minutes
    p.time = { ...p.time, minutes }
    this.travel({ scene: 'neighborhood', entry: 'bus-stop' })
    this.setUI({ mode: 'cut', prompt: null })
  }

  // ---- someone else's photos (data/albums.js), on their phone
  openAlbum(owner) {
    if (!ALBUMS[owner] || this.top?.type === 'album') return
    this.audio.play('tap')
    this.push({ type: 'album', id: owner, open: null, say: null, tries: 0 })
  }

  albumOpen(photo) {
    const p = this.top
    if (p?.type !== 'album') return
    this.audio.play('tap')
    this.replaceTop({ ...p, open: photo, say: null })
  }

  albumBack() {
    const p = this.top
    if (p?.type === 'album' && p.open) this.replaceTop({ ...p, open: null, say: null })
  }

  // "this one?": the right one ends it, any other is only "not that one"
  albumPick(photo) {
    const p = this.top
    const album = ALBUMS[p?.id]
    if (p?.type !== 'album' || !album) return
    if (photo !== album.answer) {
      const near = album.photos.find((x) => x.id === photo)?.near
      this.audio.play('wrong')
      this.replaceTop({ ...p, say: [album.wrong[0], near].filter(Boolean), tries: p.tries + 1 })
      return
    }
    this.setStack(this.ui.stack.filter((x) => x.type !== 'album'))
    const event = this.storyData.EVENTS[album.event]
    this.story.run([{ solve: event.puzzle }, { event: [album.event, 'completed'] }, { talk: 'grandma-found', then: [{ memory: event.memory }] }])
    const rec = this.save.progress.events[album.event]
    if (rec) rec.tries = (rec.tries || 0) + p.tries + 1
  }

  gaze(opts) {
    this.scenes.current?.gaze?.(opts)
  }

  // ---- DEV 0.0.5: what the bus stop and the bus understand (the scene acts; elsewhere nothing)
  pass(n) {
    this.scenes.current?.pass?.(n)
  }

  sit(spot) {
    this.scenes.current?.sit?.(spot)
  }

  stand() {
    this.scenes.current?.stand?.()
  }

  bus(action) {
    this.scenes.current?.bus?.(action)
  }

  seat(who) {
    this.scenes.current?.seat?.(who)
  }

  ride(n) {
    this.scenes.current?.ride?.(n)
  }

  // DEV 0.0.7: the old photo beside what is there now (data/photoCompare.js).
  // -> { ok, text }: a pair that is the same thing gives its match clue; any other
  // pair is only told why not (by shape, never by colour alone). Nothing is lost.
  comparePhoto(spotId, nowId) {
    const p = this.save.progress
    const spot = PHOTO_COMPARE.spots.find((s) => s.id === spotId)
    if (!p || !spot || !this.story.clues.has(nowId)) return null
    const ev = PHOTO_COMPARE.event
    this.story.run([{ append: [ev, 'compared', `${spotId}+${nowId}`] }])
    if (spot.match === nowId) {
      const fresh = !this.story.clues.has(spot.gives)
      this.story.run([{ clue: spot.gives }])
      this.audio.play(fresh ? 'link' : 'tap')
      this.commit()
      return { ok: true, text: spot.why, fresh }
    }
    this.audio.play('wrong')
    const r = this.story.events.ensure(ev)
    if (r) r.tries = (r.tries || 0) + 1
    this.commit()
    return { ok: false, text: PHOTO_COMPARE.no[`${spotId}+${nowId}`] || PHOTO_COMPARE.different }
  }

  // DEV 0.0.7: the scenic view (the hill): out of it, and a photo of it
  endScenic() {
    this.scenes.current?.endScenic?.()
  }

  takePhoto() {
    return this.scenes.current?.photo?.() || null
  }

  get photos() {
    const p = this.save.progress
    if (!p) return null
    if (this.photoBook?.p !== p) this.photoBook = new PhotoMemorySystem(this.save.storage, p)
    return this.photoBook
  }

  // DEV 0.0.7: what only this place's scene does ({ act: [what, arg] } in the story)
  act(what, arg) {
    this.scenes.current?.act?.(what, arg)
  }

  // the bus's sway: 'normal' or 'calm' (kept with the settings, like the volumes)
  setMotion(m) {
    this.save.motion = m === 'calm' ? 'calm' : 'normal'
    this.save.write()
    this.setUI({ motion: this.save.motion })
  }

  // DEV 0.0.9: the words' pace and size (kept with the settings)
  setTextSpeed(v) {
    if (!(v in TEXT_SPEEDS)) return
    this.save.textSpeed = v
    this.save.write()
    if (this.scenes.current?.talk) this.scenes.current.talk.speed = TEXT_SPEEDS[v]
    this.setUI({ textSpeed: v })
  }

  setTextSize(v) {
    if (!(v in TEXT_SIZES)) return
    this.save.textSize = v
    this.save.write()
    this.setUI({ textSize: v })
  }

  // ---- the shop's radio (systems/RadioSystem.js, components/RadioPanel.jsx)
  // From the story: { radio: 'panel', mode } opens its controls; any other action is done.
  radio(action, opts = {}) {
    if (action === 'panel') return this.openRadio(opts.mode)
    this.radioDo(action, opts.arg)
  }

  openRadio(mode = 'front') {
    if (!this.story) return
    const p = this.top
    this.audio.play('tap')
    if (p?.type === 'radio') return this.replaceTop({ ...p, mode, say: [] })
    this.push({ type: 'radio', mode, say: [] })
  }

  // what the panel's buttons call; arg: a slot, a direction, a step
  radioDo(action, arg) {
    const r = this.story?.radio
    if (!r || !RADIO_ACTIONS.includes(action)) return
    const before = r.playing
    const lines = [].concat(r[action](arg) || []).filter(Boolean)
    this.audio.play(action === 'tune' || action === 'volume' ? 'tap' : action === 'openCover' || action === 'closeCover' || action === 'removeOld' ? 'drawer' : action === 'clean' ? 'paper' : 'tap')
    if (!before && r.playing) this.save.progress.flags['radio:on'] = true
    if (lines.length) {
      const p = this.top
      if (p?.type === 'radio') this.replaceTop({ ...p, say: lines })
      else if (p?.type === 'inspect') this.story.inspection.say(lines)
    }
    this.changed()
  }

  // the music has come through: the repair is done, once
  finishRadio() {
    const r = this.story?.radio
    if (!r?.tunedIn || r.s.fixed || this.scenes.id !== 'convenience_store' || this.scenes.busy) return
    r.finish()
    const ev = 'event_radio_repair_2026'
    // the memory comes with the music (before his words, so a refresh during them keeps it)
    this.story.run([{ close: true }, { solve: 'puzzle_radio_repair_2026' }, { event: [ev, 'repaired'] }, { record: [ev, 'steps', [...r.s.steps]] }, { memory: 'memory_unknown_song' }, { talk: 'owner-radio-fixed' }])
  }

  // ---- the bag, the notebook, the locks
  hold(id) {
    this.story.bag.hold(this.story.bag.hand === id ? null : id)
    this.audio.play('tap')
    this.setUI({})
  }

  // the close-up under the bag, or the thing one stands at, takes this item
  canUseHere(id) {
    if (!this.story.bag.usable(id)) return false
    const under = this.ui.stack[this.ui.stack.length - 2]
    if (under) return under.type === 'inspect' && this.story.inspection.shown(under).spots.some((s) => s.use?.item === id)
    return !!this.scenes.current.reach.target?.use.item?.[id]
  }

  useHere(id) {
    if (!this.canUseHere(id)) return
    this.story.bag.hold(id)
    this.pop()
    if (this.top) this.story.inspection.click(this.story.inspection.shown().spots.find((s) => s.use?.item === id).id)
    else this.scenes.current.use()
  }

  combine(ids) {
    const r = this.story.bag.combine(ids, this.placeName, this.when)
    this.audio.play(r.ok ? 'pickup' : 'tap')
    if (r.ok) this.toast('item', this.storyData.ITEMS[r.gives].name)
    this.changed()
    return r
  }

  // digit: '0'-'9', 'back', 'clear' or 'enter'
  lockKey(key) {
    const p = this.top
    if (p?.type !== 'lock' || p.state === 'open') return
    const lock = this.storyData.LOCKS[p.id]
    if (key === 'enter') {
      if (p.digits.length < lock.length) return this.replaceTop({ ...p, say: `숫자 ${lock.length}자리를 모두 넣어야 한다.`, state: '' })
      if (!this.story.puzzles.tryLock(p.id, p.digits)) {
        this.audio.play('wrong')
        this.replaceTop({ ...p, digits: '', say: lock.wrong, state: 'wrong' })
        return this.commit()
      }
      this.audio.play('unlock')
      this.replaceTop({ ...p, say: lock.right, state: 'open' })
      this.story.run(lock.onOpen)
      this.after(1.3, () => this.top?.type === 'lock' && this.pop())
      return
    }
    const digits = key === 'back' ? p.digits.slice(0, -1) : key === 'clear' ? '' : (p.digits + key).slice(0, lock.length)
    this.audio.play('tap')
    this.replaceTop({ ...p, digits, state: '' })
  }

  readThread(id) {
    const p = this.save.progress
    if (!p || p.messages.read[id] || !shownThreads(p).some((t) => t.id === id)) return
    p.messages.read[id] = true
    this.story.run(THREADS.find((t) => t.id === id)?.onRead)
    this.commit()
    this.setUI({})
  }

  // replyId (DEV 0.0.7): which reply of the thread, when it has follow-ups (else its first)
  reply(threadId, optionId, replyId = null) {
    const p = this.save.progress
    const thread = THREADS.find((t) => t.id === threadId)
    const r = thread && (replyId ? findReply(thread, replyId) : thread.reply)
    const now = r && p?.choices[r.id]
    // an answer once sent stays sent; "later" can still become an answer
    if (!p || !r?.options.some((o) => o.id === optionId) || (now && r.options.find((o) => o.id === now.id)?.sends)) return
    // a follow-up only once the answer before it was sent
    if (replyId && !replyChain(p, thread).some((x) => x.reply.id === r.id)) return
    p.choices[r.id] = { id: optionId, first: now?.first || optionId }
    this.audio.play('tap')
    this.story.run(r.options.find((o) => o.id === optionId)?.do)
    this.commit()
    this.setUI({})
  }
}

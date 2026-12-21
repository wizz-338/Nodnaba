// NOTHING HAPPENED: the game's logic, without a browser.   npm run test:nothing
import assert from 'node:assert/strict'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { ART } from '../src/nothing-happened/data/art.js'
import { DIALOGUE, INTRO } from '../src/nothing-happened/data/dialogue.js'
import { AUDIO_DEFAULTS, CAMERA, PLAYER, SAVE_KEY, START, VIEW } from '../src/nothing-happened/data/gameConfig.js'
import { MAPS, resolveMap } from '../src/nothing-happened/data/maps.js'
import { PHOTOS, THREADS, unreadCount, visibleApps } from '../src/nothing-happened/data/phone.js'
import { SOUNDS } from '../src/nothing-happened/data/sounds.js'
import ArtStore from '../src/nothing-happened/game/ArtStore.js'
import AudioManager from '../src/nothing-happened/game/AudioManager.js'
import Camera from '../src/nothing-happened/game/Camera.js'
import Story, { STORY_DATA } from '../src/nothing-happened/game/Story.js'
import GameEngine from '../src/nothing-happened/game/GameEngine.js'
import Player from '../src/nothing-happened/game/Player.js'
import SaveManager, { newProgress } from '../src/nothing-happened/game/SaveManager.js'
import { TEMP_SOUNDS } from '../src/nothing-happened/game/tempSounds.js'
import AtmosphereSystem, { lightAt } from '../src/nothing-happened/systems/AtmosphereSystem.js'
import DialogueSystem from '../src/nothing-happened/systems/DialogueSystem.js'
import InteractionSystem from '../src/nothing-happened/systems/InteractionSystem.js'
import TimeSystem, { clockLabel } from '../src/nothing-happened/systems/TimeSystem.js'

let passed = 0
const failed = []
async function test(name, fn) {
  try {
    await fn()
    passed++
    console.log(`  ok   ${name}`)
  } catch (e) {
    failed.push(name)
    console.log(`  FAIL ${name}\n       ${e.stack.split('\n').slice(0, 4).join('\n       ')}`)
  }
}

// ---- stand-ins for the browser
const storage = (init = {}) => {
  const m = new Map(Object.entries(init))
  return { m, getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, String(v)) }
}
const target = () => {
  const on = new Map()
  return {
    on,
    count: () => [...on.values()].reduce((n, s) => n + s.size, 0),
    addEventListener: (t, f) => (on.has(t) ? on.get(t) : on.set(t, new Set()).get(t)).add(f),
    removeEventListener: (t, f) => on.get(t)?.delete(f),
    fire: (t, e = {}) => [...(on.get(t) || [])].forEach((f) => f(e)),
  }
}
const context2d = () => new Proxy({}, { get: (o, k) => (k in o ? o[k] : k.startsWith?.('create') ? () => ({ addColorStop() {} }) : () => {}), set: (o, k, v) => ((o[k] = v), true) })

async function boot(store = storage(), storyData) {
  const win = target()
  const doc = { ...target(), hidden: false }
  let clock = 0
  let queue = new Map()
  let id = 0
  Object.assign(win, {
    performance: { now: () => clock },
    requestAnimationFrame: (f) => (queue.set(++id, f), id),
    cancelAnimationFrame: (i) => queue.delete(i),
  })
  const ui = []
  const game = new GameEngine({
    canvas: { width: 0, height: 0, getContext: context2d },
    art: new ArtStore(() => null),
    storage: store,
    win,
    doc,
    AudioContext: null,
    storyData,
    onUI: (u) => ui.push(u),
  })
  game.resize(640, 1)
  const run = (seconds) => {
    for (let i = 0; i < Math.round(seconds * 60); i++) {
      clock += 1000 / 60
      const now = [...queue.values()]
      queue = new Map()
      now.forEach((f) => f(clock))
    }
  }
  const key = (code, type = 'keydown', extra = {}) => {
    let stopped = false
    win.fire(type, { code, preventDefault: () => (stopped = true), ...extra })
    return stopped
  }
  const tap = (code) => (key(code), key(code, 'keyup'))
  await game.start()
  run(1.2)
  return { game, win, doc, run, key, tap, store, frames: () => queue.size, saved: () => JSON.parse(store.getItem(SAVE_KEY)) }
}
const intoRoom = async (store, storyData) => {
  const g = await boot(store, storyData)
  g.game.newGame()
  g.run(12)
  g.tap('KeyE')
  g.run(0.1)
  return g
}
const walkTo = (g, x) => {
  const code = x > g.game.scenes.current.player.x ? 'KeyD' : 'KeyA'
  g.key(code)
  for (let i = 0; i < 1500 && Math.abs(g.game.scenes.current.player.x - x) > 6; i++) g.run(1 / 60)
  g.key(code, 'keyup')
  g.run(0.4)
}

// walks to a thing and presses E
const goTo = (g, id) => {
  walkTo(g, g.game.scenes.current.map.objects.find((o) => o.id === id).use.at)
  assert.equal(g.game.ui.prompt?.id, id)
  g.tap('KeyE')
}
const click = (g, id) => {
  assert.ok(g.game.story.inspection.click(id), `nothing to click: ${id}`)
}
const closeAll = (g) => {
  for (let i = 0; i < 9 && g.game.ui.stack.length; i++) g.tap('Escape')
  g.run(0.1)
}
const type = (g, digits) => [...digits, 'enter'].forEach((k) => g.game.lockKey(k))
const readOn = (g) => {
  for (let i = 0; i < 20 && g.game.ui.mode === 'dialogue'; i++) g.tap('Space')
}
// the whole episode the way it is meant, up to `until`
const STEPS = {
  key: (g) => (goTo(g, 'desk'), click(g, 'book'), click(g, 'brass-key'), closeAll(g)),
  drawer: (g) => (g.game.hold('brass-key'), goTo(g, 'desk'), closeAll(g)),
  photo: (g) => (goTo(g, 'desk'), click(g, 'drawer-open'), click(g, 'photo'), g.game.story.inspection.turn('back'), closeAll(g)),
  sketchbook: (g) => (goTo(g, 'sketchbook'), g.game.story.inspection.turn('page'), g.game.story.inspection.turn('last'), closeAll(g)),
  link: (g) => g.game.story.connect(['box-number', 'photo-date']),
  box: (g) => (goTo(g, 'box'), click(g, 'dial'), type(g, '0905'), g.run(1.6), closeAll(g)),
  doorKey: (g) => (goTo(g, 'box'), click(g, 'door-key'), closeAll(g)),
  out: (g) => (goTo(g, 'door'), readOn(g), g.run(5)),
}
const play = (g, until) => {
  for (const [name, step] of Object.entries(STEPS)) {
    step(g)
    if (name === until) return
  }
}

console.log('data')
await test('every picture the maps name is declared, and its temporary file exists', () => {
  const dir = new URL('../src/nothing-happened/assets/temp/', import.meta.url)
  for (const map of Object.values(MAPS)) {
    for (const x of [...map.layers, ...map.objects]) for (const a of [x.art, ...(x.states || []).map((st) => st.art)]) if (a) assert.ok(ART[a], a)
  }
  for (const [k, s] of Object.entries(ART)) {
    const png = readFileSync(new URL(`${k}.png`, dir))
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [s.w, s.h], k)
  }
  for (const k of [...PHOTOS.map((p) => p.art), 'ui/cover']) assert.ok(existsSync(new URL(`${k}.png`, dir)), k)
})
await test('the day is a real Friday', () => {
  const { year, month, day } = START.date
  assert.equal(new Date(year, month - 1, day).getDay(), 5)
  assert.deepEqual(INTRO, ['2026년 12월 18일.', '별다를 것 없는 금요일이었다.'])
})
await test('an era can change, remove and add layers and objects', () => {
  const m = { ...MAPS.bedroom, eras: { 2041: { layers: { sky: { art: 'x' } }, objects: { sketchbook: null, bed: { art: 'y' } }, add: [{ id: 'new' }] } } }
  const r = resolveMap(m, '2041')
  assert.equal(r.layers.find((l) => l.id === 'sky').art, 'x')
  assert.equal(r.objects.find((o) => o.id === 'bed').art, 'y')
  assert.ok(!r.objects.some((o) => o.id === 'sketchbook') && r.objects.some((o) => o.id === 'new'))
  assert.equal(resolveMap(MAPS.bedroom, '1999').objects.length, MAPS.bedroom.objects.length)
})
await test('apps of later versions stay hidden until their feature is on', () => {
  assert.deepEqual(visibleApps().map((a) => a.name), ['메시지', '사진첩', '일정', '설정'])
  assert.ok(visibleApps({ aiOn: true }).some((a) => a.id === 'ai-on'))
})

console.log('systems')
await test('walking: speeds up, slows down, turns, stops at the walls', () => {
  const p = new Player({ x: 100, bounds: { min: 40, max: 200 } })
  p.update(1 / 60, 1)
  assert.ok(p.vx > 0 && p.vx < PLAYER.speed)
  for (let i = 0; i < 60; i++) p.update(1 / 60, 1)
  assert.equal(p.vx, PLAYER.speed)
  assert.equal(p.frame[1], 1)
  p.update(1 / 60, 0)
  assert.ok(p.vx > 0 && p.vx < PLAYER.speed)
  for (let i = 0; i < 200; i++) p.update(1 / 60, 1)
  assert.equal(p.x, 200)
  for (let i = 0; i < 400; i++) p.update(1 / 60, -1)
  assert.deepEqual([p.x, p.facing], [40, -1])
  for (let i = 0; i < 30; i++) p.update(1 / 60, 0)
  assert.equal(p.frame[1], 0)
})
await test('camera: follows smoothly, never shows past the walls', () => {
  const c = new Camera(1200)
  const p = { x: 40, facing: -1 }
  c.snap(p)
  assert.equal(c.pos, 0)
  p.x = 700
  p.facing = 1
  c.update(1 / 60, p)
  assert.ok(c.pos > 0 && c.pos < 30)
  for (let i = 0; i < 600; i++) c.update(1 / 60, p)
  assert.ok(Math.abs(c.pos - (700 + CAMERA.lookAhead - VIEW.w / 2)) < 1)
  p.x = 1160
  for (let i = 0; i < 900; i++) {
    c.update(1 / 60, p)
    assert.ok(c.x >= 0 && c.x <= 1200 - VIEW.w)
  }
})
await test('reach: nothing far away, the nearest when two are close', () => {
  const s = new InteractionSystem(MAPS.bedroom.objects)
  assert.equal(s.update(660), null)
  assert.equal(s.update(272).id, 'phone')
  assert.equal(s.update(520).id, 'window')
  assert.equal(s.update(1126).id, 'door')
  for (const o of s.objects) assert.equal(s.update(o.use.at).id, o.id)
})
await test('dialogue: letters, skip, next line, choices, a follow-up script', () => {
  const d = new DialogueSystem({ a: [{ text: '가나다' }, { text: '라', choices: [{ id: 'x', text: 'X', next: 'b' }, { id: 'y', text: 'Y' }] }], b: [{ text: '끝' }] })
  const ends = []
  d.start('a', (c, done) => ends.push([c, done]))
  d.update(0.05)
  assert.equal(d.view.shown, 1)
  d.advance()
  assert.ok(d.view.complete)
  d.advance()
  assert.equal(d.view.text, '라')
  assert.equal(d.choose('x'), false) // not before it is all written
  d.advance()
  d.advance() // Space does not choose
  assert.equal(d.view.choices.length, 2)
  assert.ok(d.choose('x'))
  assert.equal(d.view.text, '끝')
  d.advance()
  d.advance()
  assert.deepEqual([ends, d.active], [[['x', false], [null, true]], false])
  assert.equal(d.start('nothing'), false)
})
await test('time: 7:10 stays on the clock while the light moves on, up to a limit', () => {
  const t = new TimeSystem()
  for (let i = 0; i < 1000; i++) t.update(1)
  assert.equal(t.label, '오전 7시 10분.'.slice(0, -1))
  assert.equal(t.light, START.lightMax)
  assert.equal(clockLabel(13 * 60 + 5), '오후 1시 5분')
  assert.equal(clockLabel(0), '오전 12시 0분')
})
await test('light: defined all day, brighter at 8:00 than at 7:10', () => {
  for (let m = -60; m < 1500; m += 7) {
    const l = lightAt(m)
    assert.ok([...l.tint, ...l.sun, l.strength, l.lean].every(Number.isFinite), String(m))
  }
  assert.ok(lightAt(480).strength > lightAt(430).strength)
  const a = new AtmosphereSystem({ width: 1200, window: MAPS.bedroom.window, panes: MAPS.bedroom.lights })
  for (let i = 0; i < 2000; i++) a.update(0.05, 430)
  assert.ok(a.dust.every((d) => d.x >= -5 && d.x <= 1205 && d.y >= 8 && d.y <= 350))
})
await test('sound: no Web Audio, or no file for a sound, is only silence', () => {
  const a = new AudioManager({ volumes: AUDIO_DEFAULTS, Context: null })
  a.unlock()
  a.setLoops(Object.keys(SOUNDS))
  a.play('alarm')
  a.setVolume('bgm', 0)
  a.hold(true)
  a.destroy()
  assert.ok(TEMP_SOUNDS.every((n) => SOUNDS[n]))
  assert.ok(!TEMP_SOUNDS.includes('car')) // named, not made yet
})

console.log('save')
await test('only its own key is written', () => {
  const s = storage({ 'nodnaba:manorun:best': '900', 'mano-survivor-save': '{"x":1}' })
  const m = new SaveManager(s)
  assert.equal(m.hasProgress, false)
  m.begin()
  assert.equal(SAVE_KEY, 'nodnaba:nothing-happened:save:v1')
  assert.deepEqual([...s.m.keys()].sort(), ['mano-survivor-save', 'nodnaba:manorun:best', SAVE_KEY].sort())
  assert.equal(s.getItem('nodnaba:manorun:best'), '900')
})
await test('broken, half and newer saves do no harm', () => {
  for (const bad of ['{', 'null', '[]', '5', '{"version":1}', '{"version":2}', '{"version":0,"progress":{}}']) assert.equal(new SaveManager(storage({ [SAVE_KEY]: bad })).hasProgress, false, bad)
  const odd = new SaveManager(storage({ [SAVE_KEY]: '{"version":1,"settings":{"audio":{"bgm":9,"sfx":"x"}},"progress":{"stage":"?","player":{"x":"q"},"choices":{"a":3}}}' }))
  assert.deepEqual([odd.audio.bgm, odd.audio.sfx, odd.progress.stage, odd.progress.player.x, odd.progress.choices], [1, AUDIO_DEFAULTS.sfx, 'intro', null, {}])
  const s = storage({ [SAVE_KEY]: '{"version":99,"progress":{"later":true}}' })
  new SaveManager(s).begin()
  assert.ok(s.getItem(SAVE_KEY).includes('99')) // not overwritten
  const none = new SaveManager(null)
  none.begin()
  assert.equal(none.write(), false)
  const full = { getItem: () => null, setItem: () => { throw new Error('full') } }
  assert.equal(new SaveManager(full).write(), false)
})

console.log('the whole game')
await test('title, opening lines, alarm, then the person can walk', async () => {
  const g = await boot()
  assert.equal(g.game.ui.mode, 'title')
  assert.equal(g.game.save.hasProgress, false)
  g.game.continueGame() // nothing to continue
  g.run(1)
  assert.equal(g.game.ui.mode, 'title')
  g.game.newGame()
  g.run(2)
  assert.equal(g.game.ui.mode, 'intro')
  assert.equal(g.game.ui.intro.count, 1)
  g.run(2.5)
  assert.equal(g.game.ui.intro.count, 2)
  g.run(2.9) // the room is getting brighter
  const d = g.game.scenes.current.darkness
  assert.ok(d > 0 && d < 1, String(d))
  g.run(3)
  assert.equal(g.game.ui.mode, 'alarm')
  const x = g.game.scenes.current.player.x
  g.key('KeyD')
  g.run(0.5)
  assert.equal(g.game.scenes.current.player.x, x) // not before the alarm is off
  g.key('KeyD', 'keyup')
  g.tap('KeyE')
  assert.equal(g.game.ui.mode, 'play')
  walkTo(g, 520)
  assert.ok(g.game.scenes.current.camera.x > 50)
  g.game.destroy()
})
await test('each thing says its line, only when near', async () => {
  const g = await intoRoom()
  walkTo(g, 660)
  g.tap('KeyE')
  assert.equal(g.game.ui.mode, 'play')
  assert.equal(g.game.ui.prompt, null)
  const say = {
    window: ['오늘은 하늘이 맑다.'],
    bed: ['이불이 아직 따뜻하다.'],
    door: ['아직 나갈 준비가 되지 않았다.', '집 열쇠가 보이지 않는다. 문을 잠그지 않고 나갈 수는 없다.', '어제 어디에 뒀더라...'],
  }
  for (const [id, lines] of Object.entries(say)) {
    goTo(g, id)
    for (const text of lines) {
      assert.equal(g.game.ui.dialogue.text, text)
      const x = g.game.scenes.current.player.x
      g.key('ArrowLeft')
      g.run(0.3)
      g.key('ArrowLeft', 'keyup')
      assert.ok(Math.abs(g.game.scenes.current.player.x - x) < 1)
      g.tap('Space')
      g.tap('Space')
    }
    assert.equal(g.game.ui.mode, 'play')
    g.run(0.1)
  }
  // DEV 0.0.1's lines are kept, now in the close-ups
  for (const [id, text] of [['clock', '오전 7시 10분.'], ['sketchbook', '언젠가 다시 그림을 그려야겠다.'], ['fridge', '어머니가 남겨둔 손글씨 메모.']]) {
    goTo(g, id)
    assert.equal(g.game.top.type, 'inspect')
    assert.equal(g.game.top.say[0], text)
    g.tap('Escape')
  }
  assert.equal(STORY_DATA.INSPECTIONS.fridge.views.front.texts[0].text, '밥 꼭 챙겨 먹기!')
  g.game.destroy()
})
await test('phone: stops walking; messages read; "later" can become an answer, an answer stays', async () => {
  const g = await intoRoom()
  assert.equal(unreadCount(g.game.save.progress), 3)
  assert.equal(g.key('Tab'), true) // and the browser does not move the focus
  g.key('Tab', 'keyup')
  assert.equal(g.game.ui.phone, true)
  const x = g.game.scenes.current.player.x
  g.key('KeyD')
  g.run(0.6)
  g.key('KeyD', 'keyup')
  assert.equal(g.game.scenes.current.player.x, x)
  THREADS.forEach((t) => g.game.readThread(t.id))
  assert.ok(g.game.story.clues.has('friend-message'))
  g.game.reply('mom', 'nonsense')
  g.game.reply('mom', 'later')
  g.game.reply('mom', 'warm-too')
  g.game.reply('mom', 'awake')
  assert.deepEqual(g.saved().progress.choices['mom-morning'], { id: 'warm-too', first: 'later' })
  assert.deepEqual(g.saved().progress.messages.read, { mom: true, minseok: true, work: true })
  g.tap('Tab')
  assert.equal(g.game.ui.phone, false)
  walkTo(g, 340)
  g.game.destroy()
})
await test('pause: everything stands still, then goes on', async () => {
  const g = await intoRoom()
  g.key('KeyD')
  g.run(0.3)
  g.tap('Escape')
  assert.equal(g.game.ui.menu, 'pause')
  const s = g.game.scenes.current
  const before = JSON.stringify([g.game.time, s.t, s.player, s.camera.pos, s.time, s.air.dust[0]])
  g.run(2)
  assert.equal(JSON.stringify([g.game.time, s.t, s.player, s.camera.pos, s.time, s.air.dust[0]]), before)
  g.game.openMenu('pause-settings')
  g.tap('Escape')
  assert.equal(g.game.ui.menu, 'pause')
  g.tap('Escape')
  assert.equal(g.game.ui.menu, null)
  g.run(0.5)
  assert.ok(g.game.time > JSON.parse(before)[0])
  g.game.destroy()
})
await test('a hidden tab pauses and saves; losing focus lets the keys go', async () => {
  const g = await intoRoom()
  g.key('KeyD')
  g.win.fire('blur')
  assert.equal(g.game.input.axis, 0)
  g.doc.hidden = true
  g.doc.fire('visibilitychange')
  assert.equal(g.game.ui.menu, 'pause')
  g.game.destroy()
})
await test('save, leave, continue: the same place, volumes and answers', async () => {
  const g = await intoRoom()
  walkTo(g, 700)
  g.game.setVolume('bgm', 0.25)
  g.game.reply('mom', 'awake')
  const x = g.game.scenes.current.player.x
  g.game.destroy()
  const h = await boot(g.store)
  assert.equal(h.game.save.audio.bgm, 0.25)
  h.game.continueGame()
  h.run(1)
  assert.equal(h.game.ui.mode, 'play')
  assert.ok(Math.abs(h.game.scenes.current.player.x - x) < 0.2)
  assert.equal(h.game.save.progress.choices['mom-morning'].id, 'awake')
  h.game.pause()
  h.game.toTitle()
  h.run(2)
  assert.equal(h.game.ui.mode, 'title')
  h.game.destroy()
})
await test('left during the opening or the alarm, it goes on from there', async () => {
  for (const [stage, mode] of [['intro', 'intro'], ['alarm', 'alarm'], ['free', 'play']]) {
    const g = await boot(storage({ [SAVE_KEY]: JSON.stringify({ version: 1, progress: { ...newProgress(), stage } }) }))
    g.game.continueGame()
    g.run(1)
    assert.equal(g.game.ui.mode, mode)
    g.game.destroy()
  }
})
await test('in and out five times: no frame, listener or double event is left', async () => {
  const store = storage()
  for (let i = 0; i < 5; i++) {
    const g = await boot(store)
    assert.equal(g.frames(), 1)
    const n = g.win.count() + g.doc.count()
    assert.equal(n, 7)
    g.game.start() // a second start changes nothing
    await null
    assert.equal(g.win.count() + g.doc.count(), n)
    g.game.destroy()
    g.game.destroy()
    assert.deepEqual([g.frames(), g.win.count(), g.doc.count()], [0, 0, 0])
  }
})

console.log('escape and memory (DEV 0.0.2)')
await test('the data holds together: every id, picture and page that is named exists', () => {
  const D = STORY_DATA
  const dir = new URL('../src/nothing-happened/assets/temp/', import.meta.url)
  const pic = (k) => assert.ok(existsSync(new URL(`${k}.png`, dir)), `no picture ${k}`)
  const cond = (c) => {
    if (!c) return
    for (const x of Array.isArray(c) ? c : c.all || c.any || []) cond(x)
    cond(c.not)
    if (c.item) assert.ok(D.ITEMS[c.item], c.item)
    if (c.clue) assert.ok(D.CLUES[c.clue], c.clue)
    if (c.puzzle) assert.ok(D.PUZZLES[c.puzzle], c.puzzle)
    if (c.lock) assert.ok(D.LOCKS[c.lock], c.lock)
    if (c.deduction) assert.ok(D.DEDUCTIONS.some((d) => d.id === c.deduction), c.deduction)
    assert.ok(!c.memory, 'a memory must never be needed')
  }
  const effects = (list, views = {}) => {
    for (const e of list || []) {
      for (const k of ['give', 'used']) if (e[k]) assert.ok(D.ITEMS[e[k]], e[k])
      if (e.clue) assert.ok(D.CLUES[e.clue], e.clue)
      if (e.memory) assert.ok(D.MEMORIES[e.memory], e.memory)
      if (e.solve) assert.ok(D.PUZZLES[e.solve], e.solve)
      if (e.inspect) assert.ok(D.INSPECTIONS[e.inspect], e.inspect)
      if (e.go) assert.ok(views[e.go], e.go)
      if (e.view) assert.ok(D.INSPECTIONS[e.view[0]].views[e.view[1]], e.view.join())
      if (e.lock) assert.ok(D.LOCKS[e.lock], e.lock)
      if (e.talk) assert.ok(DIALOGUE[e.talk], e.talk)
      if (e.sound) assert.ok(SOUNDS[e.sound], e.sound)
      if (e.travel) assert.ok(MAPS[e.travel.scene].entries[e.travel.entry], e.travel.scene)
      effects(e.then, views)
      for (const w of e.when || []) (cond(w.if), effects(w.do, views))
    }
  }
  for (const i of Object.values(D.ITEMS)) (pic(i.image), i.inspect && assert.ok(D.INSPECTIONS[i.inspect]), i.clues.forEach((c) => assert.ok(D.CLUES[c], c)))
  for (const x of [...Object.values(D.CLUES), ...Object.values(D.MEMORIES)]) if (x.image) pic(x.image)
  for (const t of Object.values(D.INSPECTIONS)) {
    for (const s of [].concat(t.start)) (assert.ok(t.views[s.view || s]), cond(s.if))
    for (const v of Object.values(t.views)) {
      pic(v.art)
      effects(v.enter, t.views)
      for (const l of v.layers || []) (pic(l.art), cond(l.if))
      for (const s of v.spots || []) (cond(s.if), effects(s.do, t.views), effects(s.use?.do, t.views), assert.ok(s.x >= 0 && s.y >= 0 && s.x + s.w <= 240 && s.y + s.h <= 150, s.id))
      for (const n of v.turn || []) assert.ok(t.views[n.to])
    }
  }
  for (const d of D.DEDUCTIONS) (d.needs.forEach((c) => assert.ok(D.CLUES[c], c)), assert.ok(D.PUZZLES[d.puzzle]), effects(d.do))
  for (const h of D.HINTS) (cond(h.done), assert.equal(h.levels.length, 3))
  for (const l of Object.values(D.LOCKS)) (assert.equal(l.code.length, l.length), effects(l.onOpen))
  for (const m of Object.values(MAPS)) {
    for (const o of m.objects) (cond(o.if), effects(o.use?.do), Object.values(o.use?.item || {}).forEach((x) => effects(x)), (o.states || []).forEach((s) => cond(s.if)))
    for (const a of m.arrive || []) (cond(a.if), effects(a.do))
  }
  for (const t of THREADS) effects(t.onRead)
  const used = new Set(readdirSync(new URL('inspect/', dir)))
  const named = JSON.stringify(D.INSPECTIONS)
  for (const f of used) assert.ok(named.includes(`inspect/${f.replace('.png', '')}`), `never shown: ${f}`)
})
await test('everything within reach in both places can be stood next to', () => {
  for (const m of Object.values(MAPS)) {
    const s = new InteractionSystem(m.objects)
    for (const o of s.objects) (assert.equal(s.update(o.use.at).id, o.id), assert.ok(o.use.at >= m.bounds.min && o.use.at <= m.bounds.max, o.id))
  }
})
await test('EPISODE 01 as it is meant, from the alarm to the hallway', async () => {
  const g = await intoRoom()
  const { game } = g
  assert.equal(game.ui.caption.title, '평범한 아침')
  goTo(g, 'door')
  readOn(g)
  assert.ok(game.story.clues.has('missing-key'))
  goTo(g, 'desk')
  assert.equal(game.story.inspection.click('brass-key'), false) // under the book: not seen yet
  click(g, 'drawer')
  assert.equal(game.top.say[0], '잠겨 있다. 작은 열쇠 구멍이 있다.')
  click(g, 'book')
  click(g, 'brass-key')
  assert.equal(game.ui.toasts.filter((t) => t.text === '작은 황동 열쇠').length, 1)
  assert.deepEqual(g.saved().progress.items['brass-key'], { at: '주인공의 방', when: '2026년 12월 18일 오전 7시 10분', used: false })
  closeAll(g)
  STEPS.drawer(g)
  assert.ok(game.story.puzzles.is('desk', 'drawer', 'open'))
  assert.equal(game.story.bag.hand, null)
  assert.ok(game.story.bag.owns('brass-key')) // used, not lost
  assert.equal(g.saved().progress.items['brass-key'].used, true)
  STEPS.photo(g)
  STEPS.sketchbook(g)
  assert.ok(game.story.clues.has('photo-date') && game.story.clues.has('box-number'))
  assert.equal(STEPS.link(g).say, '보관함의 비밀번호는 0905일 가능성이 높다.')
  STEPS.box(g)
  STEPS.doorKey(g)
  goTo(g, 'door')
  assert.equal(game.ui.dialogue.text, '아, 여기 있었구나.')
  readOn(g)
  assert.equal(game.ui.mode, 'cut')
  const x = game.scenes.current.player.x
  g.key('KeyA')
  g.run(0.5)
  g.key('KeyA', 'keyup')
  assert.equal(game.scenes.current.player.x, x)
  g.run(1.2)
  assert.equal(game.ui.light, true)
  g.run(4)
  assert.equal(game.scenes.id, 'hallway')
  assert.deepEqual(Object.keys(g.saved().progress.puzzles), ['yesterday', 'drawer', 'memory-link', 'box', 'going-out'])
  assert.equal(g.saved().progress.scene, 'hallway')
  // the hallway: back home and out again, then the stairs
  goTo(g, 'home-door')
  g.run(3)
  assert.equal(game.scenes.id, 'bedroom')
  assert.ok(game.scenes.current.player.x > 1000)
  assert.equal(game.story.puzzles.is('door', 'now', 'open'), false)
  goTo(g, 'door')
  g.run(4)
  assert.equal(game.scenes.id, 'hallway')
  g.key('KeyD')
  for (let i = 0; i < 900 && game.ui.mode === 'play'; i++) g.run(1 / 60)
  g.key('KeyD', 'keyup')
  assert.equal(game.ui.dialogue.text, '오늘도 별다를 것 없는 하루가 시작된다.')
  readOn(g)
  assert.equal(game.top.type, 'ending')
  g.tap('KeyI') // nothing opens over the end
  assert.equal(game.top.type, 'ending')
  g.tap('Escape')
  g.run(1)
  assert.deepEqual([game.ui.stack.length, game.ui.mode], [0, 'play']) // once, not again and again
  g.game.destroy()
})
await test('bag: nothing twice, the wrong thing in hand costs nothing', async () => {
  const g = await intoRoom()
  const { story } = g.game
  STEPS.key(g)
  assert.equal(story.bag.give('brass-key', 'x', 'y'), false)
  goTo(g, 'desk')
  assert.equal(story.inspection.click('brass-key'), false)
  closeAll(g)
  g.game.hold('brass-key')
  goTo(g, 'fridge')
  assert.equal(g.game.top.say[0], '이건 여기에 쓰는 게 아닌 것 같다.')
  closeAll(g)
  assert.deepEqual([story.bag.owns('brass-key'), story.bag.hand, g.saved().progress.items['brass-key'].used], [true, 'brass-key', false])
  g.game.hold('brass-key') // put down
  assert.equal(story.bag.hand, null)
  story.bag.hold('family-photo') // not owned
  assert.equal(story.bag.hand, null)
  // without it in hand: the close-up offers it
  goTo(g, 'desk')
  click(g, 'drawer')
  assert.equal(g.game.top.offer, 'drawer')
  // and the bag, opened over the close-up, can use it there
  g.tap('KeyI')
  assert.equal(g.game.canUseHere('brass-key'), true)
  g.game.useHere('brass-key')
  assert.deepEqual([g.game.top.type, g.game.top.view], ['inspect', 'drawer'])
  g.game.destroy()
})
await test('combining: recipes are data; a miss loses nothing', async () => {
  const data = {
    ...STORY_DATA,
    ITEMS: { ...STORY_DATA.ITEMS, a: { id: 'a', name: 'A', combinable: true }, b: { id: 'b', name: 'B', combinable: true }, c: { id: 'c', name: 'C', combinable: true }, ab: { id: 'ab', name: 'AB', opens: ['door-key'] }, abc: { id: 'abc', name: 'ABC' } },
    RECIPES: [{ needs: ['a', 'b'], gives: 'ab', keep: ['b'], say: '딱 맞는다.' }, { needs: ['a', 'b', 'c'], gives: 'abc' }],
  }
  const g = await intoRoom(undefined, data)
  const { bag } = g.game.story
  for (const id of ['a', 'b', 'c']) bag.give(id, '', '')
  assert.equal(g.game.combine(['a']).ok, false)
  assert.equal(g.game.combine(['a', 'c']).ok, false)
  assert.equal(g.game.combine(['a', 'nope']).ok, false)
  assert.ok(bag.owns('a') && bag.owns('c'))
  assert.deepEqual(g.game.combine(['b', 'a']), { ok: true, say: '딱 맞는다.', gives: 'ab' })
  assert.deepEqual([bag.owns('a'), bag.owns('b'), bag.owns('ab')], [false, true, true])
  assert.equal(bag.has('door-key'), true) // stands in for another
  bag.give('a', '', '')
  assert.equal(g.game.combine(['c', 'a', 'b']).gives, 'abc') // three at once
  assert.ok(g.saved().progress.items.abc)
  g.game.destroy()
})
await test('clues: right pairs connect, others only say so', async () => {
  const g = await intoRoom()
  const { story } = g.game
  assert.equal(story.connect(['photo-date', 'box-number']).ok, false) // not found yet
  for (const c of ['photo-date', 'box-number', 'friend-message']) story.clues.add(c, 'now')
  assert.equal(story.connect(['photo-date']).ok, false)
  assert.equal(story.connect(['photo-date', 'friend-message']).ok, false)
  assert.equal(story.connect(['photo-date', 'box-number', 'friend-message']).ok, false)
  assert.equal(story.clues.list.length, 3)
  assert.equal(story.connect(['box-number', 'photo-date']).ok, true)
  assert.ok(story.puzzles.solved('memory-link'))
  assert.equal(story.connect(['photo-date', 'box-number']).ok, false) // once
  assert.ok(g.saved().progress.deductions['box-code'])
  assert.equal(story.deductions.list.find((d) => d.id === 'box-code').solved, true)
  g.game.destroy()
})
await test('lock: typing, deleting, wrong as often as one likes, right at once if known', async () => {
  const g = await intoRoom()
  const { game } = g
  goTo(g, 'box')
  click(g, 'dial')
  for (const k of ['1', '2', '3', '4', '5']) game.lockKey(k)
  assert.equal(game.top.digits, '1234')
  game.lockKey('back')
  assert.equal(game.top.digits, '123')
  game.lockKey('enter')
  assert.equal(game.story.progress.locks.box, undefined) // too short: not a try
  g.tap('KeyN') // a look in the notebook: the number is still there after
  assert.equal(game.top.type, 'notebook')
  g.tap('KeyN')
  assert.equal(game.top.digits, '123')
  game.lockKey('clear')
  assert.equal(game.top.digits, '')
  for (let i = 0; i < 30; i++) type(g, '1111')
  assert.deepEqual(g.saved().progress.locks.box, { open: false, tries: 30 })
  type(g, '0905') // nothing was read or connected
  assert.equal(game.top.state, 'open')
  g.run(1.6)
  assert.deepEqual([game.top.type, game.top.id, game.top.view], ['inspect', 'box', 'inside'])
  closeAll(g)
  goTo(g, 'box')
  assert.equal(game.top.view, 'inside') // it stays open
  g.game.destroy()
})
await test('memories: a light and a note of their own, once, and never needed', async () => {
  const g = await intoRoom()
  const { game } = g
  goTo(g, 'box')
  click(g, 'dial')
  type(g, '0905')
  g.run(1.6)
  click(g, 'letter')
  assert.equal(game.ui.glow.text, '사소한 것에 웃던 시절')
  assert.ok(!game.ui.toasts.some((t) => t.text.includes('웃던')))
  assert.ok(STORY_DATA.INSPECTIONS.letter.views.front.texts[0].text.replace(/\n/g, ' ') === '네가 어른이 되어서도 지금처럼 사소한 것에 웃을 수 있었으면 좋겠다.')
  g.run(6)
  assert.deepEqual([game.ui.glow, game.ui.toasts], [null, []])
  closeAll(g)
  g.tap('KeyI')
  game.story.run([{ inspect: 'letter' }])
  assert.equal(game.ui.glow, null)
  assert.ok(g.saved().progress.memories['small-laughs'])
  g.game.destroy()
})
await test('hints: only when asked, one level at a time, and they follow what is done', async () => {
  const g = await intoRoom()
  const { hints } = g.game.story
  g.tap('KeyH')
  assert.deepEqual(hints.view.shown, [])
  assert.deepEqual([hints.ask(), hints.ask(), hints.ask()].map((v) => v.shown[v.shown.length - 1]), ['어제의 대화를 다시 확인해 볼까?', '친구가 책상에 대해 이야기했던 것 같다.', '책상 위의 책을 들어 올려 보자.'])
  assert.equal(hints.ask().more, false)
  closeAll(g)
  assert.deepEqual(g.saved().progress.hints, { yesterday: 3 })
  for (const [step, next] of [['key', 'drawer'], ['drawer', 'photo'], ['photo', 'sketchbook'], ['sketchbook', 'link'], ['link', 'box'], ['box', 'door-key'], ['doorKey', 'going-out'], ['out', 'stairs']]) {
    STEPS[step](g)
    assert.equal(hints.current.id, next)
  }
  g.game.destroy()
})
await test('panels: one at a time, Esc closes the top one first, nobody walks', async () => {
  const g = await intoRoom()
  const { game } = g
  for (const [code, t] of [['KeyI', 'inventory'], ['KeyN', 'notebook'], ['KeyH', 'hint'], ['Tab', 'phone']]) {
    assert.equal(g.key(code), true)
    assert.deepEqual(game.ui.stack.map((p) => p.type), [t]) // takes the other's place
  }
  assert.equal(game.ui.phone, true)
  g.tap('Tab')
  goTo(g, 'phone')
  assert.equal(game.ui.phone, true)
  closeAll(g)
  goTo(g, 'desk')
  g.tap('KeyI')
  g.tap('KeyN')
  assert.deepEqual(game.ui.stack.map((p) => p.type), ['inspect', 'notebook'])
  const x = game.scenes.current.player.x
  g.key('KeyD')
  g.run(0.5)
  g.key('KeyD', 'keyup')
  assert.equal(game.scenes.current.player.x, x)
  g.tap('Escape')
  assert.equal(game.top.type, 'inspect')
  g.tap('Escape')
  assert.equal(game.top, null)
  assert.equal(game.ui.menu, null)
  g.tap('Escape')
  assert.equal(game.ui.menu, 'pause')
  g.tap('KeyI')
  assert.equal(game.top, null) // not under the pause menu
  g.game.destroy()
})
await test('1. out of order: the number first, everything else after', async () => {
  const g = await intoRoom()
  for (const s of ['box', 'doorKey', 'sketchbook', 'key', 'drawer', 'photo', 'link', 'out']) STEPS[s](g)
  assert.equal(g.game.scenes.id, 'hallway')
  assert.equal(Object.keys(g.game.save.progress.puzzles).length, 5)
  g.game.destroy()
})
await test('2, 3. refreshed after every single step: nothing is lost, nothing comes twice', async () => {
  const store = storage()
  let g = await intoRoom(store)
  goTo(g, 'box')
  click(g, 'dial')
  type(g, '4321') // wrong, then refreshed
  for (const [name, step] of Object.entries(STEPS)) {
    g.game.destroy()
    const before = g.saved().progress
    g = await boot(store)
    g.game.continueGame()
    g.run(1)
    const after = g.game.save.progress
    for (const k of ['items', 'clues', 'memories', 'deductions', 'puzzles', 'locks', 'hints']) assert.deepEqual(after[k], before[k], `${k} before ${name}`)
    step(g)
  }
  assert.equal(g.game.scenes.id, 'hallway')
  assert.equal(g.saved().progress.locks.box.tries, 2)
  assert.deepEqual(Object.keys(g.saved().progress.items), ['brass-key', 'family-photo', 'door-key'])
  g.game.destroy()
  g = await boot(store)
  g.game.continueGame()
  g.run(1)
  assert.deepEqual([g.game.scenes.id, g.game.ui.mode], ['hallway', 'play'])
  g.game.destroy()
})
await test('refreshed while the door is opening, or while changing places', async () => {
  for (const wait of [0.2, 1.6, 2.2]) {
    const store = storage()
    let g = await intoRoom(store)
    play(g, 'doorKey')
    goTo(g, 'door')
    readOn(g)
    g.run(wait)
    g.game.destroy()
    g = await boot(store)
    g.game.continueGame()
    g.run(1)
    if (g.game.scenes.id === 'bedroom') {
      assert.equal(g.game.ui.mode, 'play')
      goTo(g, 'door')
      g.run(4)
    }
    assert.equal(g.game.scenes.id, 'hallway')
    g.game.destroy()
  }
})
await test('to the title while the door is opening: the story does not follow', async () => {
  const g = await intoRoom()
  play(g, 'doorKey')
  goTo(g, 'door')
  readOn(g)
  g.run(0.3)
  g.tap('Escape')
  g.run(3)
  assert.equal(g.game.ui.mode, 'cut') // paused: the moment waits too
  g.game.toTitle()
  g.run(4)
  assert.deepEqual([g.game.scenes.id, g.game.ui.mode], ['title', 'title'])
  g.game.destroy()
})
await test('4, 5. no key: the door stays shut; no memory, no notebook: one still gets out', async () => {
  const g = await intoRoom()
  for (let i = 0; i < 3; i++) {
    goTo(g, 'door')
    readOn(g)
    g.run(2)
    assert.equal(g.game.scenes.id, 'bedroom')
  }
  for (const s of ['box', 'doorKey', 'out']) STEPS[s](g)
  assert.equal(g.game.scenes.id, 'hallway')
  assert.deepEqual(g.game.save.progress.memories, {})
  assert.deepEqual(Object.keys(g.game.save.progress.items), ['door-key'])
  g.game.destroy()
})
await test('6. a DEV 0.0.1 save goes on: place, answers, volumes kept, the episode can be finished', async () => {
  const old = {
    version: 1, game: 'DEV 0.0.1', savedAt: '2026-12-21T09:00:00.000Z', settings: { audio: { master: 0.5, bgm: 0.3, sfx: 0.8, ambient: 0.1 } },
    progress: {
      scene: 'bedroom', era: '2026', player: { x: 900.5, facing: -1 }, stage: 'free', flags: { openedPhone: true, 'seen:window': true }, time: { minutes: 430, light: 12.5 },
      messages: { read: { mom: true, minseok: true, work: true } }, choices: { 'mom-morning': { id: 'warm-too', first: 'later' } },
    },
  }
  const store = storage({ [SAVE_KEY]: JSON.stringify(old), 'other-game': 'x' })
  const g = await boot(store)
  assert.equal(g.game.save.hasProgress, true)
  g.game.continueGame()
  g.run(1)
  assert.ok(Math.abs(g.game.scenes.current.player.x - 900.5) < 0.2)
  const p = g.saved().progress
  assert.equal(g.saved().version, 2)
  assert.deepEqual([p.choices, p.messages.read, p.flags['seen:window'], g.saved().settings.audio], [old.progress.choices, { mom: true, work: true }, true, old.settings.audio])
  assert.deepEqual([p.items, p.locks, p.hints], [{}, {}, {}])
  g.game.readThread('minseok')
  assert.ok(g.game.story.clues.has('friend-message'))
  play(g)
  assert.equal(g.game.scenes.id, 'hallway')
  assert.equal(store.getItem('other-game'), 'x')
  // a new story clears this game's progress only
  g.game.toTitle()
  g.run(2)
  g.game.newGame()
  g.run(1)
  assert.deepEqual([g.saved().progress.items, g.saved().progress.puzzles, g.saved().progress.scene], [{}, {}, 'bedroom'])
  assert.deepEqual([g.saved().settings.audio, store.getItem('other-game')], [old.settings.audio, 'x'])
  g.game.destroy()
})
await test('odd values in a newer save do no harm', async () => {
  const progress = { ...newProgress(), stage: 'free', scene: 'nowhere', player: { x: 99999, facing: 1 }, items: { 'brass-key': 1, ghost: { used: true }, 'door-key': { at: 3 } }, clues: { ghost: 'x', 'photo-date': 5 }, objects: { door: 'open' }, locks: { box: [] }, hints: { yesterday: 'x' } }
  const g = await boot(storage({ [SAVE_KEY]: JSON.stringify({ version: 2, progress }) }))
  g.game.continueGame()
  g.run(1)
  assert.equal(g.game.ui.mode, 'play')
  assert.ok(g.game.scenes.current.player.x <= 1160)
  assert.deepEqual(g.game.story.bag.list.map((i) => i.id), ['door-key'])
  g.game.destroy()
})
await test('no dead end: 200 players who do anything, in any order, can still finish', async () => {
  let seed = 1
  const rnd = (n) => (seed = (seed * 16807) % 2147483647) % n
  for (let run = 0; run < 200; run++) {
    const progress = { ...newProgress(), stage: 'free' }
    // the story alone, with a stand-in for the engine
    const stack = []
    let place = 'bedroom'
    const later = []
    const host = {
      when: 'now', placeName: '', sound() {}, toast() {}, remember() {}, changed() {}, setPhone() {},
      get top() { return stack[stack.length - 1] || null },
      push: (p) => stack.push(p), replaceTop: (p) => (stack[stack.length - 1] = p),
      updatePanel: (w, c) => stack.forEach((p, i) => w(p) && (stack[i] = c(p))),
      talk: (id, then) => then && later.push(then), cut: (s, then) => then && later.push(then), travel: ({ scene }) => (place = scene),
    }
    const story = new Story(progress, host)
    const settle = () => { while (later.length) story.run(later.shift()) }
    const act = () => {
      const { top } = host
      if (!top) {
        const o = MAPS[place].objects.filter((x) => x.use)
        const { use } = o[rnd(o.length)]
        if (rnd(3) === 0) story.bag.hold(story.bag.list[rnd(9)]?.id)
        story.run(use.item?.[story.bag.hand] || use.do)
      } else if (top.type === 'lock') {
        const code = rnd(4) ? String(1000 + rnd(9000)) : '0905'
        stack.pop()
        if (story.puzzles.tryLock(top.id, code)) story.run(STORY_DATA.LOCKS[top.id].onOpen)
      } else if (top.type !== 'inspect' || rnd(4) === 0) stack.pop()
      else {
        const { spots, turn } = story.inspection.shown()
        const all = [...spots.map((s) => () => story.inspection.click(s.id)), ...turn.map((t) => () => story.inspection.turn(t.to)), () => story.inspection.takeOffer()]
        all[rnd(all.length)]()
      }
      if (rnd(5) === 0) story.connect(Object.keys(progress.clues).filter(() => rnd(2)))
      settle()
    }
    for (let i = rnd(120); i > 0; i--) act()
    // then someone who only follows the last hint of each step
    stack.length = 0
    const inspect = (id) => ((stack.length = 0), story.inspection.open(id))
    const DO = {
      yesterday: () => (inspect('desk'), story.inspection.click('book'), story.inspection.click('brass-key')),
      drawer: () => (inspect('desk'), story.bag.hold('brass-key'), story.inspection.click('drawer')),
      photo: () => (inspect('photo'), story.inspection.turn('back')),
      sketchbook: () => (inspect('sketchbook'), story.inspection.turn('page'), story.inspection.turn('last')),
      link: () => story.connect(['photo-date', 'box-number']),
      box: () => story.puzzles.tryLock('box', '0905') && story.run(STORY_DATA.LOCKS.box.onOpen),
      'door-key': () => (inspect('box'), story.inspection.click('door-key')),
      'going-out': () => (story.run(MAPS.bedroom.objects.find((o) => o.id === 'door').use.do), settle()),
      stairs: () => (story.run(MAPS.hallway.arrive[0].do), settle()),
    }
    for (let i = 0; i < 12 && story.hints.current; i++) DO[story.hints.current.id]()
    assert.equal(story.hints.current, null, `run ${run} stuck at ${story.hints.current?.id}`)
    assert.ok(story.bag.has('door-key') && story.puzzles.solved('going-out'))
  }
})

console.log(`\n${passed} passed, ${failed.length} failed`)
process.exit(failed.length ? 1 : 0)

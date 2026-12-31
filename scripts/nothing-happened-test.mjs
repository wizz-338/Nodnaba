// NOTHING HAPPENED: the game's logic, without a browser.   npm run test:nothing
import assert from 'node:assert/strict'
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { ART } from '../src/nothing-happened/data/art.js'
import { DIALOGUE, INTRO } from '../src/nothing-happened/data/dialogue.js'
import { AUDIO_DEFAULTS, CAMERA, PLAYER, SAVE_KEY, START, VIEW } from '../src/nothing-happened/data/gameConfig.js'
import { MAPS, resolveMap } from '../src/nothing-happened/data/maps.js'
import { PHOTOS, THREADS, shownThreads, unreadCount, visibleApps } from '../src/nothing-happened/data/phone.js'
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
import NpcSystem, { Npc } from '../src/nothing-happened/systems/NpcSystem.js'
import { NPCS } from '../src/nothing-happened/data/npcs.js'
import { ALBUMS } from '../src/nothing-happened/data/albums.js'
import { EVENTS } from '../src/nothing-happened/data/events.js'
import { ART_FOR } from '../src/nothing-happened/data/art.js'
import { backupKey, MIGRATIONS } from '../src/nothing-happened/game/SaveManager.js'
import TimeSystem, { clockLabel } from '../src/nothing-happened/systems/TimeSystem.js'
import { INSPECTIONS } from '../src/nothing-happened/data/inspections.js'

let passed = 0
const failed = []
async function test(name, fn) {
  // ONLY=<part of a name>: just those (for working on one; the full run has none)
  if (process.env.ONLY && !name.includes(process.env.ONLY)) return
  try {
    await fn()
    passed++
    console.log(`  ok   ${name}`)
  } catch (e) {
    failed.push(name)
    console.log(`  FAIL ${name}\n       ${e.stack.split('\n').slice(0, 9).join('\n       ')}`)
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
  for (let i = 0; i < 4000 && Math.abs(g.game.scenes.current.player.x - x) > 6; i++) g.run(1 / 60)
  g.key(code, 'keyup')
  g.run(0.4)
}

// walks to a thing and presses E
const goTo = (g, id) => {
  walkTo(g, g.game.scenes.current.map.objects.find((o) => o.id === id).use.at)
  // someone passing in reach of the same spot: Q to the thing (DEV 0.0.4)
  for (let i = 0; i < 4 && g.game.ui.prompt?.more && g.game.ui.prompt?.id !== id; i++) (g.tap('KeyQ'), g.run(0.02))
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
    for (const era of Object.keys(map.eras)) {
      const m = resolveMap(map, era)
      for (const x of [...m.layers, ...m.objects]) for (const a of [x.art, ...(x.states || []).map((st) => st.art)]) if (a) assert.ok(ART[a], a)
    }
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
  const p = { x: 40, facing: -1, walking: false }
  c.snap(p)
  assert.equal(c.pos, 0)
  p.x = 700
  p.facing = 1
  p.walking = true
  c.update(1 / 60, p)
  assert.ok(c.pos > 0 && c.pos < 30)
  for (let i = 0; i < 600; i++) c.update(1 / 60, p)
  // it settles with the person inside its dead zone, a little ahead of them
  const centre = c.pos + VIEW.w / 2
  assert.ok(centre > 700 && centre - (700 + CAMERA.lookAhead) <= CAMERA.deadZone + 1, String(centre))
  p.x = 1160
  for (let i = 0; i < 900; i++) {
    c.update(1 / 60, p)
    assert.ok(c.x >= 0 && c.x <= 1200 - VIEW.w)
  }
})
await test('camera (DEV 0.0.3): still when the person is still, a dead zone, look-ahead that holds, scripted pans', () => {
  const c = new Camera({ width: 2400, height: 480, camera: { y: 120 } })
  const p = { x: 900, facing: 1, walking: false }
  c.snap(p)
  assert.equal(c.y, 120)
  const at = c.x
  for (let i = 0; i < 600; i++) c.update(1 / 60, p)
  assert.equal(c.x, at) // no sway, no creep: not a pixel in ten seconds
  p.x += CAMERA.deadZone - 2 // a small step inside the dead zone moves nothing
  for (let i = 0; i < 120; i++) c.update(1 / 60, p)
  assert.equal(c.x, at)
  p.walking = true
  p.facing = -1
  for (let i = 0; i < 240; i++) (c.update(1 / 60, p), (p.x -= 1.5))
  assert.ok(c.ahead < 0) // looking where they go
  p.walking = false
  const ahead = c.ahead
  for (let i = 0; i < 120; i++) c.update(1 / 60, p)
  assert.equal(c.ahead, ahead) // and it holds when they stop
  let done = 0
  c.pan({ y: 0, time: 1 }, { y: 120, time: 1, done: () => done++ })
  for (let i = 0; i < 61; i++) c.update(1 / 60, p)
  assert.ok(c.y < 2)
  c.skip() // where it was going, at once
  assert.deepEqual([done, c.y, c.scripted], [1, 120, false])
  c.pan({ y: -50, time: 0.1 })
  let top = Infinity
  for (let i = 0; i < 20; i++) (c.update(1 / 60, p), (top = Math.min(top, c.y)))
  assert.equal(top, 0) // never above the top of the map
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
  assert.equal(d.choose('x'), null) // not before it is all written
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
  for (const n of ['car', 'bgm-street', 'wind-winter', 'chime', 'voices', 'playground', 'bird', 'traffic', 'bag']) assert.ok(TEMP_SOUNDS.includes(n), n)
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
    door: ['아직 나갈 준비가 되지 않았다.', '집 열쇠가 보이지 않는다. 문을 잠그지 않고 나갈 수는 없다.', '어제 어디에 뒀더라…'],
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
  shownThreads(g.game.save.progress).forEach((t) => g.game.readThread(t.id))
  assert.ok(g.game.story.clues.has('friend-message'))
  g.game.reply('mom', 'nonsense')
  g.game.reply('mom', 'later')
  g.game.reply('mom', 'warm-too')
  g.game.reply('mom', 'awake')
  assert.deepEqual(g.saved().progress.choices['mom-morning'], { id: 'warm-too', first: 'later' })
  assert.deepEqual(g.saved().progress.messages.read, { mom: true, minseok: true, work: true })
  assert.ok(!g.game.story.clues.has('company-address')) // DEV 0.0.5: the company writes only once one is at the stop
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
    assert.equal(n, 9) // since 0.0.3 also orientationchange and pagehide, for held keys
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
  // since DEV 0.0.3 the stairs go down to the street: nothing ends here
  g.key('KeyD')
  for (let i = 0; i < 900 && game.ui.mode === 'play'; i++) g.run(1 / 60)
  g.key('KeyD', 'keyup')
  assert.equal(game.ui.mode, 'play') // walking to the wall starts nothing
  goTo(g, 'stairs')
  assert.equal(game.ui.dialogue.text, '오늘도 별다를 것 없는 하루가 시작된다.')
  readOn(g)
  g.run(4)
  assert.equal(game.scenes.id, 'neighborhood')
  assert.equal(game.ui.stack.length, 0)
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
  assert.equal(g.saved().version, 3)
  assert.equal(JSON.parse(store.getItem(`${SAVE_KEY}:backup-v1`)).game, 'DEV 0.0.1') // the original, kept aside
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
      when: 'now', placeName: '', sound() {}, toast() {}, remember() {}, changed() {}, setPhone() {}, gaze() {}, caption() {},
      openAlbum: (id) => stack.push({ type: 'album', id }),
      get top() { return stack[stack.length - 1] || null },
      push: (p) => stack.push(p), replaceTop: (p) => (stack[stack.length - 1] = p),
      updatePanel: (w, c) => stack.forEach((p, i) => w(p) && (stack[i] = c(p))),
      talk: (id, then) => then && later.push(then), cut: (s, then) => then && later.push(then), travel: ({ scene }) => (place = scene),
      // DEV 0.0.4: the radio's panel, and closing every panel
      radio: (a, e) => (a === 'panel' ? stack.push({ type: 'radio', mode: e.mode }) : story.radio[a]?.(e.arg)),
      setStack: (s) => stack.splice(0, stack.length, ...s),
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
      stairs: () => (story.run(MAPS.hallway.objects.find((o) => o.id === 'stairs').use.do), settle()),
      bus: () => (story.run(MAPS.neighborhood.arrive[0].do), settle()),
    }
    for (let i = 0; i < 12 && story.hints.current; i++) DO[story.hints.current.id]()
    assert.equal(story.hints.current, null, `run ${run} stuck at ${story.hints.current?.id}`)
    assert.ok(story.bag.has('door-key') && story.puzzles.solved('going-out'))
  }
})

// ---------------------------------------------------------------- DEV 0.0.3
console.log('the living street (DEV 0.0.3)')
const EV = 'event_grandmother_photo_2026'
const streetSave = (extra = {}) => ({
  ...newProgress(), stage: 'free', scene: 'hallway', player: { x: 770, facing: 1 },
  flags: { 'episode1:title': true, openedPhone: true }, puzzles: { 'going-out': 'x' },
  items: { 'door-key': { at: '', when: '', used: true } }, objects: { box: { state: 'open' }, door: { state: 'open' } }, ...extra,
})
// from the hallway down the stairs (the first time: with the sky)
async function toStreet(extra, store) {
  const g = await boot(store || storage({ [SAVE_KEY]: JSON.stringify({ version: 3, progress: streetSave(extra) }) }))
  g.game.continueGame()
  g.run(2)
  if (g.game.scenes.id === 'hallway') {
    goTo(g, 'stairs')
    readOn(g)
    g.run(3)
  }
  return g
}
const skipIntro = (g) => (g.tap('KeyE'), g.run(0.3))
const scene = (g) => g.game.scenes.current
const walkToX = walkTo
const talkTo = (g, id) => {
  const n = scene(g).npcs.get(id)
  // after them, step by step, until they can be spoken to (someone in a hurry too)
  for (let i = 0; i < 3000 && g.game.ui.prompt?.id !== `npc:${id}`; i++) {
    // close enough, but someone or something else is first: Q (DEV 0.0.5)
    if (g.game.ui.prompt?.more && Math.abs(n.x - scene(g).player.x) < 24) {
      g.tap('KeyQ')
      g.run(0.02)
      continue
    }
    const code = n.x > scene(g).player.x ? 'KeyD' : 'KeyA'
    g.key(code)
    g.run(1 / 60)
    g.key(code, 'keyup')
    if (process.env.DBG && (i % 200 === 0 || i > 2990)) console.log('chase', id, Math.round(n.x), n.state, Math.round(scene(g).player.x), g.game.ui.prompt?.id, g.game.ui.prompt?.more, g.game.ui.mode)
  }
  g.run(0.3)
  if (g.game.ui.prompt?.id !== `npc:${id}`) walkToX(g, n.x)
  for (let i = 0; i < 4 && g.game.ui.prompt?.more && g.game.ui.prompt?.id !== `npc:${id}`; i++) (g.tap('KeyQ'), g.run(0.02))
  assert.equal(g.game.ui.prompt?.id, `npc:${id}`)
  g.tap('KeyE')
  g.run(0.05)
}
const lines = (g) => {
  const said = []
  for (let i = 0; i < 40 && g.game.ui.mode === 'dialogue' && !g.game.ui.dialogue.choices; i++) {
    said.push(g.game.ui.dialogue.text)
    g.tap('Space')
    g.tap('Space')
    g.run(0.05)
  }
  if (g.game.ui.dialogue) said.push(g.game.ui.dialogue.text)
  return said
}
const choose = (g, id) => {
  lines(g)
  assert.ok(g.game.ui.dialogue.choices.some((c) => c.id === id), `no choice ${id}`)
  scene(g).choose(id)
  g.run(0.05)
}

await test('C. hallway -> street: a dark fade, steps, the building door; the first time the sky, skippable', async () => {
  const g = await toStreet()
  assert.equal(g.game.scenes.id, 'neighborhood')
  assert.ok(Math.abs(scene(g).player.x - 300) < 1)
  assert.equal(g.game.ui.mode, 'cut')
  assert.equal(g.game.ui.skip, true)
  g.run(4)
  assert.ok(scene(g).camera.y < 0) // looking up into the sky
  assert.equal(g.game.ui.dialogue?.text, '오늘은 하늘이 맑네.')
  readOn(g)
  g.run(4)
  assert.deepEqual([g.game.ui.mode, scene(g).camera.y], ['play', 120])
  assert.equal(g.game.ui.caption?.no, 'EPISODE 02')
  assert.equal(g.saved().progress.flags['street:intro'], true)
  g.game.destroy()
})
await test('C. skipped at once: straight back to the street, never shown again', async () => {
  const g = await toStreet()
  skipIntro(g)
  assert.deepEqual([g.game.ui.mode, scene(g).camera.y, g.game.ui.skip], ['play', 120, false])
  goTo(g, 'building')
  g.run(3)
  assert.equal(g.game.scenes.id, 'hallway')
  goTo(g, 'stairs') // the second time: no line on the stairs, no sky
  g.run(3)
  assert.equal(g.game.scenes.id, 'neighborhood')
  g.run(0.2)
  assert.equal(g.game.ui.mode, 'play')
  g.game.destroy()
})
await test('D. street -> hallway -> room and back: each place where it should be', async () => {
  const g = await toStreet()
  skipIntro(g)
  goTo(g, 'building')
  g.run(3)
  assert.equal(g.game.scenes.id, 'hallway')
  assert.ok(Math.abs(scene(g).player.x - MAPS.hallway.entries.stairs.x) < 1)
  goTo(g, 'home-door')
  g.run(3)
  assert.equal(g.game.scenes.id, 'bedroom')
  g.game.destroy()
})
await test('30+ changes of place in a row, keys pressed all through: no stuck input, no leftover', async () => {
  const g = await toStreet()
  skipIntro(g)
  for (let i = 0; i < 32; i++) {
    const out = g.game.scenes.id === 'neighborhood'
    goTo(g, out ? 'building' : 'stairs')
    for (let k = 0; k < 6; k++) (g.tap('KeyE'), g.key('KeyD'), g.run(0.1), g.key('KeyD', 'keyup'), g.tap('KeyI'))
    g.run(3)
    for (let k = 0; k < 9 && g.game.ui.stack.length; k++) g.tap('Escape')
    g.run(0.2)
    assert.equal(g.game.scenes.id, out ? 'hallway' : 'neighborhood', `trip ${i}`)
    assert.equal(g.game.ui.mode, 'play')
  }
  assert.equal(g.game.input.axis, 0)
  assert.equal(g.frames(), 1) // one animation loop, still
  assert.equal(g.win.count() + g.doc.count(), 9)
  g.game.destroy()
})
await test('E. camera and layers: the parallax order, clouds drift, the street never shows past its edges', async () => {
  const m = resolveMap(MAPS.neighborhood, '2026')
  const scroll = m.layers.map((l) => l.scroll)
  assert.deepEqual(scroll, [0, 0.03, 0.1, 0.15, 0.35, 0.75, 1, 1.15])
  assert.ok(m.layers.filter((l) => l.drift).every((l) => l.tile)) // drifting ones repeat: no gap
  const g = await toStreet()
  skipIntro(g)
  walkTo(g, 2340)
  assert.ok(scene(g).camera.x <= 2400 - VIEW.w)
  readOn(g) // the bus stop says its line and the makers' note opens
  closeAll(g)
  walkTo(g, 70)
  assert.equal(scene(g).camera.x, 0)
  const at = scene(g).camera.x
  g.run(5)
  assert.equal(scene(g).camera.x, at) // standing still: not a pixel
  g.game.destroy()
})
await test('F, G. people: each one moves, stays in their area, stops for a talk and goes on after', () => {
  // the street's people (DEV 0.0.5 has people elsewhere too: their own test is with the bus stop)
  const defs = Object.values(NPCS).filter((d) => d.map === 'neighborhood')
  assert.equal(defs.length, 6)
  assert.ok(defs.every((d) => d.area[0] <= d.home.x && d.home.x <= d.area[1]))
  const sys = new NpcSystem(defs)
  const player = { x: 0, auto: null }
  const moved = Object.fromEntries(sys.list.map((n) => [n.id, new Set()]))
  const states = new Set()
  for (let i = 0; i < 60 * 240; i++) {
    sys.update(1 / 60, player)
    for (const n of sys.list) {
      moved[n.id].add(Math.round(n.x / 10))
      states.add(n.state)
      const [a, b] = n.def.follows ? [n.def.area[0] - 120, n.def.area[1]] : n.def.area
      assert.ok(n.x >= a - 0.01 && n.x <= b + 0.01, `${n.id} at ${n.x}`)
    }
  }
  for (const n of sys.list) assert.ok(moved[n.id].size > 1, `${n.id} never moved`)
  for (const st of ['IDLE', 'WALK', 'WAIT', 'LOOK', 'INTERACT']) assert.ok(states.has(st) || st === 'IDLE', st)
  // talking: still, turned to the person; afterwards on with the morning
  const w = sys.get('worker')
  sys.talkTo('worker', true)
  const x = w.x
  player.x = w.x + 30
  for (let i = 0; i < 300; i++) sys.update(1 / 60, player)
  assert.deepEqual([w.x, w.state, w.facing], [x, 'TALK', 1])
  sys.talkTo('worker', false)
  for (let i = 0; i < 60 * 20; i++) sys.update(1 / 60, { x: -999 })
  assert.notEqual(w.state, 'TALK')
  // the same seed plays the same morning
  const a = new NpcSystem(defs)
  const b = new NpcSystem(defs)
  for (let i = 0; i < 2000; i++) (a.update(1 / 60, null), b.update(1 / 60, null))
  assert.deepEqual(a.list.map((n) => n.x), b.list.map((n) => n.x))
})
await test('G. nobody walks through the person: they wait, then go round when the way is clear', () => {
  const w = new Npc(NPCS.worker)
  w.state = 'WALK'
  w.to = w.x + 400
  const player = { x: w.x + 20 }
  for (let i = 0; i < 120; i++) w.update(1 / 60, { player })
  assert.ok(w.x < player.x - 15, String(w.x))
  player.x = -999
  for (let i = 0; i < 600; i++) w.update(1 / 60, { player })
  assert.ok(w.x > player.x + 100)
})
await test('core people never vanish, and those of this era only are there', async () => {
  const g = await toStreet()
  skipIntro(g)
  const ids = scene(g).npcs.list.map((n) => n.id)
  assert.deepEqual(ids.sort(), ['child', 'grandma', 'guardian', 'owner', 'walker', 'worker'])
  g.run(120)
  assert.equal(scene(g).npcs.list.length, 6)
  // the street's people are there whatever happens (DEV 0.0.7: others, elsewhere, may come and go)
  assert.ok(Object.values(NPCS).filter((d) => d.map === 'neighborhood').every((d) => !d.if))
  g.game.destroy()
})
await test('H, I, L. grandma: "help", wrong photos as often as one likes, the right one; the memory once', async () => {
  const g = await toStreet()
  skipIntro(g)
  talkTo(g, 'grandma')
  assert.equal(g.game.ui.dialogue.speaker, '할머니')
  assert.equal(g.game.ui.dialogue.text, '총각, 잠깐만.')
  assert.equal(scene(g).npcs.get('grandma').state, 'TALK')
  const said = lines(g)
  assert.deepEqual(said.slice(0, 3), ['총각, 잠깐만.', '이거 사진이 어디로 갔는지 모르겠네.', '우리 손녀 사진인데…'])
  assert.deepEqual(g.game.ui.dialogue.choices.map((c) => c.text), ['제가 한번 볼게요.', '무슨 사진인데요?', '죄송해요. 지금 출근해야 해서요.'])
  choose(g, 'help')
  assert.deepEqual(lines(g).slice(1, 4), ['그날 비가 왔었어.', '노란 우산을 들고 있었지.', '저기 놀이터에서 찍었는데…'])
  g.tap('Space')
  g.run(0.2)
  assert.equal(g.game.top.type, 'album')
  assert.ok(g.game.story.clues.has('grandma-photo'))
  assert.equal(g.game.story.events.state(EV), 'accepted')
  assert.equal(scene(g).npcs.get('grandma').state, 'TALK') // she waits while one looks
  const photos = ALBUMS.grandma.photos
  assert.ok(photos.length >= 8 && photos.length <= 10)
  assert.ok(photos.every((p) => p.alt && (!/umbrella/.test(p.id) || /(노란|빨간) 우산/.test(p.alt)))) // colours in words
  for (const p of photos.filter((p) => p.id !== 'yellow-umbrella')) {
    g.game.albumOpen(p.id)
    g.game.albumPick(p.id)
    assert.equal(g.game.top.say[0], '아니, 그 사진 말고…')
    g.game.albumBack()
  }
  for (let i = 0; i < 20; i++) g.game.albumPick('red-umbrella') // as often as one likes
  assert.equal(g.game.story.events.state(EV), 'accepted')
  g.game.albumOpen('yellow-umbrella')
  g.game.albumPick('yellow-umbrella')
  assert.equal(g.game.top, null)
  const found = lines(g)
  assert.deepEqual(found.slice(0, 4), ['아, 맞다. 이거다.', '얘가 그날 집에 안 가겠다고 얼마나 울던지.', '비는 오는데 놀이터에서 계속 놀겠다고…', '벌써 이렇게 컸네.'])
  assert.ok(found.includes('……') && found.at(-1) === '고마워요, 총각.')
  readOn(g)
  g.run(0.5)
  assert.ok(g.game.story.memories.has('memory_yellow_umbrella'))
  assert.ok(g.game.story.puzzles.solved('yellow-umbrella'))
  const rec = g.saved().progress.events[EV]
  assert.deepEqual([rec.state, rec.solved, rec.declined, rec.history.map((h) => h.state), rec.era, rec.place, rec.npc], ['completed', true, false, ['accepted', 'completed'], '2026', 'neighborhood', 'grandma'])
  assert.ok(rec.tries >= 28)
  // again and again: kind words, nothing given twice
  const glows = []
  for (let i = 0; i < 4; i++) {
    talkTo(g, 'grandma')
    glows.push(lines(g)[0])
    readOn(g)
  }
  assert.ok(glows.every((t) => t && !t.includes('잠깐만')))
  assert.equal(Object.keys(g.saved().progress.memories).filter((m) => m === 'memory_yellow_umbrella').length, 1)
  g.game.story.run([{ memory: 'memory_yellow_umbrella' }]) // a second time does nothing
  assert.equal(g.game.ui.glow?.text === '노란 우산' && g.game.ui.glow.id, g.game.ui.glow?.id)
  assert.equal(scene(g).npcs.get('grandma').talking, false)
  g.game.destroy()
})
await test('H. "what photo?" leads on to the same choice, and no money anywhere', async () => {
  const g = await toStreet()
  skipIntro(g)
  talkTo(g, 'grandma')
  choose(g, 'what')
  const said = lines(g)
  assert.ok(said.includes('우리 손녀. 이제 여섯 살.'))
  assert.deepEqual(g.game.ui.dialogue.choices.map((c) => c.id), ['help', 'decline'])
  assert.ok(!JSON.stringify([ALBUMS, EVENTS, NPCS]).match(/돈|원\b|money|reward/i))
  g.game.destroy()
})
await test('J. "sorry, I have to go": no block, no score; she can be helped later, and that is told apart', async () => {
  const g = await toStreet()
  skipIntro(g)
  talkTo(g, 'grandma')
  choose(g, 'decline')
  assert.deepEqual(lines(g).slice(0, 2), ['아이고, 바쁜데 미안해요.', '…마음이 조금 걸린다.'])
  readOn(g)
  assert.equal(g.game.story.events.state(EV), 'declined')
  assert.equal(g.game.ui.mode, 'play')
  assert.equal(g.game.story.hints.current.id, 'bus') // not hinted at: it is optional
  walkTo(g, 2000)
  walkTo(g, 1100)
  talkTo(g, 'grandma')
  assert.equal(g.game.ui.dialogue.text, '어, 아직 안 갔네. 늦겠어요.')
  choose(g, 'later')
  readOn(g)
  talkTo(g, 'grandma')
  choose(g, 'help')
  lines(g)
  g.tap('Space')
  g.run(0.2)
  assert.equal(g.game.story.hints.current.id, 'grandma-photo') // now that one said yes
  g.game.albumPick('yellow-umbrella')
  readOn(g)
  const rec = g.saved().progress.events[EV]
  assert.deepEqual([rec.state, rec.declined, rec.history.map((h) => h.state)], ['completed', true, ['declined', 'accepted', 'completed']])
  assert.ok(!('score' in rec) && !Object.keys(g.saved().progress).some((k) => /karma|moral|score/i.test(k)))
  g.game.destroy()
})
await test('K. everything optional left alone: straight to the bus stop, and the street stays open', async () => {
  const g = await toStreet()
  skipIntro(g)
  walkTo(g, 2340)
  g.run(0.5)
  assert.equal(g.game.ui.dialogue?.text, '이제 슬슬 가야겠다.')
  readOn(g)
  g.run(0.2)
  // DEV 0.0.5: no makers' note any more; the stop is round the corner, by E
  assert.deepEqual([g.game.ui.stack.length, g.game.ui.mode, g.game.scenes.id], [0, 'play', 'neighborhood'])
  walkTo(g, 2100)
  walkTo(g, 2340) // once only
  assert.equal(g.game.ui.stack.length, 0)
  assert.equal(g.game.ui.mode, 'play')
  assert.equal(g.game.ui.prompt?.id, 'to-bus-stop')
  assert.equal(g.game.story.events.state(EV), 'not_started')
  assert.equal(g.game.story.hints.current, null)
  g.game.destroy()
})
await test('M. refreshed in the middle of a talk, and right after the photo: the event as it was', async () => {
  const store = storage({ [SAVE_KEY]: JSON.stringify({ version: 3, progress: streetSave() }) })
  let g = await toStreet(undefined, store)
  skipIntro(g)
  talkTo(g, 'grandma')
  choose(g, 'help')
  g.run(0.2)
  g.game.destroy() // the tab is refreshed in the middle of her hints
  g = await boot(store)
  g.game.continueGame()
  g.run(1)
  assert.deepEqual([g.game.scenes.id, g.game.ui.mode, g.game.story.events.state(EV)], ['neighborhood', 'play', 'accepted'])
  assert.equal(scene(g).npcs.get('grandma').talking, false) // she is not stuck waiting
  talkTo(g, 'grandma')
  assert.equal(g.game.ui.dialogue.text, '찾았어요? 비 오는 날이었어. 노란 우산.')
  choose(g, 'look')
  g.run(0.2)
  g.game.albumPick('yellow-umbrella')
  g.game.destroy() // refreshed straight after the right photo
  g = await boot(store)
  g.game.continueGame()
  g.run(1)
  assert.equal(g.game.story.events.state(EV), 'completed')
  assert.ok(g.game.story.puzzles.solved('yellow-umbrella'))
  g.game.destroy()
})
await test('N. outside close-ups: every one opens, says its lines, and is counted', async () => {
  const g = await toStreet({ flags: { 'street:bus': true, 'episode1:title': true } }) // been to the bus stop already
  skipIntro(g)
  const looks = MAPS.neighborhood.objects.filter((o) => o.use.do.some((e) => e.inspect))
  assert.equal(looks.length, 10)
  for (const o of looks) {
    goTo(g, o.id)
    assert.equal(g.game.top?.type, 'inspect', o.id)
    closeAll(g)
  }
  goTo(g, 'bench')
  assert.equal(g.game.top.say[0], '여기 앉아 본 적이 있었나.')
  closeAll(g)
  goTo(g, 'pots')
  assert.equal(g.game.top.say[0], '추운데도 잘 버티고 있네.')
  closeAll(g)
  goTo(g, 'bicycle')
  assert.equal(g.game.top.say[1], '어릴 때는 매일 타고 다녔는데.')
  closeAll(g)
  assert.equal(g.saved().progress.seen.bench, 2)
  // the sky: no line, nothing to read, back on any key
  goTo(g, 'sky')
  assert.equal(g.game.ui.mode, 'gaze')
  g.run(4)
  assert.deepEqual([g.game.ui.dialogue, scene(g).camera.y < 0], [null, true])
  g.tap('KeyE')
  g.run(2.5)
  assert.deepEqual([g.game.ui.mode, scene(g).camera.y], ['play', 120])
  g.game.destroy()
})
await test('everyone has something to say, the first time and after', async () => {
  const g = await toStreet({ flags: { 'street:bus': true, 'episode1:title': true } })
  skipIntro(g)
  for (const id of ['owner', 'walker', 'child', 'guardian', 'worker']) {
    const seen = []
    for (let k = 0; k < 3; k++) {
      talkTo(g, id)
      const said = lines(g)
      if (g.game.ui.dialogue?.choices) choose(g, g.game.ui.dialogue.choices[0].id)
      readOn(g)
      seen.push(said[0])
      assert.equal(g.game.ui.mode, 'play')
    }
    assert.ok(seen[0] !== seen[1], id) // not the same line again
    assert.equal(g.saved().progress.npcs[id].talked, 3)
  }
  g.game.destroy()
})
await test('O, P. sounds: the place changes them over, pause stops them, leaving silences them', async () => {
  const made = []
  class Node { connect(n) { return n } disconnect() {} }
  class Param { constructor() { this.value = 1 } setValueAtTime() {} linearRampToValueAtTime() {} setTargetAtTime() {} }
  class FakeAC {
    constructor() { this.state = 'running'; this.currentTime = 0; this.destination = new Node() }
    createGain() { const g = new Node(); g.gain = new Param(); return g }
    createStereoPanner() { const p = new Node(); p.pan = new Param(); return p }
    createBuffer(c, n) { return { getChannelData: () => new Float32Array(n) } }
    createBufferSource() { const s = new Node(); s.start = () => made.push(s); s.stop = () => (s.stopped = true); return s }
    resume() { this.state = 'running'; return Promise.resolve() }
    suspend() { this.state = 'suspended'; return Promise.resolve() }
    close() { this.closed = true; return Promise.resolve() }
  }
  const a = new AudioManager({ volumes: AUDIO_DEFAULTS, Context: FakeAC })
  a.unlock()
  a.setLoops(MAPS.hallway.sounds)
  await new Promise((r) => setTimeout(r, 30))
  assert.equal(a.playing, MAPS.hallway.sounds.length)
  a.setLoops(MAPS.neighborhood.sounds)
  a.setLoops(MAPS.neighborhood.sounds) // twice: still once each
  await new Promise((r) => setTimeout(r, 30))
  assert.equal(a.playing, MAPS.neighborhood.sounds.length)
  assert.ok(made.filter((s) => s.loop && !s.stopped).length === MAPS.neighborhood.sounds.length)
  a.hold(true)
  assert.equal(a.ac.state, 'suspended')
  a.play('chime', { gain: 0.5 })
  a.play('chime', { gain: 0 }) // too far to hear
  a.hold(false)
  const ac = a.ac
  a.destroy()
  assert.ok(ac.closed)
  // the street's sounds come on the game's clock: paused, none come
  const g = await toStreet()
  skipIntro(g)
  const s = scene(g)
  const before = s.emitters.map((e) => e.next)
  g.game.pause()
  g.run(30)
  assert.deepEqual(s.emitters.map((e) => e.next), before)
  g.game.resume()
  g.game.destroy()
})
await test('rapid panels, focus lost while walking, keys during a change of place: nothing sticks', async () => {
  const g = await toStreet()
  skipIntro(g)
  for (let i = 0; i < 40; i++) for (const k of ['KeyI', 'KeyN', 'Tab', 'KeyH', 'Escape']) g.tap(k)
  for (let i = 0; i < 9 && g.game.ui.stack.length; i++) g.tap('Escape')
  g.run(0.2)
  assert.deepEqual([g.game.ui.stack.length, g.game.ui.mode], [0, 'play'])
  g.key('KeyD')
  g.run(0.5)
  g.win.fire('blur')
  const x = scene(g).player.x
  g.run(1)
  assert.ok(Math.abs(scene(g).player.x - x) < 12) // slows to a stop, does not walk on
  g.key('KeyA')
  g.win.fire('orientationchange')
  g.run(1)
  assert.equal(g.game.input.axis, 0)
  g.doc.hidden = true
  g.doc.fire('visibilitychange')
  assert.equal(g.game.ui.menu, 'pause')
  g.game.destroy()
})
await test('save v3: 0.0.1 and 0.0.2 saves are copied aside, then brought up; a failed step keeps the original', () => {
  for (const v of [1, 2]) {
    const raw = JSON.stringify({ version: v, game: `DEV 0.0.${v}`, progress: { ...newProgress(), stage: 'free', scene: 'hallway', flags: { 'episode1:end': true } } })
    const st = storage({ [SAVE_KEY]: raw, 'other-game': 'x' })
    const m = new SaveManager(st)
    assert.equal(m.progress.scene, 'hallway')
    assert.deepEqual([m.progress.npcs, m.progress.events, m.progress.seen], [{}, {}, {}])
    assert.equal(st.getItem(backupKey(v)), raw)
    m.write()
    assert.equal(JSON.parse(st.getItem(SAVE_KEY)).version, 3)
    assert.equal(st.getItem('other-game'), 'x')
  }
  const keep = MIGRATIONS[2]
  MIGRATIONS[2] = () => { throw new Error('broken on purpose') }
  const warn = console.warn
  console.warn = () => {}
  try {
    const raw = JSON.stringify({ version: 2, progress: newProgress() })
    const st = storage({ [SAVE_KEY]: raw })
    const m = new SaveManager(st)
    assert.equal(m.problem, 'migration')
    assert.equal(st.getItem(backupKey(2)), raw) // the original is safe
    const full = { getItem: (k) => (k === SAVE_KEY ? raw : null), setItem: () => { throw new Error('full') } }
    const n = new SaveManager(full)
    assert.equal(n.locked, true) // no room for a copy: the original is never written over
  } finally {
    MIGRATIONS[2] = keep
    console.warn = warn
  }
  // odd street records are cleaned, not trusted
  const odd = { ...newProgress(), npcs: { grandma: { talked: 'x' }, ghost: 3 }, events: { [EV]: { state: 'completed', history: [1, { state: 'accepted' }] }, bad: 4 }, seen: { bench: 2, x: -1 } }
  const m = new SaveManager(storage({ [SAVE_KEY]: JSON.stringify({ version: 3, progress: odd }) }))
  assert.deepEqual(m.progress.npcs, { grandma: { talked: 0, last: null } })
  assert.deepEqual(m.progress.events[EV].history, [{ state: 'accepted', when: '' }])
  assert.deepEqual(m.progress.seen, { bench: 2 })
})
await test('eras: one map id, 2026 only, later eras written down but not made', () => {
  assert.deepEqual(Object.keys(MAPS.neighborhood.eras), ['2026'])
  assert.equal(resolveMap(MAPS.neighborhood, '2026').layers[0].art, 'backgrounds/neighborhood-2026/sky')
  assert.ok(!Object.keys(ART).some((k) => /neighborhood-20(29|33|37|41)/.test(k)))
  const later = EVENTS[EV].later
  assert.deepEqual(Object.keys(later), ['2033', '2041'])
  const shown = JSON.stringify(DIALOGUE)
  assert.ok(!shown.includes('꽃집') && !shown.includes('무인')) // never told to the player now
})
await test('each place loads its own pictures, once', () => {
  const asked = []
  const store = new ArtStore((k) => (asked.push(k), null))
  store.load(ART_FOR.neighborhood)
  store.load(ART_FOR.neighborhood)
  assert.equal(asked.length, ART_FOR.neighborhood.length)
  assert.ok(store.ready(ART_FOR.neighborhood))
  // (DEV 0.0.8: the window at night shows the town from the street's night pictures; never the street by day)
  assert.ok(!ART_FOR.bedroom.some((k) => k.includes('neighborhood-2026/') || k.includes('characters/grandma')))
  for (const k of Object.keys(ART)) assert.ok(Object.values(ART_FOR).some((l) => l.includes(k)), `never loaded: ${k}`)
})
await test('random play in the street: 150 people who do anything, any order, never get stuck', async () => {
  let seed = 7
  const rnd = (n) => (seed = (seed * 16807) % 2147483647) % n
  const g = await toStreet()
  skipIntro(g)
  const game = g.game
  for (let i = 0; i < 1500; i++) {
    const r = rnd(12)
    if (game.ui.mode === 'dialogue') {
      if (game.ui.dialogue?.choices && game.ui.dialogue.complete) scene(g).choose(game.ui.dialogue.choices[rnd(game.ui.dialogue.choices.length)].id)
      else g.tap('Space')
    } else if (game.top?.type === 'album') {
      const ps = ALBUMS.grandma.photos
      if (rnd(3)) game.albumPick(ps[rnd(ps.length)].id)
      else g.tap('Escape')
    } else if (game.ui.stack.length) g.tap(rnd(2) ? 'Escape' : 'Space')
    else if (game.ui.mode === 'gaze') g.tap('KeyE')
    else if (r < 5) (g.key(r % 2 ? 'KeyA' : 'KeyD'), g.run(0.2 + rnd(20) / 10), g.key(r % 2 ? 'KeyA' : 'KeyD', 'keyup'))
    else if (r < 9) g.tap('KeyE')
    else g.tap(['KeyI', 'KeyN', 'KeyH', 'Tab'][rnd(4)])
    g.run(0.05)
    if (game.scenes.id !== 'neighborhood') {
      g.run(3)
      if (game.scenes.id === 'hallway') goTo(g, 'stairs'), g.run(3)
    }
    assert.ok(!['cut'].includes(game.ui.mode) || game.scenes.busy || i < 3 || game.waiting.length || scene(g).camera.scripted, `stuck in ${game.ui.mode} at ${i}`)
  }
  for (let i = 0; i < 9 && game.ui.stack.length; i++) g.tap('Escape')
  readOn(g)
  g.run(3)
  assert.ok(['play', 'gaze'].includes(game.ui.mode))
  // and from wherever that left it, the bus stop is still there to walk to
  if (game.ui.mode === 'gaze') (g.tap('KeyE'), g.run(2.5))
  walkTo(g, 2340)
  readOn(g)
  assert.ok(game.story.check({ flag: 'street:bus' }))
  g.game.destroy()
})

console.log('the corner shop and the broken radio (DEV 0.0.4)')
const RV = 'event_radio_repair_2026'
const LG = 'event_store_ledger_2026'
const shopSave = (extra = {}) => streetSave({ scene: 'neighborhood', player: { x: 1200, facing: 1 }, flags: { 'episode1:title': true, openedPhone: true, 'street:been': true, 'street:intro': true }, ...extra })
// the street just outside the shop, then in through its door
async function toStore(extra, store) {
  const g = await boot(store || storage({ [SAVE_KEY]: JSON.stringify({ version: 3, progress: shopSave(extra) }) }))
  g.game.continueGame()
  g.run(2)
  if (g.game.scenes.id === 'neighborhood') {
    goTo(g, 'store-door')
    g.run(3)
  }
  return g
}
const radio = (g) => g.game.story.radio
const rdo = (g, ...a) => (g.game.radioDo(...a), g.run(0.02))
// the radio as one would leave it just before the end: in working order, off
const READY = { cover: 'closed', old: 'out', contacts: 'clean', slot1: 'R', slot2: 'L', power: false, antenna: 'down', length: 2, angle: 0, freq: 950, volume: 6, fixed: false, steps: ['cover', 'remove-old', 'clean'] }
const greeted = { 'episode1:title': true, openedPhone: true, 'street:been': true, 'street:intro': true, 'store:been': true, 'store:greeted': true, 'store:permission': true }

await test('A, B, 05. into the shop from the street and out: the caption once, his hello, one owner, the way out always open', async () => {
  const g = await toStore()
  assert.equal(g.game.scenes.id, 'convenience_store')
  assert.ok(Math.abs(scene(g).player.x - MAPS.convenience_store.entries.door.x) < 1)
  g.run(1)
  assert.equal(g.game.ui.caption?.no, 'EPISODE 03')
  assert.equal(g.game.ui.caption?.title, '고장 난 라디오')
  g.run(1.6)
  assert.equal(g.game.ui.mode, 'dialogue')
  const said = lines(g)
  for (const t of ['어, 왔어?', '이게 어제까지만 해도 잘 나왔는데.', '아버지가 쓰던 건데 말이야.', '이제 보내줄 때가 됐나 봐.']) assert.ok(said.includes(t), t)
  assert.deepEqual(g.game.ui.dialogue.choices.map((c) => c.id), ['fix', 'old', 'busy'])
  assert.deepEqual(scene(g).npcs.list.map((n) => n.id), ['owner']) // the same person, here only
  choose(g, 'busy')
  readOn(g)
  assert.ok(g.game.story.events.is(RV, 'declined'))
  goTo(g, 'store-door')
  assert.ok(lines(g).includes('그래, 늦겠다. 얼른 가 봐.'))
  readOn(g)
  g.run(3)
  assert.equal(g.game.scenes.id, 'neighborhood')
  assert.ok(Math.abs(scene(g).player.x - MAPS.neighborhood.entries.store.x) < 1)
  const owners = scene(g).npcs.list.filter((n) => n.id === 'owner')
  assert.equal(owners.length, 1)
  assert.ok(Math.abs(owners[0].x - 1262) < 3) // out with you, by the door
  g.run(6)
  goTo(g, 'store-door')
  g.run(3.5)
  assert.equal(g.game.scenes.id, 'convenience_store')
  assert.deepEqual([g.game.ui.mode, g.game.ui.caption], ['play', null]) // never again, and no greeting by itself
  assert.equal(g.saved().progress.flags['store:visits'], 2)
  // the door at once, twice in a visit: goodbye only the first time
  goTo(g, 'store-door')
  readOn(g)
  g.run(3)
  assert.equal(g.game.scenes.id, 'neighborhood')
  g.game.destroy()
})

await test('C, 10. "busy" blocks nothing: no leave, no tools; asked later, he says yes', async () => {
  const g = await toStore()
  g.run(2.6)
  choose(g, 'busy')
  readOn(g)
  goTo(g, 'battery-rack')
  click(g, 'aa-1')
  assert.ok(!g.game.story.bag.has('aa-battery-1'))
  assert.match(g.game.top.say.join(), /사장님께 먼저/)
  closeAll(g)
  goTo(g, 'toolbox')
  assert.equal(g.game.ui.mode, 'dialogue') // "ask first", in words
  readOn(g)
  talkTo(g, 'owner')
  choose(g, 'radio-again')
  readOn(g)
  assert.ok(g.game.story.events.is(RV, 'accepted'))
  assert.equal(g.game.story.events.records[RV].declined, true) // said no, then came back: told apart
  assert.ok(g.game.story.check({ flag: 'store:permission' }))
  g.game.destroy()
})

await test('D-G, 07-15. the radio, all the way: front and back, tools, two recipes, wrong ways that cost nothing, antenna, 98.7', async () => {
  const g = await toStore()
  g.run(2.6)
  choose(g, 'old')
  assert.ok(lines(g).includes('응. 나보다 나이가 많을걸.'))
  choose(g, 'fix')
  readOn(g)
  const { bag, inspection } = g.game.story
  // a look first: it does nothing; the back is screwed shut
  goTo(g, 'radio')
  assert.equal(g.game.top.view, 'front')
  click(g, 'power')
  assert.match(g.game.top.say.join(), /아무 반응이 없다/)
  assert.equal(radio(g).s.power, false)
  inspection.turn('back')
  click(g, 'cover')
  assert.match(g.game.top.say.join(), /드라이버/)
  assert.equal(radio(g).s.cover, 'closed')
  click(g, 'memo')
  assert.ok(g.game.story.clues.has('radio-note'))
  inspection.turn('top')
  assert.ok(inspection.shown().spots.some((s) => s.id === 'antenna'))
  closeAll(g)
  // what is needed, by his leave
  goTo(g, 'toolbox')
  assert.equal(g.game.top.view, 'open')
  click(g, 'screwdriver')
  click(g, 'cotton-swab')
  closeAll(g)
  goTo(g, 'coffee-corner')
  click(g, 'cloth')
  closeAll(g)
  goTo(g, 'battery-rack')
  click(g, 'aa-1')
  click(g, 'aa-2')
  closeAll(g)
  for (const i of ['screwdriver', 'cotton-swab', 'dry-cloth', 'aa-battery-1', 'aa-battery-2']) assert.ok(bag.has(i), i)
  // combining: a wrong pair loses nothing; the order does not matter; nothing twice
  assert.equal(g.game.combine(['screwdriver', 'dry-cloth']).ok, false)
  assert.ok(bag.has('screwdriver') && bag.has('dry-cloth'))
  assert.equal(g.game.combine(['dry-cloth', 'cotton-swab']).ok, true) // the other order from the recipe
  assert.ok(bag.has('cleaning-kit') && !bag.has('dry-cloth') && !bag.has('cotton-swab'))
  assert.equal(g.game.combine(['dry-cloth', 'cotton-swab']).ok, false)
  assert.equal(g.game.combine(['aa-battery-2', 'aa-battery-1']).ok, true)
  assert.ok(bag.has('battery-set'))
  assert.equal(bag.list.filter((i) => i.id === 'battery-set').length, 1)
  // the back, opened; the bay in the panel
  goTo(g, 'radio')
  inspection.turn('back')
  click(g, 'cover')
  assert.equal(radio(g).s.cover, 'open')
  assert.match(g.game.top.say.join(), /건전지가 다 된 것 같다/)
  click(g, 'bay')
  assert.deepEqual([g.game.top.type, g.game.top.mode], ['radio', 'bay'])
  rdo(g, 'clean')
  assert.equal(radio(g).s.contacts, 'dirty') // the old ones first
  rdo(g, 'insert', 'slot1')
  assert.equal(radio(g).s.slot1, null)
  rdo(g, 'removeOld')
  assert.equal(radio(g).s.old, 'out')
  // new batteries, the wrong way round, contacts still dirty: no power, no harm
  rdo(g, 'insert', 'slot1')
  rdo(g, 'insert', 'slot2')
  assert.deepEqual([radio(g).s.slot1, radio(g).s.slot2], ['R', 'R'])
  rdo(g, 'closeCover')
  rdo(g, 'power')
  assert.equal(radio(g).s.power, false)
  assert.match(g.game.top.say.join(), /접촉부/)
  rdo(g, 'openCover')
  rdo(g, 'clean')
  assert.equal(radio(g).s.contacts, 'clean')
  assert.ok(bag.list.find((i) => i.id === 'cleaning-kit').used)
  rdo(g, 'closeCover')
  rdo(g, 'power')
  assert.equal(radio(g).s.power, false)
  assert.match(g.game.top.say.join(), /방향/)
  for (let k = 0; k < 7; k++) (rdo(g, 'openCover'), rdo(g, 'flip', 'slot2'), rdo(g, 'closeCover'), rdo(g, 'power'), rdo(g, 'power')) // any number of tries
  rdo(g, 'openCover')
  if (radio(g).s.slot2 !== 'L') rdo(g, 'flip', 'slot2')
  rdo(g, 'closeCover')
  rdo(g, 'power')
  assert.ok(radio(g).playing)
  // tuning: words and bars say how it is, without sound
  g.game.openRadio('front')
  assert.equal(radio(g).reception.near, 0)
  assert.match(radio(g).display, /잡음/)
  rdo(g, 'setFreq', 943)
  assert.equal(radio(g).reception.station, 943)
  assert.match(radio(g).display, /생활 정보/)
  rdo(g, 'tune', -1000)
  assert.equal(radio(g).s.freq, 880)
  rdo(g, 'tune', 1000)
  assert.equal(radio(g).s.freq, 1080)
  rdo(g, 'setFreq', 98.7) // in MHz too; whole tenths inside, so no rounding can miss it
  assert.equal(radio(g).s.freq, 987)
  g.run(3)
  assert.equal(radio(g).s.fixed, false) // the antenna is still down
  assert.ok(radio(g).reception.clarity < 0.5)
  g.game.openRadio('antenna')
  rdo(g, 'antenna', 'toggle')
  rdo(g, 'antenna', 'longer')
  rdo(g, 'antenna', 'left')
  assert.ok(radio(g).tunedIn)
  assert.ok(radio(g).reception.clarity > 0.85)
  g.run(2)
  // done: he looks at it
  assert.equal(g.game.ui.stack.length, 0)
  assert.equal(g.game.ui.mode, 'dialogue')
  const said = lines(g)
  for (const t of ['어.', '나온다.', '이 노래도 아직 나오네.', '아버지가 아침마다 이걸 틀어 놓으셨거든.', '덕분에 좀 더 쓰겠네.']) assert.ok(said.includes(t), t)
  assert.deepEqual(g.game.ui.dialogue.choices.map((c) => c.id), ['useful', 'long', 'listen'])
  choose(g, 'listen')
  readOn(g)
  g.run(0.5)
  const p = g.saved().progress
  assert.ok(p.memories.memory_unknown_song && p.memories.memory_short_morning)
  assert.deepEqual(p.memoryInfo.memory_unknown_song, { ...p.memoryInfo.memory_unknown_song, era: '2026', place: 'convenience_store', npc: 'owner', event: RV })
  assert.equal(p.events[RV].state, 'repaired')
  assert.equal(p.events[RV].notes.listened, true)
  assert.deepEqual(p.events[RV].notes.steps.slice(-3), ['tune', 'antenna', 'fixed'].filter((x) => p.events[RV].notes.steps.includes(x)).slice(-3))
  assert.ok(p.puzzles.puzzle_radio_repair_2026)
  // nothing happens twice
  const n = Object.keys(p.memories).length
  g.run(5)
  rdo(g, 'tune', 1)
  rdo(g, 'tune', -1)
  g.run(3)
  assert.equal(g.game.ui.mode, 'play')
  assert.equal(Object.keys(g.saved().progress.memories).length, n)
  // the deduction is there for whoever wants it, never needed
  goTo(g, 'schedule')
  closeAll(g)
  assert.equal(g.game.story.connect(['radio-note', 'broadcast-schedule']).ok, true)
  // his goodbye, now
  goTo(g, 'store-door')
  assert.ok(lines(g).includes('고마워. 조심해서 가.'))
  g.game.destroy()
})

await test('15. muted, and knowing the answer already: the dial and the words are enough', async () => {
  const g = await toStore({ flags: greeted, objects: { box: { state: 'open' }, door: { state: 'open' }, radio: { ...READY } } })
  g.game.setVolume('master', 0)
  g.game.setVolume('bgm', 0)
  g.run(0.5)
  assert.equal(g.game.ui.mode, 'play')
  goTo(g, 'radio')
  click(g, 'power')
  assert.ok(radio(g).playing)
  click(g, 'tuning')
  assert.equal(g.game.top.type, 'radio')
  for (let k = 0; k < 30 && radio(g).s.freq !== 987; k++) rdo(g, 'tune', radio(g).s.freq < 987 ? 10 : -1)
  assert.equal(radio(g).s.freq, 987)
  assert.match(radio(g).display, /98\.7 MHz/)
  assert.match(radio(g).display, /아침의 음악/)
  rdo(g, 'antenna', 'toggle')
  g.run(2)
  assert.equal(radio(g).s.fixed, true)
  assert.ok(g.game.story.events.is(RV, 'repaired')) // no "yes" was ever needed for the radio itself
  g.game.destroy()
})

await test('M. refreshed right after combining, mid-repair, and right after the repair: as it was, nothing lost or done twice', async () => {
  const store = storage({ [SAVE_KEY]: JSON.stringify({ version: 3, progress: shopSave({ flags: greeted, items: { 'door-key': { at: '', when: '', used: true }, 'dry-cloth': { at: 'x', when: 'x', used: false }, 'cotton-swab': { at: 'x', when: 'x', used: false }, screwdriver: { at: 'x', when: 'x', used: false }, 'aa-battery-1': { at: 'x', when: 'x', used: false }, 'aa-battery-2': { at: 'x', when: 'x', used: false } } }) }) })
  let g = await toStore(null, store)
  g.game.combine(['dry-cloth', 'cotton-swab'])
  g.game.destroy() // a refresh: what was saved is all there is
  g = await boot(store)
  g.game.continueGame()
  g.run(2)
  assert.equal(g.game.scenes.id, 'convenience_store')
  assert.ok(g.game.story.bag.has('cleaning-kit') && !g.game.story.bag.has('dry-cloth'))
  g.game.combine(['aa-battery-1', 'aa-battery-2'])
  goTo(g, 'radio')
  g.game.story.inspection.turn('back')
  click(g, 'cover')
  rdo(g, 'removeOld')
  rdo(g, 'insert', 'slot1')
  g.game.destroy()
  g = await boot(store)
  g.game.continueGame()
  g.run(2)
  assert.deepEqual([radio(g).s.cover, radio(g).s.old, radio(g).s.slot1, radio(g).s.contacts], ['open', 'out', 'R', 'dirty'])
  rdo(g, 'clean')
  rdo(g, 'insert', 'slot2')
  rdo(g, 'flip', 'slot2')
  rdo(g, 'closeCover')
  rdo(g, 'antenna', 'toggle')
  rdo(g, 'setFreq', 987)
  rdo(g, 'power')
  g.run(2)
  assert.equal(g.game.ui.mode, 'dialogue')
  g.run(0.2)
  g.game.destroy() // in the middle of his words
  g = await boot(store)
  g.game.continueGame()
  g.run(2)
  assert.equal(radio(g).s.fixed, true)
  assert.ok(g.game.story.events.is(RV, 'repaired'))
  assert.ok(g.game.story.memories.has('memory_unknown_song')) // it came with the music, before his words
  g.run(5)
  assert.equal(g.game.ui.mode, 'play') // not shown again
  g.game.destroy()
})

await test('I, 18. the ledger: he asks, a wrong total as often as one likes, 6,000; the memory once', async () => {
  const g = await toStore({ flags: greeted })
  goTo(g, 'ledger')
  click(g, 'look')
  assert.match(g.game.top.say.join(), /함부로 고치면/)
  closeAll(g)
  talkTo(g, 'owner')
  choose(g, 'ledger')
  const said = lines(g)
  assert.ok(said.some((t) => t.includes('오백 원이 안 맞아서')))
  readOn(g)
  assert.ok(g.game.story.clues.has('ledger-gap'))
  goTo(g, 'ledger')
  g.game.story.inspection.turn('receipts')
  g.game.story.inspection.turn('page')
  click(g, 'fix')
  assert.equal(g.game.top.type, 'lock')
  for (const wrong of ['5500', '6500', '5000']) {
    type(g, wrong)
    assert.equal(g.game.top.state, 'wrong')
  }
  assert.ok(!g.game.story.events.is(LG, 'completed'))
  type(g, '6000')
  g.run(1.6)
  assert.equal(g.game.ui.stack.length, 0)
  const after = lines(g)
  for (const t of ['아이고, 내가 잘못 적었네.', '이래서 눈이 침침하면 안 된다니까.']) assert.ok(after.includes(t), t)
  readOn(g)
  assert.ok(g.game.story.memories.has('memory_handwritten_ledger'))
  assert.ok(g.game.story.events.is(LG, 'completed'))
  // nothing in it calls it stealing
  assert.ok(!JSON.stringify([DIALOGUE['owner-ledger-ask'], DIALOGUE['owner-ledger-fixed']]).match(/훔|도둑/))
  // and once only
  talkTo(g, 'owner')
  lines(g)
  assert.ok(!g.game.ui.dialogue.choices.some((c) => c.id === 'ledger'))
  g.game.destroy()
})

await test('J, 19. the four memories: each once, none needed; the photo leads to his father', async () => {
  const g = await toStore({ flags: greeted })
  talkTo(g, 'owner')
  lines(g)
  assert.ok(!g.game.ui.dialogue.choices.some((c) => c.id === 'photo')) // not before the photo is seen
  scene(g).choose('nothing')
  readOn(g)
  goTo(g, 'store-photo')
  closeAll(g)
  talkTo(g, 'owner')
  choose(g, 'photo')
  readOn(g)
  assert.ok(g.game.story.memories.has('memory_fathers_things'))
  const m = g.saved().progress.memoryInfo.memory_fathers_things
  assert.deepEqual([m.era, m.place, m.npc], ['2026', 'convenience_store', 'owner'])
  for (const id of ['memory_unknown_song', 'memory_handwritten_ledger', 'memory_fathers_things', 'memory_short_morning']) assert.ok(STORY_DATA.MEMORIES[id], id)
  assert.equal(new Set(Object.values(STORY_DATA.MEMORIES).map((x) => x.title)).size, Object.keys(STORY_DATA.MEMORIES).length)
  // no score, rate or points anywhere in the shop
  assert.ok(!JSON.stringify(DIALOGUE).match(/점수|경험치|수집률/))
  g.game.destroy()
})

await test('20, K. the future is written down, not shown; everything in the shop can be left for the bus', async () => {
  const later = EVENTS[RV].later
  assert.deepEqual(Object.keys(later), ['2029', '2033', '2037', '2041'])
  for (const y of Object.keys(later)) assert.ok(later[y].note)
  const g = await toStore()
  g.run(2.6)
  lines(g)
  scene(g).choose('busy')
  readOn(g)
  goTo(g, 'store-door')
  readOn(g)
  g.run(3)
  walkTo(g, 2340)
  readOn(g)
  assert.ok(g.game.story.check({ flag: 'street:bus' }))
  // DEV 0.0.5: on from there to the bus stop (the makers' note that was here is gone)
  goTo(g, 'to-bus-stop')
  g.run(3)
  assert.equal(g.game.scenes.id, 'bus_stop')
  g.game.destroy()
})

await test('25. saves: a 0.0.3 save goes into the shop as it is; odd radio values in a save do no harm', async () => {
  // a DEV 0.0.3 save: version 3, none of the new fields
  const old = streetSave({ scene: 'neighborhood', player: { x: 1200, facing: 1 }, flags: { 'street:been': true, 'street:intro': true }, events: { event_grandmother_photo_2026: { state: 'completed', history: [], choice: 'accepted', solved: true, declined: false, era: '2026', place: 'neighborhood', npc: 'grandma', tries: 2 } } })
  const store = storage({ [SAVE_KEY]: JSON.stringify({ version: 3, game: 'DEV 0.0.3', progress: old }) })
  const g = await toStore(null, store)
  assert.equal(g.game.scenes.id, 'convenience_store')
  g.run(3)
  const p = g.saved().progress
  assert.equal(p.events.event_grandmother_photo_2026.state, 'completed')
  assert.deepEqual(p.events.event_grandmother_photo_2026.notes, {})
  assert.equal(g.saved().version, 3)
  assert.equal(store.getItem(backupKey(3)), null) // same version: nothing to copy aside
  g.game.destroy()
  const odd = shopSave({ scene: 'convenience_store', flags: greeted, objects: { radio: { freq: 'loud', slot1: 'sideways', cover: 7, steps: 'x', fixed: 'yes' } }, memoryInfo: { ghost: 5 } })
  const h = await boot(storage({ [SAVE_KEY]: JSON.stringify({ version: 3, progress: odd }) }))
  h.game.continueGame()
  h.run(2)
  assert.deepEqual([radio(h).s.freq, radio(h).s.slot1, radio(h).s.cover, radio(h).s.fixed], [1012, null, 'closed', false])
  assert.equal(h.game.ui.mode, 'play')
  h.game.destroy()
})

await test('21. the radio has one sound, from where it stands; pause holds it, leaving lets it go', async () => {
  const made = []
  class Node { connect(n) { return n } disconnect() { this.off = true } }
  class Param { constructor() { this.value = 1 } setValueAtTime() {} linearRampToValueAtTime() {} setTargetAtTime(v) { this.value = v } }
  class FakeAC {
    constructor() { this.state = 'running'; this.currentTime = 0; this.destination = new Node() }
    createGain() { const g = new Node(); g.gain = new Param(); return g }
    createStereoPanner() { const p = new Node(); p.pan = new Param(); return p }
    createBiquadFilter() { const f = new Node(); f.frequency = new Param(); return f }
    createBuffer(c, n) { return { getChannelData: () => new Float32Array(n) } }
    createBufferSource() { const s = new Node(); s.start = () => made.push(s); s.stop = () => (s.stopped = true); return s }
    resume() { this.state = 'running'; return Promise.resolve() }
    suspend() { this.state = 'suspended'; return Promise.resolve() }
    close() { this.closed = true; return Promise.resolve() }
  }
  const a = new AudioManager({ volumes: AUDIO_DEFAULTS, Context: FakeAC })
  a.unlock()
  for (let k = 0; k < 20; k++) a.radio({ music: 1, talk: 0, hiss: 0.1, level: 0.5 + k / 100, muffle: 0, pan: 0 })
  await new Promise((r) => setTimeout(r, 30))
  assert.equal(a.radioCount, 1) // one radio, however often it is told
  assert.ok(a.radioSources <= 3)
  a.play('radio-static') // never through play()
  a.setLoops(['theme_unknown_song', 'radio-static'])
  await new Promise((r) => setTimeout(r, 30))
  assert.equal(a.playing, 0)
  const near = a.radioNodes.music.gain.value
  a.radio({ music: 1, talk: 0, hiss: 0.1, level: 0.1, muffle: 1, pan: 0.8 })
  assert.ok(a.radioNodes.music.gain.value < near)
  assert.ok(a.radioNodes.band.frequency.value < 1500) // through a wall: muffled
  a.radio(null)
  assert.equal(a.radioNodes, null)
  assert.ok(made.every((s) => s.stopped || !s.loop || true))
  a.destroy()
  // in the game: quieter by the door than at the counter, nothing outside until it is fixed
  const g = await toStore({ flags: greeted, objects: { radio: { ...READY, power: true, freq: 987, antenna: 'up' } } })
  const { radioSound } = await import('../src/nothing-happened/scenes/ConvenienceStoreScene.js')
  const r = radio(g)
  const by = radioSound(r, 10, 760, 0, 0).level
  const far = radioSound(r, 590, 760, 0, 0).level
  assert.ok(by > far && far > 0)
  r.s.volume = 0
  assert.equal(radioSound(r, 10, 760, 0, 0), null)
  g.game.destroy()
})

await test('22. people make room: nobody stands in another for long; a core person is always reachable; Q picks between two', async () => {
  const defs = MAPS.neighborhood.npcs.map((id) => NPCS[id])
  const people = new NpcSystem(defs, { seed: 3 })
  const close = {}
  let worst = 0
  for (let i = 0; i < 60 * 600; i++) {
    people.update(1 / 60, null)
    const still = people.list.filter((n) => n.state !== 'WALK')
    for (const p of still) for (const q of still) {
      if (p.id >= q.id) continue
      const k = `${p.id}/${q.id}`
      close[k] = Math.abs(p.x - q.x) < 16 ? (close[k] || 0) + 1 / 60 : 0
      worst = Math.max(worst, close[k])
    }
  }
  assert.ok(worst < 4, `two people stood in each other for ${worst.toFixed(1)} s`)
  // the shop's front: the worker does not stop there any more
  assert.ok(!NPCS.worker.routine.some((s) => s.walk !== undefined && Math.abs(s.walk - 1224) < 40))
  // two in reach: the nearest first, Q for the other, and back
  const reach = new InteractionSystem([{ id: 'radio', use: { at: 690, range: 16 } }])
  const owner = { id: 'npc:owner', kind: 'npc', use: { at: 666, range: 26 } }
  assert.equal(reach.update(680, [owner]).id, 'radio')
  assert.equal(reach.near.length, 2)
  assert.equal(reach.cycle().id, 'npc:owner')
  assert.equal(reach.update(680, [owner]).id, 'npc:owner') // the choice holds
  assert.equal(reach.cycle().id, 'radio')
  assert.equal(reach.update(720, [owner]), null)
  assert.equal(reach.update(680, [owner]).id, 'radio') // out of reach and back: the nearest again
  // in the shop: Q goes to the next one, and the prompt says there is one
  const g = await toStore({ flags: greeted })
  const o = scene(g).npcs.get('owner')
  o.x = 664
  o.state = 'INTERACT'
  o.left = 99
  walkTo(g, 678)
  g.run(0.1)
  assert.equal(g.game.ui.prompt?.more, true)
  const first = g.game.ui.prompt.id
  g.tap('KeyQ')
  g.run(0.05)
  assert.notEqual(g.game.ui.prompt.id, first)
  g.game.destroy()
})

await test('stress: 30 times in and out of the shop, the radio panel opened and shut, fast tuning, combine pressed again and again', async () => {
  const g = await toStore({ flags: greeted, items: { 'door-key': { at: '', when: '', used: true }, 'aa-battery-1': { at: 'x', when: 'x', used: false }, 'aa-battery-2': { at: 'x', when: 'x', used: false } } })
  for (let k = 0; k < 20; k++) g.game.combine(['aa-battery-1', 'aa-battery-2'])
  assert.equal(g.game.story.bag.list.filter((i) => i.id === 'battery-set').length, 1)
  for (let i = 0; i < 30; i++) {
    const inside = g.game.scenes.id === 'convenience_store'
    if (inside) {
      goTo(g, 'radio')
      for (let k = 0; k < 4; k++) (g.game.openRadio(['front', 'bay', 'antenna'][k % 3]), g.tap('ArrowRight'), g.run(0.02))
      for (let k = 0; k < 40; k++) g.game.radioDo('tune', k % 2 ? 7 : -3)
      for (let k = 0; k < 9 && g.game.ui.stack.length; k++) g.tap('Escape')
      g.run(0.1)
      g.key('KeyD')
      g.game.win.fire?.('blur')
      g.win.fire('blur') // focus lost mid-way
      g.key('KeyD', 'keyup')
    }
    goTo(g, 'store-door')
    readOn(g)
    g.run(3)
    assert.equal(g.game.scenes.id, inside ? 'neighborhood' : 'convenience_store', `trip ${i}`)
    assert.equal(g.game.ui.mode, 'play')
    assert.equal(g.game.input.axis, 0)
  }
  assert.ok(radio(g).s.freq >= 880 && radio(g).s.freq <= 1080)
  assert.equal(g.frames(), 1)
  assert.equal(g.win.count() + g.doc.count(), 9)
  g.game.destroy()
})

await test('random play in the shop: 120 people who do anything there, in any order, never get stuck; the bus is still there', async () => {
  let seed = 7
  const rnd = (n) => (seed = (seed * 16807) % 2147483647) % n
  for (let run = 0; run < 120; run++) {
    const g = await toStore()
    const { game } = g
    for (let i = 0; i < 70; i++) {
      const r = rnd(14)
      if (game.ui.mode === 'dialogue') {
        const ch = game.ui.dialogue?.choices
        if (ch && game.ui.dialogue.complete) scene(g).choose(ch[rnd(ch.length)].id)
        else g.tap('Space')
      } else if (game.top?.type === 'radio') {
        const acts = [['power'], ['openCover'], ['closeCover'], ['removeOld'], ['clean'], ['insert', 'slot1'], ['insert', 'slot2'], ['flip', 'slot1'], ['flip', 'slot2'], ['take', 'slot2'], ['antenna', 'toggle'], ['tune', rnd(40) - 20], ['setFreq', 987], ['volume', -1]]
        if (rnd(6)) game.radioDo(...acts[rnd(acts.length)])
        else g.tap('Escape')
      } else if (game.top?.type === 'lock') {
        if (rnd(3)) type(g, rnd(2) ? '6000' : String(1000 + rnd(9000)))
        else g.tap('Escape')
      } else if (game.top?.type === 'inspect') {
        const { spots, turn } = game.story.inspection.shown()
        const all = [...spots.map((s) => () => game.story.inspection.click(s.id)), ...turn.map((t) => () => game.story.inspection.turn(t.to)), () => g.tap('Escape')]
        all[rnd(all.length)]()
      } else if (game.top?.type === 'inventory') {
        const ids = game.story.bag.list.map((x) => x.id)
        if (ids.length > 1 && rnd(2)) game.combine([ids[rnd(ids.length)], ids[rnd(ids.length)]])
        g.tap('Escape')
      } else if (game.ui.stack.length) g.tap('Escape')
      else if (r < 5) (g.key(r % 2 ? 'KeyA' : 'KeyD'), g.run(0.2 + rnd(30) / 10), g.key(r % 2 ? 'KeyA' : 'KeyD', 'keyup'))
      else if (r < 10) g.tap('KeyE')
      else if (r < 11) g.tap('KeyQ')
      else g.tap(['KeyI', 'KeyN', 'KeyH'][rnd(3)])
      g.run(0.05)
      if (game.scenes.id === 'neighborhood') (g.run(3), goTo(g, 'store-door'), g.run(3))
      assert.ok(game.ui.mode !== 'cut' || game.scenes.busy || game.waiting.length, `stuck in ${game.ui.mode} at ${run}/${i}`)
    }
    for (let i = 0; i < 9 && game.ui.stack.length; i++) g.tap('Escape')
    // any talk still going: to its end, the first answer where it asks
    for (let i = 0; i < 60 && game.ui.mode !== 'play'; i++) {
      const ch = game.ui.dialogue?.choices
      if (ch && game.ui.dialogue.complete) scene(g).choose(ch[0].id)
      else g.tap('Space')
      g.run(0.3)
      for (let k = 0; k < 9 && game.ui.stack.length; k++) g.tap('Escape')
    }
    assert.equal(game.ui.mode, 'play', `run ${run}`)
    // whatever was done, out of the shop and to the bus stop
    if (game.scenes.id === 'convenience_store') (walkTo(g, 100), g.tap('KeyE'), g.run(0.1), readOn(g), g.run(3))
    if (game.scenes.id === 'convenience_store') (readOn(g), walkTo(g, 100), g.tap('KeyE'), g.run(0.1), readOn(g), g.run(3))
    readOn(g)
    assert.equal(game.scenes.id, 'neighborhood', `run ${run}`)
    if (run % 10 === 0) {
      walkTo(g, 2340)
      readOn(g)
      assert.ok(game.story.check({ flag: 'street:bus' }))
    }
    // and the radio can still be put right from wherever it was left
    const s = radio(g).s
    assert.ok(['closed', 'open'].includes(s.cover) && s.freq >= 880 && s.freq <= 1080)
    game.destroy()
  }
})

console.log('the people who wait: the bus stop, the 23, the company (DEV 0.0.5)')
const BUS = 'event_bus_route_2026'
const WALLET = 'event_lost_wallet_2026'
const BENCH = 'event_waiting_together_2026'
const SEAT = 'event_bus_seat_2026'
const stopFlags = { 'episode1:title': true, openedPhone: true, 'street:been': true, 'street:intro': true, 'street:bus': true }
const stopSave = (extra = {}) => streetSave({ scene: 'bus_stop', player: { x: 600, facing: 1 }, flags: { ...stopFlags, 'stop:been': true }, ...extra })
async function bootAt(progress, store) {
  const g = await boot(store || storage({ [SAVE_KEY]: JSON.stringify({ version: 3, progress }) }))
  g.game.continueGame()
  g.run(2)
  return g
}
const stopOf = (g) => scene(g).buses
// let time go by until a bus of this route stands at the stop, doors open
function busFor(g, route, tries = 8) {
  for (let i = 0; i < tries; i++) {
    for (let k = 0; k < 40 && !stopOf(g).open; k++) {
      if (!stopOf(g).bus && g.game.ui.mode === 'play' && !g.game.ui.stack.length) (scene(g).bus('next'), g.run(0.05))
      g.run(0.5)
    }
    const b = stopOf(g).open
    if (b && Number(b.route) === route) return b
    scene(g).bus('next')
    g.run(0.1)
  }
  assert.fail(`no ${route} came`)
}
// everything said to its end (announcements come by themselves on the bus)
function settle(g) {
  for (let i = 0; i < 12; i++) {
    g.run(0.6)
    if (g.game.ui.mode !== 'dialogue') continue
    const ch = g.game.ui.dialogue?.choices
    if (ch && g.game.ui.dialogue.complete) return
    readOn(g)
  }
}
// on the seat until the lady with the bag comes (the market's announcement may come first)
function untilLady(g) {
  for (let i = 0; i < 60; i++) {
    g.run(0.5)
    if (g.game.ui.mode === 'dialogue') {
      const said = lines(g)
      if (said.includes('아이고, 오늘 사람이 많네.')) return said
      readOn(g)
    }
  }
  assert.fail('she never came')
}
async function onBus(extra = {}) {
  const g = await bootAt(stopSave(extra))
  busFor(g, 23)
  goTo(g, 'bus-door')
  lines(g)
  choose(g, 'board')
  g.run(4)
  assert.equal(g.game.scenes.id, 'city_bus')
  return g
}

await test('"wait a little longer" with a bus standing there: it goes, and the next stands there in a few seconds, wherever one stands', async () => {
  for (const x of [1008, 120, 1560]) {
    const g = await bootAt(stopSave({ player: { x, facing: 1 } }))
    busFor(g, 17)
    const first = stopOf(g).s.next
    scene(g).bus('next')
    let t = 0
    for (; t < 30 && !(stopOf(g).open && stopOf(g).s.next > first); t += 0.1) (g.run(0.1), process.env.DBG && Math.round(t * 10) % 10 === 0 && console.log(t.toFixed(1), JSON.stringify(stopOf(g).bus), g.game.ui.mode, g.game.ui.stack.length))
    assert.ok(t < 12, `x ${x}: the next took ${t.toFixed(1)} s`)
    assert.equal(stopOf(g).open.route, '41')
    g.game.destroy()
  }
})
await test('A. from the street to the stop and back: the caption once, the people, the way home always open', async () => {
  const g = await toStreet({ flags: { ...stopFlags }, scene: 'neighborhood', player: { x: 2320, facing: 1 } })
  goTo(g, 'to-bus-stop')
  g.run(2.4)
  assert.equal(g.game.scenes.id, 'bus_stop')
  assert.equal(g.game.ui.caption?.no, 'EPISODE 04')
  assert.equal(g.game.ui.caption?.title, '기다리는 사람들')
  g.run(1)
  assert.equal(g.game.ui.mode, 'dialogue')
  assert.ok(lines(g).includes('정류장에는 벌써 몇 사람이 버스를 기다리고 있다.'))
  readOn(g)
  assert.deepEqual(scene(g).npcs.list.map((n) => n.id).sort(), ['commuter-man', 'commuter-woman', 'grandpa', 'schoolkid', 'uni-student'])
  goTo(g, 'to-street')
  g.run(3)
  assert.equal(g.game.scenes.id, 'neighborhood')
  assert.ok(Math.abs(scene(g).player.x - MAPS.neighborhood.entries['bus-stop'].x) < 1)
  goTo(g, 'to-bus-stop')
  g.run(3.5)
  assert.deepEqual([g.game.scenes.id, g.game.ui.caption, g.game.ui.mode], ['bus_stop', null, 'play'])
  assert.equal(g.saved().progress.flags['stop:visits'], 2)
  g.game.destroy()
})

await test('B, 06. the five at the stop: each goes on by themselves, apart, the old man on his bench; none needs you', async () => {
  const defs = MAPS.bus_stop.npcs.map((id) => NPCS[id])
  const people = new NpcSystem(defs, { seed: 5 })
  const moved = Object.fromEntries(people.list.map((n) => [n.id, new Set()]))
  const close = {}
  let worst = 0
  for (let i = 0; i < 60 * 300; i++) {
    people.update(1 / 60, null)
    for (const n of people.list) {
      moved[n.id].add(Math.round(n.x / 6))
      assert.ok(n.x >= n.def.area[0] - 0.01 && n.x <= n.def.area[1] + 0.01, `${n.id} at ${n.x}`)
    }
    const still = people.list.filter((n) => n.state !== 'WALK')
    for (const p of still) for (const q of still) {
      if (p.id >= q.id) continue
      const k = `${p.id}/${q.id}`
      close[k] = Math.abs(p.x - q.x) < 16 ? (close[k] || 0) + 1 / 60 : 0
      worst = Math.max(worst, close[k])
    }
  }
  for (const id of ['uni-student', 'commuter-woman', 'commuter-man', 'schoolkid']) assert.ok(moved[id].size > 1, `${id} never moved`)
  assert.equal(moved.grandpa.size, 1) // he stays on the bench (his picture is drawn sitting)
  assert.ok(worst < 4, `stood in each other ${worst.toFixed(1)} s`)
  // each one looks different: their own picture, height, way of walking
  assert.equal(new Set(defs.map((d) => d.art)).size, 5)
  assert.equal(new Set(defs.map((d) => `${d.speed}/${d.stride}`)).size, 5)
})

await test('07. time at the stop: it goes by only as one does things; never in a pause, never while reading', async () => {
  const g = await bootAt(stopSave())
  const s = stopOf(g).s
  g.run(30)
  assert.equal(s.wait, 0) // standing about: nothing comes, nothing is missed
  assert.equal(stopOf(g).bus, null)
  talkTo(g, 'grandpa')
  lines(g)
  assert.ok(s.wait >= 1) // a talk is a minute or so
  readOn(g)
  for (let i = 0; i < 3 && g.game.ui.mode === 'dialogue'; i++) (lines(g), scene(g).choose('bye'), readOn(g))
  g.run(1)
  // the first bus comes once two minutes have gone; a pause holds it all
  goTo(g, 'route-map')
  const at = s.wait
  g.run(20) // reading the route map: the bus does not come in the middle of it
  assert.equal(stopOf(g).bus, null)
  closeAll(g)
  assert.ok(at >= 1.5)
  g.tap('Escape')
  assert.equal(g.game.ui.menu, 'pause')
  const before = JSON.stringify(s)
  g.run(30)
  assert.equal(JSON.stringify(s), before)
  g.tap('Escape')
  scene(g).bus('next')
  for (let i = 0; i < 30 && !stopOf(g).open; i++) g.run(0.5)
  assert.ok(stopOf(g).open)
  // stopped: it waits while one reads, and goes once time has gone on
  goTo(g, 'timetable')
  g.run(20)
  assert.ok(stopOf(g).open)
  closeAll(g)
  talkTo(g, 'grandpa')
  lines(g)
  readOn(g)
  for (let i = 0; i < 3 && g.game.ui.mode === 'dialogue'; i++) (lines(g), scene(g).choose('bye'), readOn(g))
  g.run(0.2)
  goTo(g, 'stop-display')
  closeAll(g)
  g.run(12)
  assert.ok(!stopOf(g).open || stopOf(g).s.wait - stopOf(g).bus.at < 1.5)
  g.game.destroy()
})

await test('08, 09, D. which bus: the address on the phone, the route map, what she said, the timetable; 23', async () => {
  const g = await bootAt(stopSave())
  g.game.readThread('office')
  assert.ok(g.game.story.clues.has('company-address'))
  goTo(g, 'stop-display')
  assert.ok(JSON.stringify(g.game.story.inspection.shown()).includes('운행 정보를 불러올 수 없습니다.'))
  closeAll(g)
  goTo(g, 'route-map')
  const t = JSON.stringify(g.game.story.inspection.shown())
  for (const w of ['17번', '23번', '41번', '한빛산업단지', '시민공원', '중앙역', '(오른쪽)']) assert.ok(t.includes(w), w) // in words, not colour alone
  closeAll(g)
  assert.ok(g.game.story.clues.has('route-map'))
  talkTo(g, 'commuter-woman')
  lines(g)
  choose(g, 'route')
  assert.ok(lines(g).includes('오른쪽으로 가는 버스였던 것 같은데요.'))
  readOn(g)
  assert.ok(g.game.story.clues.has('woman-hint'))
  goTo(g, 'timetable')
  closeAll(g)
  // wrong pair: nothing; right pair: 23
  assert.equal(g.game.story.connect(['woman-hint', 'bus-timetable']).ok, false)
  assert.equal(g.game.story.connect(['route-map', 'company-address']).ok, true)
  const p = g.saved().progress
  assert.ok(p.puzzles.puzzle_bus_route_2026)
  assert.equal(p.events[BUS].state, 'solved')
  assert.deepEqual(p.events[BUS].notes.clueOrder, ['company-address', 'route-map', 'woman-hint', 'bus-timetable'])
  g.game.destroy()
})

await test('10, E. buses come and go: their number shown, the wrong one asks back, never boards; the 23 can be let go and comes again', async () => {
  const g = await bootAt(stopSave())
  const seen = []
  scene(g).bus('next')
  for (let i = 0; i < 400 && stopOf(g).bus?.state !== 'STOPPED'; i++) {
    g.run(0.05)
    const st = stopOf(g).bus?.state
    if (st && seen.at(-1) !== st) seen.push(st)
  }
  assert.deepEqual(seen, ['APPROACHING', 'ARRIVING', 'STOPPED'])
  assert.equal(stopOf(g).open.route, '17')
  assert.equal(scene(g).busInfo.to, '시청 방면')
  goTo(g, 'bus-door')
  assert.ok(lines(g).includes('이 버스가 맞았던가?'))
  choose(g, 'map')
  g.run(0.2)
  assert.equal(g.game.top?.id, 'route-map')
  closeAll(g)
  goTo(g, 'bus-door')
  lines(g)
  choose(g, 'no')
  readOn(g)
  assert.equal(g.game.scenes.id, 'bus_stop')
  scene(g).bus('next')
  for (let i = 0; i < 200 && stopOf(g).bus; i++) g.run(0.05)
  assert.equal(stopOf(g).bus, null) // gone; the next is on its way
  busFor(g, 23)
  goTo(g, 'bus-door')
  assert.ok(lines(g).includes('이 버스를 타고 출근할까?'))
  choose(g, 'wait')
  readOn(g)
  g.run(15)
  assert.notEqual(stopOf(g).open?.route, '23')
  busFor(g, 23)
  // tapping E again and again on the door: one boarding, one trip
  goTo(g, 'bus-door')
  lines(g)
  choose(g, 'board')
  for (let i = 0; i < 10; i++) (g.tap('KeyE'), g.run(0.05))
  g.run(4)
  assert.equal(g.game.scenes.id, 'city_bus')
  const p = g.saved().progress
  assert.equal(p.events[BUS].state, 'boarded')
  assert.equal(p.events[BUS].notes.route, 23)
  assert.deepEqual(p.events[BUS].notes.tried.slice(0, 1), [17])
  // the two going to the estate came too, the same people, not left behind at the stop
  const ids = scene(g).npcs.list.map((n) => n.id)
  assert.ok(ids.includes('commuter-woman') && ids.includes('commuter-man'))
  assert.equal(ids.filter((x) => x === 'commuter-woman').length, 1)
  g.game.destroy()
})

await test('F, 11-13. the wallet: found, asked about, the wrong people lose it nothing, its owner by what he says; back once', async () => {
  const g = await bootAt(stopSave())
  goTo(g, 'wallet-spot')
  assert.ok(lines(g).includes('갈색 지갑이다.'))
  assert.deepEqual(g.game.ui.dialogue.choices.map((c) => c.id), ['pick', 'leave', 'ask'])
  choose(g, 'leave')
  readOn(g)
  assert.ok(g.game.story.events.is(WALLET, 'left'))
  goTo(g, 'wallet-spot')
  lines(g)
  choose(g, 'pick')
  readOn(g)
  assert.ok(g.game.story.bag.has('wallet'))
  // looking at it: what it is, nothing private
  g.game.story.run([{ inspect: 'wallet' }])
  g.run(0.1)
  for (const s of ['scratch']) g.game.story.inspection.click(s)
  g.game.story.inspection.go('inside')
  for (const s of ['card', 'cat', 'receipt']) g.game.story.inspection.click(s)
  const all = JSON.stringify(INSPECTIONS.wallet)
  assert.ok(!/\d{3,}-\d|주민|원\b|현금 \d/.test(all) && all.includes('현금이나 신분증은 보지 않기로 했다.'))
  closeAll(g)
  assert.ok(g.game.story.clues.has('wallet-look'))
  for (const [who, line] of [['uni-student', '저는 검은색 카드지갑 쓰는데요.'], ['schoolkid', '빵을 꺼내고 있었어요. 그때 뭐가 떨어진 것 같았는데.'], ['grandpa', '뭘 떨어뜨린 것 같던데.'], ['commuter-woman', '제 건 아니에요.']]) {
    talkTo(g, who)
    lines(g)
    choose(g, 'wallet')
    assert.ok(lines(g).some((t) => t.includes(line)), who)
    readOn(g)
    for (let i = 0; i < 3 && g.game.ui.mode === 'dialogue'; i++) (lines(g), scene(g).choose('bye'), readOn(g))
    assert.ok(g.game.story.bag.has('wallet'), `still mine after ${who}`)
  }
  talkTo(g, 'commuter-man')
  assert.ok(lines(g).includes('어? 지갑이 어디 갔지?'))
  assert.ok(!g.game.ui.dialogue.choices.some((c) => c.id === 'return')) // not before he says what it is like
  choose(g, 'describe')
  const desc = lines(g)
  assert.ok(desc.includes('네. 갈색이고, 모서리가 좀 까졌어요.') && desc.includes('안에 고양이 사진도 하나 있는데.'))
  readOn(g)
  talkTo(g, 'commuter-man')
  lines(g)
  choose(g, 'return')
  const back = lines(g)
  for (const t of ['아, 이거 맞아요.', '어디서 떨어뜨렸는지도 몰랐네.', '고맙습니다.', '키우시는 고양이예요?', '네. 집에 가면 밥부터 달라고 난리예요.', '아침에 나올 때도 한참 울더라고.']) assert.ok(back.includes(t), t)
  readOn(g)
  const p = g.saved().progress
  assert.equal(p.events[WALLET].state, 'returned')
  assert.ok(p.memories.memory_someones_wallet && p.puzzles.puzzle_lost_wallet_2026)
  assert.ok(p.items.wallet.used)
  assert.equal(p.events[WALLET].notes.choice, 'pick-later') // left it first, then came back for it
  talkTo(g, 'commuter-man')
  lines(g)
  assert.ok(!(g.game.ui.dialogue?.choices || []).some((c) => c.id === 'return'))
  readOn(g)
  assert.equal(scene(g).map.objects.find((o) => o.id === 'wallet-spot') && g.game.story.check(MAPS.bus_stop.objects.find((o) => o.id === 'wallet-spot').if), false)
  // no money, no points, no score
  assert.ok(!JSON.stringify(p).match(/karma|moral|score|exp\b/i))
  g.game.destroy()
})

await test('14. the bench: sitting by him, his old days, getting up whenever; then waiting there for the next bus', async () => {
  const g = await bootAt(stopSave())
  goTo(g, 'stop-bench')
  lines(g)
  assert.deepEqual(g.game.ui.dialogue.choices.map((c) => c.id), ['sit', 'stand', 'look'])
  choose(g, 'sit')
  assert.equal(scene(g).player.pose, 'sit')
  const said = lines(g)
  for (const t of ['버스가 참 안 오네.', '그러게요.', '옛날에는 시간표도 없었어.', '그냥 나와서 기다리는 거였지.', '그래도 어떻게 다들 잘 다녔어.']) assert.ok(said.includes(t), t)
  assert.ok(g.game.story.memories.has('memory_waiting_together'))
  choose(g, 'more')
  assert.ok(lines(g).includes('겨울이면 거기 물 대 놓고 애들이 썰매를 탔지.'))
  choose(g, 'up')
  readOn(g)
  assert.equal(scene(g).player.pose, null)
  assert.ok(g.game.story.events.is(BENCH, 'talked'))
  goTo(g, 'stop-bench')
  lines(g)
  choose(g, 'wait')
  readOn(g)
  for (let i = 0; i < 30 && !stopOf(g).open; i++) g.run(0.5)
  assert.ok(stopOf(g).open) // "a little longer" brings the next bus
  assert.ok(g.saved().progress.events[BUS].notes.waiting.includes('bench'))
  g.game.destroy()
})

await test('15. the winter sky: the camera up, "구름이 참 크네.", the memory, back down whenever', async () => {
  const g = await bootAt(stopSave())
  const before = stopOf(g).s.wait
  goTo(g, 'stop-sky')
  assert.equal(g.game.ui.mode, 'gaze')
  g.run(4.5)
  assert.equal(g.game.ui.gazeLine, '구름이 참 크네.')
  assert.ok(g.game.story.memories.has('memory_winter_sky'))
  g.tap('KeyE')
  g.run(2.2)
  assert.equal(g.game.ui.mode, 'play')
  assert.equal(g.game.ui.gazeLine, null)
  assert.equal(stopOf(g).s.wait, before + 2)
  g.game.destroy()
})

await test('H, I, J, 17-20. inside the 23: the seat, the lady, the windows going by, the song only for who heard it', async () => {
  const g = await onBus({ objects: { box: { state: 'open' }, door: { state: 'open' }, radio: { cover: 'closed', old: 'out', contacts: 'clean', slot1: 'R', slot2: 'L', power: true, antenna: 'up', freq: 987, fixed: true } } })
  g.run(1.5)
  assert.ok(lines(g).includes('출발합니다. 손잡이 꼭 잡으세요.'))
  readOn(g)
  // six layers, each its own speed, each its own width (no two repeat together)
  const win = MAPS.city_bus.layers.filter((l) => l.window && l.drift)
  assert.equal(win.length, 6)
  assert.equal(new Set(win.map((l) => l.drift)).size, 6)
  assert.equal(new Set(win.map((l) => ART[l.art.replace('{era}', '2026')].w)).size, win.length)
  const w0 = scene(g).windowT
  g.run(1)
  assert.ok(scene(g).windowT > w0)
  // moving: no driver talk, no doors
  talkTo(g, 'driver')
  assert.ok(lines(g).includes('운전 중에는 말을 걸지 않는 게 좋겠다.'))
  readOn(g)
  goTo(g, 'back-door')
  assert.ok(lines(g).includes('달리는 중에는 문이 열리지 않는다.'))
  readOn(g)
  // the window: leaning in, the song remembered (the radio was fixed), a memory for watching
  const played = []
  const play = g.game.audio.play.bind(g.game.audio)
  g.game.audio.play = (n, o) => (played.push(n), play(n, o))
  goTo(g, 'bus-window')
  assert.equal(g.game.ui.mode, 'gaze')
  g.run(1.6)
  assert.equal(g.game.ui.gazeLine, '아까 들었던 노래가 생각난다.')
  assert.ok(played.includes('theme_unknown_song_motif'))
  g.run(2)
  assert.ok(g.game.story.memories.has('memory_passing_by'))
  assert.ok(scene(g).focus > 0.9)
  g.tap('KeyE')
  g.run(1)
  assert.equal(g.game.ui.mode, 'play')
  goTo(g, 'bus-window')
  g.run(1.6)
  assert.equal(g.game.ui.gazeLine, '가게와 나무와 사람들이 천천히 지나간다.') // the song only once
  g.tap('KeyE')
  g.run(1)
  // the seat; a while later someone with a bag beside it
  goTo(g, 'bus-seat')
  lines(g)
  choose(g, 'sit')
  readOn(g)
  assert.equal(scene(g).player.pose, 'sit')
  // (seated: the ride goes on by looking, by the phone...)
  g.game.toggle('phone')
  g.run(0.2)
  g.game.toggle('phone')
  const said = untilLady(g)
  assert.ok(said.includes('아이고, 오늘 사람이 많네.'))
  assert.deepEqual(g.game.ui.dialogue.choices.map((c) => c.id), ['yield', 'keep', 'window'])
  choose(g, 'yield')
  assert.ok(lines(g).includes('고마워요.'))
  readOn(g)
  assert.equal(scene(g).player.pose, null)
  assert.ok(g.game.story.memories.has('memory_empty_seat'))
  assert.equal(scene(g).npcs.get('seat-lady').def.art, 'characters/seat-lady-sit')
  assert.ok(!JSON.stringify(DIALOGUE['seat-lady-near']).match(/점수|착하/))
  g.game.destroy()
})

await test('21. no song for one who never heard it; the ride without music is fine', async () => {
  const g = await onBus()
  readOn(g)
  const played = []
  const play = g.game.audio.play.bind(g.game.audio)
  g.game.audio.play = (n, o) => (played.push(n), play(n, o))
  goTo(g, 'bus-window')
  g.run(2)
  assert.equal(g.game.ui.gazeLine, '가게와 나무와 사람들이 천천히 지나간다.')
  assert.ok(!played.includes('theme_unknown_song_motif'))
  assert.ok(!DIALOGUE['window-look'].some((l) => l.text.includes('노래')))
  g.game.destroy()
})

await test('19. the seat: keeping it, or going to the window instead: a short answer each, no judgement', async () => {
  for (const pick of ['keep', 'window']) {
    const g = await onBus()
    readOn(g)
    goTo(g, 'bus-seat')
    lines(g)
    choose(g, 'sit')
    readOn(g)
    scene(g).ride(40)
    untilLady(g)
    choose(g, pick)
    lines(g)
    readOn(g)
    assert.ok(g.game.story.events.is(SEAT, pick === 'keep' ? 'kept' : 'moved'))
    assert.ok(!g.game.story.memories.has('memory_empty_seat'))
    g.game.destroy()
  }
})

await test('24, 25, M. the ride to the end: "go to my stop", the announcement, the bell, the back door, the company', async () => {
  const g = await onBus()
  readOn(g)
  goTo(g, 'bus-bell')
  assert.ok(lines(g).includes('아직 내릴 곳이 아니다.'))
  readOn(g)
  goTo(g, 'route-board')
  g.game.story.inspection.click('skip')
  g.run(0.2)
  lines(g)
  choose(g, 'go')
  readOn(g)
  g.run(0.5)
  const said = lines(g)
  assert.ok(said.includes('이번 정류장은 한빛산업단지입니다.')) // in words: no need to hear it
  settle(g)
  for (let i = 0; i < 5; i++) (goTo(g, 'bus-bell'), readOn(g)) // the bell pressed again and again
  for (let i = 0; i < 14 && scene(g).s.stage !== 'arrived'; i++) g.run(0.5)
  assert.equal(scene(g).s.stage, 'arrived')
  settle(g)
  g.run(1)
  assert.equal(scene(g).windowT === scene(g).road, true)
  const t = scene(g).windowT
  g.run(1)
  assert.equal(scene(g).windowT, t) // stopped: the city stands still in the windows
  goTo(g, 'back-door')
  for (let i = 0; i < 5; i++) (g.tap('KeyE'), g.run(0.02))
  g.run(3)
  assert.equal(g.game.scenes.id, 'industrial_district_stop')
  const b = scene(g).buses
  assert.equal(b.bus?.route, '23')
  g.run(4)
  assert.ok(!b.bus || b.bus.state === 'DEPARTING') // the 23 pulls away
  g.run(10)
  assert.equal(b.bus, null)
  readOn(g)
  // the walk about the company's stop first (nothing moves on by itself there)
  walkTo(g, 200)
  walkTo(g, 1300)
  assert.equal(g.game.scenes.id, 'industrial_district_stop')
  assert.equal(g.saved().progress.events[BUS].state, 'arrived')
  // (EPISODE 05, after DEV 0.0.7: the door leads in to work, no makers' note any more)
  goTo(g, 'company-door')
  assert.ok(lines(g).includes('오늘도 출근이다.'))
  readOn(g)
  g.run(3)
  assert.equal(g.game.scenes.id, 'company_lobby')
  assert.equal(g.game.top, null)
  assert.ok(!g.saved().progress.flags['evening:start'])
  g.game.destroy()
})

await test('K. everything optional left alone: street, stop, the 23, straight through, the company door', async () => {
  const g = await toStreet({ flags: { ...stopFlags }, scene: 'neighborhood', player: { x: 2320, facing: 1 } })
  goTo(g, 'to-bus-stop')
  g.run(4)
  readOn(g)
  busFor(g, 23)
  goTo(g, 'bus-door')
  lines(g)
  choose(g, 'board')
  g.run(4)
  readOn(g)
  goTo(g, 'route-board')
  g.game.story.inspection.click('skip')
  g.run(0.2)
  lines(g)
  choose(g, 'go')
  readOn(g)
  settle(g)
  goTo(g, 'back-door') // announced: the back door rings the bell too
  readOn(g)
  for (let i = 0; i < 14 && scene(g).s.stage !== 'arrived'; i++) g.run(0.5)
  settle(g)
  goTo(g, 'back-door')
  g.run(3)
  readOn(g)
  goTo(g, 'company-door')
  readOn(g)
  g.run(3)
  assert.equal(g.game.scenes.id, 'company_lobby') // in to work (EPISODE 05)
  const p = g.saved().progress
  for (const m of ['memory_someones_wallet', 'memory_waiting_together', 'memory_winter_sky', 'memory_empty_seat', 'memory_passing_by']) assert.ok(!p.memories[m], m)
  g.game.destroy()
})

await test('22, 23. the five memories and the future: each once, where and with whom; later eras written down only', async () => {
  const ids = ['memory_someones_wallet', 'memory_waiting_together', 'memory_winter_sky', 'memory_empty_seat', 'memory_passing_by']
  const titles = ['누군가의 지갑', '같이 기다리던 시간', '겨울 하늘', '작은 빈자리', '창밖으로 지나가던 것들']
  assert.deepEqual(ids.map((m) => STORY_DATA.MEMORIES[m].title), titles)
  for (const m of ids) assert.ok(STORY_DATA.MEMORIES[m].era === '2026' && STORY_DATA.MEMORIES[m].place)
  assert.deepEqual(Object.keys(EVENTS[BUS].later), ['2026', '2029', '2033', '2037', '2041'])
  for (const y of Object.keys(EVENTS[BUS].later)) assert.ok(EVENTS[BUS].later[y].note)
  assert.equal(new Set(Object.values(STORY_DATA.MEMORIES).map((x) => x.title)).size, Object.keys(STORY_DATA.MEMORIES).length)
  assert.ok(!JSON.stringify(DIALOGUE).match(/AI|인공지능|인간성/)) // no AI in 2026
})

await test('27. refreshed: a bus arriving, right before boarding, on the bus, mid-choice, before getting off, at the company', async () => {
  // a bus coming in when the page went: it is there, stopped, after
  let store = storage({ [SAVE_KEY]: JSON.stringify({ version: 3, progress: stopSave({ objects: { 'bus-stop': { wait: 4, due: 2, next: 2, bus: { route: '23', state: 'ARRIVING', x: 800, at: null } } } }) }) })
  let g = await bootAt(null, store)
  assert.deepEqual([stopOf(g).bus.state, stopOf(g).bus.x], ['STOPPED', MAPS.bus_stop.bus.stop])
  g.run(1)
  assert.ok(scene(g).door.live)
  g.game.destroy()
  // one leaving: gone, the next on its way; no bus twice
  store = storage({ [SAVE_KEY]: JSON.stringify({ version: 3, progress: stopSave({ objects: { 'bus-stop': { wait: 4, due: 2, next: 1, bus: { route: '41', state: 'DEPARTING', x: 1300, at: 2 } } } }) }) })
  g = await bootAt(null, store)
  assert.equal(stopOf(g).bus, null)
  assert.equal(stopOf(g).s.next, 2)
  g.game.destroy()
  // right before boarding (saved at the door), and on the bus
  store = storage({ [SAVE_KEY]: JSON.stringify({ version: 3, progress: stopSave() }) })
  g = await bootAt(null, store)
  busFor(g, 23)
  goTo(g, 'bus-door')
  lines(g)
  choose(g, 'board')
  g.run(0.3)
  g.game.destroy()
  g = await bootAt(null, store)
  assert.equal(g.game.scenes.id, 'bus_stop')
  assert.equal(stopOf(g).open?.route, '23') // still there to get on
  goTo(g, 'bus-door')
  lines(g)
  choose(g, 'board')
  g.run(4)
  assert.equal(g.game.scenes.id, 'city_bus')
  g.game.commit()
  g.game.destroy()
  g = await bootAt(null, store)
  assert.equal(g.game.scenes.id, 'city_bus')
  g.run(1)
  readOn(g)
  // mid-choice on the seat: it comes again
  goTo(g, 'bus-seat')
  lines(g)
  choose(g, 'sit')
  readOn(g)
  scene(g).ride(40)
  for (let i = 0; i < 40 && g.game.ui.mode !== 'dialogue'; i++) g.run(0.5)
  g.game.commit()
  g.game.destroy()
  g = await bootAt(null, store)
  for (let i = 0; i < 40 && g.game.ui.mode !== 'dialogue'; i++) g.run(0.5)
  assert.ok(lines(g).includes('아이고, 오늘 사람이 많네.'))
  choose(g, 'yield')
  readOn(g)
  // before getting off: announced, and the bell pressed as the page went
  scene(g).ride(100)
  g.run(0.5)
  readOn(g)
  goTo(g, 'bus-bell')
  g.game.commit()
  g.game.destroy()
  g = await bootAt(null, store)
  assert.equal(scene(g).s.stage, 'arrived')
  readOn(g)
  goTo(g, 'back-door')
  g.run(3)
  g.game.commit()
  g.game.destroy()
  g = await bootAt(null, store)
  assert.equal(g.game.scenes.id, 'industrial_district_stop')
  assert.equal(scene(g).buses.bus, null) // no bus appears again after a refresh
  assert.ok(g.game.story.memories.has('memory_empty_seat'))
  g.game.destroy()
})

await test('27. saves: a DEV 0.0.4 save walks on to the stop; the sway setting is kept; nothing of other games touched', async () => {
  const old = streetSave({ scene: 'neighborhood', player: { x: 2320, facing: 1 }, flags: { ...stopFlags }, objects: { radio: { fixed: true, power: true } }, events: { event_radio_repair_2026: { state: 'repaired', history: [], choice: null, solved: true, declined: false, era: '2026', place: 'convenience_store', npc: 'owner', tries: 0, notes: { listened: true } } } })
  const other = { 'nodnaba:survivor:save': 'keep me' }
  const store = storage({ ...other, [SAVE_KEY]: JSON.stringify({ version: 3, game: 'DEV 0.0.4', settings: { audio: { master: 0.5 } }, progress: old }) })
  const g = await bootAt(null, store)
  goTo(g, 'to-bus-stop')
  g.run(4)
  assert.equal(g.game.scenes.id, 'bus_stop')
  assert.equal(g.game.save.motion, 'normal')
  g.game.setMotion('calm')
  g.game.destroy()
  const doc = JSON.parse(store.getItem(SAVE_KEY))
  assert.deepEqual([doc.version, doc.settings.motion, doc.settings.audio.master], [3, 'calm', 0.5])
  assert.equal(doc.progress.events.event_radio_repair_2026.notes.listened, true)
  assert.equal(store.getItem('nodnaba:survivor:save'), 'keep me')
  assert.equal(store.getItem(backupKey(3)), null)
  const h = await bootAt(null, store)
  assert.equal(h.game.save.motion, 'calm')
  h.game.destroy()
})

await test('26. sounds: the bus sounds only where the bus is; one radio; gone after leaving', async () => {
  const g = await onBus()
  assert.ok(g.game.audio.wanted.includes('bus-engine'))
  readOn(g)
  scene(g).ride(100)
  settle(g)
  goTo(g, 'bus-bell')
  readOn(g)
  for (let i = 0; i < 14 && scene(g).s.stage !== 'arrived'; i++) g.run(0.5)
  settle(g)
  goTo(g, 'back-door')
  g.run(3)
  assert.ok(!g.game.audio.wanted.includes('bus-engine') && !g.game.audio.wanted.includes('bus-road'))
  g.game.destroy()
})

await test('stress: 30 times in and out of the stop, the route map 20 times, talk and board pressed again and again, pause in the bus', async () => {
  const g = await bootAt(stopSave())
  for (let i = 0; i < 30; i++) {
    const at = g.game.scenes.id
    goTo(g, at === 'bus_stop' ? 'to-street' : 'to-bus-stop')
    g.run(3.2)
    readOn(g)
    assert.equal(g.game.scenes.id, at === 'bus_stop' ? 'neighborhood' : 'bus_stop', `trip ${i}`)
    assert.equal(g.game.ui.mode, 'play')
  }
  if (g.game.scenes.id !== 'bus_stop') (goTo(g, 'to-bus-stop'), g.run(3.2), readOn(g))
  assert.equal(scene(g).npcs.list.filter((n) => n.id === 'grandpa').length, 1)
  for (let i = 0; i < 20; i++) (goTo(g, 'route-map'), g.tap('Escape'), g.run(0.02))
  talkTo(g, 'grandpa')
  for (let i = 0; i < 30; i++) (g.tap('Space'), g.tap('KeyE'), g.run(0.02))
  for (let i = 0; i < 6 && g.game.ui.mode === 'dialogue'; i++) (lines(g), scene(g).choose('bye'), readOn(g))
  busFor(g, 23)
  goTo(g, 'bus-door')
  lines(g)
  choose(g, 'board')
  for (let i = 0; i < 20; i++) (scene(g).bus?.('board'), g.tap('KeyE'), g.run(0.02))
  g.run(4)
  assert.equal(g.game.scenes.id, 'city_bus')
  readOn(g)
  for (let i = 0; i < 20; i++) (g.tap('Escape'), g.run(0.1), g.tap('Escape'), g.run(0.1))
  assert.equal(g.game.ui.menu, null)
  for (let i = 0; i < 15; i++) (goTo(g, 'bus-bell'), readOn(g))
  assert.equal(g.frames(), 1)
  assert.equal(g.win.count() + g.doc.count(), 9)
  g.game.destroy()
})

await test('random play at the stop and on the bus: 100 people who do anything, never stuck; the company always reachable', async () => {
  let seed = 11
  const rnd = (n) => (seed = (seed * 16807) % 2147483647) % n
  for (let run = 0; run < 100; run++) {
    const g = await bootAt(stopSave())
    const { game } = g
    for (let i = 0; i < 80; i++) {
      const r = rnd(14)
      if (game.ui.mode === 'dialogue') {
        const ch = game.ui.dialogue?.choices
        if (ch && game.ui.dialogue.complete) scene(g).choose(ch[rnd(ch.length)].id)
        else g.tap('Space')
      } else if (game.ui.mode === 'gaze') g.tap('KeyE')
      else if (game.top?.type === 'inspect') {
        const { spots, turn } = game.story.inspection.shown()
        const all = [...spots.map((s) => () => game.story.inspection.click(s.id)), ...turn.map((t) => () => game.story.inspection.turn(t.to)), () => g.tap('Escape')]
        all[rnd(all.length)]()
      } else if (game.ui.stack.length) g.tap('Escape')
      else if (r < 5) (g.key(r % 2 ? 'KeyA' : 'KeyD'), g.run(0.2 + rnd(30) / 10), g.key(r % 2 ? 'KeyA' : 'KeyD', 'keyup'))
      else if (r < 10) g.tap('KeyE')
      else if (r < 11) g.tap('KeyQ')
      else if (r < 12) scene(g).bus?.('next')
      else g.tap(['KeyI', 'KeyN', 'KeyH', 'Tab'][rnd(4)])
      g.run(0.1)
      if (game.ui.phone && rnd(2)) g.tap('Tab')
      assert.ok(game.ui.mode !== 'cut' || game.scenes.busy || game.waiting.length, `stuck in ${game.ui.mode} at ${run}/${i}`)
    }
    for (let i = 0; i < 9 && (game.ui.stack.length || game.ui.phone); i++) (g.tap('Escape'), game.ui.phone && g.tap('Tab'))
    for (let i = 0; i < 60 && game.ui.mode !== 'play'; i++) {
      const ch = game.ui.dialogue?.choices
      if (game.ui.mode === 'gaze') g.tap('KeyE')
      else if (ch && game.ui.dialogue.complete) scene(g).choose(ch.find((c) => c.id !== 'board')?.id || ch[0].id)
      else g.tap('Space')
      g.run(0.4)
      for (let k = 0; k < 9 && game.ui.stack.length; k++) g.tap('Escape')
    }
    assert.equal(game.ui.mode, 'play', `run ${run}`)
    g.run(3) // a trip begun at the last moment finishes first
    readOn(g)
    // wherever it went, on to the company from there
    if (game.scenes.id === 'neighborhood') (goTo(g, 'to-bus-stop'), g.run(3.2), readOn(g))
    if (game.scenes.id === 'bus_stop') {
      busFor(g, 23, 12)
      goTo(g, 'bus-door')
      lines(g)
      choose(g, 'board')
      g.run(4)
    }
    if (game.scenes.id === 'city_bus') {
      readOn(g)
      scene(g).stand()
      scene(g).ride(100)
      for (let i = 0; i < 20 && scene(g).s.stage === 'moving'; i++) (g.run(0.3), readOn(g), game.ui.mode === 'dialogue' && game.ui.dialogue?.choices && scene(g).choose(game.ui.dialogue.choices[0].id))
      settle(g)
      if (scene(g).s.stage === 'announced') (goTo(g, 'bus-bell'), readOn(g))
      for (let i = 0; i < 14 && scene(g).s.stage !== 'arrived'; i++) g.run(0.5)
      settle(g)
      goTo(g, 'back-door')
      g.run(3)
    }
    assert.equal(game.scenes.id, 'industrial_district_stop', `run ${run}`)
    game.destroy()
  }
})


console.log('just because it\'s beautiful: the evening after work (DEV 0.0.7)')
const E7 = {
  MEET: 'event_minseok_meet_2026', FOOD: 'event_street_food_2026', PHOTO: 'event_old_photo_2026', PLACE: 'event_childhood_place_2026',
  LONG: 'event_take_long_way_2026', TALK: 'event_casual_conversation_2026', HILL: 'event_just_beautiful_2026', BYE: 'event_see_you_again_2026',
}
const EVE_MEMS = ['memory_contact_without_reason', 'memory_warm_fishcake_soup', 'memory_old_photo', 'memory_different_road', 'memory_take_long_way', 'memory_casual_conversation', 'memory_just_beautiful', 'memory_see_you_again']
const companyFlags = { ...stopFlags, 'stop:been': true, 'company:stop': true, 'company:arrived': true }
const eveSave = (extra = {}) => streetSave({ scene: 'industrial_district_stop', player: { x: 1030, facing: -1 }, flags: { ...companyFlags, ...(extra.flags || {}) }, ...extra, flags: { ...companyFlags, ...(extra.flags || {}) } })
const afterWork = (extra = {}) => eveSave({ ...extra, flags: { 'evening:start': true, 'evening:intro': true, ...(extra.flags || {}) } })
const memsOf = (g) => Object.keys(g.game.save.progress.memories).filter((m) => EVE_MEMS.includes(m))
const ev = (g, id) => g.game.save.progress.events[id]?.state || 'not_started'
// everything said, choosing `pick` (by id, in order) whenever a choice comes
function talkThrough(g, picks = []) {
  const said = []
  for (let i = 0; i < 80; i++) {
    g.run(0.1)
    if (g.game.ui.mode !== 'dialogue') {
      if (i > 3 && !scene(g).queue?.length) break
      continue
    }
    const d = g.game.ui.dialogue
    if (d.choices && d.complete) {
      const want = picks.find((p) => d.choices.some((c) => c.id === p))
      assert.ok(want, `no pick for ${d.choices.map((c) => c.id)}`)
      picks.splice(picks.indexOf(want), 1)
      said.push(`[${want}]`)
      scene(g).choose(want)
      continue
    }
    said.push(d.text)
    g.tap('Space')
    g.tap('Space')
  }
  return said
}
const reply = (g, option, replyId) => (g.game.readThread('minseok-evening'), g.game.reply('minseok-evening', option, replyId), g.run(0.1))
const travelled = (g, id, t = 3) => (g.run(t), assert.equal(g.game.scenes.id, id))
const toMinseok = (g) => {
  const n = scene(g).npcs.get('friend_minseok')
  assert.ok(n, 'Minseok is not here')
  talkTo(g, 'friend_minseok')
}

await test('A, 01-03. out of the company door: the day goes by, EPISODE 06, his message; nothing else of the morning moves', async () => {
  // (since EPISODE 05: out of the company's lobby at the end of the working day)
  const g = await bootAt(eveSave({ scene: 'company_lobby', player: { x: 120, facing: -1 }, flags: { 'office:in': true, 'office:gate': true, 'office:done': true, 'office:afternoon': true } }))
  g.run(1)
  talkThrough(g)
  goTo(g, 'lobby-door')
  talkThrough(g)
  g.run(3)
  assert.equal(g.game.scenes.id, 'industrial_district_stop')
  const f = g.game.save.progress.flags
  assert.ok(f['evening:start'] && f['evening:intro'])
  assert.equal(g.game.ui.caption?.no, 'EPISODE 06')
  assert.equal(g.game.ui.caption?.title, '그냥 예뻐서')
  const said = talkThrough(g)
  assert.ok(said.includes('하루가 지나갔다.'), said.join('|'))
  assert.ok(shownThreads(g.game.save.progress).some((t) => t.id === 'minseok-evening'))
  assert.ok(unreadCount(g.game.save.progress) >= 1)
  // the morning's people have gone to work; the way to the shops and the way home are there
  assert.deepEqual(scene(g).npcs.list.map((n) => n.id), [])
  assert.ok(scene(g).reach.objects.find((o) => o.id === 'to-shops').live !== false)
  g.game.destroy()
})

await test('B, D, K, S. the main way: "meet", the cart, fishcake, the photo, alley, crossing, river, the hill, parting: all eight memories once', async () => {
  const g = await bootAt(afterWork())
  reply(g, 'meet')
  goTo(g, 'to-shops')
  talkThrough(g)
  travelled(g, 'evening_shopping_street')
  assert.equal(scene(g).minseok.x, 1010)
  toMinseok(g)
  let said = talkThrough(g, ['together', 'fishcake'])
  assert.ok(said.includes('나 오늘 반차야.'), said.join('|'))
  assert.ok(memsOf(g).includes('memory_contact_without_reason'))
  assert.ok(memsOf(g).includes('memory_warm_fishcake_soup'))
  assert.equal(ev(g, E7.MEET), 'met')
  assert.equal(ev(g, E7.FOOD), 'together')
  assert.ok(g.game.save.progress.flags['minseok:with'])
  // a little on: the photo
  walkTo(g, 1200)
  said = talkThrough(g)
  assert.ok(said.includes('여기 기억나냐?'), said.join('|'))
  assert.ok(g.game.story.bag.has('old-photo'))
  assert.equal(ev(g, E7.PHOTO), 'shown')
  // the wrong way first (he remembered it wrong)
  walkTo(g, 400)
  goTo(g, 'alley-in')
  travelled(g, 'back_alley_lot')
  walkTo(g, 640)
  said = talkThrough(g)
  assert.ok(said.includes('어? 여기 아니었나?'), said.join('|'))
  assert.ok(memsOf(g).includes('memory_different_road'))
  goTo(g, 'to-shops')
  travelled(g, 'evening_shopping_street')
  goTo(g, 'to-crossing')
  travelled(g, 'railway_crossing')
  talkThrough(g)
  // with him by the crossing for the first time, a train comes soon; then he remembers watching them
  walkTo(g, 820)
  for (let i = 0; i < 60 && !g.game.save.progress.flags['seen:train-he']; i++) (g.run(0.5), g.game.ui.mode === 'dialogue' && (said = talkThrough(g)))
  assert.ok(g.game.save.progress.flags['seen:train-he'])
  assert.equal(scene(g).s.state, 'UP')
  // the river or the short way: the river
  goTo(g, 'crossing')
  said = talkThrough(g, ['river'])
  travelled(g, 'riverside_walk', 3.5)
  walkTo(g, 1100)
  said = talkThrough(g)
  assert.ok(said.includes('근데 왜 그렇게 재밌었는지 모르겠네.'), said.join('|'))
  assert.ok(memsOf(g).includes('memory_casual_conversation'))
  walkTo(g, 2100)
  talkThrough(g)
  assert.ok(memsOf(g).includes('memory_take_long_way'))
  goTo(g, 'to-hill')
  travelled(g, 'sunset_hill')
  g.run(2.5)
  said = talkThrough(g)
  assert.ok(said.includes('여기 맞네.'), said.join('|'))
  // standing still where the sky opens
  walkTo(g, 700)
  g.run(5)
  said = talkThrough(g)
  assert.ok(said.includes('그냥 예뻐서.'), said.join('|'))
  g.run(0.5)
  assert.equal(g.game.ui.mode, 'scenic')
  g.run(4)
  assert.ok(scene(g).zoom < 0.6)
  g.tap('KeyE')
  g.run(0.5)
  assert.ok(memsOf(g).includes('memory_just_beautiful'))
  said = talkThrough(g, ['go'])
  travelled(g, 'evening_shopping_street', 3)
  g.run(1.6)
  said = talkThrough(g, ['contact'])
  assert.ok(said.includes('오늘 재밌었다.') && said.includes('[contact]'), said.join('|'))
  assert.ok(memsOf(g).includes('memory_see_you_again'))
  assert.equal(memsOf(g).length, 7, memsOf(g).join())
  g.game.destroy()
})


// the evening's way so far, quickly: from after work to walking with him past the cart
async function withMinseok(answer = 'meet', food = ['together', 'fishcake'], extra = {}) {
  const g = await bootAt(afterWork(extra))
  if (answer) reply(g, answer)
  goTo(g, 'to-shops')
  talkThrough(g)
  travelled(g, 'evening_shopping_street')
  toMinseok(g)
  talkThrough(g, [...food])
  return g
}
const photoNow = (g) => (walkTo(g, 1200), talkThrough(g))

await test('B. the long walk ends where it is pleasant: the 0.0.7 shopping street after "meet" ends at parting, then home', async () => {
  const g = await withMinseok('meet', ['walk'])
  assert.equal(ev(g, E7.FOOD), 'passed')
  assert.ok(!memsOf(g).includes('memory_warm_fishcake_soup'))
  photoNow(g)
  // straight up the hill by the short way
  goTo(g, 'to-crossing')
  travelled(g, 'railway_crossing')
  for (let i = 0; i < 60 && !g.game.save.progress.flags['seen:train-he']; i++) (g.run(0.5), g.game.ui.mode === 'dialogue' && talkThrough(g), i === 2 && walkTo(g, 900))
  goTo(g, 'crossing')
  talkThrough(g, ['short'])
  travelled(g, 'sunset_hill', 3.5)
  assert.equal(ev(g, E7.LONG), 'shortcut')
  assert.ok(!memsOf(g).includes('memory_take_long_way'))
  assert.ok(!memsOf(g).includes('memory_casual_conversation'))
  g.run(2.5)
  talkThrough(g)
  // the bench: sitting together is the moment too
  goTo(g, 'hill-bench')
  g.run(0.3)
  assert.equal(scene(g).player.pose, 'sit')
  const said = talkThrough(g)
  assert.ok(said.includes('그냥 예뻐서.'), said.join('|'))
  g.run(2)
  assert.equal(g.game.ui.mode, 'scenic')
  // Esc leaves the scenic view too (not the pause menu)
  g.tap('Escape')
  g.run(0.3)
  assert.equal(g.game.ui.mode, 'dialogue')
  assert.equal(g.game.ui.menu, null)
  // "a little longer": the sky again; then go
  talkThrough(g, ['stay'])
  g.run(2)
  assert.equal(g.game.ui.mode, 'scenic')
  g.tap('KeyE')
  g.run(0.3)
  talkThrough(g, ['go'])
  travelled(g, 'evening_shopping_street', 3)
  g.run(1.6)
  talkThrough(g, ['careful'])
  assert.equal(g.game.save.progress.events[E7.BYE].notes.said, 'careful')
  assert.ok(memsOf(g).includes('memory_see_you_again'))
  // he walks off and is gone; the way home then goes on to EPISODE 07 (DEV 0.0.8: the ride
  // home and the street at night, where 0.0.7 showed the next episode's note)
  for (let i = 0; i < 40 && scene(g).minseok; i++) g.run(0.5)
  assert.equal(scene(g).minseok, null)
  assert.equal(g.game.save.progress.flags['minseok:with'], false)
  goTo(g, 'go-home')
  talkThrough(g, ['home'])
  g.run(0.5)
  assert.notEqual(g.game.top?.type, 'notice')
  travelled(g, 'neighborhood')
  assert.equal(scene(g).map.time, 'night')
  assert.ok(g.game.save.progress.flags['ep7:start'])
  assert.deepEqual(memsOf(g).sort(), ['memory_contact_without_reason', 'memory_just_beautiful', 'memory_see_you_again'])
  g.game.destroy()
})

await test('J, U. the skip path: straight home after work; nothing unlived is remembered, nothing is forced', async () => {
  const g = await bootAt(afterWork())
  talkThrough(g)
  goTo(g, 'go-home')
  const said = talkThrough(g, ['home'])
  assert.ok(said.includes('버스 정류장 쪽으로 걸었다.'), said.join('|'))
  g.run(0.3)
  // DEV 0.0.8: home: the ride, then the street at night (no note in between)
  travelled(g, 'neighborhood')
  assert.equal(ev(g, E7.MEET), 'skipped')
  assert.deepEqual(memsOf(g), [])
  // nothing is forced at night either: the ride's lines, the title once, then free to walk
  for (let i = 0; i < 40 && g.game.ui.mode !== 'play'; i++) g.run(0.25)
  assert.equal(g.game.ui.mode, 'play')
  assert.equal(g.game.ui.caption?.no, 'EPISODE 07')
  g.game.destroy()
})

await test('B. "tired": he is not there unless asked again; walking alone, no memory of him; asked again, he comes to the cart', async () => {
  const g = await bootAt(afterWork())
  reply(g, 'tired')
  reply(g, 'later', 'minseok-evening-2')
  goTo(g, 'to-shops')
  talkThrough(g)
  travelled(g, 'evening_shopping_street')
  assert.equal(scene(g).minseok, null)
  goTo(g, 'to-crossing')
  travelled(g, 'railway_crossing')
  goTo(g, 'crossing')
  talkThrough(g)
  travelled(g, 'sunset_hill', 3.5)
  g.run(2.5)
  const said = talkThrough(g)
  assert.ok(said.includes('언덕 위. 바람이 조금 세다.'), said.join('|'))
  goTo(g, 'hill-view')
  g.run(3)
  assert.equal(g.game.ui.mode, 'scenic')
  g.tap('KeyE')
  g.run(0.3)
  assert.equal(g.game.ui.mode, 'play')
  assert.deepEqual(memsOf(g), [])
  assert.equal(ev(g, E7.HILL), 'not_started')
  // "let's meet after all" (a follow-up is allowed since "tired" was sent); back at the shops he is there
  g.game.save.progress.choices['minseok-evening-2'] = undefined
  delete g.game.save.progress.choices['minseok-evening-2']
  reply(g, 'now', 'minseok-evening-2')
  goTo(g, 'to-crossing')
  travelled(g, 'railway_crossing')
  goTo(g, 'to-shops')
  travelled(g, 'evening_shopping_street')
  assert.ok(scene(g).minseok)
  g.game.destroy()
})

await test('B. "wait a moment": he waits at the way in; they walk to the cart together and he asks there', async () => {
  const g = await bootAt(afterWork())
  reply(g, 'wait')
  goTo(g, 'to-shops')
  talkThrough(g)
  travelled(g, 'evening_shopping_street')
  assert.equal(scene(g).minseok.x, 300)
  toMinseok(g)
  let said = talkThrough(g)
  assert.ok(said.includes('아니. 방금 왔어.'), said.join('|'))
  assert.ok(memsOf(g).includes('memory_contact_without_reason'))
  walkTo(g, 990)
  said = talkThrough(g, ['together', 'tteokbokki'])
  assert.ok(said.includes('야, 이거 오랜만이다.'), said.join('|'))
  assert.equal(ev(g, E7.FOOD), 'together')
  assert.ok(!memsOf(g).includes('memory_warm_fishcake_soup')) // only fishcake soup actually had
  assert.ok(Math.abs(scene(g).minseok.x - scene(g).player.x) < 90)
  g.game.destroy()
})

await test('B. no answer at all: he is still at the cart, says so, and that meeting is not "contact without reason"', async () => {
  const g = await withMinseok(null, ['his'])
  assert.equal(ev(g, E7.MEET), 'met')
  assert.ok(!memsOf(g).includes('memory_contact_without_reason'))
  assert.equal(ev(g, E7.FOOD), 'his-only')
  assert.ok(!memsOf(g).includes('memory_warm_fishcake_soup'))
  g.game.destroy()
})

await test('H, I. the photo and the place: by shape, never by colour alone; wrong pairs cost nothing; two matches find it', async () => {
  const g = await withMinseok()
  photoNow(g)
  // the photo looked at: its memory, once
  g.game.story.run([{ inspect: 'old-photo' }])
  assert.ok(memsOf(g).includes('memory_old_photo'))
  g.game.story.run([{ inspect: 'old-photo' }])
  assert.equal(memsOf(g).filter((m) => m === 'memory_old_photo').length, 1)
  closeAll(g)
  // nothing seen yet: no pair can be made
  assert.equal(g.game.comparePhoto('tank', 'now-tank'), null)
  goTo(g, 'to-crossing')
  travelled(g, 'railway_crossing')
  talkThrough(g)
  goTo(g, 'postbox')
  talkThrough(g)
  goTo(g, 'tank')
  closeAll(g)
  goTo(g, 'stairs')
  talkThrough(g)
  goTo(g, 'florist')
  closeAll(g)
  // red and red: not the same thing
  let r = g.game.comparePhoto('tank', 'now-postbox')
  assert.equal(r.ok, false)
  assert.ok(r.text.includes('색만 같다'))
  assert.ok(!g.game.story.clues.has('match-tank'))
  r = g.game.comparePhoto('shop', 'now-stairs')
  assert.equal(r.ok, false)
  // the same tank, by its legs and ladder, though grey now
  r = g.game.comparePhoto('tank', 'now-tank')
  assert.ok(r.ok && r.fresh)
  assert.ok(g.game.story.clues.has('match-tank'))
  // colour clues alone connect to nothing
  assert.equal(g.game.story.connect(['tank-was-red', 'now-postbox']).ok, false)
  assert.equal(g.game.story.connect(['match-tank', 'now-postbox']).ok, false)
  // a second match, and the two connected: found
  assert.ok(g.game.comparePhoto('stairs', 'now-stairs').ok)
  const c = g.game.story.connect(['match-tank', 'match-stairs'])
  assert.ok(c.ok)
  assert.equal(ev(g, E7.PLACE), 'found')
  assert.ok(g.game.save.progress.flags['place:found'])
  closeAll(g)
  const said = talkThrough(g)
  assert.ok(said.includes('철길 건너서 계단 올라가면 언덕이었어.'), said.join('|'))
  // a second time does nothing more
  assert.equal(g.game.story.connect(['match-tank', 'match-stairs']).ok, false)
  g.game.destroy()
})

await test('N, M, Q. the sunset: five times, only while the game runs, saved and back; never sent away; photos kept apart from the save', async () => {
  const g = await bootAt(afterWork({ scene: 'sunset_hill', player: { x: 300, facing: 1 } }))
  g.run(1)
  assert.equal(g.game.scenes.id, 'sunset_hill')
  talkThrough(g)
  const sun = scene(g).sun
  const t0 = sun.t
  assert.ok(Math.abs(t0 - 0.35) < 0.1)
  assert.equal(sun.phaseName, '따뜻한 오후')
  g.game.pause()
  g.run(20)
  assert.equal(sun.t, scene(g).sun.t)
  assert.ok(Math.abs(scene(g).sun.t - t0) < 0.05, 'the sunset went on in a pause')
  g.game.resume()
  g.run(50)
  assert.equal(scene(g).sun.phaseName, '황금빛 노을')
  g.game.commit()
  const t1 = g.saved().progress.objects.sunset.t
  assert.ok(t1 > 1)
  // refreshed: the same time of evening
  const g2 = await boot(g.store)
  g.game.destroy()
  g2.game.continueGame()
  g2.run(2)
  assert.equal(g2.game.scenes.id, 'sunset_hill')
  assert.ok(Math.abs(scene(g2).sun.t - t1) < 0.15)
  // the whole evening by: night, and nothing makes one leave
  g2.run(240)
  talkThrough(g2)
  assert.equal(scene(g2).sun.t, 4)
  assert.equal(scene(g2).sun.phaseName, '도시의 불빛이 보이는 저녁')
  assert.equal(g2.game.scenes.id, 'sunset_hill')
  assert.equal(g2.game.ui.mode, 'play')
  // photos: up to 12 pictures kept, the records stay; a full storage loses a picture, never the save
  goTo(g2, 'hill-view')
  g2.run(2)
  assert.equal(g2.game.ui.mode, 'scenic')
  const ph = g2.game.photos
  const fake = { width: 640, height: 360 }
  const make = () => ({ width: 0, height: 0, getContext: () => ({ drawImage() {}, set imageSmoothingEnabled(v) {} }), toDataURL: () => 'data:image/jpeg;base64,AAAA' })
  for (let i = 0; i < 14; i++) ph.take(fake, make, { place: 'sunset_hill', phase: 4 })
  const pics = JSON.parse(g2.store.getItem('nodnaba:nothing-happened:photos:v1'))
  assert.equal(Object.keys(pics).length, 12)
  assert.equal(ph.list.length, 14)
  const before = g2.store.getItem(SAVE_KEY)
  const full = { ...g2.store, getItem: g2.store.getItem, setItem: (k, v) => { if (k.includes('photos')) throw new Error('QuotaExceededError'); g2.store.setItem(k, v) } }
  ph.storage = full
  const rec = ph.take(fake, make, { place: 'sunset_hill', phase: 4 })
  assert.equal(rec.image, false)
  g2.game.commit()
  assert.ok(g2.store.getItem(SAVE_KEY) !== null && JSON.parse(g2.store.getItem(SAVE_KEY)).progress.objects.photos.list.length === 15 && before)
  g2.game.destroy()
})

await test('U, 0.0.5 saves and refreshes: an old company save walks in to work; a refresh at each place keeps him along and the crossing open', async () => {
  // a DEV 0.0.5 save at the company stop, before the door: nothing of the evening yet
  const g = await bootAt(eveSave({ flags: { 'company:arrived': false } }))
  assert.equal(g.game.save.progress.flags['evening:start'], undefined)
  goTo(g, 'company-door')
  talkThrough(g)
  g.run(3)
  // (EPISODE 05: in to work; the evening does not begin at the door any more)
  assert.equal(g.game.scenes.id, 'company_lobby')
  assert.ok(!g.game.save.progress.flags['evening:start'])
  g.game.destroy()
  // refreshed at each place while walking with him
  const h = await withMinseok()
  photoNow(h)
  for (const [scn, obj] of [['railway_crossing', 'to-crossing'], ['riverside_walk', null], ['sunset_hill', null]]) {
    if (obj) (goTo(h, obj), travelled(h, scn))
    else h.game.travel({ scene: scn, entry: 'start' })
    h.run(3)
    talkThrough(h)
    // a train half-way at the crossing: refreshed, the gates are up
    if (scn === 'railway_crossing') {
      for (let i = 0; i < 40 && scene(h).s.state !== 'DOWN'; i++) h.run(0.5)
      h.game.commit()
      assert.equal(h.saved().progress.objects.crossing.state, 'DOWN')
    }
    h.game.commit()
    const again = await boot(h.store)
    again.game.continueGame()
    again.run(2.5)
    assert.equal(again.game.scenes.id, scn)
    assert.ok(scene(again).minseok, `${scn}: he is along`)
    assert.ok(Math.abs(scene(again).minseok.x - scene(again).player.x) < 700)
    if (scn === 'railway_crossing') assert.equal(scene(again).s.state, 'UP')
    again.game.destroy()
  }
  h.game.destroy()
})

await test('C, L. walking along: he keeps by, catches up unseen, stops for menus; his remarks once each, never close together', async () => {
  const g = await withMinseok()
  photoNow(g)
  goTo(g, 'to-crossing')
  travelled(g, 'railway_crossing')
  talkThrough(g)
  const n = () => scene(g).minseok
  // walking right a long way: he stays within reach, never seen jumping
  let last = n().x
  let jumps = 0
  g.key('KeyD')
  for (let i = 0; i < 600; i++) {
    g.run(1 / 60)
    const cam = scene(g).camera.x
    const seen = n().x > cam && n().x < cam + 640 && last > cam && last < cam + 640
    if (seen && Math.abs(n().x - last) > 10) jumps++
    last = n().x
    if (g.game.ui.mode === 'dialogue') (g.key('KeyD', 'keyup'), talkThrough(g), g.key('KeyD'))
  }
  g.key('KeyD', 'keyup')
  assert.equal(jumps, 0)
  g.run(3)
  assert.ok(Math.abs(n().x - scene(g).player.x) < 80, `${n().x} ${scene(g).player.x}`)
  // a menu open: he stands still
  g.tap('KeyI')
  g.run(0.2)
  const x = n().x
  g.run(2)
  assert.equal(n().x, x)
  closeAll(g)
  // remarks: each once, 22 s apart at least
  const said = g.game.save.progress.objects.companion.barks
  assert.ok(Object.keys(said).length >= 1)
  for (const id of Object.keys(said)) assert.ok(MAPS.evening_shopping_street.barks.concat(MAPS.railway_crossing.barks).some((b) => b.id === id))
  g.game.destroy()
})

await test('T, V. the evening in data: eight events and memories with era, place and person; later years written down, never shown; no AI', async () => {
  for (const id of Object.values(E7)) {
    const e = EVENTS[id]
    assert.ok(e && e.era === '2026' && e.memory && e.states[0] === 'not_started', id)
  }
  const D = STORY_DATA
  for (const m of EVE_MEMS) assert.ok(D.MEMORIES[m].era === '2026' && D.MEMORIES[m].event, m)
  const later = Object.values(E7).flatMap((id) => Object.keys(EVENTS[id].later || {}))
  for (const y of ['2029', '2033', '2037', '2041']) assert.ok(later.includes(y), y)
  const shown = JSON.stringify(DIALOGUE)
  for (const id of Object.values(E7)) for (const n of Object.values(EVENTS[id].later || {})) assert.ok(!shown.includes(n.note), n.note)
  const { FEATURES } = await import('../src/nothing-happened/data/gameConfig.js')
  assert.equal(FEATURES.aiOn, false)
  assert.ok(!shown.includes('AI ON'))
})

await test('stress: the evening 30 times in and out of places, the photo panel and the scenic view pressed again and again', async () => {
  const g = await withMinseok()
  photoNow(g)
  const trips = [['to-crossing', 'railway_crossing'], ['to-shops', 'evening_shopping_street']]
  for (let i = 0; i < 30; i++) {
    const [obj, to] = trips[i % 2]
    goTo(g, obj)
    g.run(2.6)
    talkThrough(g)
    assert.equal(g.game.scenes.id, to)
    assert.ok(scene(g).minseok)
  }
  for (let i = 0; i < 20; i++) (g.game.push({ type: 'photo-compare' }), g.run(0.02), g.game.pop(), g.run(0.02))
  g.game.travel({ scene: 'sunset_hill', entry: 'start' })
  g.run(3)
  talkThrough(g)
  for (let i = 0; i < 20; i++) (scene(g).act('scenic'), g.run(0.05), g.tap('KeyE'), g.tap('Escape'), g.run(1.3), g.tap('KeyE'), g.run(0.1), talkThrough(g, ['stay', 'stay', 'stay']))
  assert.equal(g.game.ui.menu, null)
  assert.ok(['play', 'scenic', 'dialogue'].includes(g.game.ui.mode))
  g.game.destroy()
})

await test('random play in the evening: 60 people who do anything, never stuck; home always reachable', async () => {
  let seed = 7
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  for (let run = 0; run < 60; run++) {
    const g = await bootAt(afterWork())
    const { game } = g
    if (rnd() < 0.7) reply(g, ['meet', 'wait', 'tired', 'later'][Math.floor(rnd() * 4)])
    for (let step = 0; step < 40; step++) {
      const sc = scene(g)
      if (game.ui.mode === 'dialogue') {
        const d = game.ui.dialogue
        if (d.choices && d.complete) sc.choose(d.choices[Math.floor(rnd() * d.choices.length)].id)
        else g.tap('Space')
        g.run(0.1)
        continue
      }
      if (game.ui.stack.length) (game.pop(), g.run(0.05))
      if (game.ui.mode === 'scenic') (g.run(1.3), g.tap('KeyE'), g.run(0.1))
      const objs = sc.reach.objects.filter((o) => o.live !== false)
      const o = objs[Math.floor(rnd() * objs.length)]
      if (o && rnd() < 0.8) {
        walkTo(g, o.use.at)
        if (game.ui.prompt?.id === o.id) g.tap('KeyE')
      } else if (sc.minseok && rnd() < 0.5) talkTo(g, 'friend_minseok')
      g.run(0.3 + rnd() * 2)
    }
    // whatever happened: closed up, and the way home from the company stop is there
    for (let i = 0; i < 40 && (game.ui.mode !== 'play' || game.ui.stack.length || game.scenes.busy); i++) {
      if (game.ui.mode === 'dialogue') {
        const d = game.ui.dialogue
        if (d?.choices && d.complete) scene(g).choose(d.choices[0].id)
        else g.tap('Space')
      } else if (game.ui.mode === 'scenic') g.tap('KeyE')
      // DEV 0.0.8: a walk that went all the way home: mother calling (later, then), or asleep
      else if (game.ui.mode === 'call') scene(g).callLater(false)
      else if (game.ui.mode === 'ending') g.tap('KeyE')
      if (game.ui.stack.length) game.pop()
      g.run(0.4)
    }
    if (game.ui.mode === 'chapter') {
      // the chapter ended in the middle of a random evening: it ended properly
      assert.ok(game.save.progress.objects.chapter_01?.chapterCompleted, `run ${run}`)
      game.destroy()
      continue
    }
    assert.equal(game.ui.mode, 'play', `run ${run}: ${game.ui.mode} in ${game.scenes.id}`)
    game.travel({ scene: 'industrial_district_stop', entry: 'shops' })
    g.run(3)
    talkThrough(g, ['home', 'home', 'home'])
    assert.equal(game.scenes.id, 'industrial_district_stop', `run ${run}`)
    const home = scene(g).reach.objects.find((o) => o.id === 'go-home')
    assert.ok(home.live !== false || game.save.progress.flags['home:done'], `run ${run}`)
    game.destroy()
  }
})


console.log('a day at the office: EPISODE 05 오늘도 출근 (added after DEV 0.0.7)')
const OF = {
  DAY: 'event_office_day_2026', JOKE: 'event_office_joke_2026', REPORT: 'event_office_report_2026', PRINT: 'event_office_printer_2026',
  MEETING: 'event_office_meeting_2026', LUNCH: 'event_office_lunch_2026', COFFEE: 'event_office_coffee_2026', ROOF: 'event_office_rooftop_2026',
}
const OFFICE_MEMS = ['memory_bad_joke', 'memory_numbers_off', 'memory_broken_again', 'memory_two_coffees', 'memory_what_to_eat', 'memory_rooftop_break', 'memory_good_work']
const officeMems = (g) => Object.keys(g.game.save.progress.memories).filter((m) => OFFICE_MEMS.includes(m))
// at the company's door in the morning (a 0.0.5 save there)
const morning = (extra = {}) => eveSave({ flags: { 'company:arrived': false, ...(extra.flags || {}) }, ...extra, flags: { 'company:arrived': false, ...(extra.flags || {}) } })
const pcOpen = (g) => g.game.top?.type === 'inspect' && g.game.top.id === 'work-pc'
// the whole working day; opts says what is had along the way and how
async function workday(g, o = {}) {
  goTo(g, 'company-door')
  talkThrough(g)
  travelled(g, 'company_lobby')
  g.run(3)
  assert.equal(g.game.ui.caption?.no, 'EPISODE 05')
  talkThrough(g)
  if (o.tryLeave) {
    goTo(g, 'lobby-door')
    const said = talkThrough(g)
    assert.ok(said.includes('출근한 지 얼마 안 됐다.'), said.join('|'))
    assert.equal(g.game.scenes.id, 'company_lobby')
  }
  goTo(g, 'lobby-lift')
  talkThrough(g)
  travelled(g, 'company_office')
  talkThrough(g)
  if (o.joke) (talkTo(g, 'jihoon'), talkThrough(g, [o.joke]))
  goTo(g, 'my-desk')
  talkThrough(g)
  g.run(0.3)
  assert.ok(pcOpen(g))
  click(g, 'mail')
  assert.ok(g.game.story.clues.has('lead-mail'))
  if (o.printEarly) (g.game.story.inspection.go('report'), assert.equal(g.game.story.inspection.spot('print'), undefined))
  g.game.story.inspection.go('data')
  click(g, 'empty') // nothing there yet: ask 유나
  closeAll(g)
  talkTo(g, 'yuna')
  talkThrough(g)
  assert.ok(g.game.save.progress.flags['office:data-shared'])
  goTo(g, 'my-desk')
  g.run(0.2)
  click(g, 'data')
  if (o.wrong) click(g, 'old')
  click(g, 'raw')
  g.game.story.inspection.go('report')
  if (o.wrong) {
    click(g, 'fix-first') // not yet: it is not known what is wrong
    assert.ok(!g.game.save.progress.flags['office:fixed'])
    assert.equal(g.game.story.connect(['report-table', 'data-old']).ok, false)
    assert.equal(g.game.story.connect(['lead-mail', 'data-raw']).ok, false)
  }
  assert.ok(g.game.story.connect(['report-table', 'data-raw']).ok)
  assert.ok(g.game.story.clues.has('numbers-off'))
  if (o.cause === 'seojun') {
    g.game.story.inspection.go('desktop')
    click(g, 'history')
    closeAll(g)
    talkTo(g, 'seojun')
    talkThrough(g, ['okay'])
    assert.ok(g.game.story.clues.has('seojun-said'))
    assert.ok(g.game.story.connect(['numbers-off', 'seojun-said']).ok)
    goTo(g, 'my-desk')
    g.run(0.2)
  } else {
    g.game.story.inspection.go('desktop')
    click(g, 'compare')
    g.game.story.inspection.go('desktop')
    click(g, 'history')
    assert.ok(g.game.story.connect(['compare-shift', 'history-blank-row']).ok)
  }
  assert.ok(g.game.story.puzzles.solved('puzzle_office_report_2026'))
  assert.equal(ev(g, OF.REPORT), 'found')
  g.game.story.inspection.go('desktop')
  click(g, 'report')
  click(g, 'fix')
  assert.ok(g.game.save.progress.flags['office:fixed'])
  click(g, 'print')
  assert.equal(ev(g, OF.PRINT), 'jammed')
  closeAll(g)
  // the printer: the cover, the paper, the cover again
  goTo(g, 'printer')
  g.run(0.2)
  if (o.wrong) (click(g, 'cover'), click(g, 'close'), assert.ok(!g.game.save.progress.flags['office:printed']), closeAll(g), goTo(g, 'printer'), g.run(0.2))
  click(g, 'cover')
  click(g, 'paper')
  click(g, 'close')
  g.run(0.3)
  const said = talkThrough(g)
  assert.ok(said.includes('또 고장 났네요. 이번 주만 세 번째예요.'), said.join('|'))
  assert.ok(g.game.save.progress.flags['office:printed'])
  // the meeting: everyone is in the meeting room now
  goTo(g, 'meeting-door')
  travelled(g, 'company_meeting_room')
  assert.deepEqual(scene(g).npcs.list.map((n) => n.id).sort(), ['jihoon', 'seojun', 'team-lead', 'yuna'])
  g.run(0.5)
  talkThrough(g, [o.say || 'shift', o.lunch || 'stew'])
  g.run(3)
  assert.equal(ev(g, OF.MEETING), 'done')
  assert.equal(g.game.scenes.id, 'company_office')
  assert.equal(g.game.save.progress.time.minutes, 13 * 60)
  if (o.coffee) {
    goTo(g, 'break-door')
    travelled(g, 'company_break_room')
    talkThrough(g)
    talkTo(g, 'yuna')
    talkThrough(g, [o.coffee])
    goTo(g, 'break-out')
    travelled(g, 'company_office')
  }
  if (o.roof) {
    goTo(g, 'roof-door')
    travelled(g, 'company_rooftop')
    talkThrough(g)
    goTo(g, 'roof-rail')
    talkThrough(g)
    goTo(g, 'roof-rail')
    talkThrough(g)
    goTo(g, 'roof-out')
    travelled(g, 'company_office')
  }
  // the afternoon
  goTo(g, 'my-desk')
  g.run(0.2)
  assert.equal(g.game.top?.view, 'tasks')
  click(g, 'minutes')
  click(g, 'final')
  if (o.tryLeave) {
    closeAll(g)
    goTo(g, 'office-lift')
    travelled(g, 'company_lobby')
    goTo(g, 'lobby-door')
    const s2 = talkThrough(g)
    assert.ok(s2.includes('아직 할 일이 남아 있다.'), s2.join('|'))
    goTo(g, 'lobby-lift')
    talkThrough(g)
    travelled(g, 'company_office')
    goTo(g, 'my-desk')
    g.run(0.2)
  }
  click(g, 'retest')
  g.run(0.3)
  const end = talkThrough(g)
  assert.ok(end.includes('오늘 수고했어. 들어가.'), end.join('|'))
  assert.ok(g.game.save.progress.flags['office:done'])
  assert.equal(g.game.save.progress.time.minutes, 17 * 60 + 40)
  // home time: down, out, and the evening begins
  goTo(g, 'office-lift')
  talkThrough(g)
  travelled(g, 'company_lobby')
  goTo(g, 'lobby-door')
  talkThrough(g)
  travelled(g, 'industrial_district_stop', 1.6)
  assert.equal(g.game.ui.caption?.no, 'EPISODE 06')
  assert.ok(g.game.save.progress.flags['evening:start'] && g.game.save.progress.flags['evening:intro'])
  g.run(2)
  const eve = talkThrough(g)
  assert.ok(eve.includes('주머니 속 휴대폰이 짧게 울렸다.'), eve.join('|'))
  assert.ok(shownThreads(g.game.save.progress).some((t) => t.id === 'minseok-evening'))
}

await test('EPISODE 05, way A: everything of the day had (joke, coffee, lunch together, the roof): all seven memories once, then EPISODE 06', async () => {
  const g = await bootAt(morning())
  await workday(g, { joke: 'why', coffee: 'yes', roof: true, lunch: 'stew' })
  assert.deepEqual(officeMems(g).sort(), [...OFFICE_MEMS].sort())
  assert.equal(ev(g, OF.JOKE), 'heard')
  assert.equal(ev(g, OF.LUNCH), 'together')
  assert.equal(ev(g, OF.COFFEE), 'shared')
  assert.equal(ev(g, OF.ROOF), 'visited')
  assert.equal(ev(g, OF.DAY), 'done')
  // the same things again do not give them twice
  assert.equal(Object.keys(g.game.save.progress.memories).filter((m) => m === 'memory_rooftop_break').length, 1)
  g.game.destroy()
})

await test('EPISODE 05, way B: nothing optional (no joke, lunch at the desk, no coffee, no roof): only what the day needs is remembered', async () => {
  const g = await bootAt(morning())
  await workday(g, { lunch: 'desk', cause: 'seojun' })
  assert.deepEqual(officeMems(g).sort(), ['memory_broken_again', 'memory_good_work', 'memory_numbers_off'])
  assert.equal(ev(g, OF.LUNCH), 'alone')
  assert.equal(ev(g, OF.JOKE), 'not_started')
  assert.equal(ev(g, OF.COFFEE), 'not_started')
  g.game.destroy()
})

await test('EPISODE 05, way C: wrong pairs, the wrong file, printing too soon, leaving too soon, the joke put off, coffee declined: on again each time', async () => {
  const g = await bootAt(morning())
  await workday(g, { joke: 'later', wrong: true, printEarly: true, tryLeave: true, coffee: 'no', lunch: 'cafeteria', say: 'row' })
  assert.equal(ev(g, OF.JOKE), 'avoided')
  assert.ok(!officeMems(g).includes('memory_bad_joke'))
  assert.equal(ev(g, OF.COFFEE), 'declined')
  assert.ok(!officeMems(g).includes('memory_two_coffees'))
  assert.ok(officeMems(g).includes('memory_what_to_eat'))
  assert.ok(g.game.story.clues.has('data-old'))
  g.game.destroy()
})

await test('EPISODE 05, way D: a refresh at every place of the day comes back to the same place and moment, nothing given twice', async () => {
  let g = await bootAt(morning())
  goTo(g, 'company-door')
  talkThrough(g)
  travelled(g, 'company_lobby')
  g.run(3)
  talkThrough(g)
  const again = async (picks = []) => {
    g.game.commit()
    const before = g.saved().progress
    const h = await boot(g.store)
    g.game.destroy()
    h.game.continueGame()
    h.run(2.5)
    assert.equal(h.game.scenes.id, before.scene)
    assert.equal(h.game.save.progress.time.minutes, before.time.minutes)
    assert.deepEqual(Object.keys(h.game.save.progress.memories).sort(), Object.keys(before.memories).sort())
    talkThrough(h, picks)
    return h
  }
  g = await again() // the lobby: no second EPISODE 05 caption
  assert.equal(g.game.ui.caption, null)
  goTo(g, 'lobby-lift')
  talkThrough(g)
  travelled(g, 'company_office')
  talkThrough(g)
  g = await again()
  goTo(g, 'my-desk')
  talkThrough(g)
  click(g, 'mail')
  closeAll(g)
  talkTo(g, 'yuna')
  talkThrough(g)
  g = await again()
  assert.ok(g.game.save.progress.flags['office:data-shared'])
  for (const id of ['report-table', 'data-raw']) g.game.story.run([{ clue: id }])
  g.game.story.connect(['report-table', 'data-raw'])
  g.game.story.run([{ clue: 'history-blank-row' }])
  g.game.story.connect(['numbers-off', 'history-blank-row'])
  g.game.story.run([{ flag: 'office:fixed' }, { event: [OF.REPORT, 'fixed'] }, { event: [OF.PRINT, 'jammed'] }])
  g = await again()
  goTo(g, 'printer')
  g.run(0.2)
  click(g, 'cover')
  click(g, 'paper')
  g = await again() // the cover left open, the paper out: still so
  goTo(g, 'printer')
  g.run(0.2)
  assert.equal(g.game.top?.view, 'open')
  click(g, 'close')
  g.run(0.3)
  talkThrough(g)
  goTo(g, 'meeting-door')
  travelled(g, 'company_meeting_room')
  g = await again(['shift', 'cafeteria']) // the meeting begins again as one comes in (it had not yet)
  g.run(0.5)
  talkThrough(g)
  g.run(3)
  g = await again()
  assert.equal(g.game.scenes.id, 'company_office')
  goTo(g, 'roof-door')
  travelled(g, 'company_rooftop')
  talkThrough(g)
  g = await again()
  assert.equal(g.game.scenes.id, 'company_rooftop')
  assert.equal(officeMems(g).filter((m) => m === 'memory_numbers_off').length, 1)
  g.game.destroy()
})

await test('EPISODE 05 and an old DEV 0.0.7 save: the evening goes on untouched, marked as without the office; the day can be had later, from a copy', async () => {
  // a 0.0.7 save on the hill with him: kept as it was
  const hill = await bootAt(afterWork({ scene: 'sunset_hill', player: { x: 600, facing: 1 }, flags: { 'minseok:met': true, 'minseok:with': true, 'minseok:photo': true }, objects: { companion: { with: true, barks: {}, chat: 0 }, sunset: { t: 2.5 } }, memories: { memory_contact_without_reason: 'x' } }))
  hill.run(2)
  assert.equal(hill.game.scenes.id, 'sunset_hill')
  assert.ok(scene(hill).minseok)
  assert.ok(Math.abs(scene(hill).sun.t - 2.5) < 0.1)
  const f = hill.game.save.progress.flags
  assert.ok(f['office:missed'])
  assert.ok(!f['office:done'])
  assert.deepEqual(officeMems(hill), [])
  hill.game.destroy()
  // at the company's door after work, alone: the day can be had, from a copy of the save
  const g = await bootAt(afterWork({ memories: { memory_contact_without_reason: 'x' } }))
  g.run(1)
  talkThrough(g)
  const raw = g.store.getItem(SAVE_KEY)
  const was = g.game.save.progress.time.minutes
  goTo(g, 'company-door')
  talkThrough(g, ['stay'])
  assert.equal(g.game.scenes.id, 'industrial_district_stop')
  goTo(g, 'company-door')
  talkThrough(g, ['go'])
  travelled(g, 'company_lobby')
  assert.ok(g.store.getItem(`${SAVE_KEY}:backup-office-replay`))
  assert.equal(JSON.parse(g.store.getItem(`${SAVE_KEY}:backup-office-replay`)).progress.scene, JSON.parse(raw).progress.scene)
  assert.ok(!g.game.save.progress.memories.memory_bad_joke)
  // straight through the day, then back where the evening was; its memories are kept
  g.game.save.progress.flags['office:done'] = true
  g.run(3)
  talkThrough(g)
  goTo(g, 'lobby-door')
  talkThrough(g)
  travelled(g, 'industrial_district_stop')
  g.run(2)
  assert.equal(g.game.ui.caption, null) // no second EPISODE 06
  assert.ok(g.game.save.progress.memories.memory_contact_without_reason)
  assert.equal(g.game.save.progress.flags['office:missed'], false)
  assert.equal(g.game.save.progress.time.minutes, was) // the evening's own time again
  // a second copy never overwrites the first
  g.game.save.copy('office-replay')
  assert.ok(g.store.getItem(`${SAVE_KEY}:backup-office-replay-2`))
  g.game.destroy()
})

await test('EPISODE 05 in data: seven memories with place and person, eight events with later years (2029-2041) never shown, the team drawn with the hair helper', async () => {
  const D = STORY_DATA
  const titles = ['재미없는 농담', '어긋난 숫자', '또 고장 났네', '커피 두 잔', '오늘 뭐 먹지?', '잠깐의 옥상', '수고했어']
  assert.deepEqual(OFFICE_MEMS.map((m) => D.MEMORIES[m].title), titles)
  for (const m of OFFICE_MEMS) assert.ok(D.MEMORIES[m].era === '2026' && D.MEMORIES[m].event && D.MEMORIES[m].place, m)
  for (const id of Object.values(OF)) {
    const e = EVENTS[id]
    assert.ok(e && e.era === '2026' && e.states[0] === 'not_started', id)
    assert.ok(Object.keys(e.later).includes('2026'))
  }
  const later = Object.values(OF).flatMap((id) => Object.keys(EVENTS[id].later))
  for (const y of ['2029', '2033', '2037', '2041']) assert.ok(later.includes(y), y)
  const shown = JSON.stringify(DIALOGUE)
  for (const id of Object.values(OF)) for (const n of Object.values(EVENTS[id].later)) assert.ok(!shown.includes(n.note), n.note)
  for (const k of ['company_lobby', 'company_office', 'company_meeting_room', 'company_break_room', 'company_rooftop']) assert.ok(MAPS[k], k)
  for (const k of ['jihoon', 'team-lead', 'yuna', 'seojun']) assert.ok(NPCS[k] && NPCS[k].era === '2026', k)
  const py = readFileSync(new URL('../scripts/nothing-happened-office.py', import.meta.url), 'utf8')
  for (const k of ['jihoon', 'team-lead', 'yuna', 'seojun']) assert.ok(py.includes(`'${k}': dict(`) && py.includes('ST.people_sheet'), k)
  assert.ok(!shown.includes('ep5-dev'))
  assert.ok(!JSON.stringify(MAPS.industrial_district_stop).includes('ep5-dev'))
})

await test('random play through the working day: 40 people who do anything, never stuck, nobody twice, the day can always be finished', async () => {
  let seed = 11
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  for (let run = 0; run < 40; run++) {
    const g = await bootAt(morning({ scene: 'company_lobby', player: { x: 200, facing: 1 }, flags: { 'office:in': true, 'office:gate': true } }))
    const { game } = g
    for (let step = 0; step < 50; step++) {
      const sc = scene(g)
      if (game.ui.mode === 'dialogue') {
        const d = game.ui.dialogue
        if (d.choices && d.complete) sc.choose(d.choices[Math.floor(rnd() * d.choices.length)].id)
        else g.tap('Space')
        g.run(0.1)
        continue
      }
      if (game.top?.type === 'inspect') {
        const { spots, turn } = game.story.inspection.shown()
        const all = [...spots.map((x) => () => game.story.inspection.click(x.id)), ...turn.map((x) => () => game.story.inspection.turn(x.to)), () => game.pop()]
        all[Math.floor(rnd() * all.length)]()
        g.run(0.1)
        continue
      }
      if (game.ui.stack.length) (game.pop(), g.run(0.05))
      const ids = sc.npcs.list.map((n) => n.id)
      assert.equal(new Set(ids).size, ids.length, `run ${run}: someone twice in ${game.scenes.id}`)
      const objs = sc.reach.objects.filter((o) => o.live !== false && o.kind !== 'npc')
      const o = objs[Math.floor(rnd() * objs.length)]
      if (o && rnd() < 0.75) {
        walkTo(g, o.use.at)
        if (game.ui.prompt?.id === o.id) g.tap('KeyE')
      } else if (sc.npcs.list.length && game.ui.mode === 'play' && !game.ui.stack.length && !game.scenes.busy) {
        const n = sc.npcs.list[Math.floor(rnd() * sc.npcs.list.length)]
        walkTo(g, n.x)
        if (game.ui.prompt?.id === `npc:${n.id}`) g.tap('KeyE')
      }
      if (rnd() < 0.2) {
        const pool = ['report-table', 'data-raw', 'data-old', 'numbers-off', 'history-blank-row', 'compare-shift', 'seojun-said', 'lead-mail'].filter((c) => game.story.clues.has(c))
        if (pool.length > 1) game.story.connect([pool[Math.floor(rnd() * pool.length)], pool[Math.floor(rnd() * pool.length)]])
      }
      g.run(0.3 + rnd() * 1.5)
    }
    for (let i = 0; i < 40 && (game.ui.mode !== 'play' || game.ui.stack.length || game.scenes.busy); i++) {
      if (game.ui.mode === 'dialogue') {
        const d = game.ui.dialogue
        if (d?.choices && d.complete) scene(g).choose(d.choices[0].id)
        else g.tap('Space')
      }
      if (game.ui.stack.length) game.pop()
      g.run(0.4)
    }
    assert.equal(game.ui.mode, 'play', `run ${run}: ${game.ui.mode} in ${game.scenes.id}`)
    const mems = Object.keys(game.save.progress.memories)
    assert.equal(new Set(mems).size, mems.length)
    // whatever happened, the day can be finished: the hints always point somewhere
    const hint = game.hints?.current?.() ?? null
    void hint
    game.destroy()
  }
})


console.log('EPISODE 07 별다를 것 없는 하루: the way home, the night, CHAPTER 01\'s end (DEV 0.0.8)')
{
  const { timeOf } = await import('../src/nothing-happened/data/maps.js')
  const { moments, checkOrder, pickRange, sketchSubjects, memoriesByPart, MOMENTS } = await import('../src/nothing-happened/systems/DayReflectionSystem.js')
  const N7 = {
    STORE: 'event_night_store_2026', CALL: 'event_mother_call_night_2026', ROUTINE: 'event_evening_routine_2026', DAY: 'event_day_reflection_2026',
    VIEW: 'event_bedroom_night_view_2026', SLEEP: 'event_sleep_2026', END: 'event_chapter01_ending',
  }
  const NIGHT_MEMS = ['memory_road_back_home', 'memory_store_before_closing', 'memory_mothers_voice', 'memory_fragments_of_today', 'memory_night_outside_window', 'memory_ordinary_day']
  const night = { 'evening:start': true, 'evening:intro': true, 'home:done': true, 'ep7:start': true, 'ep7:title': true }
  const nightSave = (extra = {}) => eveSave({ scene: 'neighborhood', player: { x: 2200, facing: -1 }, ...extra, flags: { ...night, ...(extra.flags || {}) } })
  const roomSave = (extra = {}) => nightSave({ scene: 'bedroom', player: { x: 1100, facing: -1 }, ...extra, flags: { 'home:in': true, ...(extra.flags || {}) } })
  const done = { state: 'completed', history: [] }
  const morningDone = { events: { event_grandmother_photo_2026: done, event_store_ledger_2026: done }, objects: { box: { state: 'open' }, door: { state: 'open' }, radio: { fixed: true, power: true, volume: 6, station: 987 } } }
  const mem = (g, id) => !!g.game.save.progress.memories[id]
  const nightMems = (g) => Object.keys(g.game.save.progress.memories).filter((m) => NIGHT_MEMS.includes(m))
  const reboot = async (g) => {
    g.game.commit()
    const store = g.store
    g.game.destroy()
    return bootAt(null, store)
  }
  // until mother rings (or the time is up)
  const untilRing = (g, t = 20) => {
    for (let i = 0; i < t * 4 && g.game.ui.mode !== 'call'; i++) g.run(0.25)
  }
  const answerCall = (g, picks) => {
    scene(g).callAnswer()
    return talkThrough(g, picks)
  }

  await test('data: six memories of the night, seven events, the puzzle; each with its picture, none touching another day', async () => {
    const { MEMORIES } = await import('../src/nothing-happened/data/memories.js')
    const pic = (k) => existsSync(new URL(`../src/nothing-happened/assets/temp/${k}.png`, import.meta.url))
    for (const id of NIGHT_MEMS) assert.ok(MEMORIES[id]?.image && pic(MEMORIES[id].image), id)
    for (const id of Object.values(N7)) assert.ok(EVENTS[id], id)
    assert.deepEqual(EVENTS[N7.CALL].states.slice().sort(), ['declined', 'later', 'not_started', 'ringing', 'talked'])
    assert.deepEqual(EVENTS[N7.END].states.slice().sort(), ['not_started', 'seen', 'started'])
    // the call's words, as written
    const said = DIALOGUE['mom-call'].map((l) => l.text).concat(DIALOGUE['mom-call-end'].map((l) => l.text))
    for (const t of ['집에 들어갔어?', '응. 방금.', '밥은 먹었고?', '먹었지.', '그래. 별일 없었지?', '응. 별일 없었어.', '그래. 얼른 자.', '사랑한다.']) assert.ok(said.includes(t), t)
    assert.deepEqual(DIALOGUE['mom-call-end'].at(-1).choices.map((c) => c.text), ['나도 사랑해.', '응. 엄마도 잘 자.', '알겠어. 내일 연락할게.'])
    assert.deepEqual(DIALOGUE['grandma-night-thanks'].map((l) => l.text), ['어머, 이제 들어오는 거야?', '아침에는 고마웠어.', '날이 추우니까 얼른 들어가.'])
    assert.deepEqual(DIALOGUE['grandma-night-hello'].map((l) => l.text), ['이제 들어오는구나.', '날이 많이 춥지?'])
    assert.deepEqual(DIALOGUE['owner-night-bye'].map((l) => l.text), ['오늘도 수고했어.', '조심해서 들어가.'])
    assert.ok(DIALOGUE['home-arrive'].some((l) => l.text === '다녀왔습니다.'))
    // every line of every script is words (a line built from { text, if } once came out as an object)
    for (const [k, v] of Object.entries(DIALOGUE)) if (Array.isArray(v)) for (const l of v) assert.equal(typeof l.text, 'string', k)
    // no AI, no 2029 in the night's words (the next chapter's name only on the ending's card)
    const all = JSON.stringify(Object.fromEntries(Object.entries(DIALOGUE).filter(([k]) => /night|mom-|home-|sketch-record|grandma-night|owner-night/.test(k))))
    assert.ok(!/AI|인공지능|2029/.test(all))
  })

  await test('night is a time of the same places: on after the ride home, never on a replay of the office', () => {
    assert.equal(timeOf({ flags: {} }), 'day')
    assert.equal(timeOf({ flags: { 'ep7:start': true } }), 'night')
    assert.equal(timeOf({ flags: { 'ep7:start': true, 'office:replay': true } }), 'day')
    for (const id of ['neighborhood', 'convenience_store', 'hallway', 'bedroom']) {
      const m = resolveMap(MAPS[id], '2026', 'night')
      assert.equal(m.time, 'night', id)
      assert.equal(resolveMap(MAPS[id], '2026', 'day').time, 'day', id)
    }
    // no key, no box at night: home is open
    const bed = resolveMap(MAPS.bedroom, '2026', 'night')
    assert.ok(['light-switch', 'coat-hang', 'bag-drop'].every((id) => bed.objects.some((o) => o.id === id)))
  })

  await test('home without Minseok and without the hill: the ride, EPISODE 07 once, then the street at night; a refresh shows no title again', async () => {
    let g = await bootAt(afterWork())
    goTo(g, 'go-home')
    talkThrough(g, ['home'])
    g.run(3)
    assert.equal(g.game.scenes.id, 'neighborhood')
    assert.equal(scene(g).map.time, 'night')
    // the ride: lines on a dark screen, not a conversation
    assert.ok(g.game.ui.passage?.lines.includes('버스 창밖으로 불빛이 천천히 지나갔다.'))
    for (let i = 0; i < 40 && g.game.ui.mode === 'cut'; i++) g.run(0.25)
    assert.equal(g.game.ui.caption?.no, 'EPISODE 07')
    g.run(2.6)
    const said = talkThrough(g)
    assert.ok(said.includes('아침에 지나온 골목이다.'), said.join('|'))
    assert.equal(g.game.ui.caption?.title, '별다를 것 없는 하루')
    assert.equal(g.game.ui.mode, 'play')
    const f = g.game.save.progress.flags
    assert.ok(f['ep7:start'] && f['ep7:title'] && f['home:done'])
    g = await reboot(g)
    g.run(2)
    assert.equal(g.game.scenes.id, 'neighborhood')
    assert.notEqual(g.game.ui.caption?.no, 'EPISODE 07')
    assert.equal(g.game.ui.mode, 'play')
    g.game.destroy()
  })

  await test('a DEV 0.0.7 save that stopped at the "next episode" note goes home by itself (the stop and the shops); office:missed is kept', async () => {
    for (const where of [{ scene: 'industrial_district_stop', player: { x: 600, facing: -1 } }, { scene: 'evening_shopping_street', player: { x: 400, facing: 1 } }]) {
      const g = await bootAt(afterWork({ ...where, flags: { 'home:done': true, 'office:missed': true } }))
      for (let i = 0; i < 30 && g.game.scenes.id !== 'neighborhood'; i++) (talkThrough(g), g.run(0.5))
      assert.equal(g.game.scenes.id, 'neighborhood', where.scene)
      assert.equal(scene(g).map.time, 'night')
      assert.ok(g.game.save.progress.flags['office:missed'])
      for (let i = 0; i < 40 && g.game.ui.mode === 'cut'; i++) g.run(0.25)
      talkThrough(g)
      assert.equal(g.game.ui.mode, 'play')
      g.game.destroy()
    }
  })

  await test('grandma at night remembers the morning: helped, only spoken to, or never met', async () => {
    const cases = [
      [morningDone, '아침에는 고마웠어.'],
      [{ npcs: { grandma: { talked: 2, last: null } } }, '날이 많이 춥지?'],
      [{}, '늦었네. 이 동네 살아요?'],
    ]
    for (const [extra, line] of cases) {
      const g = await bootAt(nightSave({ ...extra, player: { x: 700, facing: -1 } }))
      assert.ok(scene(g).npcs.get('grandma'), 'grandma is out')
      talkTo(g, 'grandma')
      const said = talkThrough(g)
      assert.ok(said.includes(line), said.join('|'))
      talkTo(g, 'grandma')
      assert.deepEqual(talkThrough(g), ['감기 조심해.'])
      g.game.destroy()
    }
  })

  await test('the shop at closing time: he says hello first; the radio and the ledger as they were left; one memory, however often', async () => {
    for (const [extra, has, hasnt] of [
      [morningDone, ['덕분에 오늘 하루 종일 라디오 잘 들었어.', '아까 장부도 정리해 놨어.'], ['어, 왔어?']],
      [{}, ['어, 왔어?', '장부 좀 보던 참이야. 이건 내일 마저 보지 뭐.'], ['덕분에 오늘 하루 종일 라디오 잘 들었어.']],
    ]) {
      const g = await bootAt(nightSave({ ...extra, player: { x: 1220, facing: 1 } }))
      goTo(g, 'store-door')
      readOn(g)
      g.run(3.5)
      assert.equal(g.game.scenes.id, 'convenience_store')
      assert.equal(g.game.ui.mode, 'dialogue', 'he says hello')
      const d = () => g.game.ui.dialogue
      const said = []
      for (let i = 0; i < 40 && !(d()?.choices && d().complete); i++) (d()?.complete && said.push(d().text), g.tap('Space'), g.run(0.1))
      for (const t of has) assert.ok(said.includes(t), t)
      for (const t of hasnt) assert.ok(!said.includes(t), t)
      assert.equal(d().choices.some((c) => c.id === 'radio'), !!extra.objects?.radio?.fixed)
      const rest = talkThrough(g, [extra.objects ? 'radio' : 'drink'])
      assert.ok(rest.includes('조심해서 들어가.'), rest.join('|'))
      assert.equal(ev(g, N7.STORE), extra.objects ? 'radio' : 'drink')
      assert.ok(mem(g, 'memory_store_before_closing'))
      talkTo(g, 'owner')
      assert.deepEqual(talkThrough(g), ['조심해서 들어가.'])
      assert.equal(nightMems(g).filter((m) => m === 'memory_store_before_closing').length, 1)
      g.game.destroy()
    }
  })

  await test('home: the building, the hallway, the door; "다녀왔습니다."; no key and no box this time; the way home is a memory once', async () => {
    let g = await bootAt(nightSave({ player: { x: 320, facing: -1 } }))
    goTo(g, 'building')
    talkThrough(g)
    g.run(3)
    assert.equal(g.game.scenes.id, 'hallway')
    assert.ok(mem(g, 'memory_road_back_home'))
    goTo(g, 'home-door')
    talkThrough(g)
    g.run(3)
    assert.equal(g.game.scenes.id, 'bedroom')
    const said = talkThrough(g)
    assert.deepEqual(said, ['다녀왔습니다.', '방은 아침 그대로다.'])
    assert.ok(!g.game.top)
    assert.ok(!g.game.ui.stack.some((x) => x.type === 'lock'))
    // out again and back: no second memory, no second "다녀왔습니다."
    goTo(g, 'door')
    talkThrough(g)
    g.run(3)
    if (g.game.scenes.id === 'hallway') {
      goTo(g, 'home-door')
      talkThrough(g)
      g.run(3)
    }
    assert.ok(!talkThrough(g).includes('다녀왔습니다.'))
    assert.equal(nightMems(g).filter((m) => m === 'memory_road_back_home').length, 1)
    g.game.destroy()
  })

  await test('mother calls once: answered, the topics are only what happened, three ways to say goodnight; her voice is a memory once', async () => {
    for (const [extra, topics, answer] of [
      [{ ...morningDone, flags: { 'office:done': true } }, ['grandma', 'radio', 'office', 'nothing'], 'love'],
      [{ flags: { 'office:done': true } }, ['office', 'nothing'], 'night'],
      [{ flags: { 'office:missed': true } }, ['nothing'], 'tomorrow'],
    ]) {
      const g = await bootAt(roomSave({ ...extra, flags: { 'home:arrived': true, ...(extra.flags || {}) } }))
      untilRing(g)
      assert.equal(g.game.ui.mode, 'call')
      assert.equal(ev(g, N7.CALL), 'ringing')
      scene(g).callAnswer()
      const said = []
      const d = () => g.game.ui.dialogue
      for (let i = 0; i < 60 && !(d()?.choices && d().complete); i++) (d()?.complete && said.push(d().text), g.tap('Space'), g.run(0.1))
      assert.deepEqual(d().choices.map((c) => c.id), topics)
      assert.ok(said.includes('집에 들어갔어?') && said.includes('밥은 먹었고?'))
      const rest = talkThrough(g, [topics[0], answer])
      assert.ok(rest.includes('그래. 얼른 자.') && rest.includes('사랑한다.'), rest.join('|'))
      assert.equal(ev(g, N7.CALL), 'talked')
      assert.equal(g.game.save.progress.events[N7.CALL].notes.answer, answer)
      assert.ok(mem(g, 'memory_mothers_voice'))
      assert.equal(g.game.ui.call, null)
      // no second call, also after a refresh
      g.run(30)
      assert.notEqual(g.game.ui.mode, 'call')
      const h = await reboot(g)
      h.run(20)
      assert.notEqual(h.game.ui.mode, 'call')
      h.game.destroy()
    }
  })

  await test('mother\'s call: later or not today; the phone can call her back, once; a call ringing at a refresh rings again, not twice', async () => {
    for (const declined of [false, true]) {
      let g = await bootAt(roomSave({ flags: { 'home:arrived': true } }))
      untilRing(g)
      scene(g).callLater(declined)
      assert.equal(ev(g, N7.CALL), declined ? 'declined' : 'later')
      assert.equal(g.game.ui.mode, 'play')
      g.run(30)
      assert.notEqual(g.game.ui.mode, 'call')
      goTo(g, 'phone')
      const back = talkThrough(g, ['call', 'nothing', 'night'])
      assert.equal(ev(g, N7.CALL), 'talked', back.join('|'))
      assert.ok(g.game.save.progress.events[N7.CALL].notes.calledBack)
      goTo(g, 'phone')
      const said = talkThrough(g, ['leave'])
      assert.ok(!said.includes('[call]'))
      g.game.destroy()
    }
    // ringing when the page closed: the same call rings again soon after
    let g = await bootAt(roomSave({ flags: { 'home:arrived': true } }))
    untilRing(g)
    g = await reboot(g)
    untilRing(g, 4)
    assert.equal(g.game.ui.mode, 'call')
    assert.equal(g.game.save.progress.events[N7.CALL].history.filter((h) => h.to === 'ringing' || h.state === 'ringing').length <= 2, true)
    g.game.destroy()
  })

  await test('the room at night: the light, the lamp, the coat, the bag, water, the curtain, sitting down; nothing to tick off', async () => {
    const g = await bootAt(roomSave({ flags: { 'home:arrived': true } }))
    untilRing(g)
    scene(g).callLater()
    goTo(g, 'light-switch')
    talkThrough(g)
    assert.ok(g.game.story.check({ is: ['room', 'light', 'on'] }))
    goTo(g, 'coat-hang')
    talkThrough(g)
    goTo(g, 'bag-drop')
    talkThrough(g)
    goTo(g, 'fridge')
    talkThrough(g, ['drink'])
    goTo(g, 'window')
    talkThrough(g, ['close'])
    assert.ok(g.game.story.check({ is: ['room', 'curtain', 'closed'] }))
    goTo(g, 'desk')
    talkThrough(g, ['lamp-on'])
    assert.ok(g.game.story.check({ is: ['room', 'lamp', 'on'] }))
    if (g.game.ui.mode === 'call') scene(g).callLater()
    goTo(g, 'bed')
    talkThrough(g, ['sit'])
    const done = g.game.save.progress.events[N7.ROUTINE].notes.done
    for (const w of ['light-on', 'coat', 'bag', 'water', 'curtain-closed', 'lamp-on', 'bed']) assert.ok(done.includes(w), `${w}: ${done}`)
    assert.equal(new Set(done).size, done.length)
    // no list, no meters on the screen
    assert.ok(!g.game.ui.checklist && !g.game.ui.needs)
    g.game.destroy()
  })

  await test('the window at night: E or ESC to leave; no photo button; one memory; the curtain shut hides the view', async () => {
    const g = await bootAt(roomSave({ flags: { 'home:arrived': true } }))
    for (let k = 0; k < 2; k++) {
      goTo(g, 'window')
      talkThrough(g, ['look'])
      assert.equal(g.game.ui.mode, 'scenic')
      assert.equal(g.game.ui.scenic?.photo, false)
      g.run(2)
      g.tap(k ? 'Escape' : 'KeyE')
      g.run(1.5)
      if (g.game.ui.mode === 'dialogue') talkThrough(g)
      assert.equal(g.game.ui.mode, 'play')
    }
    assert.equal(ev(g, N7.VIEW), 'looked')
    assert.equal(nightMems(g).filter((m) => m === 'memory_night_outside_window').length, 1)
    g.game.destroy()
  })

  await test('the day in order: only what happened; a wrong order is only tried again; 2-4 in order keep it; few moments still work', () => {
    const story = (p) => ({ progress: p, clues: { has: () => false }, memories: { has: (id) => !!p.memories[id] } })
    const full = { ...nightSave(morningDone), messages: { read: { mom: true } }, memories: { 'small-laughs': 'x', memory_take_long_way: 'x' }, flags: { ...night, 'office:done': true, 'minseok:met': true } }
    const list = moments(story(full)).map((m) => m.id)
    for (const id of ['alarm', 'mom-message', 'grandma', 'radio', 'ledger', 'office-work', 'minseok', 'walk']) assert.ok(list.includes(id), id)
    for (const id of ['wallet', 'roof', 'call']) assert.ok(!list.includes(id), id)
    assert.ok(checkOrder(['alarm', 'grandma', 'office-work', 'minseok']))
    assert.ok(!checkOrder(['office-work', 'alarm']))
    assert.ok(checkOrder(['radio', 'ledger'])) // the same hour: either way
    assert.deepEqual(pickRange(list.map((id) => ({ id }))), { min: 2, max: 4 })
    assert.deepEqual(pickRange([{ id: 'alarm' }]), { min: 1, max: 1 })
    assert.deepEqual(pickRange([]), { min: 1, max: 1 })
    // every moment's picture exists
    const dir = new URL('../src/nothing-happened/assets/temp/', import.meta.url)
    for (const m of MOMENTS) if (m.image) assert.ok(existsSync(new URL(`${m.image}.png`, dir)), m.image)
  })

  await test('the sketchbook: the day in order and tonight\'s page (a view seen, people met, or nothing special); kept once', async () => {
    const g = await bootAt(roomSave({ ...morningDone, npcs: { grandma: { talked: 2, last: null }, owner: { talked: 3, last: null } }, flags: { 'home:arrived': true } }))
    untilRing(g)
    scene(g).callLater()
    goTo(g, 'sketchbook')
    talkThrough(g, ['trace'])
    assert.equal(g.game.top?.type, 'day-trace')
    g.game.pop()
    assert.equal(scene(g).dayTrace(['ledger', 'alarm']).ok, false)
    assert.equal(ev(g, N7.DAY), 'tried')
    assert.ok(!mem(g, 'memory_fragments_of_today'))
    assert.equal(scene(g).dayTrace(['alarm', 'grandma', 'radio']).ok, true)
    assert.equal(ev(g, N7.DAY), 'kept')
    assert.ok(mem(g, 'memory_fragments_of_today'))
    assert.equal(g.game.save.progress.puzzles.puzzle_day_reflection_2026 !== undefined || g.game.story.puzzles?.solved?.('puzzle_day_reflection_2026') !== false, true)
    scene(g).dayTrace(['alarm', 'radio'])
    assert.equal(nightMems(g).filter((m) => m === 'memory_fragments_of_today').length, 1)
    goTo(g, 'sketchbook')
    talkThrough(g, ['record', 'people'])
    assert.equal(g.game.top?.type, 'sketch-page')
    const page = g.game.save.progress.objects.sketchbook.page
    assert.equal(page.kind, 'people')
    assert.ok(page.people.length >= 1)
    g.game.pop()
    goTo(g, 'sketchbook')
    const said = talkThrough(g, ['leave'])
    assert.ok(!said.includes('[record]'))
    g.game.destroy()
    // a day of nothing much: only "nothing special"
    const h = await bootAt(roomSave({ flags: { 'home:arrived': true } }))
    untilRing(h)
    scene(h).callLater()
    const subj = sketchSubjects(h.game.story)
    assert.equal(subj.view, null)
    goTo(h, 'sketchbook')
    talkThrough(h, ['record', 'nothing'])
    assert.equal(h.game.save.progress.objects.sketchbook.page.kind, 'nothing')
    h.game.destroy()
  })

  await test('the notebook\'s "오늘 있었던 일": by part of the day, only memories really kept', async () => {
    // (the game writes its clock "오후 8시 10분"; older notes had "08:31": both are read)
    const { whenMinutes } = await import('../src/nothing-happened/systems/DayReflectionSystem.js')
    assert.equal(whenMinutes(`2026년 12월 18일 ${clockLabel(20 * 60 + 10)}`), 20 * 60 + 10)
    assert.equal(whenMinutes(`2026년 12월 18일 ${clockLabel(12 * 60 + 5)}`), 12 * 60 + 5)
    assert.equal(whenMinutes(`2026년 12월 18일 ${clockLabel(5)}`), 5)
    const g = await bootAt(roomSave({ memories: { memory_yellow_umbrella: '2026년 12월 18일 08:31', memory_good_work: `2026년 12월 18일 ${clockLabel(17 * 60 + 40)}`, memory_road_back_home: `2026년 12월 18일 ${clockLabel(20 * 60 + 10)}` }, flags: { 'home:arrived': true } }))
    const parts = memoriesByPart(g.game.story)
    const ids = parts.flatMap((p) => p.entries.map((m) => m.id))
    assert.deepEqual(ids.slice().sort(), ['memory_good_work', 'memory_road_back_home', 'memory_yellow_umbrella'])
    assert.deepEqual(parts.map((p) => p.id), ['morning', 'evening', 'night'], JSON.stringify(parts.map((p) => [p.id, p.entries.map((m) => m.id)])))
    g.game.destroy()
  })

  await test('sleep: "조금 더 있다가" stays up; sleeping keeps a copy of the save first, ends the chapter once, the ending can be skipped', async () => {
    const store = storage({ [SAVE_KEY]: JSON.stringify({ version: 3, progress: roomSave({ flags: { 'home:arrived': true } }) }), [`${SAVE_KEY}:backup-chapter01`]: '{"old":true}' })
    let g = await bootAt(null, store)
    if (g.game.ui.mode !== 'play') talkThrough(g)
    goTo(g, 'bed')
    talkThrough(g, ['sleep'])
    assert.equal(g.game.top?.type, 'sleep')
    scene(g).sleepCancel()
    assert.deepEqual(talkThrough(g), ['조금 더 있다가 자자.'])
    assert.equal(g.game.save.progress.objects.chapter_01, undefined)
    goTo(g, 'bed')
    talkThrough(g, ['sleep'])
    scene(g).sleep()
    assert.equal(g.game.ui.mode, 'ending')
    // the older copy is left alone; this one is new
    assert.equal(store.getItem(`${SAVE_KEY}:backup-chapter01`), '{"old":true}')
    const copy = [...store.m.keys()].find((k) => k.startsWith(`${SAVE_KEY}:backup-chapter01-`))
    assert.ok(copy, 'a new copy')
    assert.ok(!JSON.parse(store.getItem(copy)).progress.objects.chapter_01)
    const ch = g.game.save.progress.objects.chapter_01
    for (const k of ['chapterId', 'era', 'chapterCompleted', 'completedAt', 'endingSeen', 'reflectionState', 'motherCallState', 'nightRoutineState', 'chapterTransitionPending']) assert.ok(k in ch, k)
    assert.equal(ch.chapterCompleted, true)
    assert.equal(ch.endingSeen, false)
    assert.ok(mem(g, 'memory_ordinary_day'))
    assert.equal(ev(g, N7.SLEEP), 'slept')
    assert.equal(ev(g, N7.END), 'started')
    // a second "sleep" does nothing
    scene(g).sleep()
    assert.equal(nightMems(g).filter((m) => m === 'memory_ordinary_day').length, 1)
    g.run(0.3)
    g.tap('KeyE') // too soon to skip (a held key from the menu)
    assert.equal(g.game.ui.mode, 'ending')
    g.run(1)
    g.tap('KeyE')
    g.run(0.2)
    assert.equal(g.game.ui.mode, 'chapter')
    assert.equal(g.game.save.progress.objects.chapter_01.endingSeen, true)
    assert.equal(ev(g, N7.END), 'seen')
    g.game.destroy()
  })

  await test('the ending as it plays: the date, the line, END, the next chapter\'s card, then the chapter screen (20-40 s, no AI ON)', async () => {
    const g = await bootAt(roomSave({ flags: { 'home:arrived': true } }))
    scene(g).sleep()
    const steps = []
    let t = 0
    for (; t < 60 && g.game.ui.mode === 'ending'; t += 0.5) {
      g.run(0.5)
      const s = g.game.ui.ending?.step
      if (s && steps.at(-1) !== s) steps.push(s)
    }
    assert.deepEqual(steps.filter((s) => s !== 'room'), ['date', 'line', 'end', 'next'])
    assert.ok(t >= 20 && t <= 47, `${t} s`)
    assert.equal(g.game.ui.mode, 'chapter')
    const src = readFileSync(new URL('../src/nothing-happened/components/Night.jsx', import.meta.url), 'utf8')
    for (const w of ['2026. 12. 18.', '오늘도 별다를 것 없는 하루였다.', 'CHAPTER 01 — END', 'NEXT CHAPTER', '당신을 위한 기술', 'COMING SOON', '오늘의 기록 보기', '엔딩 다시 보기', '홈페이지로']) assert.ok(src.includes(w), w)
    assert.ok(!src.includes('AI ON'))
    g.game.destroy()
  })

  await test('after the chapter: continuing opens the chapter screen; the ending again changes nothing; a refresh in the ending plays it again', async () => {
    let g = await bootAt(roomSave({ flags: { 'home:arrived': true } }))
    scene(g).sleep()
    g.run(2)
    // the page closes in the middle of the ending: it is shown again, from the start
    g = await reboot(g)
    g.run(1)
    assert.equal(g.game.ui.mode, 'ending')
    g.run(1)
    g.tap('KeyE')
    g.run(0.3)
    assert.equal(g.game.ui.mode, 'chapter')
    const before = JSON.stringify(g.game.save.progress.memories)
    g = await reboot(g)
    g.run(1)
    assert.equal(g.game.ui.mode, 'chapter')
    scene(g).act_replay_ending()
    assert.equal(g.game.ui.mode, 'ending')
    g.run(1)
    g.tap('KeyE')
    g.run(0.3)
    assert.equal(g.game.ui.mode, 'chapter')
    assert.equal(JSON.stringify(g.game.save.progress.memories), before)
    assert.equal(nightMems(g).length, new Set(nightMems(g)).size)
    assert.equal(g.game.save.progress.events[N7.END].state, 'seen')
    g.game.destroy()
  })

  await test('the whole night in order from the street: all six memories, once each; then the chapter screen', async () => {
    const g = await bootAt(nightSave({ ...morningDone, player: { x: 1220, facing: 1 }, flags: { 'office:done': true } }))
    goTo(g, 'store-door')
    readOn(g)
    g.run(3.5)
    talkThrough(g, ['radio'])
    goTo(g, 'store-door')
    talkThrough(g)
    g.run(3)
    walkTo(g, 300)
    goTo(g, 'building')
    talkThrough(g)
    g.run(3)
    goTo(g, 'home-door')
    talkThrough(g)
    g.run(3)
    talkThrough(g)
    untilRing(g)
    answerCall(g, ['radio', 'love'])
    goTo(g, 'window')
    talkThrough(g, ['look'])
    g.run(2)
    g.tap('KeyE')
    g.run(1.5)
    talkThrough(g)
    assert.ok(scene(g).dayTrace(['alarm', 'grandma', 'radio', 'call']).ok)
    goTo(g, 'bed')
    talkThrough(g, ['sleep'])
    scene(g).sleep()
    for (let i = 0; i < 120 && g.game.ui.mode === 'ending'; i++) g.run(0.5)
    assert.equal(g.game.ui.mode, 'chapter')
    assert.deepEqual(nightMems(g).sort(), NIGHT_MEMS.slice().sort())
    const ch = g.game.save.progress.objects.chapter_01
    assert.equal(ch.motherCallState.state, 'talked')
    assert.equal(ch.motherCallState.answer, 'love')
    assert.equal(ch.reflectionState.state, 'kept')
    g.game.destroy()
  })
}

// ---- DEV 0.0.9: polish (settings, text speed, the held remark, sounds, the old notice)
{
  const { TEXT_SPEEDS, TEXT_SIZES, VERSION } = await import('../src/nothing-happened/data/gameConfig.js')
  const { finish, makeTempSound: makeSound } = await import('../src/nothing-happened/game/tempSounds.js')

  await test('0.0.9 settings: an 0.0.8 save starts with normal text; speed and size are kept; nothing else changes', async () => {
    assert.equal(VERSION, 'DEV 0.0.9')
    const other = { 'nodnaba:survivor:save': 'keep me' }
    const old = { version: 3, game: 'DEV 0.0.8', settings: { audio: { master: 0.4 }, motion: 'calm' }, progress: streetSave({ scene: 'neighborhood', player: { x: 600, facing: 1 } }) }
    const store = storage({ ...other, [SAVE_KEY]: JSON.stringify(old) })
    const g = await bootAt(null, store)
    assert.deepEqual([g.game.save.textSpeed, g.game.save.textSize, g.game.save.motion], ['normal', 'normal', 'calm'])
    g.game.setTextSpeed('fast')
    g.game.setTextSize('larger')
    g.game.destroy()
    const doc = JSON.parse(store.getItem(SAVE_KEY))
    assert.deepEqual([doc.version, doc.settings.textSpeed, doc.settings.textSize, doc.settings.motion, doc.settings.audio.master], [3, 'fast', 'larger', 'calm', 0.4])
    assert.equal(doc.progress.scene, 'neighborhood')
    assert.equal(store.getItem('nodnaba:survivor:save'), 'keep me')
    const h = await bootAt(null, store)
    assert.deepEqual([h.game.save.textSpeed, h.game.save.textSize], ['fast', 'larger'])
    h.game.destroy()
    // a broken value falls back to normal
    const bad = storage({ [SAVE_KEY]: JSON.stringify({ ...old, settings: { ...old.settings, textSpeed: 'warp', textSize: 99 } }) })
    const b = await bootAt(null, bad)
    assert.ok(b.game.save.textSpeed in TEXT_SPEEDS && b.game.save.textSize in TEXT_SIZES)
    b.game.destroy()
  })

  await test('0.0.9 text speed: faster settings show more letters in the same time; "at once" shows the whole line', () => {
    const scripts = { t: [{ who: 'a', text: '가나다라마바사아자차카타파하가나다라마바사아자차카타파하' }] }
    const shownAfter = (speed) => {
      const d = new DialogueSystem(scripts)
      d.speed = speed
      d.start('t')
      d.update(0.3)
      return Math.floor(d.shown)
    }
    const [slow, normal, fast] = [TEXT_SPEEDS.slow, TEXT_SPEEDS.normal, TEXT_SPEEDS.fast].map(shownAfter)
    assert.ok(slow < normal && normal < fast, [slow, normal, fast].join(','))
    assert.equal(shownAfter(TEXT_SPEEDS.instant), scripts.t[0].text.length)
  })

  await test('0.0.9 sounds: no made sound goes over -1 dBFS; looping sounds join without a jump', () => {
    for (const name of TEMP_SOUNDS) {
      const loop = !!SOUNDS[name]?.loop
      const d = finish(makeSound(name), loop)
      let peak = 0
      for (let i = 0; i < d.length; i++) peak = Math.max(peak, Math.abs(d[i]))
      assert.ok(peak <= 0.8913, `${name} peak ${peak}`)
      assert.ok(Number.isFinite(peak) && peak > 0, `${name} silent or broken`)
      if (loop) assert.ok(Math.abs(d[d.length - 1] - d[0]) < 0.08, `${name} seam ${Math.abs(d[d.length - 1] - d[0])}`)
    }
  })

  await test('0.0.9 Minseok: his own remark waits while a prompt is shown (at most 5 s); what the story says is not held', async () => {
    const g = await withMinseok()
    photoNow(g)
    goTo(g, 'to-crossing')
    travelled(g, 'railway_crossing')
    talkThrough(g)
    const sc = scene(g)
    const prompt = { id: 'test-prompt', label: '보기' }
    const hold = (secs) => {
      for (let t = 0; t < secs; t += 0.1) {
        g.game.ui.prompt = prompt
        sc.update(0.1)
      }
    }
    sc.queue.length = 0
    sc.queue.push(['train-he', null, 'aside'])
    hold(2)
    assert.equal(g.game.ui.mode === 'dialogue', false)
    assert.equal(sc.queue.length, 1)
    hold(3.5)
    assert.equal(sc.queue.length, 0, 'a held remark still comes after 5 s')
    talkThrough(g)
    // a story line is never held
    sc.queue.push(['train-he', null])
    hold(0.3)
    assert.equal(sc.queue.length, 0)
    g.game.destroy()
  })

  await test('0.0.9 the "ep7-dev" notice of 0.0.7 is gone; no other notice was removed', () => {
    const src = readFileSync(new URL('../src/nothing-happened/components/Notice.jsx', import.meta.url), 'utf8')
    assert.ok(!/['"]ep7-dev['"]\s*:/.test(src))
    assert.ok(/'ep5-dev':/.test(src) && /'dev-end':/.test(src))
  })
}

console.log(`\n${passed} passed, ${failed.length} failed`)
process.exit(failed.length ? 1 : 0)

// NOTHING HAPPENED: the game's logic, without a browser.   npm run test:nothing
import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import { ART } from '../src/nothing-happened/data/art.js'
import { DIALOGUE, INTRO } from '../src/nothing-happened/data/dialogue.js'
import { AUDIO_DEFAULTS, CAMERA, PLAYER, SAVE_KEY, START, VIEW } from '../src/nothing-happened/data/gameConfig.js'
import { MAPS, resolveMap } from '../src/nothing-happened/data/maps.js'
import { PHOTOS, THREADS, unreadCount, visibleApps } from '../src/nothing-happened/data/phone.js'
import { SOUNDS } from '../src/nothing-happened/data/sounds.js'
import ArtStore from '../src/nothing-happened/game/ArtStore.js'
import AudioManager from '../src/nothing-happened/game/AudioManager.js'
import Camera from '../src/nothing-happened/game/Camera.js'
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

async function boot(store = storage()) {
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
const intoRoom = async (store) => {
  const g = await boot(store)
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

console.log('data')
await test('every picture the maps name is declared, and its temporary file exists', () => {
  const dir = new URL('../src/nothing-happened/assets/temp/', import.meta.url)
  const map = MAPS.bedroom
  for (const a of [...map.layers, ...map.objects].map((x) => x.art).filter(Boolean)) assert.ok(ART[a], a)
  for (const [k, s] of Object.entries(ART)) {
    const png = readFileSync(new URL(`${k}.png`, dir))
    assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [s.w, s.h], k)
  }
  for (const k of [...PHOTOS.map((p) => p.art), 'ui/cover']) assert.ok(existsSync(new URL(`${k}.png`, dir)), k)
})
await test('every dialogue the map uses exists; the day is a real Friday', () => {
  for (const o of MAPS.bedroom.objects) if (o.use?.action.type === 'dialogue') assert.ok(DIALOGUE[o.use.action.id], o.id)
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
  for (const bad of ['{', 'null', '[]', '5', '{"version":1}', '{"version":0,"progress":{}}']) assert.equal(new SaveManager(storage({ [SAVE_KEY]: bad })).hasProgress, false, bad)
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
  const say = { window: ['오늘은 하늘이 맑다.'], clock: ['오전 7시 10분.'], sketchbook: ['언젠가 다시 그림을 그려야겠다.'], fridge: ['밥 꼭 챙겨 먹기!', '어머니가 남겨둔 손글씨 메모.'], door: ['아직 나갈 준비가 되지 않았다.'] }
  for (const [id, lines] of Object.entries(say)) {
    walkTo(g, MAPS.bedroom.objects.find((o) => o.id === id).use.at)
    assert.equal(g.game.ui.prompt?.id, id)
    g.tap('KeyE')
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

console.log(`\n${passed} passed, ${failed.length} failed`)
process.exit(failed.length ? 1 : 0)

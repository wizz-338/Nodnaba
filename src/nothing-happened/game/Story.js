import { CLUES } from '../data/clues.js'
import { ALBUMS } from '../data/albums.js'
import { DEDUCTIONS } from '../data/deductions.js'
import { EVENTS } from '../data/events.js'
import { HINTS } from '../data/hints.js'
import { INSPECTIONS } from '../data/inspections.js'
import { ITEMS, RECIPES } from '../data/items.js'
import { LOCKS } from '../data/locks.js'
import { MEMORIES } from '../data/memories.js'
import { PUZZLES } from '../data/puzzles.js'
import ClueSystem from '../systems/ClueSystem.js'
import DeductionSystem from '../systems/DeductionSystem.js'
import HintSystem from '../systems/HintSystem.js'
import InspectionSystem from '../systems/InspectionSystem.js'
import InventorySystem from '../systems/InventorySystem.js'
import MemorySystem, { EventMemory } from '../systems/MemorySystem.js'
import PuzzleSystem from '../systems/PuzzleSystem.js'
import RadioSystem from '../systems/RadioSystem.js'

// DEV 0.0.5: the bus route's clues, in the order they were found (for the later eras)
const BUS_CLUES = ['company-address', 'route-map', 'woman-hint', 'bus-timetable']

export const STORY_DATA = { ITEMS, RECIPES, CLUES, MEMORIES, DEDUCTIONS, PUZZLES, LOCKS, HINTS, INSPECTIONS, EVENTS, ALBUMS }

// The story's state, and the small language its data is written in.
//
// Conditions (`if`, `done`): nothing = true; a list or { all: [] } = every one;
//   { any: [] } { not: c } { item } { clue } { memory } { deduction } { puzzle }
//   { flag } { lock } { is: [thing, key, value] }
//   { event: [id, state or [states]] } { talked: [npc, at least n times] } { era }
//   { radio: 'playing' | 'works' | 'fixed' } (the shop's radio, systems/RadioSystem.js)
//   DEV 0.0.7: { choice: [talk or reply id, option id or [ids]] } (what was answered)
// Effects (`do`, `then`, `enter`, `onOpen`): a list, run in order:
//   { give: item } { used: item } { clue } { memory } { solve: puzzle }
//   { set: [thing, key, value] } { flag } { sound } { say: line(s) in the close-up }
//   { inspect: id } { go: view } { view: [id, view] } { click: spot } { lock: id }
//   { phone: true } { panel: type } { talk: script, then? } { wait: seconds, then? }
//   { travel: { scene, entry, light?, dark? } } { when: [{ if, do }, ...] } = the first that fits
//   { event: [id, state] } { album: owner } (their photos) { gaze: true } (look up at the sky)
//   { notice: id } (a note from the developers, apart from the story) { caption: episode }
//   { radio: action, mode? } (the shop's radio; 'panel' opens its controls)
//   { record: [event, key, value] } (a detail kept with an event, for later eras)
//   { close: true } (every panel shuts)
//   DEV 0.0.5: { pass: minutes } (time goes by at the bus stop) { append: [event, key, value] }
//   { sit: spot } { stand: true } { bus: 'next' | 'door' | 'board' | 'bell' | 'seat' | 'window' | 'getoff' }
//   { seat: 'lady' } (she sits down) { ride: n } (the ride goes on by n, of 100)
//   DEV 0.0.7: { act: [what, arg?] } (something only the scene of this place does: the
//   companion, the crossing, the sunset; elsewhere it does nothing)
//
// host: what the effects act on (GameEngine).
export default class Story {
  constructor(progress, host, data = STORY_DATA) {
    Object.assign(this, { progress, host, data })
    this.check = this.check.bind(this)
    this.bag = new InventorySystem(progress, data.ITEMS, data.RECIPES)
    this.clues = new ClueSystem(progress.clues, data.CLUES)
    this.memories = new MemorySystem(progress.memories, data.MEMORIES)
    this.puzzles = new PuzzleSystem(progress, data.PUZZLES, data.LOCKS)
    this.deductions = new DeductionSystem(progress.deductions, data.DEDUCTIONS, this.clues, this.check)
    this.hints = new HintSystem(progress.hints, data.HINTS, this.check)
    this.inspection = new InspectionSystem(host, this, data.INSPECTIONS)
    this.events = new EventMemory(progress.events, data.EVENTS || {})
    this.radio = new RadioSystem(progress, this.bag)
  }

  check(c) {
    if (!c) return true
    if (Array.isArray(c)) return c.every(this.check)
    if (c.all) return c.all.every(this.check)
    if (c.any) return c.any.some(this.check)
    if (c.not) return !this.check(c.not)
    if (c.item) return this.bag.has(c.item)
    if (c.clue) return this.clues.has(c.clue)
    if (c.memory) return this.memories.has(c.memory)
    if (c.deduction) return this.deductions.has(c.deduction)
    if (c.puzzle) return this.puzzles.solved(c.puzzle)
    if (c.lock) return this.puzzles.unlocked(c.lock)
    if (c.flag) return !!this.progress.flags[c.flag]
    if (c.is) return this.puzzles.is(...c.is)
    if (c.event) return this.events.is(...c.event)
    if (c.talked) return (this.progress.npcs[c.talked[0]]?.talked || 0) >= (c.talked[1] ?? 1)
    if (c.era) return this.progress.era === String(c.era)
    if (c.radio) return c.radio === 'fixed' ? !!this.progress.objects.radio?.fixed : !!this.radio[c.radio]
    if (c.choice) {
      const got = this.progress.choices?.[c.choice[0]]?.id
      return Array.isArray(c.choice[1]) ? c.choice[1].includes(got) : got === c.choice[1]
    }
    throw new Error(`unknown condition: ${JSON.stringify(c)}`)
  }

  run(effects) {
    for (const e of effects || []) this.effect(e)
    this.host.changed()
  }

  effect(e) {
    const { host, bag } = this
    const { when } = host
    if (e.give) {
      if (bag.give(e.give, host.placeName, when)) {
        host.sound('pickup')
        host.toast('item', this.data.ITEMS[e.give].name)
      }
    } else if (e.used) bag.markUsed(e.used)
    else if (e.clue && !e.again && BUS_CLUES.includes(e.clue) && !this.clues.has(e.clue)) {
      this.effect({ append: ['event_bus_route_2026', 'clueOrder', e.clue, 'once'] })
      this.effect({ ...e, again: true })
    } else if (e.clue) {
      if (this.clues.add(e.clue, when)) host.toast('clue', this.data.CLUES[e.clue].title)
    } else if (e.memory) {
      if (this.memories.add(e.memory, when)) {
        const m = this.data.MEMORIES[e.memory]
        // where and with whom it happened, for the eras that will remember it
        if (m.era) (this.progress.memoryInfo ||= {})[e.memory] = { era: m.era, place: m.place || null, npc: m.npc || null, event: m.event || null, when }
        host.remember(m.title)
      }
    } else if (e.solve) this.puzzles.solve(e.solve, when)
    else if (e.set) this.puzzles.set(...e.set)
    else if (e.flag) this.progress.flags[e.flag] = true
    else if (e.sound) host.sound(e.sound)
    else if (e.say) this.inspection.say(e.say)
    else if (e.inspect) this.inspection.open(e.inspect)
    else if (e.go) this.inspection.go(e.go)
    else if (e.view) host.updatePanel((p) => p.type === 'inspect' && p.id === e.view[0], (p) => ({ ...p, ...this.inspection.fresh(p.id, e.view[1]) }))
    else if (e.click) this.inspection.click(e.click)
    else if (e.lock) {
      if (!this.puzzles.unlocked(e.lock)) host.push({ type: 'lock', id: e.lock, digits: '', say: this.data.LOCKS[e.lock].say, state: '' })
    } else if (e.phone) host.setPhone(true)
    else if (e.panel) host.push({ type: e.panel })
    else if (e.talk) host.talk(e.talk, e.then)
    else if (e.wait) host.cut(e.wait, e.then)
    else if (e.travel) host.travel(e.travel)
    else if (e.event) this.events.set(e.event[0], e.event[1], host.when)
    else if (e.album) host.openAlbum(e.album)
    else if (e.gaze) host.gaze(e.gaze)
    else if (e.notice) host.push({ type: 'notice', id: e.notice })
    else if (e.caption) host.caption(e.caption)
    else if (e.radio) host.radio(e.radio, e)
    else if (e.record) {
      const r = this.events.ensure(e.record[0])
      if (r) r.notes = { ...r.notes, [e.record[1]]: e.record[2] }
    } else if (e.close) host.setStack([])
    // DEV 0.0.5: the bus stop and the bus
    else if (e.append) {
      // one more entry in a list kept with an event (what was done while waiting...)
      // ('once': only if it is not in the list yet, e.g. the order clues were first seen in)
      const [id, key, value, once] = e.append
      const r = this.events.ensure(id)
      const list = Array.isArray(r?.notes?.[key]) ? r.notes[key] : []
      if (r && !(once && list.includes(value))) r.notes = { ...r.notes, [key]: [...list, value].slice(-40) }
    } else if (e.pass !== undefined) host.pass?.(e.pass)
    else if (e.sit) host.sit?.(e.sit)
    else if (e.stand) host.stand?.()
    else if (e.bus) host.bus?.(e.bus)
    else if (e.seat) host.seat?.(e.seat)
    else if (e.ride !== undefined) host.ride?.(e.ride)
    else if (e.act) host.act?.(...(Array.isArray(e.act) ? e.act : [e.act]))
    else if (e.when) {
      const hit = e.when.find((w) => this.check(w.if))
      for (const x of hit?.do || []) this.effect(x)
    } else throw new Error(`unknown effect: ${JSON.stringify(e)}`)
  }

  connect(ids) {
    const r = this.deductions.connect(ids, this.host.when)
    this.host.sound(r.ok ? 'link' : 'tap')
    if (r.ok) this.run(r.deduction.do)
    return r
  }
}

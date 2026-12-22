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

export const STORY_DATA = { ITEMS, RECIPES, CLUES, MEMORIES, DEDUCTIONS, PUZZLES, LOCKS, HINTS, INSPECTIONS, EVENTS, ALBUMS }

// The story's state, and the small language its data is written in.
//
// Conditions (`if`, `done`): nothing = true; a list or { all: [] } = every one;
//   { any: [] } { not: c } { item } { clue } { memory } { deduction } { puzzle }
//   { flag } { lock } { is: [thing, key, value] }
//   { event: [id, state or [states]] } { talked: [npc, at least n times] } { era }
// Effects (`do`, `then`, `enter`, `onOpen`): a list, run in order:
//   { give: item } { used: item } { clue } { memory } { solve: puzzle }
//   { set: [thing, key, value] } { flag } { sound } { say: line(s) in the close-up }
//   { inspect: id } { go: view } { view: [id, view] } { click: spot } { lock: id }
//   { phone: true } { panel: type } { talk: script, then? } { wait: seconds, then? }
//   { travel: { scene, entry, light?, dark? } } { when: [{ if, do }, ...] } = the first that fits
//   { event: [id, state] } { album: owner } (their photos) { gaze: true } (look up at the sky)
//   { notice: id } (a note from the developers, apart from the story) { caption: episode }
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
    else if (e.clue) {
      if (this.clues.add(e.clue, when)) host.toast('clue', this.data.CLUES[e.clue].title)
    } else if (e.memory) {
      if (this.memories.add(e.memory, when)) host.remember(this.data.MEMORIES[e.memory].title)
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
    else if (e.gaze) host.gaze()
    else if (e.notice) host.push({ type: 'notice', id: e.notice })
    else if (e.caption) host.caption(e.caption)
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

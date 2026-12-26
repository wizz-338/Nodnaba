import ClueSystem from './ClueSystem.js'

// Memories are found like clues but never needed: no puzzle, hint or door may
// ask for one (the tests check it). Later stories read them from the save.
export default class MemorySystem extends ClueSystem {}

// What happened in a small event with someone (data/events.js), kept so that a
// later era can remember it: the butterfly effect. One record per event:
//   { state, history: [{ state, when }], choice, solved, declined, era, place, npc }
// `declined` stays true once the person said no, even if they helped later, so
// "helped at once" and "said no, then came back" can be told apart.
export class EventMemory {
  constructor(records, data) {
    this.records = records // progress.events
    this.data = data
  }

  state(id) {
    return this.records[id]?.state || 'not_started'
  }

  is(id, states) {
    return [].concat(states).includes(this.state(id))
  }

  // a known state only; the same state twice is not written twice
  // its record, made the first time something is kept with it
  ensure(id) {
    const e = this.data[id]
    if (!e) return null
    return (this.records[id] ||= { state: 'not_started', history: [], choice: null, solved: false, declined: false, era: e.era, place: e.place, npc: e.npc, tries: 0, notes: {} })
  }

  set(id, state, when, extra = {}) {
    const e = this.data[id]
    if (!e || !e.states.includes(state)) return false
    const r = this.ensure(id)
    Object.assign(r, extra)
    if (r.state === state) return false
    r.state = state
    r.history.push({ state, when })
    if (state === 'declined' || state === 'accepted') r.choice = state
    if (state === 'declined') r.declined = true
    if (['completed', 'repaired', 'returned', 'solved'].includes(state)) r.solved = true
    return true
  }
}

import { AUDIO_DEFAULTS, SAVE_KEY, SAVE_VERSION, START, VERSION, TEXT_SPEEDS, TEXT_SIZES } from '../data/gameConfig.js'

const isObj = (o) => !!o && typeof o === 'object' && !Array.isArray(o)
const num = (v, d) => (typeof v === 'number' && Number.isFinite(v) ? v : d)
const unit = (v, d) => Math.min(1, Math.max(0, num(v, d)))
const STAGES = ['intro', 'alarm', 'free']

export const newProgress = () => ({
  scene: START.scene,
  era: START.era,
  player: { x: null, facing: 1 }, // null: where the map starts you
  stage: 'intro', // intro -> alarm -> free
  flags: {}, // story switches, by name
  time: { minutes: START.minutes, light: 0 },
  messages: { read: {} }, // thread id -> true
  choices: {}, // question id -> { id, first }
  // since save version 2 (DEV 0.0.2):
  items: {}, // item id -> { at, when, used }
  clues: {}, // clue id -> when
  memories: {}, // memory id -> when
  deductions: {}, // deduction id -> when
  puzzles: {}, // solved puzzle id -> when
  objects: {}, // thing -> { key: value }, e.g. door: { state: 'open' }
  locks: {}, // lock id -> { open, tries }
  hints: {}, // hint id -> levels seen
  // since save version 3 (DEV 0.0.3):
  npcs: {}, // person id -> { talked: times, last: script id }
  events: {}, // event id -> { state, history, choice, solved, declined, era, place, npc } (data/events.js)
  seen: {}, // close-up id -> times looked at
  // DEV 0.0.4, still version 3 (only new fields, which older versions skip):
  memoryInfo: {}, // memory id -> { era, place, npc, event, when }
  // and in events, notes: { key: value } (e.g. listened: true, steps: [...])
  // and in objects, radio and ledger (systems/RadioSystem.js)
})

// from version n to n + 1, when the format changes: { 1: (doc) => ({ ...doc, version: 2 }) }
export const MIGRATIONS = {
  // DEV 0.0.1 -> 0.0.2: everything is kept and the new fields start empty
  // (cleanProgress adds them). Minseok has written again, so his messages are new.
  1: (doc) => {
    const p = isObj(doc.progress) ? { ...doc.progress } : doc.progress
    if (isObj(p) && isObj(p.messages?.read)) {
      const { minseok, ...read } = p.messages.read
      p.messages = { ...p.messages, read }
    }
    return { ...doc, version: 2, progress: p }
  },
  // DEV 0.0.2 -> 0.0.3: everything is kept; the street's records start empty.
  // A save that ended episode 1 on the stairs simply goes on from the hallway.
  2: (doc) => ({ ...doc, version: 3 }),
}

// the save as it was before an update changed its form, kept once per old version
export const backupKey = (version) => `${SAVE_KEY}:backup-v${version}`

// { id: value } with only the values that `ok` accepts
const table = (o, ok, make = (v) => v) => Object.fromEntries(Object.entries(isObj(o) ? o : {}).filter(([, v]) => ok(v)).map(([k, v]) => [k, make(v)]))
const text = (v) => typeof v === 'string'

// EPISODE 05 came after DEV 0.0.7: a save already in the evening without the office day
// keeps its evening, and is marked as not having had that day (nothing of it is given)
function officeMissed(flags) {
  if (flags['evening:start'] && !flags['office:in'] && !flags['office:done']) flags['office:missed'] = true
  return flags
}

// a copy of the save kept before something changes it a lot (the day not had, played
// later): under its own name, never over an earlier copy
export const copyKey = (tag, n) => `${SAVE_KEY}:backup-${tag}${n > 1 ? `-${n}` : ''}`

function cleanProgress(p) {
  if (!isObj(p)) return null
  const d = newProgress()
  const choices = {}
  for (const [k, c] of Object.entries(isObj(p.choices) ? p.choices : {})) {
    if (isObj(c) && typeof c.id === 'string') choices[k] = { id: c.id, first: typeof c.first === 'string' ? c.first : c.id }
  }
  return {
    scene: typeof p.scene === 'string' ? p.scene : d.scene,
    era: typeof p.era === 'string' ? p.era : d.era,
    player: { x: num(p.player?.x, null), facing: p.player?.facing === -1 ? -1 : 1 },
    stage: STAGES.includes(p.stage) ? p.stage : d.stage,
    flags: officeMissed(isObj(p.flags) ? { ...p.flags } : {}),
    time: { minutes: num(p.time?.minutes, d.time.minutes), light: num(p.time?.light, 0) },
    messages: { read: isObj(p.messages?.read) ? { ...p.messages.read } : {} },
    choices,
    items: table(p.items, isObj, (v) => ({ at: text(v.at) ? v.at : '', when: text(v.when) ? v.when : '', used: v.used === true })),
    clues: table(p.clues, text),
    memories: table(p.memories, text),
    deductions: table(p.deductions, text),
    puzzles: table(p.puzzles, text),
    objects: table(p.objects, isObj, (v) => JSON.parse(JSON.stringify(v))),
    locks: table(p.locks, isObj, (v) => ({ open: v.open === true, tries: num(v.tries, 0) })),
    hints: table(p.hints, (v) => Number.isInteger(v) && v > 0),
    npcs: table(p.npcs, isObj, (v) => ({ talked: Number.isInteger(v.talked) && v.talked > 0 ? v.talked : 0, last: text(v.last) ? v.last : null })),
    events: table(p.events, (v) => isObj(v) && text(v.state), (v) => ({
      state: v.state,
      history: Array.isArray(v.history) ? v.history.filter((h) => isObj(h) && text(h.state)).map((h) => ({ state: h.state, when: text(h.when) ? h.when : '' })) : [],
      choice: text(v.choice) ? v.choice : null,
      solved: v.solved === true,
      declined: v.declined === true,
      era: text(v.era) ? v.era : null,
      place: text(v.place) ? v.place : null,
      npc: text(v.npc) ? v.npc : null,
      tries: num(v.tries, 0),
      notes: isObj(v.notes) ? JSON.parse(JSON.stringify(v.notes)) : {},
    })),
    seen: table(p.seen, (v) => Number.isInteger(v) && v > 0),
    memoryInfo: table(p.memoryInfo, isObj, (v) => ({ era: text(v.era) ? v.era : null, place: text(v.place) ? v.place : null, npc: text(v.npc) ? v.npc : null, event: text(v.event) ? v.event : null, when: text(v.when) ? v.when : '' })),
  }
}

// One document under one key: the settings, and the story once it has begun.
export default class SaveManager {
  constructor(storage) {
    this.storage = storage // localStorage, or null where the browser refuses it
    this.audio = { ...AUDIO_DEFAULTS }
    this.motion = 'normal' // DEV 0.0.5: 'calm' = no sway in the bus
    // DEV 0.0.9: how fast the words come, and how big they are (older saves: as before)
    this.textSpeed = 'normal'
    this.textSize = 'normal'
    this.progress = null
    this.locked = false // a save from a newer version, or one that could not be read up: left alone
    this.problem = null // 'newer' | 'migration': why it is locked
    this.load()
  }

  get hasProgress() {
    return !!this.progress
  }

  load() {
    let doc
    let raw = null
    try {
      raw = this.storage?.getItem(SAVE_KEY) || null
      doc = JSON.parse(raw || 'null')
    } catch {
      return // unreadable: start clean
    }
    if (!isObj(doc)) return
    if (typeof doc.version === 'number' && doc.version < SAVE_VERSION) {
      // the old one is copied aside first: if anything below goes wrong, it is still there
      const copied = this.backup(doc.version, raw)
      try {
        while (doc.version < SAVE_VERSION && MIGRATIONS[doc.version]) doc = MIGRATIONS[doc.version](doc)
        if (doc.version !== SAVE_VERSION) throw new Error(`no way from version ${doc.version}`)
      } catch (err) {
        console.warn('[nothing-happened] the save could not be brought up to date; a copy is kept', err)
        this.problem = 'migration'
        // without a copy, the original is not written over at all
        if (!copied) this.locked = true
        return
      }
    }
    if (doc.version > SAVE_VERSION) {
      this.locked = true
      this.problem = 'newer'
    }
    if (doc.version !== SAVE_VERSION) return
    const a = isObj(doc.settings?.audio) ? doc.settings.audio : {}
    for (const k of Object.keys(AUDIO_DEFAULTS)) this.audio[k] = unit(a[k], AUDIO_DEFAULTS[k])
    this.motion = doc.settings?.motion === 'calm' ? 'calm' : 'normal'
    this.textSpeed = TEXT_SPEEDS[doc.settings?.textSpeed] ? doc.settings.textSpeed : 'normal'
    this.textSize = TEXT_SIZES[doc.settings?.textSize] ? doc.settings.textSize : 'normal'
    this.progress = cleanProgress(doc.progress)
  }

  // false when it could not be written (private mode, full storage)
  write() {
    if (!this.storage || this.locked) return false
    try {
      this.storage.setItem(
        SAVE_KEY,
        JSON.stringify({ version: SAVE_VERSION, game: VERSION, savedAt: new Date().toISOString(), settings: { audio: this.audio, motion: this.motion, textSpeed: this.textSpeed, textSize: this.textSize }, progress: this.progress }),
      )
      return true
    } catch {
      return false
    }
  }

  // -> true when a copy is there
  backup(version, raw) {
    try {
      if (!this.storage || !raw) return false
      if (!this.storage.getItem(backupKey(version))) this.storage.setItem(backupKey(version), raw)
      return this.storage.getItem(backupKey(version)) === raw || !!this.storage.getItem(backupKey(version))
    } catch {
      return false // no room for a copy
    }
  }

  // -> the key it was copied under, or null
  copy(tag) {
    try {
      const raw = this.storage?.getItem(SAVE_KEY)
      if (!raw) return null
      let n = 1
      while (this.storage.getItem(copyKey(tag, n))) n++
      this.storage.setItem(copyKey(tag, n), raw)
      return copyKey(tag, n)
    } catch {
      return null
    }
  }

  begin() {
    this.progress = newProgress()
    this.write()
    return this.progress
  }
}

export function browserStorage() {
  try {
    return window.localStorage
  } catch {
    return null
  }
}

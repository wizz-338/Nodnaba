import { AUDIO_DEFAULTS, SAVE_KEY, SAVE_VERSION, START, VERSION } from '../data/gameConfig.js'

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
}

// { id: value } with only the values that `ok` accepts
const table = (o, ok, make = (v) => v) => Object.fromEntries(Object.entries(isObj(o) ? o : {}).filter(([, v]) => ok(v)).map(([k, v]) => [k, make(v)]))
const text = (v) => typeof v === 'string'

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
    flags: isObj(p.flags) ? { ...p.flags } : {},
    time: { minutes: num(p.time?.minutes, d.time.minutes), light: num(p.time?.light, 0) },
    messages: { read: isObj(p.messages?.read) ? { ...p.messages.read } : {} },
    choices,
    items: table(p.items, isObj, (v) => ({ at: text(v.at) ? v.at : '', when: text(v.when) ? v.when : '', used: v.used === true })),
    clues: table(p.clues, text),
    memories: table(p.memories, text),
    deductions: table(p.deductions, text),
    puzzles: table(p.puzzles, text),
    objects: table(p.objects, isObj, (v) => ({ ...v })),
    locks: table(p.locks, isObj, (v) => ({ open: v.open === true, tries: num(v.tries, 0) })),
    hints: table(p.hints, (v) => Number.isInteger(v) && v > 0),
  }
}

// One document under one key: the settings, and the story once it has begun.
export default class SaveManager {
  constructor(storage) {
    this.storage = storage // localStorage, or null where the browser refuses it
    this.audio = { ...AUDIO_DEFAULTS }
    this.progress = null
    this.locked = false // a save from a newer version: left alone
    this.load()
  }

  get hasProgress() {
    return !!this.progress
  }

  load() {
    let doc
    try {
      doc = JSON.parse(this.storage?.getItem(SAVE_KEY) || 'null')
    } catch {
      return // unreadable: start clean
    }
    if (!isObj(doc)) return
    while (doc.version < SAVE_VERSION && MIGRATIONS[doc.version]) doc = MIGRATIONS[doc.version](doc)
    if (doc.version > SAVE_VERSION) this.locked = true
    if (doc.version !== SAVE_VERSION) return
    const a = isObj(doc.settings?.audio) ? doc.settings.audio : {}
    for (const k of Object.keys(AUDIO_DEFAULTS)) this.audio[k] = unit(a[k], AUDIO_DEFAULTS[k])
    this.progress = cleanProgress(doc.progress)
  }

  // false when it could not be written (private mode, full storage)
  write() {
    if (!this.storage || this.locked) return false
    try {
      this.storage.setItem(
        SAVE_KEY,
        JSON.stringify({ version: SAVE_VERSION, game: VERSION, savedAt: new Date().toISOString(), settings: { audio: this.audio }, progress: this.progress }),
      )
      return true
    } catch {
      return false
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

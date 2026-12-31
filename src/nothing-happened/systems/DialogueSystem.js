const CHARS_PER_SECOND = 26

// Plays a script from data/dialogue.js, letter by letter.
//   check(condition): lines with an `if` are only said when it holds
//   era: a script `id@<era>` is said instead of `id` in that era
//   onLine(line): each line as it begins (a person's gesture, its effects)
export default class DialogueSystem {
  constructor(scripts, { check = () => true, era = null, onLine = null } = {}) {
    Object.assign(this, { scripts, check, era, onLine })
    this.lines = null
    this.i = 0
    this.shown = 0
    this.waited = 0
    this.onEnd = null
    this.speed = 1 // DEV 0.0.9: times the usual pace, from the settings (Infinity: at once)
  }

  get active() {
    return !!this.lines
  }

  get line() {
    return this.lines?.[this.i] || null
  }

  get complete() {
    return !!this.line && this.shown >= this.line.text.length
  }

  script(id) {
    return (this.era && this.scripts[`${id}@${this.era}`]) || this.scripts[id]
  }

  start(id, onEnd) {
    const lines = this.script(id)?.filter((l) => this.check(l.if))
    if (!lines?.length) return false
    this.id = id
    this.lines = lines
    this.onEnd = onEnd || null
    this.begin(0)
    return true
  }

  begin(i) {
    this.i = i
    this.shown = 0
    this.waited = 0
    this.onLine?.(this.line)
  }

  update(dt) {
    const l = this.line
    if (!l) return
    if (!this.complete) this.shown = Math.min(l.text.length, this.shown + CHARS_PER_SECOND * this.speed * dt)
    // a silence goes on by itself
    else if (l.pause) {
      this.waited += dt
      if (this.waited >= l.pause) this.advance()
    }
  }

  // the first press finishes the line, the next one moves on
  advance() {
    if (!this.line) return
    if (!this.complete) this.shown = this.line.text.length
    else if (this.line.choices) return
    else if (this.i < this.lines.length - 1) this.begin(this.i + 1)
    else this.end(null)
  }

  // the choices that can be taken now
  get choices() {
    return (this.complete && this.line.choices?.filter((c) => this.check(c.if))) || null
  }

  // -> the choice taken, or null
  choose(choiceId) {
    const c = this.choices?.find((x) => x.id === choiceId)
    if (!c) return null
    const onEnd = this.onEnd
    if (c.next && this.start(c.next, onEnd)) onEnd?.(c.id, false, c)
    else this.end(c.id, c)
    return c
  }

  // onEnd(choice id or null, finished, choice)
  end(choice, c = null) {
    const done = this.onEnd
    this.lines = null
    this.onEnd = null
    done?.(choice, true, c)
  }

  // what the dialogue box shows
  get view() {
    const l = this.line
    if (!l) return null
    return {
      kind: l.kind || 'thought',
      speaker: l.speaker || null,
      text: l.text,
      shown: Math.floor(this.shown),
      complete: this.complete,
      pause: !!l.pause,
      phone: !!l.phone, // DEV 0.0.8: said over the phone (mother's call)
      choices: this.choices?.map(({ id, text }) => ({ id, text })) || null,
    }
  }
}

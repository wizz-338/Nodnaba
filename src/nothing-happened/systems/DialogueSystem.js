const CHARS_PER_SECOND = 26

// Plays a script from data/dialogue.js, letter by letter.
export default class DialogueSystem {
  constructor(scripts) {
    this.scripts = scripts
    this.lines = null
    this.i = 0
    this.shown = 0
    this.onEnd = null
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

  start(id, onEnd) {
    const lines = this.scripts[id]
    if (!lines?.length) return false
    this.id = id
    this.lines = lines
    this.i = 0
    this.shown = 0
    this.onEnd = onEnd || null
    return true
  }

  update(dt) {
    if (this.line && !this.complete) this.shown = Math.min(this.line.text.length, this.shown + CHARS_PER_SECOND * dt)
  }

  // the first press finishes the line, the next one moves on
  advance() {
    if (!this.line) return
    if (!this.complete) this.shown = this.line.text.length
    else if (this.line.choices) return
    else if (this.i < this.lines.length - 1) {
      this.i++
      this.shown = 0
    } else this.end(null)
  }

  choose(choiceId) {
    const c = this.complete && this.line.choices?.find((x) => x.id === choiceId)
    if (!c) return false
    const onEnd = this.onEnd
    if (c.next && this.start(c.next, onEnd)) onEnd?.(c.id, false)
    else this.end(c.id)
    return true
  }

  // onEnd(choice id or null, finished)
  end(choice) {
    const done = this.onEnd
    this.lines = null
    this.onEnd = null
    done?.(choice, true)
  }

  // what the dialogue box shows
  get view() {
    const l = this.line
    if (!l) return null
    return { kind: l.kind || 'thought', speaker: l.speaker || null, text: l.text, shown: Math.floor(this.shown), complete: this.complete, choices: (this.complete && l.choices) || null }
  }
}

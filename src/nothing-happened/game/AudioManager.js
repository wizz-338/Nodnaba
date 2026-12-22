import { SOUNDS } from '../data/sounds.js'
import { tempBuffer } from './tempSounds.js'

// Web Audio: every sound -> its bus (bgm / sfx / ambient) -> master.
// Nothing sounds before unlock(), called from the first key press or click,
// as browsers ask. Any failure here means silence, never an error.
export default class AudioManager {
  constructor({ volumes, urls = {}, Context = globalThis.AudioContext || globalThis.webkitAudioContext }) {
    this.volumes = { ...volumes }
    this.urls = urls
    this.Context = Context
    this.ac = null
    this.bus = {}
    this.buffers = {} // name -> Promise of an AudioBuffer, or null
    this.loops = new Map() // name -> { source, gain } (null while it loads)
    this.wanted = [] // the loops that should be heard now
    this.held = false
    this.dead = false
    this.fadeIn = 1.4 // seconds a place's loops take to come up, and to go
  }

  // how many loops are playing now (for the tests)
  get playing() {
    return [...this.loops.values()].filter(Boolean).length
  }

  unlock() {
    if (this.dead || !this.Context) return
    if (!this.ac) {
      try {
        this.ac = new this.Context()
        this.bus.master = this.ac.createGain()
        this.bus.master.connect(this.ac.destination)
        for (const b of ['bgm', 'sfx', 'ambient']) {
          this.bus[b] = this.ac.createGain()
          this.bus[b].connect(this.bus.master)
        }
        this.applyVolumes()
      } catch {
        this.ac = null
        this.Context = null
        return
      }
      this.setLoops(this.wanted)
    }
    if (!this.held && this.ac.state === 'suspended') this.ac.resume().catch(() => {})
  }

  setVolume(name, v) {
    this.volumes[name] = v
    this.applyVolumes()
  }

  applyVolumes() {
    if (!this.ac) return
    // squared: a slider's middle then sounds like half
    for (const [name, node] of Object.entries(this.bus)) node.gain.value = this.volumes[name] ** 2
  }

  buffer(name) {
    if (!(name in this.buffers)) this.buffers[name] = this.loadBuffer(name).catch(() => null)
    return this.buffers[name]
  }

  async loadBuffer(name) {
    if (this.urls[name]) {
      try {
        const res = await fetch(this.urls[name])
        if (res.ok) return await this.ac.decodeAudioData(await res.arrayBuffer())
      } catch {
        /* fall back to the temporary one */
      }
    }
    return this.dead ? null : tempBuffer(this.ac, name)
  }

  // fade: seconds to come up from silence (loops, so a place's sounds cross-fade)
  // how: { gain (times the sound's own), pan (-1 left .. 1 right) }
  start(buffer, spec, how = {}, fade = 0) {
    const source = this.ac.createBufferSource()
    const gain = this.ac.createGain()
    source.buffer = buffer
    source.loop = !!spec.loop
    const g = spec.gain * (how.gain ?? 1)
    if (fade) {
      gain.gain.setValueAtTime(0, this.ac.currentTime)
      gain.gain.linearRampToValueAtTime(g, this.ac.currentTime + fade)
    } else gain.gain.value = g
    let out = gain
    if (how.pan && this.ac.createStereoPanner) {
      const pan = this.ac.createStereoPanner()
      pan.pan.value = Math.max(-1, Math.min(1, how.pan))
      gain.connect(pan)
      out = pan
    }
    source.connect(gain)
    out.connect(this.bus[spec.bus])
    // a one-shot lets go of its nodes once it has played
    if (!spec.loop) source.onended = () => {
      source.disconnect()
      gain.disconnect()
      if (out !== gain) out.disconnect()
    }
    source.start()
    return { source, gain }
  }

  play(name, how) {
    if (!this.ac || this.held || !SOUNDS[name]) return
    if (how && !(how.gain > 0.01)) return // too far to hear
    this.buffer(name).then((b) => b && !this.dead && !this.held && this.start(b, SOUNDS[name], how))
  }

  // exactly these loops play from now on
  setLoops(names) {
    this.wanted = names
    if (!this.ac) return
    for (const name of [...this.loops.keys()]) if (!names.includes(name)) this.stopLoop(name)
    for (const name of names) {
      if (this.loops.has(name) || !SOUNDS[name]) continue
      this.loops.set(name, null)
      this.buffer(name).then((b) => {
        if (b && !this.dead && this.loops.get(name) === null) this.loops.set(name, this.start(b, SOUNDS[name], {}, this.fadeIn))
      })
    }
  }

  stopLoop(name) {
    const l = this.loops.get(name)
    this.loops.delete(name)
    if (!l) return
    const t = this.ac.currentTime
    l.gain.gain.setValueAtTime(l.gain.gain.value, t)
    l.gain.gain.linearRampToValueAtTime(0, t + this.fadeIn)
    l.source.stop(t + this.fadeIn + 0.05)
    l.source.onended = () => {
      l.source.disconnect()
      l.gain.disconnect()
    }
  }

  // paused: everything stops where it is
  hold(on) {
    this.held = on
    if (!this.ac) return
    ;(on ? this.ac.suspend() : this.ac.resume()).catch(() => {})
  }

  destroy() {
    this.dead = true
    this.loops.clear()
    this.ac?.close().catch(() => {})
    this.ac = null
  }
}

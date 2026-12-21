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

  start(buffer, spec) {
    const source = this.ac.createBufferSource()
    const gain = this.ac.createGain()
    source.buffer = buffer
    source.loop = !!spec.loop
    gain.gain.value = spec.gain
    source.connect(gain).connect(this.bus[spec.bus])
    source.start()
    return { source, gain }
  }

  play(name) {
    if (!this.ac || this.held || !SOUNDS[name]) return
    this.buffer(name).then((b) => b && !this.dead && !this.held && this.start(b, SOUNDS[name]))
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
        if (b && !this.dead && this.loops.get(name) === null) this.loops.set(name, this.start(b, SOUNDS[name]))
      })
    }
  }

  stopLoop(name) {
    const l = this.loops.get(name)
    this.loops.delete(name)
    if (!l) return
    const t = this.ac.currentTime
    l.gain.gain.setValueAtTime(l.gain.gain.value, t)
    l.gain.gain.linearRampToValueAtTime(0, t + 0.4)
    l.source.stop(t + 0.45)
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

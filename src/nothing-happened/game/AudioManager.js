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
      if (this.radioWanted) this.radio(this.radioWanted)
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
    if (!this.ac || this.held || !SOUNDS[name] || SOUNDS[name].radio) return
    if (how && !(how.gain > 0.01)) return // too far to hear
    this.buffer(name).then((b) => b && !this.dead && !this.held && this.start(b, SOUNDS[name], how))
  }

  // exactly these loops play from now on
  setLoops(names) {
    this.wanted = names
    if (!this.ac) return
    for (const name of [...this.loops.keys()]) if (!names.includes(name)) this.stopLoop(name)
    for (const name of names) {
      if (this.loops.has(name) || !SOUNDS[name] || SOUNDS[name].radio) continue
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

  // ---- the shop's radio: ONE channel, whatever calls it. state:
  //   null (silent, all its nodes let go) or
  //   { music: 0..1, talk: 0..1, hiss: 0..1, level: 0..1 (its volume and distance), muffle: 0..1 (a wall between), pan }
  // The song plays on while the radio is on, so turning to it lands mid-song.
  radio(state) {
    this.radioWanted = state
    if (!this.ac || this.dead) return
    if (!state) return this.radioOff()
    if (!this.radioNodes) this.radioOn()
    const n = this.radioNodes
    const t = this.ac.currentTime
    const set = (param, v) => param.setTargetAtTime(v, t, 0.12)
    const lv = state.level
    set(n.music.gain, (state.music ** 1.4) * lv)
    set(n.talk.gain, state.talk * lv * 0.8)
    set(n.hiss.gain, state.hiss * lv)
    set(n.band.frequency, 4200 - 3300 * (state.muffle || 0)) // a wall takes the top off
    if (n.pan) set(n.pan.pan, Math.max(-1, Math.min(1, state.pan || 0)))
  }

  radioOn() {
    const ac = this.ac
    const n = (this.radioNodes = { sources: [] })
    n.low = ac.createBiquadFilter() // a small speaker: no deep bass
    n.low.type = 'highpass'
    n.low.frequency.value = 240
    n.band = ac.createBiquadFilter()
    n.band.type = 'lowpass'
    n.band.frequency.value = 4200
    n.out = ac.createGain()
    n.low.connect(n.band)
    n.band.connect(n.out)
    let out = n.out
    if (ac.createStereoPanner) {
      n.pan = ac.createStereoPanner()
      n.out.connect(n.pan)
      out = n.pan
    }
    out.connect(this.bus.bgm)
    for (const [key, name] of [['music', 'theme_unknown_song'], ['talk', 'radio-talk'], ['hiss', 'radio-static']]) {
      n[key] = ac.createGain()
      n[key].gain.value = 0
      n[key].connect(name === 'radio-static' ? this.bus.ambient : n.low)
      this.buffer(name).then((b) => {
        if (!b || this.dead || this.radioNodes !== n) return
        const src = ac.createBufferSource()
        src.buffer = b
        src.loop = true
        src.connect(n[key])
        src.start()
        n.sources.push(src)
      })
    }
    this.radioCount = (this.radioCount || 0) + 1
  }

  radioOff() {
    const n = this.radioNodes
    if (!n) return
    this.radioNodes = null
    for (const s of n.sources) {
      try {
        s.stop()
      } catch {
        /* already stopped */
      }
      s.disconnect()
    }
    for (const k of ['music', 'talk', 'hiss', 'low', 'band', 'out', 'pan']) n[k]?.disconnect()
  }

  // how many radio sounds are going now (for the tests: never more than 3, from one radio)
  get radioSources() {
    return this.radioNodes ? this.radioNodes.sources.length : 0
  }

  // paused: everything stops where it is
  hold(on) {
    this.held = on
    if (!this.ac) return
    ;(on ? this.ac.suspend() : this.ac.resume()).catch(() => {})
  }

  destroy() {
    this.radioOff()
    this.dead = true
    this.loops.clear()
    this.ac?.close().catch(() => {})
    this.ac = null
  }
}

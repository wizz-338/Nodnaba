// Every sound is made here with Web Audio (noise, oscillators, filters, a
// generated room reverb): nothing is recorded or fetched. No music in the
// demo: the room's tone, footsteps, cloth, water, blows, and from S03's first
// blow until the way opens a low, dry drum (Hojo_Opus_v02_KO.md, 소리 표).

let ac: AudioContext | null = null
let master: GainNode, sfx: GainNode, amb: GainNode, drum: GainNode, verb: ConvolverNode, verbIn: GainNode
let noiseBuf: AudioBuffer
let roomSrc: AudioBufferSourceNode | null = null
let roomFilter: BiquadFilterNode
let muted = false
let volume = 0.9
let duck = 1 // sound effects and UI cut (the king's hand)

export function initAudio() {
  if (ac) { if (ac.state === 'suspended') ac.resume(); return }
  const AC = window.AudioContext || (window as any).webkitAudioContext
  if (!AC) return
  ac = new AC()
  master = ac.createGain(); master.gain.value = muted ? 0 : volume
  master.connect(ac.destination)
  sfx = ac.createGain(); sfx.connect(master)
  amb = ac.createGain(); amb.gain.value = 0; amb.connect(master)
  drum = ac.createGain(); drum.gain.value = 0.0; drum.connect(master)
  // the corridor's reverb: decaying noise, a little dark
  verb = ac.createConvolver()
  const len = Math.floor(ac.sampleRate * 2.2)
  const ir = ac.createBuffer(2, len, ac.sampleRate)
  for (let ch = 0; ch < 2; ch++) {
    const d = ir.getChannelData(ch)
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2) * (i < 400 ? i / 400 : 1)
  }
  verb.buffer = ir
  verbIn = ac.createGain(); verbIn.gain.value = 0.32
  const verbLP = ac.createBiquadFilter(); verbLP.type = 'lowpass'; verbLP.frequency.value = 3200
  verbIn.connect(verb); verb.connect(verbLP); verbLP.connect(master)
  noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate)
  const nd = noiseBuf.getChannelData(0)
  let last = 0
  for (let i = 0; i < nd.length; i++) { const w = Math.random() * 2 - 1; nd[i] = w; last = last }
  // the room: brown-ish noise, low
  roomSrc = ac.createBufferSource(); roomSrc.buffer = brown(ac); roomSrc.loop = true
  roomFilter = ac.createBiquadFilter(); roomFilter.type = 'lowpass'; roomFilter.frequency.value = 380
  roomSrc.connect(roomFilter); roomFilter.connect(amb)
  roomSrc.start()
}

function brown(a: AudioContext) {
  const b = a.createBuffer(1, a.sampleRate * 4, a.sampleRate)
  const d = b.getChannelData(0)
  let l = 0
  for (let i = 0; i < d.length; i++) { l = (l + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = l * 3.2 }
  return b
}

// rain beyond the eaves: a hiss and a low wash, looped (S01)
let rainG: GainNode | null = null
export function rain(level: number, time = 1) {
  if (!ac) return
  if (!rainG) {
    rainG = ac.createGain(); rainG.gain.value = 0; rainG.connect(master)
    const src = ac.createBufferSource(); src.buffer = noiseBuf; src.loop = true
    const hp = ac.createBiquadFilter(); hp.type = 'bandpass'; hp.frequency.value = 2600; hp.Q.value = 0.4
    const lo = ac.createBufferSource(); lo.buffer = brown(ac); lo.loop = true
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 500
    const g2 = ac.createGain(); g2.gain.value = 0.6
    src.connect(hp); hp.connect(rainG); lo.connect(lp); lp.connect(g2); g2.connect(rainG)
    src.start(); lo.start()
  }
  rainG.gain.setTargetAtTime(level * 0.16, ac.currentTime, time / 3)
}

export function suspendAudio(on: boolean) { if (!ac) return; on ? ac.suspend() : ac.resume() }
export function setMuted(m: boolean) { muted = m; if (master && ac) master.gain.setTargetAtTime(m ? 0 : volume, ac.currentTime, 0.02) }
export function isMuted() { return muted }

// the room tone: level 0..1 and how open it sounds (outside widens it)
export function room(level: number, open = 0, time = 0.6) {
  if (!ac) return
  amb.gain.setTargetAtTime(level * 0.22, ac.currentTime, time / 3)
  roomFilter.frequency.setTargetAtTime(380 + open * 1400, ac.currentTime, time / 3)
}
// everything but the room off (and back), for silences
export function hush(on: boolean, time = 0.05) {
  if (!ac) return
  duck = on ? 0 : 1
  sfx.gain.setTargetAtTime(on ? 0.0001 : 1, ac.currentTime, time / 3)
}
export function drums(on: boolean) {
  if (!ac) return
  drum.gain.setTargetAtTime(on ? 0.5 : 0, ac.currentTime, on ? 0.2 : 0.04)
  if (on && !drumTimer) drumLoop()
  if (!on && drumTimer) { clearTimeout(drumTimer); drumTimer = 0 }
}
export function drumLevel(k: number) { if (ac) drum.gain.setTargetAtTime(0.5 * k, ac.currentTime, 0.15) }

let drumTimer = 0
let drumStep = 0
function drumLoop() {
  if (!ac) return
  // 88 bpm, eighths: low skin, dry wood, space
  const pat = [1, 0, 2, 0, 1, 1, 2, 0, 1, 0, 2, 2, 1, 0, 2, 0]
  const p = pat[drumStep++ % pat.length]
  const t = ac.currentTime + 0.02
  if (p === 1) skin(t, 62, 0.9)
  if (p === 2) wood(t, 0.35)
  drumTimer = window.setTimeout(drumLoop, 60000 / 88 / 2)
}
function skin(t: number, f: number, v: number) {
  const o = ac!.createOscillator(), g = ac!.createGain()
  o.frequency.setValueAtTime(f * 1.8, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.08)
  g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.32)
  o.connect(g); g.connect(drum); o.start(t); o.stop(t + 0.35)
  noise(t, 0.04, 'lowpass', 900, 0.4 * v, drum)
}
function wood(t: number, v: number) {
  const o = ac!.createOscillator(), g = ac!.createGain()
  o.type = 'triangle'; o.frequency.setValueAtTime(620, t)
  g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.06)
  o.connect(g); g.connect(drum); o.start(t); o.stop(t + 0.08)
}

// ---- building blocks -------------------------------------------------------
function out(pan: number, wet: number) {
  const p = ac!.createStereoPanner()
  p.pan.value = Math.max(-1, Math.min(1, pan))
  p.connect(sfx)
  if (wet > 0) { const w = ac!.createGain(); w.gain.value = wet; p.connect(w); w.connect(verbIn) }
  return p
}
function noise(t: number, dur: number, type: BiquadFilterType, f: number, v: number, to: AudioNode, q = 1, fEnd?: number) {
  const s = ac!.createBufferSource(); s.buffer = noiseBuf
  s.playbackRate.value = 0.8 + Math.random() * 0.4
  const fl = ac!.createBiquadFilter(); fl.type = type; fl.frequency.setValueAtTime(f, t); fl.Q.value = q
  if (fEnd) fl.frequency.exponentialRampToValueAtTime(fEnd, t + dur)
  const g = ac!.createGain()
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + Math.min(0.01, dur / 4)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  s.connect(fl); fl.connect(g); g.connect(to)
  s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.02)
}
function tone(t: number, f0: number, f1: number, dur: number, v: number, to: AudioNode, type: OscillatorType = 'sine') {
  const o = ac!.createOscillator(), g = ac!.createGain()
  o.type = type
  o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur)
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  o.connect(g); g.connect(to); o.start(t); o.stop(t + dur + 0.02)
}

// ---- the sounds ----------------------------------------------------------------
export type Step = 'shoe' | 'soft' | 'hojo' | 'boot' | 'bare'
// one footstep. pan −1..1, vol 0..1
export function step(kind: Step, pan = 0, vol = 1) {
  if (!ac || duck === 0) return
  const t = ac.currentTime + 0.005
  const o = out(pan, 0.35)
  const v = vol * (0.85 + Math.random() * 0.3)
  if (kind === 'shoe') {
    // a hard heel on polished boards
    noise(t, 0.035, 'bandpass', 2600 + Math.random() * 600, 0.32 * v, o, 2.2)
    tone(t, 170, 90, 0.05, 0.22 * v, o)
  } else if (kind === 'hojo') {
    // 호조: softer, heavier soles
    noise(t, 0.05, 'bandpass', 1300 + Math.random() * 300, 0.22 * v, o, 1.4)
    tone(t, 120, 70, 0.07, 0.25 * v, o)
  } else if (kind === 'soft') {
    noise(t, 0.06, 'bandpass', 900, 0.16 * v, o, 1)
  } else if (kind === 'boot') {
    noise(t, 0.05, 'bandpass', 1500, 0.3 * v, o, 1.2)
    tone(t, 110, 60, 0.08, 0.3 * v, o)
  } else {
    noise(t, 0.04, 'lowpass', 700, 0.12 * v, o)
  }
}
export function slide(pan = 0, vol = 1) {
  if (!ac || duck === 0) return
  noise(ac.currentTime, 0.22, 'bandpass', 1800, 0.12 * vol, out(pan, 0.2), 1.5, 900)
}
export function cloth(pan = 0, vol = 1) {
  if (!ac) return
  noise(ac.currentTime, 0.28, 'bandpass', 1100, 0.07 * vol, out(pan, 0.1), 0.8, 2200)
}
// a hand against a pillar, sliding (the king)
export function friction(pan = 0, vol = 1) {
  if (!ac) return
  noise(ac.currentTime, 0.5, 'bandpass', 700, 0.08 * vol, out(pan, 0.15), 3, 500)
}
export function sleeve(pan = 0) {
  if (!ac) return
  noise(ac.currentTime, 0.18, 'highpass', 2400, 0.06, out(pan, 0.05), 0.7)
}
export function waterDrop(pan = 0) {
  if (!ac) return
  const t = ac.currentTime
  const o = out(pan, 0.5)
  tone(t, 1500, 520, 0.07, 0.22, o)
  noise(t, 0.05, 'highpass', 3000, 0.06, o)
}
export function swallowLaugh(pan = 0) {
  if (!ac) return
  // a short breath caught in the nose: two little puffs, then held
  const t = ac.currentTime
  const o = out(pan, 0.1)
  noise(t, 0.06, 'bandpass', 1400, 0.05, o, 4)
  noise(t + 0.09, 0.05, 'bandpass', 1300, 0.04, o, 4)
}
export function doorSlam(far = true, pan = 0.8) {
  if (!ac) return
  const t = ac.currentTime
  const o = out(pan, far ? 0.9 : 0.5)
  tone(t, 90, 38, 0.5, far ? 0.5 : 0.8, o)
  noise(t, 0.3, 'lowpass', far ? 700 : 1400, far ? 0.35 : 0.6, o)
  noise(t + 0.03, 0.12, 'bandpass', 2200, 0.08, o, 3)
}
export function slideDoor(pan = 0, shut = true) {
  if (!ac) return
  const t = ac.currentTime
  const o = out(pan, 0.4)
  noise(t, 0.4, 'bandpass', 600, 0.1, o, 2, 400)
  if (shut) { noise(t + 0.38, 0.08, 'lowpass', 900, 0.25, o); tone(t + 0.38, 140, 80, 0.1, 0.2, o) }
}
// the blow from the left that is never shown
export function bigImpact(pan = -0.8) {
  if (!ac) return
  const t = ac.currentTime
  const o = out(pan, 1)
  tone(t, 70, 30, 0.9, 1.0, o)
  noise(t, 0.6, 'lowpass', 1800, 0.9, o, 0.7, 300)
  noise(t, 0.08, 'highpass', 2500, 0.4, o)
}
export function windup(pan = 0) {
  if (!ac || duck === 0) return
  noise(ac.currentTime, 0.32, 'bandpass', 500, 0.08, out(pan, 0.1), 2, 1800)
}
// 받아치기 caught: a dry crack, a body's weight stopped
export function parry(pan = 0) {
  if (!ac) return
  const t = ac.currentTime
  const o = out(pan, 0.45)
  noise(t, 0.05, 'highpass', 1800, 0.7, o)
  tone(t, 220, 90, 0.12, 0.7, o, 'triangle')
  noise(t, 0.18, 'bandpass', 900, 0.3, o, 1.2)
}
export function guard(pan = 0) {
  if (!ac || duck === 0) return
  noise(ac.currentTime, 0.09, 'bandpass', 1600, 0.07, out(pan, 0.05), 1, 3200)
}
export function push(pan = 0) {
  if (!ac) return
  const t = ac.currentTime
  const o = out(pan, 0.3)
  noise(t, 0.25, 'bandpass', 700, 0.4, o, 1.2, 2400)
  tone(t, 160, 70, 0.14, 0.5, o)
}
export function thud(pan = 0, big = 1) {
  if (!ac || duck === 0) return
  const t = ac.currentTime
  const o = out(pan, 0.45)
  tone(t, 110, 45, 0.22 * big, 0.7 * big, o)
  noise(t, 0.16, 'lowpass', 900, 0.4 * big, o)
}
export function wallHit(pan = 0) {
  if (!ac) return
  const t = ac.currentTime
  const o = out(pan, 0.7)
  tone(t, 80, 35, 0.4, 0.9, o)
  noise(t, 0.3, 'lowpass', 1400, 0.6, o)
  noise(t + 0.04, 0.25, 'bandpass', 400, 0.25, o, 6) // the wood answering
}
export function block(pan = 0) {
  if (!ac || duck === 0) return
  const t = ac.currentTime
  const o = out(pan, 0.2)
  noise(t, 0.05, 'bandpass', 1200, 0.3, o, 1.5)
  tone(t, 180, 120, 0.06, 0.3, o)
}
export function hit(pan = 0) {
  if (!ac || duck === 0) return
  const t = ac.currentTime
  const o = out(pan, 0.3)
  noise(t, 0.06, 'highpass', 1200, 0.5, o)
  tone(t, 140, 55, 0.16, 0.7, o)
}
export function hurt(pan = 0) {
  if (!ac || duck === 0) return
  const t = ac.currentTime
  const o = out(pan, 0.25)
  tone(t, 95, 40, 0.24, 0.8, o)
  noise(t, 0.1, 'lowpass', 1200, 0.5, o)
}
export function whiff(pan = 0) {
  if (!ac || duck === 0) return
  noise(ac.currentTime, 0.18, 'bandpass', 900, 0.12, out(pan, 0.1), 1.5, 300)
}
export function handFloor(pan = 0) {
  if (!ac) return
  const t = ac.currentTime
  const o = out(pan, 0.25)
  noise(t, 0.04, 'lowpass', 600, 0.18, o)
  tone(t, 200, 140, 0.04, 0.08, o)
}
export function chair(pan = 0) {
  if (!ac) return
  noise(ac.currentTime, 0.3, 'bandpass', 500, 0.08, out(pan, 0.2), 3, 700)
}
// after the title only: one low note left to ring
export function titleTail() {
  if (!ac) return
  const t = ac.currentTime
  const o = out(0, 1.4)
  tone(t, 110, 108, 3.5, 0.18, o, 'triangle')
  tone(t, 165, 164, 3.0, 0.08, o)
}
export function uiTick() {
  if (!ac || duck === 0) return
  tone(ac.currentTime, 900, 800, 0.04, 0.05, out(0, 0))
}

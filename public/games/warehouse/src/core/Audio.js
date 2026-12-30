// every sound is made here (nothing recorded): the hall's air, her boots,
// the parcels, the shutter. `music` is an empty bus for a score to come.
let ac = null, out, wet, music, on = localStorage.getItem('nodnaba.hall.sound') !== 'off', bed = null, nextDrip = 4
const rnd = Math.random
function noiseBuf(sec, brown) {
  const n = Math.ceil(ac.sampleRate * sec), b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0); let p = 0
  for (let i = 0; i < n; i++) { const w = rnd() * 2 - 1; d[i] = brown ? (p = (p + 0.02 * w) / 1.02) * 3.5 : w }
  return b
}
let WHITE, BROWN
export function wake() {
  if (!on) return
  if (!ac) {
    try { ac = new (window.AudioContext || window.webkitAudioContext)() } catch { return }
    WHITE = noiseBuf(1.5); BROWN = noiseBuf(4, true)
    out = ac.createGain(); out.gain.value = 0.9; const comp = ac.createDynamicsCompressor(); out.connect(comp).connect(ac.destination)
    const ir = ac.createBuffer(2, ac.sampleRate * 1.6, ac.sampleRate)      // a big concrete room
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] = (rnd() * 2 - 1) * Math.pow(1 - i / d.length, 3.2) }
    const conv = ac.createConvolver(); conv.buffer = ir; wet = ac.createGain(); wet.gain.value = 0.22; wet.connect(conv).connect(out)
    music = ac.createGain(); music.gain.value = 0.6; music.connect(out)
    const air = ac.createBufferSource(), lp = ac.createBiquadFilter(), g = ac.createGain(); air.buffer = BROWN; air.loop = true; lp.type = 'lowpass'; lp.frequency.value = 190; g.gain.value = 0.16; air.connect(lp).connect(g).connect(out); air.start()
    const fan = ac.createOscillator(), fg = ac.createGain(); fan.frequency.value = 58; fg.gain.value = 0.012; fan.connect(fg).connect(out); fan.start()
    const day = ac.createBufferSource(), bp = ac.createBiquadFilter(); bed = ac.createGain(); day.buffer = WHITE; day.loop = true; bp.type = 'bandpass'; bp.frequency.value = 480; bp.Q.value = 0.4; bed.gain.value = 0; day.connect(bp).connect(bed).connect(out); day.start()
  }
  if (ac.state !== 'running') ac.resume()
}
export const isOn = () => on
export function toggle() { on = !on; localStorage.setItem('nodnaba.hall.sound', on ? 'on' : 'off'); if (on) wake(); else ac?.suspend(); return on }
export function rest(hidden) { if (!ac || !on) return; if (hidden) ac.suspend(); else ac.resume() }
export const musicBus = () => music
export function daylight(v) { if (bed) bed.gain.setTargetAtTime(v * 0.028, ac.currentTime, 0.3) }

const ready = () => on && ac && ac.state === 'running'
function env(vol, d, a = 0.004, room = 1, at = 0) { const g = ac.createGain(), t = ac.currentTime + at; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + d); g.connect(out); if (room) { const s = ac.createGain(); s.gain.value = room; g.connect(s).connect(wet) } return g }
function hiss(vol, d, f, q = 0.8, type = 'bandpass', o = {}) { if (!ready()) return; const s = ac.createBufferSource(), b = ac.createBiquadFilter(), t = ac.currentTime + (o.at ?? 0); s.buffer = WHITE; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t); if (o.to) b.frequency.exponentialRampToValueAtTime(o.to, t + d); s.connect(b).connect(env(vol, d, o.a, o.room, o.at)); s.start(t, rnd()); s.stop(t + d + 0.02) }
function hum(vol, d, f, to = f, type = 'sine', o = {}) { if (!ready()) return; const s = ac.createOscillator(), t = ac.currentTime + (o.at ?? 0); s.type = type; s.frequency.setValueAtTime(f, t); s.frequency.exponentialRampToValueAtTime(to, t + d); s.connect(env(vol, d, o.a, o.room, o.at)); s.start(t); s.stop(t + d + 0.02) }

export const sfx = {
  step(wood, load, run) { const p = 0.92 + rnd() * 0.16, v = (load ? 1.25 : 1) * (run ? 1.2 : 1); if (wood) { hum(0.10 * v, 0.09, 190 * p, 120); hiss(0.05 * v, 0.05, 900 * p) } else { hum(0.085 * v, 0.08, 92 * p, 48, 'sine', { room: 1.4 }); hiss(0.05 * v, 0.055, 1500 * p, 0.7, 'bandpass', { room: 1.6 }); hiss(0.022 * v, 0.09, 420, 0.8, 'lowpass', { at: 0.02 }) } },
  lift() { hiss(0.07, 0.16, 700, 0.6, 'bandpass', { to: 1700, a: 0.03 }); hum(0.06, 0.12, 110, 160, 'sine', { at: 0.05 }) },
  put(w = 1) { hum(0.16 * w, 0.16, 105, 46, 'sine', { room: 1.6 }); hiss(0.09 * w, 0.1, 520, 0.6); hiss(0.035, 0.18, 2400, 0.6, 'bandpass', { at: 0.04 }) },
  shelf() { hum(0.10, 0.2, 230, 150, 'triangle', { room: 1.8 }); hum(0.035, 0.5, 910, 880, 'sine', { room: 2 }); hiss(0.08, 0.08, 700) },
  shutter(sec, up) { for (let i = 0; i < sec / 0.075; i++) hiss(0.05 + rnd() * 0.03, 0.06, 900 + rnd() * 900, 1.6, 'bandpass', { at: i * 0.075, room: 1.6 }); hiss(0.07, sec, 260, 0.6, 'bandpass', { a: 0.1 }); hum(0.16, 0.3, 80, 42, 'sine', { at: up ? 0 : sec, room: 2 }) },
  truck() { hum(0.05, 1.7, 44, 62, 'sawtooth', { a: 0.6, room: 1.5 }); hiss(0.05, 0.6, 3000, 0.4, 'highpass', { at: 1.6, a: 0.02 }) },
  horn() { for (const at of [0, 0.24]) { hum(0.03, 0.16, 392, 392, 'square', { at, room: 2 }); hum(0.03, 0.16, 494, 494, 'square', { at, room: 2 }) } },
  tick(p = 1) { hum(0.03, 0.04, 1300 * p, 1100 * p, 'triangle', { room: 0 }) },
  exact() { hum(0.07, 0.18, 784, 784, 'triangle'); hum(0.07, 0.34, 1175, 1175, 'triangle', { at: 0.09 }) },
  good() { hum(0.06, 0.2, 659, 659, 'triangle') },
  miss() { hum(0.06, 0.2, 220, 170, 'triangle') },
  coin(i = 0) { hum(0.035, 0.12, 1320 + i * 90, 1320 + i * 90, 'triangle', { room: 0.6 }) },
  ui() { hum(0.03, 0.05, 620, 720, 'triangle', { room: 0 }) },
  plank() { hum(0.13, 0.12, 170, 95, 'triangle'); hiss(0.07, 0.07, 800) },
  cloth() { hiss(0.07, 0.26, 1500, 0.4, 'bandpass', { a: 0.07 }) },
}
export function ambience(dt) {              // a drip somewhere, a beam settling
  if (!ready() || (nextDrip -= dt) > 0) return
  nextDrip = 5 + rnd() * 9
  if (rnd() < 0.75) { const p = 1200 + rnd() * 700; hum(0.018, 0.07, p, p * 1.6, 'sine', { room: 4 }) } else { hum(0.03, 0.7, 140, 128, 'triangle', { room: 4, a: 0.02 }) }
}

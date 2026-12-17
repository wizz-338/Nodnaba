// Sound effects made on the spot with WebAudio (no files).
let ctx: AudioContext | null = null
let master: GainNode | null = null
let volume = 0.7
let enabled = true
const last = new Map<string, number>()

export function initAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return }
  try {
    ctx = new AudioContext()
    master = ctx.createGain()
    master.gain.value = enabled ? volume : 0
    master.connect(ctx.destination)
  } catch { ctx = null }
}
export function setSound(on: boolean, vol: number) {
  enabled = on; volume = vol
  if (master) master.gain.value = on ? vol : 0
}
export function suspendAudio(s: boolean) {
  if (!ctx) return
  if (s) ctx.suspend(); else ctx.resume()
}

let noiseBuf: AudioBuffer | null = null
function noise() {
  if (!ctx) return null
  if (!noiseBuf) {
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate)
    const d = noiseBuf.getChannelData(0)
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  }
  return noiseBuf
}

function gap(key: string, ms: number) {
  const now = performance.now()
  if ((last.get(key) ?? 0) + ms > now) return false
  last.set(key, now)
  return true
}

function tone(freq: number, dur: number, type: OscillatorType, vol: number, slide = 1, delay = 0) {
  if (!ctx || !master || !enabled) return
  const t = ctx.currentTime + delay
  const o = ctx.createOscillator(), g = ctx.createGain()
  o.type = type
  o.frequency.setValueAtTime(freq, t)
  o.frequency.exponentialRampToValueAtTime(Math.max(20, freq * slide), t + dur)
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(vol, t + 0.008)
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  o.connect(g).connect(master)
  o.start(t); o.stop(t + dur + 0.02)
}
function burst(dur: number, vol: number, freq: number, q = 1, delay = 0) {
  if (!ctx || !master || !enabled) return
  const t = ctx.currentTime + delay
  const s = ctx.createBufferSource(); s.buffer = noise()
  const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q
  const g = ctx.createGain()
  g.gain.setValueAtTime(vol, t)
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  s.connect(f).connect(g).connect(master)
  s.start(t); s.stop(t + dur + 0.02)
}

export const sfx = {
  dash() { burst(.19,.27,3300,.65); tone(540,.18,'triangle',.14,.18) },
  chain() { [660,880,1320].forEach((hz,i)=>tone(hz,.14,'triangle',.12,1.1,i*.05)) },
  hit(heavy = false, blocked = false) {
    if (!gap(heavy ? 'hh' : 'h', heavy ? 40 : 55)) return
    if (blocked) { tone(900, 0.06, 'square', 0.05, 0.8); burst(0.05, 0.1, 3000, 4); return }
    burst(heavy ? 0.16 : 0.07, heavy ? 0.5 : 0.25, heavy ? 500 : 1400, 1)
    tone(heavy ? 120 : 260 + Math.random() * 60, heavy ? 0.18 : 0.07, 'triangle', heavy ? 0.35 : 0.15, 0.5)
  },
  swish() { if (gap('sw', 70)) burst(0.09, 0.08, 2500, 0.7) },
  kill() { if (!gap('k', 60)) return; burst(0.2, 0.3, 800, 0.8); tone(520, 0.12, 'square', 0.06, 1.6) },
  pickup(pitch = 1) { if (gap('p', 35)) tone(660 * pitch, 0.08, 'sine', 0.12, 1.5) },
  stat() { if (gap('st', 90)) { tone(880, 0.07, 'triangle', 0.1, 1.2); tone(1320, 0.1, 'triangle', 0.08, 1.2, 0.05) } },
  upgrade() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.25, 'triangle', 0.15, 1, i * 0.08)); burst(0.4, 0.1, 6000, 0.5, 0.25) },
  hurt() { if (gap('hu', 120)) { tone(220, 0.15, 'sawtooth', 0.12, 0.6); burst(0.08, 0.15, 900) } },
  death() { tone(400, 0.6, 'triangle', 0.2, 0.3); tone(300, 0.7, 'sine', 0.15, 0.4, 0.1) },
  revive() { [392, 523, 659].forEach((f, i) => tone(f, 0.2, 'sine', 0.12, 1, i * 0.07)) },
  wave() { if (gap('wv', 80)) { burst(0.3, 0.25, 300, 0.6); tone(180, 0.25, 'sine', 0.2, 0.5) } },
  slam() { if (gap('sl', 100)) { burst(0.4, 0.6, 180, 0.7); tone(70, 0.4, 'sine', 0.5, 0.5) } },
  roar() { tone(110, 0.8, 'sawtooth', 0.15, 0.6); burst(0.7, 0.2, 400, 0.5) },
  warn() { if (gap('wr', 150)) tone(700, 0.12, 'square', 0.05, 1) },
  click() { tone(1000, 0.04, 'square', 0.04, 1) },
  gate() { burst(0.8, 0.5, 220, 0.5); tone(90, 0.7, 'sine', 0.4, 0.5) },
  win() { [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => tone(f, 0.3, 'triangle', 0.15, 1, i * 0.12)) },
}

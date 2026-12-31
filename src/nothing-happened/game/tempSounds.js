// TEMPORARY sounds, worked out from sine waves and noise (no files). A real
// file with the same name in assets/audio/ is used instead of these.
import { SOUNDS } from '../data/sounds.js'

const RATE = 22050
const TAU = Math.PI * 2

function noise(seed = 1) {
  let s = seed
  return () => ((s = (s * 16807) % 2147483647) / 2147483647) * 2 - 1
}

// chords of soft detuned sines with a few bell notes over them
function pad(chords, bells, chordLen) {
  const n = Math.floor(chords.length * chordLen * RATE)
  const out = new Float32Array(n)
  chords.forEach((chord, c) => {
    const from = Math.floor(c * chordLen * RATE)
    const len = Math.floor(chordLen * RATE)
    for (const f of chord) {
      for (let i = 0; i < len; i++) {
        const t = i / RATE
        const env = Math.sin((Math.PI * i) / len) ** 0.8
        out[from + i] += Math.sin(TAU * f * t + 0.6 * Math.sin(TAU * 0.35 * t)) * env * 0.09
      }
    }
  })
  for (const [at, f] of bells) {
    const from = Math.floor(at * RATE)
    for (let i = 0; i < RATE * 2.6 && from + i < n; i++) {
      const t = i / RATE
      const end = Math.min(1, (n - from - i) / 2000)
      out[from + i] += (Math.sin(TAU * f * t) + 0.35 * Math.sin(TAU * f * 2.01 * t)) * Math.exp(-t * 2.1) * Math.min(1, t * 90) * 0.1 * end
    }
  }
  return out
}

const F = { C3: 130.8, D3: 146.8, E3: 164.8, F3: 174.6, G3: 196, A3: 220, B3: 246.9, C4: 261.6, D4: 293.7, E4: 329.6, G4: 392, A4: 440, B4: 493.9, C5: 523.3, D5: 587.3, E5: 659.3, G5: 784 }

// a soft struck string: a few overtones, each dying away sooner
function notes(list, seconds, decay) {
  const out = new Float32Array(Math.floor(seconds * RATE))
  for (const [at, f] of list) {
    const from = Math.floor(at * RATE)
    for (let i = 0; from + i < out.length; i++) {
      const t = i / RATE
      const end = Math.min(1, (out.length - from - i) / 800)
      out[from + i] += (Math.sin(TAU * f * t) + 0.4 * Math.sin(TAU * 2 * f * t) * Math.exp(-t * 3) + 0.15 * Math.sin(TAU * 3 * f * t) * Math.exp(-t * 6)) * Math.exp(-t * decay) * Math.min(1, t * 160) * 0.24 * end
    }
  }
  return out
}

// something light (or wooden: low `bright`) sliding
function rustle(seconds, bright, seed, swell = 0.5) {
  const out = new Float32Array(Math.floor(seconds * RATE))
  const r = noise(seed)
  let a = 0
  for (let i = 0; i < out.length; i++) {
    a += (r() - a) * bright
    const p = i / out.length
    out[i] = a * Math.sin(Math.PI * p ** swell) * (0.6 + 0.4 * Math.sin(p * 40)) * (bright < 0.2 ? 2.2 : 0.7)
  }
  return out
}

const MAKERS = {
  'bgm-title': () =>
    pad([[F.F3, F.A3, F.C4, F.E4], [F.E3, F.G3, F.B3, F.D4], [F.D3, F.A3, F.C4, F.E4], [F.C3, F.G3, F.B3, F.E4]], [[0.8, F.E5], [2.6, F.C5], [5.2, F.D5], [7.4, F.B4], [9, F.A4], [11.2, F.C5], [13, F.G4]], 4),
  'bgm-bedroom': () => pad([[F.C3, F.G3, F.E4], [F.A3, F.C4, F.E4], [F.F3, F.C4, F.A3], [F.G3, F.D4, F.B3]], [[1.5, F.G5], [3.2, F.E5], [7, F.C5], [11.5, F.A4], [14, F.D5]], 5),
  wind() {
    const len = 6 * RATE
    const over = RATE // the end fades into the start, so the loop has no seam
    const r = noise(7)
    const raw = new Float32Array(len + over)
    let a = 0
    let b = 0
    for (let i = 0; i < raw.length; i++) {
      a += (r() - a) * 0.05
      b += (a - b) * 0.05
      raw[i] = b * (3.4 + 1.6 * Math.sin((TAU * i) / len))
    }
    const out = raw.slice(0, len)
    for (let i = 0; i < over; i++) out[i] = raw[i] * (i / over) + raw[len + i] * (1 - i / over)
    return out
  },
  birds() {
    const out = new Float32Array(9 * RATE)
    for (const [at, f, k] of [[0.7, 3100, 3], [1.25, 3500, 2], [4.6, 2800, 4], [7.3, 3300, 2]]) {
      for (let c = 0; c < k; c++) {
        const from = Math.floor((at + c * 0.13) * RATE)
        for (let i = 0; i < RATE * 0.09; i++) {
          const t = i / RATE
          out[from + i] += Math.sin(TAU * (f * t + 2600 * t * t)) * Math.sin((Math.PI * t) / 0.09) * 0.22
        }
      }
    }
    return out
  },
  clock() {
    const out = new Float32Array(2 * RATE)
    for (const [at, f] of [[0.02, 2400], [1.02, 1900]]) {
      for (let i = 0; i < RATE * 0.04; i++) out[Math.floor(at * RATE) + i] = Math.sin((TAU * f * i) / RATE) * Math.exp(-i / 90) * 0.7
    }
    return out
  },
  alarm() {
    const out = new Float32Array(Math.floor(1.6 * RATE))
    ;[[0, 880], [0.18, 1109], [0.36, 1319], [0.54, 1109]].forEach(([at, f]) => {
      for (let i = 0; i < RATE * 0.17; i++) {
        const t = i / RATE
        out[Math.floor(at * RATE) + i] += (Math.sin(TAU * f * t) + 0.2 * Math.sin(TAU * f * 3 * t)) * Math.sin((Math.PI * t) / 0.17) * 0.4
      }
    })
    return out
  },
  footstep() {
    const out = new Float32Array(Math.floor(0.13 * RATE))
    const r = noise(3)
    let a = 0
    for (let i = 0; i < out.length; i++) {
      a += (r() - a) * 0.12
      out[i] = (a * 1.6 + Math.sin((TAU * 82 * i) / RATE) * 0.5) * Math.exp(-i / 420)
    }
    return out
  },
  // quiet voices of the house through walls: a hum, dishes, a door far away
  life() {
    const len = 8 * RATE
    const over = RATE
    const r = noise(21)
    const raw = new Float32Array(len + over)
    let a = 0
    for (let i = 0; i < raw.length; i++) {
      a += (r() - a) * 0.02
      raw[i] = a * 1.6 + 0.03 * Math.sin((TAU * 98 * i) / RATE)
    }
    const out = raw.slice(0, len)
    for (let i = 0; i < over; i++) out[i] = raw[i] * (i / over) + raw[len + i] * (1 - i / over)
    for (const [at, f, g] of [[1.4, 1870, 0.1], [1.62, 2210, 0.07], [4.9, 1640, 0.09], [6.1, 140, 0.3]]) {
      for (let i = 0; i < RATE * 0.3; i++) out[Math.floor(at * RATE) + i] += Math.sin((TAU * f * i) / RATE) * Math.exp(-i / (f < 300 ? 900 : 1300)) * g
    }
    return out
  },
  paper: () => rustle(0.22, 0.5, 5),
  drawer: () => rustle(0.5, 0.12, 9, 0.9),
  door() {
    const out = rustle(0.9, 0.06, 13, 0.8)
    for (let i = 0; i < RATE * 0.12; i++) out[i] += Math.sin((TAU * 190 * i) / RATE) * Math.exp(-i / 380) * 0.6
    return out
  },
  pickup: () => notes([[0, 784], [0.09, 1047]], 0.5, 7),
  link: () => notes([[0, 523], [0.12, 659]], 0.7, 5),
  unlock() {
    const out = notes([[0.16, 659], [0.3, 880]], 0.9, 5)
    for (const at of [0, 0.1]) for (let i = 0; i < RATE * 0.03; i++) out[Math.floor(at * RATE) + i] += Math.sin((TAU * 1500 * i) / RATE) * Math.exp(-i / 70) * 0.5
    return out
  },
  wrong: () => notes([[0, 196], [0.1, 175]], 0.45, 9),
  piano: () => notes([[0, 523], [0.32, 659], [0.64, 784], [1.1, 988], [1.7, 784]], 3.6, 1.5),
  tap() {
    const out = new Float32Array(Math.floor(0.07 * RATE))
    for (let i = 0; i < out.length; i++) out[i] = Math.sin((TAU * 720 * i) / RATE) * Math.exp(-i / 260) * 0.5
    return out
  },
}


// ---- DEV 0.0.3: the street
// a loop that ends where it began
function looped(seconds, fill) {
  const len = Math.floor(seconds * RATE)
  const over = RATE
  const raw = new Float32Array(len + over)
  fill(raw, len)
  const out = raw.slice(0, len)
  for (let i = 0; i < over; i++) out[i] = raw[i] * (i / over) + raw[len + i] * (1 - i / over)
  return out
}

// one passing thing: noise that swells and fades, its pitch sliding down
function passing(seconds, seed, bright, gain) {
  const out = new Float32Array(Math.floor(seconds * RATE))
  const r = noise(seed)
  let a = 0
  let b = 0
  for (let i = 0; i < out.length; i++) {
    const p = i / out.length
    const k = bright * (1.3 - p * 0.8)
    a += (r() - a) * k
    b += (a - b) * k
    out[i] = b * Math.exp(-((p - 0.45) ** 2) / 0.04) * gain
  }
  return out
}

// small voices far off: syllables of filtered noise with a moving pitch
function murmur(seconds, seed, pitch, rate, gain) {
  const out = new Float32Array(Math.floor(seconds * RATE))
  const r = noise(seed)
  let t = 0.2
  while (t < seconds - 0.4) {
    const len = 0.08 + Math.abs(r()) * 0.16
    const f = pitch * (0.85 + Math.abs(r()) * 0.4)
    const from = Math.floor(t * RATE)
    for (let i = 0; i < len * RATE && from + i < out.length; i++) {
      const x = i / RATE
      out[from + i] += (Math.sin(TAU * f * x + 2 * Math.sin(TAU * 5 * x)) + 0.4 * Math.sin(TAU * 2 * f * x) + 0.2 * r()) * Math.sin((Math.PI * x) / len) * gain
    }
    t += len + (Math.abs(r()) < 0.25 ? 0.4 + Math.abs(r()) * 0.6 : 0.03) / rate
  }
  return out
}

Object.assign(MAKERS, {
  // the street's own music: open fifths, slow, a little brighter than the room's
  'bgm-street': () => pad([[F.D3, F.A3, F.E4], [F.G3, F.D4, F.B3], [F.E3, F.B3, F.G4], [F.A3, F.E4, F.C4]], [[1.2, F.A4], [2.9, F.D5], [6.4, F.B4], [9.8, F.E5], [12.6, F.G4], [16.2, F.D5]], 5),
  // a winter wind: lower, with long gusts
  'wind-winter': () =>
    looped(10, (raw, len) => {
      const r = noise(33)
      let a = 0
      let b = 0
      for (let i = 0; i < raw.length; i++) {
        a += (r() - a) * 0.08
        b += (a - b) * 0.06
        raw[i] = b * (3 + 2.2 * Math.sin((TAU * i) / len) ** 2 + 0.8 * Math.sin((TAU * 3 * i) / len))
      }
    }),
  // far traffic, never stopping: a low hum
  car: () =>
    looped(8, (raw, len) => {
      const r = noise(41)
      let a = 0
      for (let i = 0; i < raw.length; i++) {
        a += (r() - a) * 0.015
        raw[i] = a * 2.4 * (0.8 + 0.2 * Math.sin((TAU * 2 * i) / len))
      }
    }),
  traffic: () => passing(3.2, 51, 0.05, 3.2), // one car going by out on the big road
  chime() {
    // the shop's door: ding-dong
    return notes([[0, 1318], [0.32, 1047]], 1.6, 3)
  },
  bag: () => rustle(0.55, 0.65, 61, 0.4), // a plastic bag
  voices: () => murmur(4.5, 71, 190, 1, 0.08), // two people talking, too far to hear what
  playground: () => murmur(3.6, 81, 420, 1.6, 0.07), // children, far off
  bird: () => {
    const out = new Float32Array(Math.floor(0.7 * RATE))
    for (const [at, f] of [[0, 3200], [0.16, 3600], [0.34, 3000]]) {
      const from = Math.floor(at * RATE)
      for (let i = 0; i < RATE * 0.1; i++) {
        const t = i / RATE
        out[from + i] += Math.sin(TAU * (f * t + 3000 * t * t)) * Math.sin((Math.PI * t) / 0.1) * 0.2
      }
    }
    return out
  },
})

// ---- DEV 0.0.4: the corner shop
Object.assign(MAKERS, {
  // the fridge: a low hum with a faint buzz over it
  fridge: () =>
    looped(6, (raw) => {
      const r = noise(91)
      let a = 0
      for (let i = 0; i < raw.length; i++) {
        const t = i / RATE
        a += (r() - a) * 0.02
        raw[i] = (Math.sin(TAU * 60 * t) * 0.18 + Math.sin(TAU * 120 * t) * 0.06 + a * 1.2) * (0.9 + 0.1 * Math.sin(TAU * 0.3 * t))
      }
    }),
  // the little heater: a soft fan and now and then a tick
  heater: () =>
    looped(7, (raw) => {
      const r = noise(93)
      let a = 0
      let b = 0
      for (let i = 0; i < raw.length; i++) {
        a += (r() - a) * 0.18
        b += (a - b) * 0.18
        raw[i] = b * 0.55
      }
      for (const at of [1.3, 4.6]) for (let i = 0; i < 300; i++) raw[Math.floor(at * RATE) + i] += Math.sin(i * 0.9) * Math.exp(-i / 40) * 0.25
    }),
  // the wall clock, heard a little more in the quiet shop
  'clock-store': () => {
    const out = new Float32Array(2 * RATE)
    for (const at of [0, 1]) for (let i = 0; i < 500; i++) out[Math.floor(at * RATE) + i] = Math.sin(i * (at ? 1.3 : 1.1)) * Math.exp(-i / 60) * 0.35
    return out
  },
  goods: () => rustle(0.4, 0.1, 97, 0.7), // a box set down, a can put in its row
  // the radio between stations: hiss with a slow wobble (seamless)
  'radio-static': () =>
    looped(4, (raw, len) => {
      const r = noise(101)
      let a = 0
      for (let i = 0; i < raw.length; i++) {
        a += (r() - a) * 0.55
        raw[i] = (r() * 0.5 + a * 0.5) * (0.75 + 0.25 * Math.sin((TAU * 3 * i) / len)) * 0.7
      }
    }),
  // a voice on another station, too blurred to make out (no real broadcast)
  'radio-talk': () => murmur(6, 103, 160, 1.2, 0.14),
})

// ---- DEV 0.0.5: the bus stop and the bus (no real bus, no real announcement)
const engineHum = (seconds, seed, base, gain) =>
  looped(seconds, (raw) => {
    const r = noise(seed)
    let a = 0
    for (let i = 0; i < raw.length; i++) {
      const t = i / RATE
      a += (r() - a) * 0.04
      raw[i] = (Math.sin(TAU * base * t + Math.sin(TAU * 0.7 * t) * 0.6) * 0.5 + Math.sin(TAU * base * 2 * t) * 0.2 + a * 1.6) * gain
    }
  })
Object.assign(MAKERS, {
  // a bus coming from far off: a low engine growing, then fading as it goes by the screen's edge
  'bus-approach': () => {
    const out = new Float32Array(Math.floor(3.2 * RATE))
    const r = noise(111)
    let a = 0
    for (let i = 0; i < out.length; i++) {
      const t = i / RATE
      const p = i / out.length
      a += (r() - a) * 0.05
      const env = Math.sin(Math.PI * Math.min(1, p * 1.15)) ** 1.5
      out[i] = (Math.sin(TAU * (52 + 14 * p) * t) * 0.45 + a * 1.5) * env * 0.5
    }
    return out
  },
  // brakes: a soft hiss of air
  'bus-brake': () => {
    const out = new Float32Array(Math.floor(1.3 * RATE))
    const r = noise(113)
    let a = 0
    for (let i = 0; i < out.length; i++) {
      const p = i / out.length
      a += (r() - a) * 0.6
      out[i] = (r() - a) * Math.exp(-((p - 0.35) ** 2) / 0.05) * 0.18
    }
    return out
  },
  // the doors: air, then a soft knock
  'bus-door': () => {
    const out = new Float32Array(Math.floor(1.1 * RATE))
    const r = noise(117)
    for (let i = 0; i < out.length; i++) {
      const p = i / out.length
      out[i] = r() * Math.exp(-((p - 0.25) ** 2) / 0.02) * 0.14
    }
    for (let i = 0; i < 900; i++) out[Math.floor(0.75 * RATE) + i] += Math.sin(i * 0.12) * Math.exp(-i / 160) * 0.35
    return out
  },
  // the card reader: two short tones (made up, not any real reader's)
  'card-beep': () => notes([[0, F.E5], [0.11, F.G5]], 0.5, 22),
  // the stop bell: a soft two-note ding
  'bus-bell': () => notes([[0, F.G5], [0.28, F.E5]], 1.4, 4),
  // the indicator: a few ticks
  indicator: () => {
    const out = new Float32Array(Math.floor(2.4 * RATE))
    for (let k = 0; k < 6; k++) for (let i = 0; i < 300; i++) out[Math.floor(k * 0.4 * RATE) + i] += Math.sin(i * (k % 2 ? 0.9 : 1.2)) * Math.exp(-i / 50) * 0.3
    return out
  },
  // inside: the engine's low hum, and the road under the wheels
  'bus-engine': () => engineHum(6, 119, 46, 0.32),
  'bus-road': () =>
    looped(7, (raw) => {
      const r = noise(123)
      let a = 0
      let b = 0
      for (let i = 0; i < raw.length; i++) {
        a += (r() - a) * 0.12
        b += (a - b) * 0.12
        raw[i] = b * 0.9 * (0.85 + 0.15 * Math.sin((TAU * i) / RATE * 0.9))
      }
    }),
})

// DEV 0.0.7: the evening
Object.assign(MAKERS, {
  // a shopping street at dusk: many voices far off, a little traffic under them
  'street-evening': () =>
    looped(9, (raw, len) => {
      const r = noise(201)
      let a = 0
      let b = 0
      for (let i = 0; i < raw.length; i++) {
        a += (r() - a) * 0.03
        b += (r() - b) * 0.25
        const babble = Math.sin((TAU * i) / RATE * (2.2 + Math.sin((TAU * i) / len) * 0.6)) * 0.5 + 0.5
        raw[i] = a * 1.8 + b * 0.18 * babble
      }
    }),
  // oil in a pan, a short burst
  sizzle: () => rustle(1.4, 0.9, 207, 0.3),
  // slow water against a stone bank
  water: () =>
    looped(7, (raw, len) => {
      const r = noise(211)
      let a = 0
      let b = 0
      for (let i = 0; i < raw.length; i++) {
        a += (r() - a) * 0.22
        b += (a - b) * 0.2
        raw[i] = b * (0.9 + 0.5 * Math.sin((TAU * 3 * i) / len) ** 2) * 1.4
      }
    }),
  // reeds stirring in a breath of wind
  reeds: () => rustle(2.2, 0.55, 213, 0.6),
  // a soft high wind on the hill, with a grassy hiss in it
  'wind-soft': () =>
    looped(11, (raw, len) => {
      const r = noise(217)
      let a = 0
      let b = 0
      let c = 0
      for (let i = 0; i < raw.length; i++) {
        a += (r() - a) * 0.05
        b += (a - b) * 0.05
        c += (r() - c) * 0.5
        raw[i] = b * (2.2 + 1.4 * Math.sin((TAU * i) / len) ** 2) + c * 0.05
      }
    }),
  // the crossing's bell: ding, ding, ding (the game plays it while the lamps blink)
  'crossing-bell': () => notes([[0, 1175], [0.5, 1175], [1.0, 1175], [1.5, 1175]], 2, 7),
  // the local train going by: a rumble and the beat of its wheels
  train: () => {
    const out = new Float32Array(Math.floor(4.2 * RATE))
    const r = noise(223)
    let a = 0
    for (let i = 0; i < out.length; i++) {
      const p = i / out.length
      a += (r() - a) * 0.06
      const env = Math.sin(Math.PI * p) ** 0.7
      const beat = 0.6 + 0.4 * Math.max(0, Math.sin((TAU * i) / RATE * 4.6)) ** 8
      out[i] = (a * 2.6 + Math.sin((TAU * 55 * i) / RATE) * 0.12) * env * beat
    }
    return out
  },
  // EPISODE 05: the office. The air conditioning and far voices; keys; the PC; the printer
  'office-hum': () =>
    looped(7, (raw) => {
      const r = noise(301)
      let a = 0
      let b = 0
      for (let i = 0; i < raw.length; i++) {
        const t = i / RATE
        a += (r() - a) * 0.03
        b += (a - b) * 0.08
        raw[i] = (b * 1.6 + Math.sin(TAU * 100 * t) * 0.03) * (0.92 + 0.08 * Math.sin(TAU * 0.2 * t))
      }
    }),
  keys: () => {
    const out = new Float32Array(Math.floor(1.4 * RATE))
    const r = noise(307)
    for (let k = 0; k < 9; k++) {
      const at = Math.floor((k * 0.13 + r() * 0.03 + 0.05) * RATE)
      for (let i = 0; i < 260 && at + i < out.length; i++) out[at + i] += r() * Math.exp(-i / 40) * 0.5
    }
    return out
  },
  'pc-on': () => notes([[0, F.C5], [0.12, F.G5]], 0.9, 9),
  printer: () => {
    const out = new Float32Array(Math.floor(2.4 * RATE))
    const r = noise(311)
    let a = 0
    for (let i = 0; i < out.length; i++) {
      const p = i / out.length
      a += (r() - a) * 0.2
      out[i] = (a * 0.6 + Math.sin((TAU * 180 * i) / RATE) * 0.06) * Math.sin(Math.PI * p) ** 0.3 * (0.7 + 0.3 * Math.sign(Math.sin((TAU * 3 * i) / RATE)))
    }
    return out
  },
  'printer-jam': () => notes([[0, F.A4], [0.25, F.A4], [0.5, F.A4]], 1.1, 14),
  coffee: () => {
    const out = new Float32Array(Math.floor(2.6 * RATE))
    const r = noise(313)
    let a = 0
    for (let i = 0; i < out.length; i++) {
      const p = i / out.length
      a += (r() - a) * (p < 0.4 ? 0.35 : 0.06)
      out[i] = a * (p < 0.4 ? 0.5 : 0.9) * Math.sin(Math.PI * p) ** 0.4
    }
    return out
  },
  elevator: () => notes([[0, F.E5], [0.35, F.C5]], 1.6, 3),
  // a phone camera's shutter
  shutter: () => {
    const out = new Float32Array(Math.floor(0.16 * RATE))
    const r = noise(227)
    for (let i = 0; i < out.length; i++) out[i] = r() * Math.exp(-i / 260) * 0.7 + (i > 1600 ? r() * Math.exp(-(i - 1600) / 220) * 0.5 : 0)
    return out
  },
})

// ---- DEV 0.0.8: the night (EPISODE 07). The street, the room, small sounds at home
Object.assign(MAKERS, {
  // a winter night's wind: lower and slower than the morning's, now and then a thin whistle
  'wind-night': () =>
    looped(12, (raw, len) => {
      const r = noise(401)
      let a = 0
      let b = 0
      for (let i = 0; i < raw.length; i++) {
        const t = i / RATE
        a += (r() - a) * 0.05
        b += (a - b) * 0.04
        const gust = 2.4 + 1.8 * Math.sin((TAU * i) / len) ** 4
        raw[i] = b * gust + Math.sin(TAU * (610 + 40 * Math.sin(TAU * 0.3 * t)) * t) * 0.006 * Math.max(0, Math.sin((TAU * 2 * i) / len)) ** 6
      }
    }),
  // the city, far off and never quite silent
  'city-far': () =>
    looped(9, (raw, len) => {
      const r = noise(409)
      let a = 0
      let b = 0
      for (let i = 0; i < raw.length; i++) {
        a += (r() - a) * 0.008
        b += (a - b) * 0.02
        raw[i] = b * 3.2 * (0.85 + 0.15 * Math.sin((TAU * 3 * i) / len)) + Math.sin((TAU * 58 * i) / RATE) * 0.004
      }
    }),
  // a room at night: almost nothing (the hum of the house)
  'room-night': () =>
    looped(6, (raw) => {
      const r = noise(419)
      let a = 0
      for (let i = 0; i < raw.length; i++) {
        a += (r() - a) * 0.01
        raw[i] = a * 0.9 + Math.sin((TAU * 60 * i) / RATE) * 0.002
      }
    }),
  // someone's steps, far off down the street; a door somewhere closing
  'steps-far': () => {
    const out = new Float32Array(Math.floor(2.6 * RATE))
    const r = noise(421)
    for (let k = 0; k < 6; k++) {
      const at = Math.floor((0.1 + k * 0.42) * RATE)
      for (let i = 0; i < 900 && at + i < out.length; i++) out[at + i] += r() * Math.exp(-i / 160) * 0.28 * (1 - Math.abs(k - 2.5) / 4)
    }
    return out
  },
  'door-far': () => {
    const out = new Float32Array(Math.floor(0.9 * RATE))
    const r = noise(431)
    let a = 0
    for (let i = 0; i < out.length; i++) {
      a += (r() - a) * 0.04
      out[i] = (a * 2 + Math.sin((TAU * 70 * i) / RATE) * 0.3) * Math.exp(-i / 1800) * 0.5
    }
    return out
  },
  switch: () => {
    const out = new Float32Array(Math.floor(0.08 * RATE))
    const r = noise(433)
    for (let i = 0; i < out.length; i++) out[i] = (r() * 0.6 + Math.sin((TAU * 2400 * i) / RATE) * 0.3) * Math.exp(-i / 90)
    return out
  },
  'curtain-pull': () => rustle(0.9, 0.35, 437, 0.6),
  'bag-down': () => {
    const out = new Float32Array(Math.floor(0.4 * RATE))
    const r = noise(439)
    let a = 0
    for (let i = 0; i < out.length; i++) {
      a += (r() - a) * 0.06
      out[i] = (a * 2.2 + Math.sin((TAU * 90 * i) / RATE) * 0.4) * Math.exp(-i / 900)
    }
    return out
  },
  'coat-hang': () => rustle(0.6, 0.25, 443, 0.5),
  'bed-sit': () => rustle(0.8, 0.12, 449, 0.7),
  drink: () => {
    const out = new Float32Array(Math.floor(1.8 * RATE))
    const r = noise(451)
    let a = 0
    for (let i = 0; i < out.length; i++) {
      const p = i / out.length
      a += (r() - a) * 0.3
      const pour = p < 0.55 ? Math.sin((Math.PI * p) / 0.55) ** 0.5 : 0
      const sip = p > 0.7 ? Math.exp(-((p - 0.78) ** 2) / 0.001) * 0.6 : 0
      out[i] = a * pour * 0.35 + Math.sin(TAU * (300 + 900 * p) * (i / RATE)) * pour * 0.02 + r() * sip * 0.2
    }
    return out
  },
  // the phone on the nightstand: buzzing, and its soft tune (never loud)
  vibrate: () => {
    const out = new Float32Array(Math.floor(1.2 * RATE))
    for (let i = 0; i < out.length; i++) {
      const t = i / RATE
      const on = (t % 0.6) < 0.38 ? 1 : 0
      out[i] = Math.sin(TAU * 150 * t) * Math.sign(Math.sin(TAU * 30 * t)) * 0.25 * on
    }
    return out
  },
  ring: () => notes([[0, F.C5], [0.22, F.E5], [0.44, F.G5], [0.9, F.E5], [1.12, F.G5], [1.34, F.C5 * 2]], 2.6, 4),
  'call-end': () => notes([[0, F.G4], [0.16, F.E4]], 0.6, 10),
})

export const TEMP_SOUNDS = Object.keys(MAKERS)
// the raw samples of one made sound, before finish() (for the tests)
export const makeTempSound = (name) => MAKERS[name]?.() ?? null
const SOUNDS_LOOP = new Set(Object.entries(SOUNDS).filter(([, s]) => s.loop).map(([k]) => k))

// DEV 0.0.9: made sounds are kept under -1 dBFS (a few winds and the bed went over full scale and
// were the loudest things heard), and a sound that loops has its last 40 ms faded into its first
// so the loop has no click (the radio's static jumped at its seam)
const CEILING = 0.89
export function finish(data, loop = false) {
  let peak = 0
  for (const v of data) peak = Math.max(peak, Math.abs(v))
  if (peak > CEILING) for (let i = 0; i < data.length; i++) data[i] *= CEILING / peak
  if (loop && data.length > RATE) {
    // the last 40 ms are faded into the first 40 ms, and cut off: the sample after the new end is
    // the old tail's first, so the loop goes on as if it never turned
    const n = Math.floor(RATE * 0.04)
    const len = data.length - n
    const out = data.slice(0, len)
    for (let i = 0; i < n; i++) {
      const k = i / n
      out[i] = data[i] * k + data[len + i] * (1 - k)
    }
    return out
  }
  return data
}

export function tempBuffer(ac, name, loop = SOUNDS_LOOP.has(name)) {
  if (!MAKERS[name]) return null
  const data = finish(MAKERS[name](), loop)
  const buffer = ac.createBuffer(1, data.length, RATE)
  buffer.getChannelData(0).set(data)
  return buffer
}

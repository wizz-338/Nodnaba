import { limit, mix, sin, cos, PI, abs, min, max, round, floor, ceil, hypot, exp, ease, seeded } from './util.js'
import { L, R, B, posts, DOOR, BENCH, SHELVES, ORDER_SPOT } from '../world/Warehouse.js'
import { Delivery } from '../systems/Delivery.js'
import { hands } from '../character/Player.js'
import { px, text, panel, FONT } from '../ui/Draw.js'

const INK = '#101526'
// the hall, drawn back to front. Only what is on the screen is drawn; the
// floor is one small picture of its shades (never the whole hall at full
// size) under the painting's own concrete grain.
export class Renderer {
  constructor(canvas, A) {
    this.c = canvas; this.g = canvas.getContext('2d', { alpha: false }); this.A = A; this.t = 0
    this.pattern = this.g.createPattern(A.grain, 'repeat')
    this.who = document.createElement('canvas'); this.wg = this.who.getContext('2d')
    // the back wall's bays in an order that never shows a rhythm
    const r = seeded(77), w = A.hall.wall, off = w.reduce((o, v) => [...o, o.at(-1) + v], [0]); this.bays = []; let x = L - 40, last = -1, before = -1
    while (x < R + 40) { let i; do i = r() < 0.5 ? 2 : [0, 1, 3][floor(r() * 3)]; while (i === last && (i !== 2 || before === 2)); this.bays.push([x, off[i], w[i], r()]); x += w[i]; before = last; last = i }
    const q = seeded(5); this.marks = Array.from({ length: 210 }, () => [L + 60 + q() * (R - L - 120), 560 + q() * (B - 640), floor(q() * 11), q() < 0.5, 0.5 + q() * 0.5])
    this.motes = Array.from({ length: 46 }, () => [q(), q(), q(), q()])
    this.soft = this.blob('5,17,37', 128); this.warm = this.blob('255,156,105', 256)
  }
  blob(rgb, n) { const c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'), a = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2); for (let i = 0; i <= 8; i++) a.addColorStop(i / 8, `rgba(${rgb},${(1 - ease(i / 8)).toFixed(3)})`); g.fillStyle = a; g.fillRect(0, 0, n, n); return c }
  size(cam) {
    const ratio = innerWidth / innerHeight; cam.W = limit(930 * ratio, 1240, 1800); cam.H = cam.W / ratio
    // never fewer screen pixels than the painting has: its lines stay whole
    cam.k = limit(innerWidth * min(devicePixelRatio || 1, 2) / cam.W, 1, 1.5)
    this.c.width = round(cam.W * cam.k); this.c.height = round(cam.H * cam.k)
    this.who.width = ceil(260 * cam.k); this.who.height = ceil(240 * cam.k)
  }
  frame(G, dt) {
    this.t += dt
    const { g, A } = this, cam = G.cam, k = cam.k, X = cam.sx, Y = cam.sy, W = cam.W, H = cam.H, S = G.S, P = G.player
    g.setTransform(k, 0, 0, k, -round(X * k), -round(Y * k)); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'medium'
    // -- floor
    const q = A.hall.groundScale; g.fillStyle = '#0f3150'; g.fillRect(X - 2, Y - 2, W + 4, H + 4)
    { const sx = max(0, (X - L) / q - 1), sy = max(0, Y / q - 1), sw = min(A.ground.width - sx, W / q + 2), sh = min(A.ground.height - sy, H / q + 2); g.drawImage(A.ground, sx, sy, sw, sh, L + sx * q, sy * q, sw * q, sh * q) }
    g.fillStyle = this.pattern; g.fillRect(X - 2, Y - 2, W + 4, H + 4)
    for (const [x, y, i, f, a] of this.marks) if (cam.sees(x, y, 40)) { g.globalAlpha = a; g.save(); g.translate(round(x), round(y)); if (f) g.scale(-1, 1); g.drawImage(A.marks, i * 40, 0, 40, 20, -20, -10, 40, 20); g.restore() } g.globalAlpha = 1
    // -- the far wall and the painted bay
    if (Y < 215) {
      for (const [x, sx, w] of this.bays) if (x + w > X && x < X + W && !(x > 30 && x + w < 1640)) g.drawImage(A.wall, sx, 0, w, 212, round(x), 0, w + 0.5, 212)
      for (let x = 927 - 250 * ceil((927 - L) / 250); x < R; x += 250) if (x + 250 > X && x < X + W && !(x > 30 && x + 250 < 1640)) g.drawImage(A.truss, x, 0)
    }
    if (cam.sees(836, 470, 940)) this.bay(G)
    this.edges(X, Y, W, H)
    // -- what lies flat
    for (const p of S.panels) if (cam.sees(p[0], p[1], 90)) this.plank(p[0], p[1])
    if (S.mat) this.rug(S.mat[0], S.mat[1], 1)
    if (S.order === 'held') { const ok = G.placement.matFits(P.x, P.y); this.rug(P.x, P.y, 0.55); if (!ok) px(g, P.x - 107, P.y - 28, 214, 53, '#ff184969') }
    if (G.marker) { const a = G.marker, s = min(1, a.t * 5), f = a.gone ? 1 - min(1, a.gone * 5) : 1; g.globalAlpha = f * 0.9; const r = 15 - 4 * s + sin(this.t * 5) * 1.2; g.strokeStyle = '#8ff9e5'; g.lineWidth = 2.5; g.beginPath(); g.ellipse(a.x, a.y, r, r * 0.45, 0, 0, 2 * PI); g.stroke(); px(g, a.x - 2, a.y - 2, 4, 3, '#fff6de'); g.globalAlpha = 1 }
    // -- what stands, by its foot
    const list = [{ y: P.y, f: () => this.player(G) }]
    for (const p of posts) if (cam.sees(p.u, p.w - 250, 340)) list.push({ y: p.w, f: () => this.post(p, P, dt) })
    for (const b of G.delivery.boxes) if (b.state === 'dock' && S.work.phase === 'open') { const [x, y] = Delivery.spot(b); list.push({ y, f: () => this.arriving(G, b, x, y) }) }
    if (S.order === 'dock' && G.door > 0.5 || S.order === 'dock' && S.work.phase === 'road') list.push({ y: ORDER_SPOT[1], f: () => this.roll(...ORDER_SPOT) })
    list.push({ y: SHELVES.B.foot, f: () => this.front(P, dt) })
    list.sort((a, b) => a.y - b.y); for (const i of list) i.f()
    this.air(G, X, Y, W, H)
    this.over(G)
  }
  // the painted bay: the shut hall, then the daylight the door lets in
  bay(G) {
    const { g, A } = this, d = G.door, S = G.S; g.drawImage(A.bay, 0, 0)
    if (d > 0) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = ease(d); g.drawImage(A.daylight, ...A.hall.daylight); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over' }
    if (d < 1) {                                       // the shutter: the painted slats, let down
      const h = DOOR.y1 - DOOR.y0, n = round((1 - d) * h)
      g.save(); g.beginPath(); g.rect(DOOR.x0, DOOR.y0, DOOR.x1 - DOOR.x0, n); g.clip()
      for (let y = DOOR.y0 + n - 8 - 14; y > DOOR.y0 - 14; y -= 14) g.drawImage(A.bay, 244, 74, 220, 14, 244, y, 220, 14)
      const s = g.createLinearGradient(0, DOOR.y0, 0, DOOR.y1); s.addColorStop(0, '#0b172855'); s.addColorStop(1, '#0b172800'); g.fillStyle = s; g.fillRect(244, DOOR.y0, 220, n)
      g.drawImage(A.bay, 244, 108, 220, 14, 244, DOOR.y0 + n - 12, 220, 12); g.restore(); px(g, 244, DOOR.y0 + n, 220, 3, INK)
      if (d === 0 && S.work.phase === 'waiting') {      // a truck stands outside: light under the door
        const a = 0.55 + 0.25 * sin(this.t * 2.6); g.globalAlpha = a; px(g, 250, DOOR.y1 - 1, 208, 3, '#b9fbff'); g.globalCompositeOperation = 'lighter'; g.globalAlpha = a * 0.5; const l = g.createLinearGradient(0, 260, 0, 322); l.addColorStop(0, '#3c9fb0'); l.addColorStop(1, '#00000000'); g.fillStyle = l; g.beginPath(); g.moveTo(248, 260); g.lineTo(462, 260); g.lineTo(492, 322); g.lineTo(256, 322); g.fill(); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'
      }
    }
    const f = G.light.lamp; g.globalCompositeOperation = 'lighter'; g.globalAlpha = max(0, f - 0.88) * 1.1; g.drawImage(this.warm, 605, 40, 420, 400); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'
    if (f < 0.87) { g.globalAlpha = (0.87 - f) * 0.8; g.drawImage(this.soft, 560, 60, 520, 480); g.globalAlpha = 1 }
    for (const c of ['A', 'B']) { const s = SHELVES[c], y = s.floors[0] - 1; px(g, s.x - 11, y + 2, 22, 12, INK); px(g, s.x - 9, y + 4, 18, 8, c === 'A' ? '#ec787e' : '#51b4c1'); px(g, s.x - 9, y + 4, 18, 2, c === 'A' ? '#ffd0b4' : '#d0fff0'); if (c === 'A') px(g, s.x - 3, y + 6, 6, 5, '#854559'); else { px(g, s.x - 4, y + 9, 8, 2, '#1d5a70'); px(g, s.x - 2, y + 6, 4, 3, '#1d5a70') } }
    for (const c of ['A', 'B']) this.stock(G, c)
    const b = G.delivery.onBench(); if (b) { const z = G.active?.kind === 'bench' ? 0 : min(1, G.settle * 6); this.box(b.cat + b.size, BENCH.scale[0], BENCH.scale[1] + 1 - (1 - z) * 2) }
  }
  stock(G, cat) {
    const { g } = this, s = SHELVES[cat], floors = s.floors
    const all = [...G.S.stock, ...G.leaving].filter((b) => b.cat === cat).sort((a, b) => a.slot - b.slot)
    for (let f = 0; f < 3; f++) {
      const on = all.filter((b) => floor(b.slot / 2) === f); if (!on.length) continue
      g.save(); if (f) { g.beginPath(); g.rect(s.x - 75, floors[f - 1] + 13, 150, 90); g.clip() }      // under the board above
      for (const b of on) { const [x, y] = Delivery.shelfPos(cat, b.slot, b.size), z = b.gone ?? 0; g.globalAlpha = 1 - z; this.box(cat + b.size, x, y - ease(z) * 16); g.globalAlpha = 1 }
      g.restore()
    }
  }
  box(key, x, y) { const [sx, sy, w, h] = this.A.parcelMap.box[key], [cw, ch] = this.A.parcelMap.cell; this.g.drawImage(this.A.parcels, sx, sy, cw, ch, round(x - cw / 2), round(y - ch), cw, ch) }
  shadow(x, y, rx, ry, a) { const g = this.g; g.globalAlpha = a; g.drawImage(this.soft, x - rx, y - ry, rx * 2, ry * 2); g.globalAlpha = 1 }
  arriving(G, b, x, y) {                               // from the door to its place on the floor
    const z = ease(limit(((b.in ?? 1)), 0, 1)); if (b.in !== undefined && b.in <= 0) return
    const sx = mix(354 + (x - 354) * 0.5, x, z), sy = mix(262, y, z), up = sin(z * PI) * 26, w = this.A.items.sizes[b.size].w
    this.shadow(sx + 3, sy - 3, w * 0.75, 13, 0.75 - up * 0.01); this.box(b.cat + b.size, sx, sy - up)
  }
  // she: the lower half stands, the upper breathes, dips and bears the load
  player(G) {
    const { g, wg, A } = this, P = G.player, an = P.anim, m = A.jinaMap, k = G.cam.k, sc = m.scale, [cw, ch] = m.cell, [ax, ay] = m.anchor
    const row = P.face === 1 ? 0 : P.face === -1 ? 1 : 2, box = P.box, act = G.active, z = act?.lift ?? 1, load = box && (z > 0.5 || act?.kind === 'pick')
    const r = load ? row + 3 : row, i = an.frame, dir = row === 2 ? P.dir : 1, up = an.bob + an.breath - an.dip
    // the shadow lies where the light does not come from
    const t = G.light.tint(P.x, P.y, G.door), w = load ? 40 : 34; this.shadow(P.x + 5, P.y + 1, w + 12, 13, 0.5); this.shadow(P.x, P.y, w * 0.72, 7.5, 0.85)
    if (t.day > 0.05) { g.save(); g.translate(P.x, P.y); g.transform(1, 0, 0.75, 0.55, 0, 0); this.shadow(18, 26, 26, 46, t.day * 4); g.restore() }
    const O = [130, 200]; wg.setTransform(1, 0, 0, 1, 0, 0); wg.globalCompositeOperation = 'source-over'; wg.globalAlpha = 1; wg.clearRect(0, 0, this.who.width, this.who.height)
    wg.setTransform(k, 0, 0, k, round(O[0] * k), round(O[1] * k)); wg.imageSmoothingEnabled = true; wg.imageSmoothingQuality = 'high'
    const part = (rr, ii, y0, y1, dy, dx = 0, h = ch) => wg.drawImage(A.jina, ii * cw, rr * ch + y0, cw, y1 - y0, (-ax + dx) * sc, (y0 - ay) * sc - dy, cw * sc, (y1 - y0) * sc)
    const key = box && box.cat + box.size, bw = box ? A.items.sizes[box.size].w : 0, [hx, hy] = box ? hands(P, bw) : [0, 0]
    const parcel = () => { const [sx, sy] = A.parcelMap.box[key], [pw, ph] = A.parcelMap.cell; let x = hx * dir, y = hy - up; if (act?.from) { const q = ease(limit(z, 0, 1)); x = mix((act.from[0] - P.x) * dir, x, q); y = mix(act.from[1] - P.y, y, q) } wg.drawImage(A.parcels, sx, sy, pw, ph, x - pw / 2, y - ph, pw, ph) }
    wg.save(); wg.scale(dir, 1)
    const belt = m.belt[row]
    if (load && row === 1) parcel()
    if (load && row === 2) wg.drawImage(A.jina, m.parts.gloveFar[1] * cw, m.parts.gloveFar[0] * ch, cw, ch, -ax * sc + 1 + bw * 0.24, -ay * sc + 5 - up, cw * sc, ch * sc)
    part(r, i, belt - 5, ch, 0)
    const blink = an.blink > 0 && !load && i === 0 && row !== 1, src = blink ? (row ? m.parts.blinkSide : m.parts.blinkFront) : [r, i]
    part(src[0], src[1], 0, belt + 4, up)
    const hr = load ? { 0: [7, 0], 1: [8, 0], 2: [9, 4] }[row] : [m.rows.hair + row, i]
    part(hr[0], hr[1], 40, 97, up + abs(an.sway) * 0.2, an.sway * dir)
    if (load && row !== 1) { parcel(); const p = row ? m.parts.gloveSide : m.parts.glovesFront; part(p[0], p[1], 60, 150, up) } else if (box && !load) parcel()
    wg.restore()
    wg.globalCompositeOperation = 'source-atop'; wg.setTransform(1, 0, 0, 1, 0, 0)
    for (const [c, a] of [['#0c2f55', t.dark], ['#ff9a6a', t.warm], ['#8deaf2', t.day]]) if (a > 0.01) { wg.globalAlpha = a; wg.fillStyle = c; wg.fillRect(0, 0, this.who.width, this.who.height) }
    wg.globalAlpha = 1
    g.drawImage(this.who, P.x - O[0], P.y - O[1], this.who.width / k, this.who.height / k)
  }
  post(p, P, dt) {
    const { g, A } = this, behind = abs(P.x - p.u) < 74 && P.y < p.w && P.y > p.w - 500, to = behind ? 0.38 : 1; p.alpha += (to - p.alpha) * (1 - exp(-dt * 11))
    const im = p.kind === 1 ? A.pillar1 : A.pillar2, [bx, by] = A.hall.pillar[p.kind]; g.globalAlpha = p.alpha; g.drawImage(im, round(p.u - bx), round(p.w + 6 - by)); g.globalAlpha = 1
  }
  front(P, dt) {                                      // the nearer shelf over her when she goes behind it
    const s = SHELVES.B, [a, b, d] = s.box, inn = P.x > a - 34 && P.x < d + 34 && P.y < s.foot && P.y > b - 10; if (!inn) return
    this.g.globalAlpha = 0.6; this.g.drawImage(this.A.shelf2, a, b); this.g.globalAlpha = 1
  }
  plank(a, b) {
    const g = this.g; px(g, a - 42, b - 37, 84, 74, '#452b40')
    for (let j = 0; j < 6; j++) { px(g, a - 41, b - 36 + j * 12, 82, 11, ['#b86559', '#ab5658', '#cb7762', '#a85852', '#ba665e', '#c47861'][j]); px(g, a - 41, b - 36 + j * 12, 82, 2, '#ef9a77'); px(g, a - 28 + (j * 13) % 38, b - 31 + j * 12, 24, 2, '#813e4980'); px(g, a - 38, b - 31 + j * 12, 2, 2, '#6a3741') }
  }
  rug(a, y, alpha) {
    const g = this.g; g.save(); g.translate(0, y - 731); g.globalAlpha = alpha
    for (let j = 0; j < 12; j++) { const w = 86 + j * 2; px(g, a - w, 707 + j * 4, w * 2, 5, INK); px(g, a - w + 5, 707 + j * 4, w * 2 - 10, 4, j === 0 || j === 10 ? '#ffc794' : j === 11 ? '#833c61' : '#cf536b'); for (let i = -3; i <= 3; i++) px(g, a + i * 23, 707 + j * 4, 2, 4, '#f58b80') }
    px(g, a - 83, 696, 68, 19, '#713c59'); px(g, a - 80, 693, 64, 18, '#ffccac'); px(g, a - 80, 705, 64, 5, '#f49588'); g.restore()
  }
  roll(x, y) { const g = this.g; this.shadow(x + 3, y - 3, 44, 13, 0.75); px(g, x - 35, y - 27, 70, 27, INK); px(g, x - 32, y - 24, 64, 21, '#cf536b'); px(g, x - 32, y - 24, 64, 4, '#f58b80'); px(g, x - 32, y - 8, 64, 5, '#833c61'); for (const a of [-20, 12]) { px(g, x + a, y - 24, 6, 21, '#fff0d6'); px(g, x + a, y - 6, 6, 3, '#d8b9a4') } px(g, x + 23, y - 22, 9, 17, '#ffc794'); px(g, x + 26, y - 18, 3, 9, '#a74d70') }
  // the hall's outer walls, seen from above: thick, dark, a steel sill
  edges(X, Y, W, H) {
    const g = this.g, side = (x, s) => { px(g, s > 0 ? x - 60 : x - 30, 0, 90, B, '#081423'); px(g, s > 0 ? x + 30 : x - 34, 0, 4, B, '#0b1728'); px(g, s > 0 ? x + 24 : x - 30, 0, 6, B, '#6d3454'); px(g, s > 0 ? x + 24 : x - 26, 0, 2, B, '#a74d70'); for (let y = max(60, floor(Y / 220) * 220 + 60); y < min(B, Y + H + 60); y += 220) { const a = s > 0 ? x + 14 : x - 32; px(g, a - 2, y - 2, 22, 46, '#0b1728'); px(g, a, y, 18, 42, '#8c4263'); px(g, a, y, 18, 3, '#d06a7e'); px(g, a + 7, y + 8, 4, 4, '#4b2340'); px(g, a + 7, y + 30, 4, 4, '#4b2340') } }
    if (X < L + 60) side(L, 1); if (X + W > R - 60) side(R, -1)
    if (Y + H > B - 60) { px(g, L, B - 30, R - L, 60, '#081423'); px(g, L, B - 34, R - L, 4, '#0b1728'); px(g, L + 24, B - 30, R - L - 48, 6, '#6d3454'); px(g, L + 24, B - 30, R - L - 48, 2, '#a74d70'); for (let x = floor(X / 220) * 220 + 60; x < X + W + 60; x += 220) if (x > L + 60 && x < R - 90) { px(g, x - 2, B - 34, 46, 24, '#0b1728'); px(g, x, B - 32, 42, 20, '#8c4263'); px(g, x, B - 32, 42, 3, '#d06a7e'); px(g, x + 8, B - 24, 4, 4, '#4b2340'); px(g, x + 30, B - 24, 4, 4, '#4b2340') } }
  }
  // dust in the light, the parcels' puffs
  air(G, X, Y, W, H) {
    const { g, t } = this, d = G.door
    if (G.cam.sees(400, 380, 500)) {
      if (d > 0.02) for (const [a, b, c, e] of this.motes) { const v = (b + t * 0.016 * (0.4 + c)) % 1, y = 268 + v * 300, x = 262 + a * 205 + v * 150 + sin(t * 0.7 + e * 9) * 9; g.globalAlpha = d * (0.2 + 0.5 * c) * sin(v * PI); px(g, x, y, c > 0.7 ? 3 : 2, c > 0.7 ? 3 : 2, '#dcffff') }
      for (let i = 0; i < 14; i++) { const [a, b, c, e] = this.motes[i], v = (b + t * 0.02 * (0.4 + c)) % 1; g.globalAlpha = 0.45 * sin(v * PI) * G.light.lamp; px(g, 745 + a * 150 + sin(t * 0.6 + e * 9) * 8, 165 + v * 210, 2, 2, '#ffd9b0') }
    }
    for (let i = 14; i < 34; i++) { const [a, b, c, e] = this.motes[i], x = X + ((a * 2000 - X * 0.0 + t * 5 * (c - 0.5) - X) % W + W) % W, y = Y + ((b * 1400 + t * 6 * (0.3 + e) - Y) % H + H) % H; if (y < 260) continue; g.globalAlpha = 0.13 + 0.1 * sin(t + e * 9); px(g, x, y, 2, 2, '#8fc3d6') }
    for (const p of G.puffs) { g.globalAlpha = (1 - p.t / p.d) * 0.4; const r = 3 + p.t * 16; g.fillStyle = '#9fc4d4'; g.beginPath(); g.ellipse(p.x + p.vx * p.t, p.y - p.t * 10, r, r * 0.55, 0, 0, 2 * PI); g.fill() }
    g.globalAlpha = 1
  }
  // marks over things, the open game, the map: on the screen, not in the hall
  over(G) {
    const { g } = this, cam = G.cam, { k, W, H } = cam; g.setTransform(k, 0, 0, k, 0, 0); G.tag = null
    if (G.map) return this.map(G)
    if (G.game) { const [w, h] = G.game.size, s = G.uiScale; G.gameAt = [W / 2 - w * s / 2, limit(H * 0.52, 0, H - h * s - 24), s]; g.save(); g.translate(G.gameAt[0], G.gameAt[1]); g.scale(s, s); G.game.draw(g, 0, 0, G.touch); g.restore(); return }
    if (G.edit || G.active) return
    const s = max(19, round(W / innerWidth * 13)), main = G.main
    for (const o of G.things) {
      let [u, v] = o.icon; if (Math.abs(u - G.player.x) < 70 && v > G.player.y - 172 && v < G.player.y + 20) v = G.player.y - 150
      const near = G.near(o), first = o === main, on = cam.sees(u, v, -20)
      if (!first && !near && !o.box && !o.side) continue
      if (!first && !near) { if (on) { const a = u - cam.sx, b = v - cam.sy + sin(this.t * 3 + u) * 3; px(g, a - 6, b - 6, 12, 12, '#0b1728'); px(g, a - 4, b - 4, 8, 8, o.side ? '#ffba78' : '#78e3d6'); px(g, a - 4, b - 4, 8, 2, '#fff6de') } continue }
      if (!first && G.focus !== o) continue
      let label = o.label; if (!on && !(o.kind === 'mat')) label = '→↘↓↙←↖↑↗'[(round(Math.atan2(v - G.player.y, u - G.player.x) * 4 / PI) + 8) % 8] + ' ' + label
      g.font = `bold ${s}px ${FONT}`; const w = g.measureText(label).width + 34, a = limit(u - cam.sx, w / 2 + 30, W - w / 2 - 30), b = limit(v - cam.sy - 26 + 3 * sin(this.t * 3), H * 0.15, H * 0.78)
      px(g, a - w / 2, b - s * 0.95 + 3, w, s * 1.9, '#050c1888'); px(g, a - w / 2, b - s * 0.95, w, s * 1.9, '#122639'); px(g, a - w / 2, b - s * 0.95, w, 3, first ? '#8ff9e5' : '#ffba78')
      text(g, label, a, b + 2, s, '#fff8dc'); for (let i = 0; i < 4; i++) px(g, a - 9 + i * 2.25, b + s * 0.95 + 4 + 3 * i, 18 - 4.5 * i, 3, first ? '#8ff9e5' : '#ffba78')
      if (first) G.tag = { x: a, y: b, w, h: s * 2.4 }
    }
  }
  mapBox(cam) { const z = min(0.78 * cam.W / (R - L), 0.7 * cam.H / B); return [(cam.W - z * (R - L)) / 2, (cam.H - z * B) / 2, z] }
  map(G) {
    const { g } = this, cam = G.cam, [u, w, z] = this.mapBox(cam); px(g, 0, 0, cam.W, cam.H, '#081329cb'); g.save(); g.translate(u, w)
    px(g, -5, -5, (R - L) * z + 10, B * z + 10, '#0b1728'); px(g, -3, -3, (R - L) * z + 6, B * z + 6, '#a74d70'); g.drawImage(this.A.ground, 0, 0, (R - L) * z, B * z); px(g, 0, 0, (R - L) * z, 260 * z, '#0b1728')
    for (const p of [{ u: 60, w: 460 }, { u: 1612, w: 460 }, ...posts]) px(g, (p.u - L) * z - 3, p.w * z - 5, 6, 8, '#8c4263')
    px(g, (244 - L) * z, 200 * z, 220 * z, 70 * z, '#78e3f0'); px(g, (720 - L) * z, 270 * z, 195 * z, 66 * z, '#ffba78')
    for (const c of ['A', 'B']) { const b = SHELVES[c].block; px(g, (b[0] - L) * z, b[1] * z, (b[2] - b[0]) * z, 80 * z, c === 'A' ? '#ec787e' : '#51b4c1') }
    for (const [a, b] of G.S.panels) px(g, (a - 42 - L) * z, (b - 37) * z, 84 * z, 74 * z, '#b86559')
    if (G.S.mat) px(g, (G.S.mat[0] - 100 - L) * z, (G.S.mat[1] - 25) * z, 200 * z, 50 * z, '#cf536b')
    g.strokeStyle = '#ffffff44'; g.lineWidth = 2; g.strokeRect((cam.x - L) * z, cam.y * z, cam.W * z, cam.H * z)
    const r = 6 + 1.5 * sin(this.t * 4), a = (G.player.x - L) * z, b = G.player.y * z; g.fillStyle = '#0b1728'; g.beginPath(); g.arc(a, b, r + 3, 0, 7); g.fill(); g.fillStyle = '#8ff9e5'; g.beginPath(); g.arc(a, b, r, 0, 7); g.fill(); g.restore()
  }
}

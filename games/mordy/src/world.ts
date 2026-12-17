// The collision grid also drives city blocks, canals and the radar.
import * as THREE from 'three'
import { ZONES, ZoneId, TARGETS } from './config'
import { cityFloor, skyline, streetProps, Rain } from './city'

export const X0 = -124
export const Z0 = -160
export const W = 248
export const H = 284

// grid values
export const WALK = 0, CLIFF = 1, GATE = 2, PROP = 3, WATER = 4, CHASM = 5
function hash2(x: number, z: number) {
  const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453
  return s - Math.floor(s)
}
export function noise(x: number, z: number) {
  const ix = Math.floor(x), iz = Math.floor(z)
  const fx = x - ix, fz = z - iz
  const u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz)
  const a = hash2(ix, iz), b = hash2(ix + 1, iz), c = hash2(ix, iz + 1), d = hash2(ix + 1, iz + 1)
  return (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v) * 2 - 1
}


export function rng(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
type Circle = [number, number, number]
const BLOBS: Record<ZoneId, Circle[]> = {
  meadow: [[0, 76, 22], [-17, 84, 15], [16, 84, 14], [0, 56, 13], [-11, 64, 11], [12, 64, 10], [-26, 80, 9]],
  forest: [[-66, 18, 16], [-80, -1, 13], [-54, 32, 11], [-70, 40, 11], [-84, 22, 9], [-58, 4, 9]],
  canyon: [[66, 18, 13], [80, -1, 13], [55, 32, 10], [72, 41, 10], [85, 22, 8], [60, 4, 8]],
  cave: [[0, -50, 18], [-18, -40, 11], [18, -40, 11], [0, -72, 13]],
  ruins: [[0, -122, 19], [0, -104, 8], [-15, -128, 9], [15, -128, 9]],
}
const CORRIDORS: [number, number, number, number, number][] = [
  [-14, 60, -50, 32, 3.2],
  [14, 60, 50, 32, 3.2],
  [-62, -4, -22, -38, 3.2],
  [62, -4, 22, -38, 3.2],
  [0, -78, 0, -104, 3.6],
  // inner passes that make the lands loops, not single rooms
  [-66, 18, -84, 22, 3], [-58, 4, -66, 18, 3], [-54, 32, -70, 40, 3],
  [66, 18, 85, 22, 2.8], [60, 4, 66, 18, 2.8], [55, 32, 72, 41, 3.2], [72, 41, 84, 26, 2.8],
]

// rock islands inside the lands: low plateaus that make paths go round
export const HOLES: Circle[] = [
  [14, 77, 4.2], [20, 68, 3], [-11, 70, 2.6], [10, 94, 3.4], [-6, 93, 2.8], [-20, 64, 3],
  [-74, 20, 4], [-58, 14, 3], [-76, 30, 3], [-52, 22, 2.5],
  [74, 20, 4.5], [58, 14, 3.2], [79, 31, 2.6],
  [-10, -58, 3], [10, -58, 3.5], [0, -40, 4],
]

export const START = { x: 2, z: 84 }

export interface GateSpot { id: string; x: number; z: number; angle: number }
export const GATES: GateSpot[] = [
  { id: 'rockWall', x: 33, z: 45, angle: Math.atan2(32 - 60, 50 - 14) },
  { id: 'bramble', x: -42, z: -21, angle: Math.atan2(-38 + 4, -22 + 62) },
  { id: 'crystalGate', x: 42, z: -21, angle: Math.atan2(-38 + 4, 22 - 62) },
  { id: 'sealGate', x: 0, z: -90, angle: -Math.PI / 2 },
]
export const GATE_BLOCK = 4.4

// paths: [points], width; drawn as dirt (or stone in the ruins)
export const PATHS: { pts: [number, number][]; w: number; kind: 'dirt' | 'stone' | 'moss' }[] = [
  { pts: [[2, 86], [-1, 78], [-4, 70], [-8, 63], [-14, 59], [-26, 52], [-40, 41], [-52, 31], [-60, 24], [-66, 14], [-74, 4], [-80, -2]], w: 1.15, kind: 'dirt' },
  { pts: [[-4, 70], [3, 66], [12, 61], [24, 53], [38, 42], [52, 31], [60, 23], [68, 13], [76, 3], [80, -1]], w: 1.15, kind: 'dirt' },
  { pts: [[-1, 66], [0, 58], [0, 52]], w: 0.95, kind: 'dirt' },
  { pts: [[-1, 80], [-10, 78], [-17, 75], [-24, 75], [-27, 80]], w: 0.9, kind: 'dirt' },
  { pts: [[-60, 24], [-64, 33], [-68, 40]], w: 0.9, kind: 'dirt' },
  { pts: [[-66, 14], [-62, 0], [-50, -14], [-34, -28], [-20, -40], [-6, -48], [0, -60], [0, -74], [0, -88], [0, -104], [0, -116]], w: 1.4, kind: 'moss' },
  { pts: [[68, 13], [63, 0], [50, -14], [34, -28], [20, -40], [6, -48]], w: 1.3, kind: 'moss' },
  { pts: [[0, -104], [0, -124]], w: 2.6, kind: 'stone' },
]

// the stream: from the west cliff's waterfall, through the pond, out south
const RIVER: [number, number][] = [[-34, 67], [-29, 70], [-24, 74], [-21, 79], [-19, 84], [-17, 90], [-15, 96], [-14, 104]]
const POND = { x: -19.5, z: 84.5, r: 4.2 }
const RIVER_W = 1.9
export const WATERFALL = { x: -32.5, z: 68, angle: Math.atan2(70 - 67, -29 + 34) }
const BRIDGES: { x: number; z: number; angle: number; len: number; kind: 'wood' | 'stone' }[] = [
  { x: -22.6, z: 76.2, angle: 0.25, len: 7, kind: 'wood' },
  { x: 0, z: -98.5, angle: Math.PI / 2, len: 7, kind: 'stone' },
]
const CHASM_Z = { z1: -100.6, z2: -96.4 }

const segDist = (px: number, pz: number, x1: number, z1: number, x2: number, z2: number) => {
  const dx = x2 - x1, dz = z2 - z1
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (pz - z1) * dz) / (dx * dx + dz * dz)))
  return Math.hypot(px - (x1 + t * dx), pz - (z1 + t * dz))
}
const lineDist = (x: number, z: number, pts: [number, number][]) => {
  let d = 1e9
  for (let i = 0; i < pts.length - 1; i++) d = Math.min(d, segDist(x, z, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]))
  return d
}

export function inside(x: number, z: number): number {
  let best = -1e9
  const n = noise(x * 0.11, z * 0.11) * 2 + noise(x * 0.35, z * 0.35) * 0.7
  for (const k in BLOBS) for (const [cx, cz, r] of BLOBS[k as ZoneId]) best = Math.max(best, r + n - Math.hypot(x - cx, z - cz))
  for (const [x1, z1, x2, z2, hw] of CORRIDORS) best = Math.max(best, hw + n * 0.25 - segDist(x, z, x1, z1, x2, z2))
  for (const [hx, hz, hr] of HOLES) best = Math.min(best, Math.hypot(x - hx, z - hz) - hr + n * 0.35)
  return best
}
export function zoneAt(x: number, z: number): ZoneId {
  let best: ZoneId = 'meadow', bd = 1e9
  for (const k in BLOBS) for (const [cx, cz, r] of BLOBS[k as ZoneId]) {
    const d = Math.hypot(x - cx, z - cz) - r
    if (d < bd) { bd = d; best = k as ZoneId }
  }
  return best
}
const riverDist = (x: number, z: number) => Math.min(lineDist(x, z, RIVER), Math.hypot(x - POND.x, z - POND.z) - POND.r + RIVER_W)
// how far from its middle line a bridge can be walked: room for Mordy and a
// monster side by side (the stone one leads into the ruins)
const BRIDGE_HALF = { wood: 1.5, stone: 1.65 }
const inBridge = (b: (typeof BRIDGES)[number], x: number, z: number, wide = BRIDGE_HALF[b.kind]) => {
  const dx = x - b.x, dz = z - b.z
  const c = Math.cos(b.angle), s = Math.sin(b.angle)
  const along = dx * c + dz * s, across = -dx * s + dz * c
  return Math.abs(along) < b.len / 2 && Math.abs(across) < wide
}
const onBridge = (x: number, z: number) => BRIDGES.some((b) => inBridge(b, x, z))
const BRIDGE_Y = 0.12

// walkable ground rolls gently; entities stand on it
export const ARENA = { x: 0, z: -124, r: 10, y: 0.45 }
export class World {
  grid = new Uint8Array(W * H)
  dist = new Float32Array(W * H)
  zone = new Uint8Array(W * H)
  zoneIds: ZoneId[] = ['meadow', 'forest', 'canyon', 'cave', 'ruins']
  props: { x: number; z: number; r: number; zone: ZoneId; kind: number; s: number; rot: number; tint: number }[] = []
  rain = new Rain()
  update(dt: number) { this.rain.update(dt) }

  constructor() {
    for (let iz = 0; iz < H; iz++) for (let ix = 0; ix < W; ix++) {
      const x = X0 + ix + 0.5, z = Z0 + iz + 0.5
      const i = iz * W + ix
      const zid = zoneAt(x, z)
      let g = inside(x, z) > 0 ? WALK : CLIFF
      if (zid === 'meadow' && riverDist(x, z) < RIVER_W && (g === WALK || z > 70)) g = WATER
      if (g === WALK && z > CHASM_Z.z1 && z < CHASM_Z.z2 && Math.abs(x) < 16) g = CHASM
      if (g !== CLIFF && onBridge(x, z)) g = WALK
      this.grid[i] = g
      this.zone[i] = this.zoneIds.indexOf(zid)
    }
    this.computeDist()
  }

  computeDist() {
    const d = this.dist
    for (let i = 0; i < d.length; i++) d[i] = this.grid[i] === CLIFF ? 1e6 : 0
    const pass = (ix: number, iz: number, dx: number, dz: number, c: number) => {
      const jx = ix + dx, jz = iz + dz
      if (jx < 0 || jz < 0 || jx >= W || jz >= H) return
      const i = iz * W + ix, j = jz * W + jx
      if (d[j] + c < d[i]) d[i] = d[j] + c
    }
    for (let iz = 0; iz < H; iz++) for (let ix = 0; ix < W; ix++) { pass(ix, iz, -1, 0, 1); pass(ix, iz, 0, -1, 1); pass(ix, iz, -1, -1, 1.414); pass(ix, iz, 1, -1, 1.414) }
    for (let iz = H - 1; iz >= 0; iz--) for (let ix = W - 1; ix >= 0; ix--) { pass(ix, iz, 1, 0, 1); pass(ix, iz, 0, 1, 1); pass(ix, iz, 1, 1, 1.414); pass(ix, iz, -1, 1, 1.414) }
  }

  idx(x: number, z: number) {
    const ix = Math.floor(x - X0), iz = Math.floor(z - Z0)
    if (ix < 0 || iz < 0 || ix >= W || iz >= H) return -1
    return iz * W + ix
  }
  blocked(x: number, z: number) {
    const i = this.idx(x, z)
    return i < 0 || this.grid[i] !== WALK
  }
  free(x: number, z: number, r: number) {
    return !this.blocked(x - r, z) && !this.blocked(x + r, z) && !this.blocked(x, z - r) && !this.blocked(x, z + r) &&
      !this.blocked(x - r * 0.7, z - r * 0.7) && !this.blocked(x + r * 0.7, z - r * 0.7) && !this.blocked(x - r * 0.7, z + r * 0.7) && !this.blocked(x + r * 0.7, z + r * 0.7)
  }
  zoneOf(x: number, z: number): ZoneId {
    const i = this.idx(x, z)
    return this.zoneIds[i < 0 ? 0 : this.zone[i]]
  }
  groundY(_x: number, _z: number) { return 0 }
  setGate(g: GateSpot, closed: boolean) {
    const R = Math.ceil(GATE_BLOCK) + 1
    for (let dz = -R; dz <= R; dz++) for (let dx = -R; dx <= R; dx++) {
      const i = this.idx(g.x + dx, g.z + dz)
      if (i < 0) continue
      if (Math.hypot(dx, dz) <= GATE_BLOCK) {
        if (closed && this.grid[i] === WALK) this.grid[i] = GATE
        if (!closed && this.grid[i] === GATE) this.grid[i] = WALK
      }
    }
  }

  buildTerrain() { return cityFloor(this, BRIDGES) }
  buildDecor() { return [skyline(this), this.rain.mesh] }

  buildProps(avoid: { x: number; z: number; r: number }[]): THREE.Object3D[] {
    const r = rng(77)
    const want: Record<ZoneId, { clusters: number; per: [number, number]; spread: number }> = {
      meadow: { clusters: 16, per: [3, 6], spread: 3.6 },
      forest: { clusters: 18, per: [4, 8], spread: 3.4 },
      canyon: { clusters: 14, per: [2, 5], spread: 3 },
      cave: { clusters: 14, per: [2, 5], spread: 2.8 },
      ruins: { clusters: 10, per: [2, 4], spread: 3 },
    }
    const clear = (x: number, z: number, rad: number) => {
      if (inside(x, z) < rad + 1.2) return false
      if (Math.hypot(x - START.x, z - START.z) < 8) return false
      if (GATES.some((g) => Math.hypot(g.x - x, g.z - z) < 9)) return false
      if (CORRIDORS.slice(0, 5).some(([x1, z1, x2, z2]) => segDist(x, z, x1, z1, x2, z2) < 6)) return false
      if (PATHS.some((p) => lineDist(x, z, p.pts) < p.w + rad + 0.8)) return false
      if (riverDist(x, z) < RIVER_W + rad + 0.6) return false
      if (z > CHASM_Z.z1 - 4 && z < CHASM_Z.z2 + 4 && Math.abs(x) < 18) return false
      if (Math.hypot(x, z + 124) < 11) return false
      if (avoid.some((a) => Math.hypot(a.x - x, a.z - z) < a.r + rad + 2)) return false
      if (this.props.some((o) => Math.hypot(o.x - x, o.z - z) < o.r + rad + 0.5)) return false
      return true
    }
    for (const zid of this.zoneIds) {
      const w = want[zid]
      let made = 0, tries = 0
      while (made < w.clusters && tries++ < 4000) {
        const cx = X0 + r() * W, cz = Z0 + r() * H
        if (zoneAt(cx, cz) !== zid || inside(cx, cz) < 3) continue
        const n = w.per[0] + Math.floor(r() * (w.per[1] - w.per[0] + 1))
        let placed = 0
        for (let k = 0; k < n * 3 && placed < n; k++) {
          const a = r() * Math.PI * 2, d = Math.sqrt(r()) * w.spread
          const x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d
          const kind = Math.floor(r() * 3)
          const s = 0.75 + r() * 0.6 + (placed === 0 ? 0.25 : 0)
          const rad = (zid === 'canyon' ? 1.1 : zid === 'cave' ? 0.85 : zid === 'ruins' ? 0.75 : 0.85) * s
          if (!clear(x, z, rad)) continue
          this.props.push({ x, z, r: rad, zone: zid, kind, s, rot: r() * 6.28, tint: r() })
          placed++
        }
        if (placed) made++
      }
    }
    this.markProps()
    for (let pass = 0; pass < 6; pass++) {
      const reach = this.reachable()
      const lost = avoid.filter((a) => !this.nearReach(reach, a.x, a.z, Math.ceil(a.r + 2)))
      if (!lost.length) break
      for (const a of lost) this.props = this.props.filter((p) => Math.hypot(p.x - a.x, p.z - a.z) > 9)
      this.markProps()
    }
    return [streetProps(this)]
  }
  markProps() {
    for (let i = 0; i < this.grid.length; i++) if (this.grid[i] === PROP) this.grid[i] = WALK
    for (const p of this.props) {
      for (let dz = -3; dz <= 3; dz++) for (let dx = -3; dx <= 3; dx++) {
        const cx = Math.floor(p.x) + dx + 0.5, cz = Math.floor(p.z) + dz + 0.5
        if (Math.hypot(cx - p.x, cz - p.z) <= p.r) { const i = this.idx(cx, cz); if (i >= 0 && this.grid[i] === WALK) this.grid[i] = PROP }
      }
    }
  }
  // cells reachable from the start, gates counted open
  reachable() {
    const seen = new Uint8Array(W * H)
    const q = new Int32Array(W * H)
    let h = 0, t = 0
    const s = this.idx(START.x, START.z)
    seen[s] = 1; q[t++] = s
    while (h < t) {
      const i = q[h++]
      for (const d of [1, -1, W, -W]) {
        const j = i + d
        if (j < 0 || j >= W * H || seen[j]) continue
        // room for Mordy: the cell and the four round it are open, so props
        // never leave a gap she can only squeeze through
        if (!this.roomy(j)) continue
        seen[j] = 1; q[t++] = j
      }
    }
    return seen
  }
  roomy(j: number) {
    const ok = (i: number) => i >= 0 && i < W * H && (this.grid[i] === WALK || this.grid[i] === GATE)
    return ok(j) && ok(j + 1) && ok(j - 1) && ok(j + W) && ok(j - W)
  }
  nearReach(reach: Uint8Array, x: number, z: number, r: number) {
    for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) { const i = this.idx(x + dx, z + dz); if (i >= 0 && reach[i]) return true }
    return false
  }

  spawnPoints(): { id: string; x: number; z: number }[] {
    const r = rng(1123)
    const out: { id: string; x: number; z: number }[] = []
    const fixed: [string, number, number][] = [
      ['slime', 0, 79.4], ['slime', 6.8, 81.5], ['slime', -4.7, 85],
      ['mushroom', -1.7, 82.5], ['sapling', 5.7, 86.8], ['bunny', 5.8, 77.2],
      ['kingSlime', 0, 52], ['sparkRock', -28, 83],
      ['wolfAlpha', -69, 41], ['mushroomKing', -81, -2],
      ['canyonTitan', 81, -2],
      ['spectre', 0, -72],
      ['guardian', 0, -124],
    ]
    for (const [id, x, z] of fixed) out.push({ id, x, z })
    const counts: Record<string, number> = {
      sapling: 16, mushroom: 10, slime: 13, bunny: 5, beetle: 5, boulder: 6,
      toadstool: 9, shroomling: 9, wolf: 7, moth: 6,
      crab: 7, goblin: 8, boar: 5, outcrop: 6,
      bat: 7, crystalSlime: 6, golem: 4, cluster: 6,
      skeleton: 6, wisp: 6, gargoyle: 4, urn: 6,
    }
    for (const id in counts) {
      const def = TARGETS[id]
      let placed = 0, tries = 0
      while (placed < counts[id] && tries++ < 8000) {
        const x = X0 + r() * W, z = Z0 + r() * H
        if (zoneAt(x, z) !== def.zone) continue
        if (inside(x, z) < def.size + 1.4) continue
        const i = this.idx(x, z)
        if (i < 0 || this.grid[i] !== WALK) continue
        if (riverDist(x, z) < RIVER_W + def.size + 0.5) continue
        if (GATES.some((g) => Math.hypot(g.x - x, g.z - z) < 8)) continue
        if (def.kind === 'env' && PATHS.some((p) => lineDist(x, z, p.pts) < p.w + def.size)) continue
        if (out.some((o) => Math.hypot(o.x - x, o.z - z) < Math.max(2.4, TARGETS[o.id].size + def.size + 1.2))) continue
        if (Math.hypot(x - START.x, z - START.z) < 6) continue
        if (def.id === 'mushroom' && Math.hypot(x - START.x, z - START.z) > 24) continue
        if (def.id === 'sapling' && placed < 6 && Math.hypot(x - START.x, z - START.z) > 14) continue
        out.push({ id, x, z })
        placed++
      }
    }
    return out
  }
}

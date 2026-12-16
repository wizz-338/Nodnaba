// The one open map, laid out by hand: lands joined by passes, cliffs in
// layers, paths, a stream with a waterfall, a pond and a wooden bridge, cave
// mouths, a chasm with a stone bridge before the ruins, scenery in clusters.
// The ground is a walk grid (what blocks, what is water) plus the meshes.
import * as THREE from 'three'
import { ZONES, ZoneId, TARGETS } from './config'
import { occlude } from './shaders'

export const X0 = -124
export const Z0 = -160
export const W = 248
export const H = 284

// grid values
export const WALK = 0, CLIFF = 1, GATE = 2, PROP = 3, WATER = 4, CHASM = 5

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
export function groundY(x: number, z: number) {
  const zone = zoneAt(x, z)
  const base = zone === 'cave' ? -0.2 : zone === 'ruins' ? 0.2 : 0
  const roll = base + noise(x * 0.06, z * 0.06) * 0.45 + noise(x * 0.17 + 3, z * 0.17) * 0.12
  const d = Math.hypot(x - ARENA.x, z - ARENA.z)
  if (d > ARENA.r + 2.5) return roll
  const k = Math.max(0, Math.min(1, (d - ARENA.r) / 2.5))
  return ARENA.y + (roll - ARENA.y) * k * k * (3 - 2 * k)
}

export class World {
  grid = new Uint8Array(W * H)
  dist = new Float32Array(W * H)
  zone = new Uint8Array(W * H)
  zoneIds: ZoneId[] = ['meadow', 'forest', 'canyon', 'cave', 'ruins']
  props: { x: number; z: number; r: number; zone: ZoneId; kind: number; s: number; rot: number; tint: number }[] = []
  time = 0
  mats: THREE.Material[] = [] // ones that take the see-through hole
  private waterU = { uTime: { value: 0 } }
  rune: THREE.Mesh | null = null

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
  groundY(x: number, z: number) {
    if (inBridge(BRIDGES[0], x, z, 1.65)) {
      const b = BRIDGES[0]
      const along = (x - b.x) * Math.cos(b.angle) + (z - b.z) * Math.sin(b.angle)
      return BRIDGE_Y + Math.cos((along / b.len) * Math.PI) * 0.35
    }
    return groundY(x, z)
  }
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

  // ── height of the land
  cliffTop(zid: ZoneId, x: number, z: number) {
    const base = { meadow: 3.2, forest: 4.4, canyon: 7.8, cave: 6.5, ruins: 4.6 }[zid]
    const fall = Math.max(0, 1 - Math.hypot(x - WATERFALL.x + 3, z - WATERFALL.z) / 9) * 2.6
    return base + fall + noise(x * 0.09, z * 0.09) * (zid === 'canyon' ? 1.6 : 0.7)
  }
  heightAt(x: number, z: number) {
    const i = this.idx(x, z)
    if (i < 0) return 6
    const g = this.grid[i]
    if (g === WATER) {
      const rd = riverDist(x, z)
      return groundY(x, z) - Math.min(0.9, Math.max(0.2, (RIVER_W - rd) * 0.7))
    }
    if (g === CHASM) return -9
    if (g !== CLIFF) return groundY(x, z)
    const d = this.dist[i]
    const zid = this.zoneIds[this.zone[i]]
    const top = this.cliffTop(zid, x, z)
    // two tiers: a first wall, a ledge, then the top
    let f: number
    if (d < 1.2) f = Math.max(0, d - 0.2) * 0.5
    else if (d < 2.4) f = 0.5 + (d - 1.2) * 0.06
    else if (d < 3.4) f = 0.57 + (d - 2.4) * 0.43
    else f = 1
    const bumps = d > 3 ? Math.max(0, noise(x * 0.25, z * 0.25)) * 0.9 : 0
    return groundY(x, z) * (1 - Math.min(1, f)) + top * f + bumps
  }

  buildTerrain(): THREE.Object3D {
    const nx = W + 1, nz = H + 1
    const pos = new Float32Array(nx * nz * 3)
    const col = new Float32Array(nx * nz * 3)
    const hts = new Float32Array(nx * nz)
    const corners = [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]]
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const x = X0 + i, z = Z0 + j
      let h = -99, lo = 99, anyLow = false, anyCliff = false
      for (const [ox, oz] of corners) {
        const v = this.heightAt(x + ox, z + oz); h = Math.max(h, v); lo = Math.min(lo, v)
        const k = this.idx(x + ox, z + oz)
        if (k >= 0 && (this.grid[k] === WATER || this.grid[k] === CHASM)) anyLow = true
        if (k >= 0 && this.grid[k] === CLIFF) anyCliff = true
      }
      // water and chasm pull their vertices down; cliffs pull theirs up
      hts[j * nx + i] = anyLow && !anyCliff ? lo : h
    }
    const c = new THREE.Color(), tmp = new THREE.Color()
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const k = j * nx + i
      const x = X0 + i + (i > 0 && i < nx - 1 ? (hash2(i, j) - 0.5) * 0.3 : 0)
      const z = Z0 + j + (j > 0 && j < nz - 1 ? (hash2(j, i) - 0.5) * 0.3 : 0)
      const h = hts[k]
      pos[k * 3] = x; pos[k * 3 + 1] = h; pos[k * 3 + 2] = z
      const hl = hts[j * nx + Math.max(0, i - 1)], hr = hts[j * nx + Math.min(nx - 1, i + 1)]
      const hu = hts[Math.max(0, j - 1) * nx + i], hd = hts[Math.min(nz - 1, j + 1) * nx + i]
      const slope = Math.max(Math.abs(hr - hl), Math.abs(hd - hu)) / 2
      this.groundColor(c, x, z, h, slope, tmp)
      col[k * 3] = c.r; col[k * 3 + 1] = c.g; col[k * 3 + 2] = c.b
    }
    // in chunks (each culled on its own), one colour per face on rock so tops
    // read as grass and walls as stone; the ground keeps smooth vertex colours
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true })
    occlude(mat, 0.6)
    this.mats.push(mat)
    const group = new THREE.Group()
    const CH = 32
    const va = new THREE.Vector3(), vb = new THREE.Vector3(), vc = new THREE.Vector3(), e1 = new THREE.Vector3(), e2 = new THREE.Vector3()
    for (let cj = 0; cj < nz - 1; cj += CH) for (let ci = 0; ci < nx - 1; ci += CH) {
      const P: number[] = [], C: number[] = []
      for (let j = cj; j < Math.min(nz - 1, cj + CH); j++) for (let i = ci; i < Math.min(nx - 1, ci + CH); i++) {
        const a = j * nx + i, b = a + 1, cc = a + nx, d = cc + 1
        const tris = Math.abs(hts[a] - hts[d]) < Math.abs(hts[b] - hts[cc]) ? [a, cc, d, a, d, b] : [a, cc, b, b, cc, d]
        for (let t = 0; t < 6; t += 3) {
          const v = [tris[t], tris[t + 1], tris[t + 2]]
          va.fromArray(pos, v[0] * 3); vb.fromArray(pos, v[1] * 3); vc.fromArray(pos, v[2] * 3)
          const mx = (va.x + vb.x + vc.x) / 3, mz = (va.z + vb.z + vc.z) / 3, mh = (va.y + vb.y + vc.y) / 3
          const rock = Math.max(va.y, vb.y, vc.y) > groundY(mx, mz) + 0.4
          if (rock) {
            e1.subVectors(vb, va); e2.subVectors(vc, va)
            const n = e1.cross(e2).normalize()
            this.rockColor(c, mx, mz, mh, Math.abs(n.y), tmp)
          }
          for (const k of v) {
            P.push(pos[k * 3], pos[k * 3 + 1], pos[k * 3 + 2])
            if (rock) C.push(c.r, c.g, c.b)
            else C.push(col[k * 3], col[k * 3 + 1], col[k * 3 + 2])
          }
        }
      }
      const g = new THREE.BufferGeometry()
      g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3))
      g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3))
      g.computeVertexNormals()
      g.computeBoundingSphere()
      const mesh = new THREE.Mesh(g, mat)
      mesh.receiveShadow = true
      group.add(mesh)
    }
    return group
  }

  rockColor(c: THREE.Color, x: number, z: number, h: number, ny: number, t: THREE.Color) {
    const zone = ZONES[zoneAt(x, z)]
    const n1 = noise(x * 0.09 + 3, z * 0.09), n3 = hash2(x * 1.3, z * 0.7)
    if (ny > 0.8) {
      // the land's cover on flat tops and ledges
      c.setHex(zone.top).lerp(t.setHex(zone.top2), Math.max(0, n1) * 0.8 + n3 * 0.2)
      return
    }
    const band = Math.floor((h + noise(x * 0.2, z * 0.2) * 0.35) / 0.9)
    c.setHex(zone.cliff)
    if (band % 2) c.multiplyScalar(0.86)
    if (band % 3 === 0) c.offsetHSL(0.015, -0.04, 0.06)
    c.multiplyScalar(0.88 + n3 * 0.16)
    // a lip of the cover where a wall meets the top
    if (ny > 0.62) c.lerp(t.setHex(zone.top2), 0.55)
  }

  groundColor(c: THREE.Color, x: number, z: number, h: number, slope: number, t: THREE.Color) {
    const zid = zoneAt(x, z)
    const zone = ZONES[zid]
    const i = this.idx(x, z)
    const g = i >= 0 ? this.grid[i] : CLIFF
    const gy = groundY(x, z)
    const n1 = noise(x * 0.09 + 3, z * 0.09), n2 = noise(x * 0.31, z * 0.31 + 7), n3 = hash2(x * 1.3, z * 0.7)
    if (h > gy + 0.35) {
      // cliffs: rock in layers, the land's cover back on flat tops
      const band = Math.floor((h + noise(x * 0.2, z * 0.2) * 0.35) / 0.85)
      c.setHex(zone.cliff)
      if (band % 2) c.multiplyScalar(0.84)
      if (band % 3 === 0) c.lerp(t.setHex(zone.cliff).offsetHSL(0.02, -0.05, 0.08), 0.5)
      c.multiplyScalar(0.92 + n3 * 0.12)
      if (slope < 0.35) c.setHex(zone.top).lerp(t.setHex(zone.top2), Math.max(0, n1) * 0.8 + n3 * 0.15)
      return
    }
    if (g === CHASM || h < -2) { c.setHex(0x1a1528); return }
    if (h < gy - 0.12) { c.setHex(0x6a8a6a).lerp(t.setHex(0x3a5a5a), Math.min(1, gy - h)); return }
    // walkable ground
    c.setHex(zone.ground).lerp(t.setHex(zone.ground2), Math.max(0, n1) * 0.9 + n3 * 0.12)
    if (n2 > 0.35) c.lerp(t.setHex(zone.ground3), (n2 - 0.35) * 1.2)
    for (const p of PATHS) {
      const d = lineDist(x, z, p.pts)
      const edge = p.w + noise(x * 0.5, z * 0.5) * 0.3
      if (d < edge + 0.35) {
        const k = d < edge ? 1 : 1 - (d - edge) / 0.35
        t.setHex(p.kind === 'stone' ? 0xd8cfb4 : zone.dirt)
        if (p.kind === 'stone') t.multiplyScalar((Math.floor(x * 0.8) + Math.floor(z * 0.8)) % 2 ? 0.9 : 1.02)
        t.multiplyScalar(0.94 + n3 * 0.1)
        c.lerp(t, k * (p.kind === 'moss' ? 0.55 : 0.92))
      }
    }
    if (zid === 'ruins') {
      const tile = (Math.floor(x / 1.6) + Math.floor(z / 1.6)) % 2
      c.lerp(t.setHex(tile ? 0xb7ad8c : 0xa79d7c), 0.55)
      if (n2 > 0.25) c.lerp(t.setHex(0x6d8a4a), n2 - 0.25)
    }
    if (zid === 'cave') c.lerp(t.setHex(0x6a5ad8), Math.max(0, noise(x * 0.14 + 9, z * 0.14)) * 0.45)
    // contact shade at the foot of cliffs and props
    let near = 9
    for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) {
      const k = this.idx(x + dx, z + dz)
      if (k >= 0 && (this.grid[k] === CLIFF || this.grid[k] === PROP)) near = Math.min(near, Math.hypot(dx, dz))
    }
    if (near < 2.6) c.multiplyScalar(0.7 + (near / 2.6) * 0.3)
  }

  // ── water: stream, pond and the waterfall, one shader
  buildWater(): THREE.Object3D[] {
    const out: THREE.Object3D[] = []
    const uniforms = this.waterU
    const mat = new THREE.ShaderMaterial({
      uniforms,
      transparent: true,
      vertexShader: `varying vec2 vUv; varying vec3 vW; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position,1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `uniform float uTime; varying vec2 vUv; varying vec3 vW;
        void main(){
          float s = sin(vUv.y * 0.9 - uTime * 2.2 + sin(vW.x * 0.7) * 1.3) * 0.5 + 0.5;
          float r = sin(vW.x * 1.9 + vW.z * 1.3 + uTime * 1.4) * 0.5 + 0.5;
          vec3 deep = vec3(0.13, 0.48, 0.70), light = vec3(0.45, 0.85, 0.95);
          vec3 c = mix(deep, light, smoothstep(0.55, 1.0, s * r) * 0.8);
          float edge = smoothstep(0.34, 0.5, abs(vUv.x - 0.5));
          c = mix(c, vec3(0.92, 0.98, 1.0), edge * 0.8);
          float foam = step(0.94, fract(s * 3.0 + r)) * 0.22;
          gl_FragColor = vec4(c + foam, 0.9);
        }`,
    })
    const curve = new THREE.CatmullRomCurve3(RIVER.map(([x, z]) => new THREE.Vector3(x, 0, z)))
    const N = 90
    const pos: number[] = [], uv: number[] = [], idx: number[] = []
    let len = 0
    let prev = curve.getPoint(0)
    for (let i = 0; i <= N; i++) {
      const p = curve.getPoint(i / N)
      len += p.distanceTo(prev); prev = p
      const tg = curve.getTangent(i / N)
      const nx = -tg.z, nz = tg.x
      const w = RIVER_W + 0.25
      const y = groundY(p.x, p.z) - 0.22
      pos.push(p.x + nx * w, y, p.z + nz * w, p.x - nx * w, y, p.z - nz * w)
      uv.push(0, len, 1, len)
      if (i < N) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2) }
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
    g.setIndex(idx)
    const river = new THREE.Mesh(g, mat)
    river.renderOrder = 1
    out.push(river)
    const pg = new THREE.CircleGeometry(POND.r + 0.7, 28).rotateX(-Math.PI / 2)
    const puv = pg.attributes.uv as THREE.BufferAttribute
    const ppos = pg.attributes.position as THREE.BufferAttribute
    for (let i = 0; i < puv.count; i++) {
      const dx = ppos.getX(i), dz = ppos.getZ(i)
      puv.setXY(i, 0.5 - (Math.hypot(dx, dz) / (POND.r + 0.7)) * 0.5, Math.atan2(dz, dx) * 2)
    }
    const pond = new THREE.Mesh(pg, mat)
    pond.position.set(POND.x, groundY(POND.x, POND.z) - 0.2, POND.z)
    pond.renderOrder = 1
    out.push(pond)
    // the waterfall down the west cliff
    const top = this.cliffTop('meadow', WATERFALL.x - 2, WATERFALL.z)
    const fallMat = new THREE.ShaderMaterial({
      uniforms,
      transparent: true,
      side: THREE.DoubleSide,
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`,
      fragmentShader: `uniform float uTime; varying vec2 vUv;
        void main(){
          float streak = sin(vUv.x * 40.0 + sin(vUv.x * 9.0) * 3.0) * 0.5 + 0.5;
          float flow = fract(vUv.y * 3.0 + uTime * 1.6 + streak * 0.4);
          vec3 c = mix(vec3(0.35, 0.75, 0.95), vec3(0.95, 1.0, 1.0), smoothstep(0.6, 1.0, flow) * streak);
          float a = 0.92 * smoothstep(0.0, 0.12, vUv.x) * smoothstep(1.0, 0.88, vUv.x);
          gl_FragColor = vec4(c, a);
        }`,
    })
    const fh = top + 0.6
    const fg = new THREE.PlaneGeometry(3.6, fh, 1, 8)
    const fp = fg.attributes.position as THREE.BufferAttribute
    for (let i = 0; i < fp.count; i++) { const k = (fp.getY(i) + fh / 2) / fh; fp.setZ(i, -Math.pow(k, 3) * 1.8) }
    fg.computeVertexNormals()
    const fall = new THREE.Mesh(fg, fallMat)
    fall.position.set(WATERFALL.x + 0.6, fh / 2 - 0.5, WATERFALL.z)
    fall.rotation.y = -Math.PI / 2 - WATERFALL.angle
    fall.renderOrder = 1
    out.push(fall)
    return out
  }
  update(dt: number) {
    this.time += dt
    this.waterU.uTime.value = this.time
    if (this.rune) this.rune.rotation.y += dt * 0.15
  }

  // ── bridges and built things
  buildStructures(): THREE.Object3D[] {
    const out: THREE.Object3D[] = []
    const M = (color: number, extra: Partial<THREE.MeshLambertMaterialParameters> = {}) => {
      const m = new THREE.MeshLambertMaterial({ color, flatShading: true, ...extra }); occlude(m, 0.4); this.mats.push(m); return m
    }
    const wood = M(0xb07a45), woodD = M(0x7a5030), stone = M(0xd2c8a8), stoneD = M(0x9d9474), rope = M(0xe8d8a8)
    const add = (g: THREE.BufferGeometry, m: THREE.Material, parent: THREE.Object3D, x: number, y: number, z: number, ry = 0, rz = 0) => {
      const mesh = new THREE.Mesh(g, m); mesh.position.set(x, y, z); mesh.rotation.set(0, ry, rz); mesh.castShadow = true; mesh.receiveShadow = true; parent.add(mesh); return mesh
    }
    for (const b of BRIDGES) {
      const grp = new THREE.Group()
      grp.position.set(b.x, b.kind === 'wood' ? BRIDGE_Y : groundY(b.x, b.z), b.z)
      grp.rotation.y = -b.angle
      if (b.kind === 'wood') {
        const plank = new THREE.BoxGeometry(0.5, 0.14, 3.3)
        for (let i = 0; i < 13; i++) {
          const x = -b.len / 2 + 0.3 + i * 0.53
          add(plank, i % 2 ? wood : woodD, grp, x, Math.sin(((i + 0.5) / 13) * Math.PI) * 0.35, (hash2(i, 3) - 0.5) * 0.1, (hash2(i, 5) - 0.5) * 0.12)
        }
        const post = new THREE.CylinderGeometry(0.11, 0.13, 1.6, 6)
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(post, woodD, grp, sx * (b.len / 2 - 0.2), 0.1, sz * 1.72)
        for (const sz of [-1, 1]) add(new THREE.CylinderGeometry(0.04, 0.04, b.len, 5), rope, grp, 0, 0.75, sz * 1.72, 0, Math.PI / 2)
      } else {
        add(new THREE.BoxGeometry(b.len + 1, 0.6, 4.4), stone, grp, 0, -0.3, 0)
        for (const sz of [-1, 1]) add(new THREE.BoxGeometry(b.len + 1, 0.55, 0.45), stoneD, grp, 0, 0.27, sz * 2.3)
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) { add(new THREE.BoxGeometry(0.7, 1.4, 0.7), stoneD, grp, sx * (b.len / 2 + 0.2), 0.5, sz * 2.3); add(new THREE.BoxGeometry(0.9, 0.2, 0.9), stone, grp, sx * (b.len / 2 + 0.2), 1.25, sz * 2.3) }
        add(new THREE.BoxGeometry(2, 5, 3.8), stoneD, grp, 0, -3, 0)
      }
      out.push(grp)
    }
    // cave mouths: rock arches over the two ways into the crystal cave
    const archRock = M(0x3d3a6a), crystal = M(0x8ff0ff, { emissive: 0x2a6a88 })
    for (const [x, z, ang] of [[-25, -36, -0.7], [25, -36, 0.7]] as [number, number, number][]) {
      const grp = new THREE.Group()
      grp.position.set(x, groundY(x, z), z)
      grp.rotation.y = ang
      for (let i = 0; i <= 9; i++) {
        const a = (i / 9) * Math.PI
        const r = add(new THREE.DodecahedronGeometry(1.1 + hash2(i, 1) * 0.5, 0), archRock, grp, Math.cos(a) * 4.2, Math.sin(a) * 4.4, 0)
        r.rotation.set(i, i * 2, 0)
      }
      for (const [cx, cy, cr] of [[-3.4, 2.6, 0.5], [3.6, 3.1, -0.4], [0.6, 4.9, 0.2]]) {
        const cm = add(new THREE.OctahedronGeometry(0.5, 0), crystal, grp, cx, cy, 0.5)
        cm.scale.set(0.6, 1.9, 0.6); cm.rotation.z = cr
      }
      out.push(grp)
    }
    // the ruins: the guardian's round floor and magic circle, arches, stairs
    const runeMat = new THREE.MeshBasicMaterial({ color: 0xc58bff, transparent: true, opacity: 0.7, depthWrite: false })
    const gx = ARENA.x, gz = ARENA.z, gy = ARENA.y - 0.2
    const floor = new THREE.Mesh(new THREE.CylinderGeometry(ARENA.r - 0.3, ARENA.r, 0.6, 28), stone)
    floor.position.set(gx, ARENA.y - 0.29, gz); floor.receiveShadow = true
    out.push(floor)
    const rune = new THREE.Group()
    rune.position.set(gx, gy + 0.22, gz)
    for (const [r, w] of [[8.6, 0.2], [6.3, 0.14], [3.4, 0.12]]) {
      const ring = new THREE.Mesh(new THREE.RingGeometry(r - w, r, 48).rotateX(-Math.PI / 2), runeMat)
      ring.renderOrder = 2; rune.add(ring)
    }
    for (let k = 0; k < 5; k++) {
      // a five-pointed star: each line joins a point to the one two along
      const a1 = (k / 5) * Math.PI * 2, a2 = ((k + 2) / 5) * Math.PI * 2
      const x1 = Math.cos(a1) * 6.2, z1 = Math.sin(a1) * 6.2, x2 = Math.cos(a2) * 6.2, z2 = Math.sin(a2) * 6.2
      const line = new THREE.Mesh(new THREE.PlaneGeometry(Math.hypot(x2 - x1, z2 - z1), 0.16).rotateX(-Math.PI / 2), runeMat)
      line.position.set((x1 + x2) / 2, 0.005 * k, (z1 + z2) / 2)
      line.rotation.y = -Math.atan2(z2 - z1, x2 - x1)
      rune.add(line)
    }
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2
      const glyph = new THREE.Mesh(new THREE.RingGeometry(0.25, 0.42, 4).rotateX(-Math.PI / 2), runeMat)
      glyph.position.set(Math.cos(a) * 7.45, 0, Math.sin(a) * 7.45)
      rune.add(glyph)
    }
    this.rune = rune as unknown as THREE.Mesh
    out.push(rune)
    for (const z of [-106, -113]) for (const sx of [-1, 1]) {
      const grp = new THREE.Group(); grp.position.set(sx * 4.4, groundY(sx * 4.4, z), z)
      add(new THREE.BoxGeometry(1.1, 0.35, 1.1), stoneD, grp, 0, 0.17, 0)
      add(new THREE.CylinderGeometry(0.4, 0.44, 3.6, 8), stone, grp, 0, 2.0, 0)
      add(new THREE.BoxGeometry(1.2, 0.35, 1.2), stoneD, grp, 0, 3.95, 0)
      out.push(grp)
    }
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(10, 0.6, 1.1), stone)
    lintel.position.set(0, groundY(0, -106) + 4.4, -106); lintel.castShadow = true
    out.push(lintel)
    for (let s = 0; s < 6; s++) {
      const step = new THREE.Mesh(new THREE.BoxGeometry(8 - s * 0.6, 0.45, 1.3), s % 2 ? stone : stoneD)
      step.position.set(0, groundY(0, -134) + 0.22 + s * 0.45, -134.5 - s * 1.2); step.castShadow = step.receiveShadow = true
      out.push(step)
    }
    return out
  }

  // ── solid scenery in clusters, then a check that every place can be reached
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
    return this.propMeshes()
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

  propMeshes(): THREE.Object3D[] {
    const kinds: Record<ZoneId, (() => THREE.BufferGeometry)[]> = {
      meadow: [() => tree(0x6a4426, [0x4fae4a, 0x3f9a44, 0x5cbf55], 1), () => pine(0x5a3a22, 0x2f7a48), () => tree(0x6a4426, [0xf0a030, 0xe08a28, 0xf6b84a], 0.9)],
      forest: [() => giantShroom(0xe85a3a, 0xfff0d8), () => giantShroom(0xff9a3a, 0xf6e6c8), () => pine(0x4a3020, 0x245c3c)],
      canyon: [() => spire(0xc0733f, 0x9a5a30, 0xd9a066), () => spire(0x9aa0ab, 0x7a808a, 0xd9a066), () => mesa(0xb8683a, 0xe0b070)],
      cave: [() => crystals(0x7fe8ff, 0x2c2a55), () => crystals(0xc58bff, 0x2c2a55), () => stalagmite(0x3d3a6a, 0x8ff0ff)],
      ruins: [() => brokenPillar(0xd2c8a8, 0x9d9474, 0x6d8a4a, 2.6), () => brokenPillar(0xcfc5a0, 0x9d9474, 0x6d8a4a, 1.4), () => statue(0xc8bea0, 0x8d8670)],
    }
    const out: THREE.Object3D[] = []
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), col = new THREE.Color()
    for (const zid of this.zoneIds) for (let k = 0; k < 3; k++) {
      const items = this.props.filter((p) => p.zone === zid && p.kind === k)
      if (!items.length) continue
      const geo = kinds[zid][k]()
      const mat = new THREE.MeshLambertMaterial({ flatShading: true, vertexColors: true, emissive: zid === 'cave' ? 0x1a1040 : 0 })
      occlude(mat, 0.5, true)
      this.mats.push(mat)
      const mesh = new THREE.InstancedMesh(geo, mat, items.length)
      items.forEach((it, n) => {
        q.setFromAxisAngle(up, it.rot)
        m4.compose(new THREE.Vector3(it.x, groundY(it.x, it.z) - 0.05, it.z), q, new THREE.Vector3(it.s, it.s * (0.9 + it.tint * 0.25), it.s))
        mesh.setMatrixAt(n, m4)
        const v = 0.92 + it.tint * 0.12
        mesh.setColorAt(n, col.setRGB(v, v, v))
      })
      mesh.castShadow = true
      mesh.receiveShadow = true
      mesh.computeBoundingSphere()
      out.push(mesh)
    }
    return out
  }

  // ── small scenery that never blocks: grass, flowers in patches, cliff rocks, plateau trees
  buildDecor(): THREE.Object3D[] {
    const r = rng(338)
    type Item = { x: number; y: number; z: number; s: number; rot: number; tilt?: number }
    const lists = new Map<string, Item[]>()
    const add = (k: string, it: Item) => { if (!lists.has(k)) lists.set(k, []); lists.get(k)!.push(it) }
    for (let n = 0; n < 1500; n++) {
      const cx = X0 + r() * W, cz = Z0 + r() * H
      const i = this.idx(cx, cz)
      if (i < 0 || this.grid[i] !== WALK) continue
      const zid = this.zoneIds[this.zone[i]]
      const count = zid === 'meadow' || zid === 'forest' ? 7 + Math.floor(r() * 10) : 4 + Math.floor(r() * 7)
      for (let k = 0; k < count; k++) {
        const x = cx + (r() - 0.5) * 3.2, z = cz + (r() - 0.5) * 3.2
        const j = this.idx(x, z)
        if (j < 0 || this.grid[j] !== WALK) continue
        if (PATHS.some((p) => lineDist(x, z, p.pts) < p.w)) continue
        const y = groundY(x, z)
        const pick = r()
        if (zid === 'meadow') add(pick < 0.55 ? 'grass' : pick < 0.8 ? 'flowerW' : pick < 0.92 ? 'flowerY' : 'flowerP', { x, y, z, s: 0.7 + r() * 0.6, rot: r() * 6.3 })
        else if (zid === 'forest') add(pick < 0.5 ? 'grassD' : pick < 0.8 ? 'fern' : 'tinyShroom', { x, y, z, s: 0.7 + r() * 0.6, rot: r() * 6.3 })
        else if (zid === 'canyon') add(pick < 0.6 ? 'pebble' : 'dryGrass', { x, y, z, s: 0.5 + r() * 0.7, rot: r() * 6.3 })
        else if (zid === 'cave') add(pick < 0.6 ? 'shard' : 'pebbleD', { x, y, z, s: 0.5 + r() * 0.7, rot: r() * 6.3 })
        else add(pick < 0.5 ? 'rubble' : pick < 0.8 ? 'grass' : 'flowerW', { x, y, z, s: 0.6 + r() * 0.6, rot: r() * 6.3 })
      }
    }
    // rocks along the foot and ledges of cliffs: walls built of stone
    for (let iz = 0; iz < H; iz++) for (let ix = 0; ix < W; ix++) {
      const i = iz * W + ix
      if (this.grid[i] !== CLIFF) continue
      const d = this.dist[i]
      if (d > 4.5) continue
      if (r() > (d < 1.6 ? 0.3 : 0.08)) continue
      const x = X0 + ix + r(), z = Z0 + iz + r()
      const zid = this.zoneIds[this.zone[i]]
      // big blocks half sunk in the wall, so it reads as stacked stone
      add('rock_' + zid, { x, y: this.heightAt(x, z) - (d < 1.6 ? 0.7 : 0.4), z, s: (d < 1.6 ? 1.1 : 1.1) + r() * 1.2, rot: r() * 6.3, tilt: r() })
    }
    // trees, mushrooms, spires and crystals on the plateaus, in clumps
    for (let n = 0; n < 14000; n++) {
      const x = X0 + r() * W, z = Z0 + r() * H
      const i = this.idx(x, z)
      if (i < 0 || this.grid[i] !== CLIFF) continue
      const d = this.dist[i]
      if (d < 3.6 || d > 26) continue
      if (noise(x * 0.12 + 40, z * 0.12) < -0.1) continue
      if (r() > 0.55) continue
      const zid = this.zoneIds[this.zone[i]]
      const y = this.heightAt(x, z) - 0.1
      const s = 0.9 + r() * 0.9
      const pick = r()
      if (zid === 'meadow') add(pick < 0.55 ? 'tTree' : pick < 0.85 ? 'tPine' : 'tAutumn', { x, y, z, s, rot: r() * 6.3 })
      else if (zid === 'forest') add(pick < 0.45 ? 'tShroom' : 'tPineD', { x, y, z, s: s * 1.15, rot: r() * 6.3 })
      else if (zid === 'canyon') { if (pick < 0.5) add('tSpire', { x, y, z, s, rot: r() * 6.3 }) }
      else if (zid === 'cave') { if (pick < 0.5) add('tCrystal', { x, y, z, s: s * 1.2, rot: r() * 6.3 }) }
      else if (pick < 0.4) add('tPillar', { x, y, z, s, rot: r() * 6.3 })
      else if (pick < 0.7) add('tTree', { x, y, z, s: s * 0.8, rot: r() * 6.3 })
    }
    add('obelisk', { x: 0, y: groundY(0, -142) + 2.6, z: -142, s: 1, rot: 0 })

    const geos: Record<string, () => THREE.BufferGeometry> = {
      grass: () => blades(0x5cb84a, 0x8fd65a),
      grassD: () => blades(0x2f7a40, 0x4f9a50),
      dryGrass: () => blades(0xb88a4a, 0xd8b070),
      fern: () => fern(0x3f8f4a),
      flowerW: () => flower(0xffffff, 0xffd24a),
      flowerY: () => flower(0xffd24a, 0xff8a3a),
      flowerP: () => flower(0xff8fb8, 0xffffff),
      tinyShroom: () => merge([new THREE.CylinderGeometry(0.04, 0.05, 0.18, 5).translate(0, 0.09, 0), new THREE.SphereGeometry(0.12, 6, 3, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, 0.17, 0)], [0xf6ecd8, 0xff7a3a]),
      pebble: () => colored(new THREE.DodecahedronGeometry(0.22, 0).scale(1, 0.55, 1), 0xb57a4a),
      pebbleD: () => colored(new THREE.DodecahedronGeometry(0.22, 0).scale(1, 0.55, 1), 0x2c2a50),
      shard: () => colored(new THREE.OctahedronGeometry(0.2, 0).scale(0.55, 1.7, 0.55).translate(0, 0.2, 0), 0x8ff0ff),
      rubble: () => colored(new THREE.BoxGeometry(0.4, 0.2, 0.3).translate(0, 0.08, 0), 0xb7ad8c),
      rock_meadow: () => mossRock(0x8f96a2, 0x5aa84a),
      rock_forest: () => mossRock(0x6b6f80, 0x2f7a48),
      rock_canyon: () => mossRock(0xb8683a, 0xd9a066),
      rock_cave: () => mossRock(0x3d3a6a, 0x6a5ad8),
      rock_ruins: () => mossRock(0xb0a582, 0x6d8a4a),
      tTree: () => tree(0x6a4426, [0x4fae4a, 0x3f9a44, 0x5cbf55], 1.2),
      tAutumn: () => tree(0x6a4426, [0xf0a030, 0xe08a28, 0xf6b84a], 1.1),
      tPine: () => pine(0x5a3a22, 0x2f7a48),
      tPineD: () => pine(0x4a3020, 0x245c3c),
      tShroom: () => giantShroom(0xe85a3a, 0xfff0d8),
      tSpire: () => spire(0xc0733f, 0x9a5a30, 0xd9a066),
      tCrystal: () => crystals(0x7fe8ff, 0x2c2a55),
      tPillar: () => brokenPillar(0xd2c8a8, 0x9d9474, 0x6d8a4a, 2.2),
      obelisk: () => merge([
        new THREE.BoxGeometry(5, 1.2, 5).translate(0, 0.6, 0),
        new THREE.CylinderGeometry(1, 1.6, 12, 4).translate(0, 7.2, 0),
        new THREE.OctahedronGeometry(1.4, 0).translate(0, 14.5, 0),
      ], [0x9d9474, 0xd8cfa8, 0xc58bff]),
    }
    const small = new Set(['grass', 'grassD', 'dryGrass', 'fern', 'flowerW', 'flowerY', 'flowerP', 'tinyShroom', 'pebble', 'pebbleD', 'shard', 'rubble'])
    const out: THREE.Object3D[] = []
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler()
    for (const [k, items] of lists) {
      const geo = geos[k]()
      const glow = k === 'shard' || k === 'tCrystal' || k === 'obelisk' || k === 'rock_cave'
      const mat = new THREE.MeshLambertMaterial({ flatShading: true, vertexColors: true, emissive: glow ? 0x2a1a55 : 0 })
      if (!small.has(k)) { occlude(mat, 0.5, true); this.mats.push(mat) }
      const mesh = new THREE.InstancedMesh(geo, mat, items.length)
      items.forEach((it, n) => {
        q.setFromEuler(e.set(it.tilt ? (it.tilt - 0.5) * 0.6 : 0, it.rot, it.tilt ? (it.tilt - 0.5) * 0.5 : 0))
        m4.compose(new THREE.Vector3(it.x, it.y, it.z), q, new THREE.Vector3(it.s, it.s, it.s))
        mesh.setMatrixAt(n, m4)
      })
      mesh.castShadow = !small.has(k)
      mesh.receiveShadow = k.startsWith('rock_')
      mesh.computeBoundingSphere()
      out.push(mesh)
    }
    return out
  }

  // where each kind of target stands (fixed by the seed): clearings, off the paths
  spawnPoints(): { id: string; x: number; z: number }[] {
    const r = rng(1123)
    const out: { id: string; x: number; z: number }[] = []
    const fixed: [string, number, number][] = [
      ['kingSlime', 0, 52], ['sparkRock', -28, 83],
      ['wolfAlpha', -69, 41], ['mushroomKing', -81, -2],
      ['canyonTitan', 81, -2],
      ['spectre', 0, -72],
      ['guardian', 0, -124],
    ]
    for (const [id, x, z] of fixed) out.push({ id, x, z })
    const counts: Record<string, number> = {
      sapling: 16, mushroom: 10, slime: 8, bunny: 5, beetle: 5, boulder: 6,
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
        if (def.kind === 'mon' && def.atk && Math.hypot(x - START.x, z - START.z) < 12) continue
        if (def.id === 'mushroom' && Math.hypot(x - START.x, z - START.z) > 24) continue
        if (def.id === 'sapling' && placed < 6 && Math.hypot(x - START.x, z - START.z) > 14) continue
        out.push({ id, x, z })
        placed++
      }
    }
    return out
  }
}

// ───────── scenery shapes (vertex coloured, made once, drawn instanced)
function colored(g: THREE.BufferGeometry, color: number) { return merge([g], [color]) }
export function merge(parts: THREE.BufferGeometry[], colors: (number | null)[], shade = true) {
  const geos = parts.map((p, i) => {
    const g = p.index ? p.toNonIndexed() : p
    g.computeVertexNormals()
    const n = g.attributes.position.count
    const base = new THREE.Color(colors[i] ?? 0xffffff)
    const arr = new Float32Array(n * 3)
    const nor = g.attributes.normal
    const tc = new THREE.Color()
    for (let k = 0; k < n; k++) {
      tc.copy(base)
      if (shade) tc.multiplyScalar(0.86 + Math.max(-0.2, nor.getY(k)) * 0.18)
      arr[k * 3] = tc.r; arr[k * 3 + 1] = tc.g; arr[k * 3 + 2] = tc.b
    }
    g.setAttribute('color', new THREE.BufferAttribute(arr, 3))
    g.deleteAttribute('uv')
    return g
  })
  let total = 0
  for (const g of geos) total += g.attributes.position.count
  const pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), col = new Float32Array(total * 3)
  let o = 0
  for (const g of geos) {
    pos.set(g.attributes.position.array as Float32Array, o * 3)
    nor.set(g.attributes.normal.array as Float32Array, o * 3)
    col.set(g.attributes.color.array as Float32Array, o * 3)
    o += g.attributes.position.count
  }
  const out = new THREE.BufferGeometry()
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3))
  out.setAttribute('color', new THREE.BufferAttribute(col, 3))
  return out
}
function mossRock(rock: number, top: number) {
  const g = new THREE.DodecahedronGeometry(0.9, 0).toNonIndexed()
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) * (1 + hash2(i, 1) * 0.15), p.getY(i) * 0.8, p.getZ(i) * (1 + hash2(i, 2) * 0.15))
  g.computeVertexNormals()
  const n = g.attributes.normal
  const col = new Float32Array(p.count * 3)
  const a = new THREE.Color(rock), b = new THREE.Color(top), c = new THREE.Color()
  for (let i = 0; i < p.count; i += 3) {
    const ny = (n.getY(i) + n.getY(i + 1) + n.getY(i + 2)) / 3
    c.copy(ny > 0.55 ? b : a).multiplyScalar(ny > 0.55 ? 1 : 0.78 + ny * 0.25)
    for (let k = 0; k < 3; k++) { col[(i + k) * 3] = c.r; col[(i + k) * 3 + 1] = c.g; col[(i + k) * 3 + 2] = c.b }
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3))
  g.deleteAttribute('uv')
  return g
}
function blades(a: number, b: number) {
  const parts: THREE.BufferGeometry[] = [], cols: number[] = []
  for (let i = 0; i < 5; i++) {
    const g = new THREE.ConeGeometry(0.05, 0.38 + hash2(i, 9) * 0.25, 3).translate(0, 0.2, 0)
    g.rotateZ((hash2(i, 4) - 0.5) * 0.7); g.rotateX((hash2(i, 5) - 0.5) * 0.7)
    g.translate((hash2(i, 6) - 0.5) * 0.3, 0, (hash2(i, 7) - 0.5) * 0.3)
    parts.push(g); cols.push(i % 2 ? a : b)
  }
  return merge(parts, cols, false)
}
function fern(c: number) {
  const parts: THREE.BufferGeometry[] = [], cols: number[] = []
  for (let i = 0; i < 5; i++) {
    parts.push(new THREE.ConeGeometry(0.1, 0.6, 3).scale(1, 1, 0.3).rotateX(Math.PI / 2 - 0.5).translate(0, 0.12, 0.25).rotateY((i / 5) * Math.PI * 2)); cols.push(c)
  }
  return merge(parts, cols)
}
function flower(petal: number, mid: number) {
  const parts: THREE.BufferGeometry[] = [new THREE.CylinderGeometry(0.015, 0.015, 0.25, 3).translate(0, 0.12, 0)]
  const cols: number[] = [0x4f9a40]
  for (let i = 0; i < 5; i++) { parts.push(new THREE.SphereGeometry(0.05, 5, 3).scale(1, 0.4, 1).translate(0.06, 0.26, 0).rotateY((i / 5) * Math.PI * 2)); cols.push(petal) }
  parts.push(new THREE.SphereGeometry(0.04, 5, 3).translate(0, 0.27, 0)); cols.push(mid)
  return merge(parts, cols, false)
}
function tree(trunk: number, leaves: number[], h: number) {
  return merge([
    new THREE.CylinderGeometry(0.16 * h, 0.26 * h, 1.4 * h, 6).translate(0, 0.7 * h, 0),
    new THREE.CylinderGeometry(0.06, 0.09, 0.7, 4).rotateZ(0.9).translate(0.3, 1.1 * h, 0),
    new THREE.IcosahedronGeometry(1.15 * h, 0).translate(0, 2.0 * h, 0),
    new THREE.IcosahedronGeometry(0.8 * h, 0).translate(0.55 * h, 2.6 * h, 0.25),
    new THREE.IcosahedronGeometry(0.7 * h, 0).translate(-0.5 * h, 2.45 * h, -0.3),
    new THREE.IcosahedronGeometry(0.55 * h, 0).translate(0.1, 3.05 * h, -0.1),
  ], [trunk, trunk, leaves[0], leaves[1], leaves[2], leaves[0]])
}
function pine(trunk: number, leaf: number) {
  const l2 = new THREE.Color(leaf).offsetHSL(0, 0, 0.06).getHex()
  return merge([
    new THREE.CylinderGeometry(0.14, 0.2, 1, 5).translate(0, 0.5, 0),
    new THREE.ConeGeometry(1.15, 1.5, 7).translate(0, 1.45, 0),
    new THREE.ConeGeometry(0.9, 1.3, 7).translate(0, 2.2, 0),
    new THREE.ConeGeometry(0.6, 1.1, 7).translate(0, 2.9, 0),
  ], [trunk, leaf, l2, leaf])
}
function giantShroom(cap: number, stem: number) {
  const parts = [
    new THREE.CylinderGeometry(0.3, 0.45, 2.3, 7).translate(0, 1.15, 0),
    new THREE.CylinderGeometry(0.5, 0.5, 0.12, 9).translate(0, 1.6, 0),
    new THREE.SphereGeometry(1.45, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.62, 1).translate(0, 2.2, 0),
    new THREE.CylinderGeometry(1.42, 1.2, 0.18, 10).translate(0, 2.17, 0),
  ]
  const cols = [stem, stem, cap, new THREE.Color(cap).multiplyScalar(0.7).getHex()]
  for (let i = 0; i < 6; i++) { const a = i * 1.2; parts.push(new THREE.SphereGeometry(0.2, 5, 3).scale(1, 0.4, 1).translate(Math.cos(a) * 0.9, 2.75 - (i % 2) * 0.18, Math.sin(a) * 0.9)); cols.push(0xfff4dc) }
  return merge(parts, cols)
}
function spire(a: number, b: number, top: number) {
  return merge([
    new THREE.DodecahedronGeometry(1, 0).scale(1.1, 0.9, 1).translate(0, 0.5, 0),
    new THREE.DodecahedronGeometry(0.8, 0).scale(1, 1.4, 1).translate(0.1, 1.7, 0.05),
    new THREE.DodecahedronGeometry(0.55, 0).scale(1, 1.3, 1).translate(-0.05, 2.9, 0),
    new THREE.DodecahedronGeometry(0.4, 0).scale(1.3, 0.35, 1.3).translate(-0.05, 3.55, 0),
  ], [b, a, b, top])
}
function mesa(a: number, top: number) {
  return merge([
    new THREE.CylinderGeometry(1.2, 1.5, 1.2, 6).translate(0, 0.6, 0),
    new THREE.CylinderGeometry(1.05, 1.2, 1, 6).translate(0, 1.7, 0),
    new THREE.CylinderGeometry(1.15, 1.05, 0.25, 6).translate(0, 2.3, 0),
  ], [new THREE.Color(a).multiplyScalar(0.85).getHex(), a, top])
}
function crystals(c: number, base: number) {
  const c2 = new THREE.Color(c).offsetHSL(0.05, 0, 0.1).getHex()
  return merge([
    new THREE.DodecahedronGeometry(0.8, 0).scale(1.3, 0.45, 1.2),
    new THREE.OctahedronGeometry(0.55, 0).scale(0.6, 2.8, 0.6).translate(0, 1.4, 0),
    new THREE.OctahedronGeometry(0.4, 0).scale(0.6, 2.4, 0.6).rotateZ(0.5).translate(0.55, 0.9, 0.1),
    new THREE.OctahedronGeometry(0.35, 0).scale(0.6, 2.2, 0.6).rotateZ(-0.6).rotateX(0.3).translate(-0.5, 0.75, 0.2),
    new THREE.OctahedronGeometry(0.25, 0).scale(0.6, 2, 0.6).rotateX(-0.6).translate(0.1, 0.5, -0.5),
  ], [base, c, c2, c, c2], false)
}
function stalagmite(a: number, tip: number) {
  return merge([
    new THREE.ConeGeometry(0.75, 2.6, 6).translate(0, 1.3, 0),
    new THREE.ConeGeometry(0.4, 1.4, 5).translate(0.6, 0.7, 0.2),
    new THREE.OctahedronGeometry(0.22, 0).scale(0.7, 1.6, 0.7).translate(0, 2.7, 0),
  ], [a, a, tip])
}
function brokenPillar(a: number, b: number, moss: number, h: number) {
  return merge([
    new THREE.BoxGeometry(1.3, 0.35, 1.3).translate(0, 0.17, 0),
    new THREE.CylinderGeometry(0.42, 0.46, h, 8).translate(0, 0.35 + h / 2, 0),
    new THREE.CylinderGeometry(0.47, 0.42, 0.2, 8).rotateZ(0.2).translate(0.05, 0.4 + h, 0),
    new THREE.SphereGeometry(0.36, 6, 3, 0, Math.PI * 2, 0, Math.PI / 2).scale(1.4, 0.5, 1.4).translate(0.1, 0.32, 0.2),
    new THREE.CylinderGeometry(0.4, 0.4, 0.9, 8).rotateZ(Math.PI / 2).translate(1.1, 0.4, 0.5),
  ], [b, a, b, moss, a])
}
function statue(a: number, b: number) {
  // a worn cat statue: the ruins were built by cats
  return merge([
    new THREE.BoxGeometry(1.4, 0.6, 1.4).translate(0, 0.3, 0),
    new THREE.SphereGeometry(0.55, 7, 5).scale(1, 1.15, 0.9).translate(0, 1.2, 0),
    new THREE.SphereGeometry(0.45, 7, 5).translate(0, 2.0, 0.05),
    new THREE.ConeGeometry(0.16, 0.36, 4).translate(-0.26, 2.42, 0),
    new THREE.ConeGeometry(0.16, 0.36, 4).translate(0.26, 2.42, 0),
    new THREE.CylinderGeometry(0.1, 0.12, 0.8, 5).rotateX(-0.8).translate(0, 1.0, -0.6),
  ], [b, a, a, a, a, a])
}

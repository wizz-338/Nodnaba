// The one open map: where you can walk, the ground's shape and colours,
// the scenery, and where every target stands.
import * as THREE from 'three'
import { ZONES, ZoneId, TARGETS } from './config'

export const X0 = -124
export const Z0 = -160
export const W = 248
export const H = 284

// seeded random, so the map is the same on every visit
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

// smooth value noise in about -1..1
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
  meadow: [[0, 74, 26], [-15, 84, 17], [16, 82, 17], [0, 54, 15], [-10, 62, 12], [12, 62, 12]],
  forest: [[-66, 16, 24], [-80, -1, 16], [-54, 32, 15], [-70, 40, 13], [-82, 22, 12]],
  canyon: [[66, 16, 24], [80, -1, 16], [54, 32, 15], [72, 40, 13], [84, 22, 12]],
  cave: [[0, -50, 24], [-18, -40, 13], [18, -40, 13], [0, -72, 14]],
  ruins: [[0, -120, 22], [0, -102, 9], [-14, -128, 10], [14, -128, 10]],
}

// corridors: [x1, z1, x2, z2, half width]
const CORRIDORS: [number, number, number, number, number][] = [
  [-16, 60, -50, 32, 4],
  [16, 60, 50, 32, 4],
  [-62, -4, -22, -38, 4],
  [62, -4, 22, -38, 4],
  [0, -78, 0, -104, 4.5],
]

export const START = { x: 0, z: 84 }

export interface GateSpot { id: string; x: number; z: number; angle: number }
// angle: the corridor's direction (the wall stands across it)
export const GATES: GateSpot[] = [
  { id: 'rockWall', x: 33, z: 46, angle: Math.atan2(32 - 60, 50 - 16) },
  { id: 'bramble', x: -42, z: -21, angle: Math.atan2(-38 + 4, -22 + 62) },
  { id: 'crystalGate', x: 42, z: -21, angle: Math.atan2(-38 + 4, 22 - 62) },
  { id: 'sealGate', x: 0, z: -91, angle: -Math.PI / 2 },
]
export const GATE_BLOCK = 4.8

const segDist = (px: number, pz: number, x1: number, z1: number, x2: number, z2: number) => {
  const dx = x2 - x1, dz = z2 - z1
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (pz - z1) * dz) / (dx * dx + dz * dz)))
  return Math.hypot(px - (x1 + t * dx), pz - (z1 + t * dz))
}

// how far inside the walkable land a point is (> 0 inside)
export function inside(x: number, z: number): number {
  let best = -1e9
  const n = noise(x * 0.12, z * 0.12) * 2.2 + noise(x * 0.4, z * 0.4) * 0.6
  for (const k in BLOBS) for (const [cx, cz, r] of BLOBS[k as ZoneId]) best = Math.max(best, r + n - Math.hypot(x - cx, z - cz))
  for (const [x1, z1, x2, z2, hw] of CORRIDORS) best = Math.max(best, hw - segDist(x, z, x1, z1, x2, z2))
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

export class World {
  grid = new Uint8Array(W * H) // 0 walk, 1 land wall, 2 gate
  dist = new Float32Array(W * H) // distance outside the walkable land
  zone = new Uint8Array(W * H)
  zoneIds: ZoneId[] = ['meadow', 'forest', 'canyon', 'cave', 'ruins']
  height = (x: number, z: number) => 0
  group = new THREE.Group()

  constructor() {
    for (let iz = 0; iz < H; iz++) for (let ix = 0; ix < W; ix++) {
      const x = X0 + ix + 0.5, z = Z0 + iz + 0.5
      const i = iz * W + ix
      this.grid[i] = inside(x, z) > 0 ? 0 : 1
      this.zone[i] = this.zoneIds.indexOf(zoneAt(x, z))
    }
    this.computeDist()
  }

  computeDist() {
    const d = this.dist
    for (let i = 0; i < d.length; i++) d[i] = this.grid[i] === 1 ? 1e6 : 0
    const pass = (ix: number, iz: number, dx: number, dz: number, c: number) => {
      const jx = ix + dx, jz = iz + dz
      if (jx < 0 || jz < 0 || jx >= W || jz >= H) return
      const i = iz * W + ix, j = jz * W + jx
      if (d[j] + c < d[i]) d[i] = d[j] + c
    }
    for (let iz = 0; iz < H; iz++) for (let ix = 0; ix < W; ix++) {
      pass(ix, iz, -1, 0, 1); pass(ix, iz, 0, -1, 1); pass(ix, iz, -1, -1, 1.414); pass(ix, iz, 1, -1, 1.414)
    }
    for (let iz = H - 1; iz >= 0; iz--) for (let ix = W - 1; ix >= 0; ix--) {
      pass(ix, iz, 1, 0, 1); pass(ix, iz, 0, 1, 1); pass(ix, iz, 1, 1, 1.414); pass(ix, iz, -1, 1, 1.414)
    }
  }

  idx(x: number, z: number) {
    const ix = Math.floor(x - X0), iz = Math.floor(z - Z0)
    if (ix < 0 || iz < 0 || ix >= W || iz >= H) return -1
    return iz * W + ix
  }
  blocked(x: number, z: number) {
    const i = this.idx(x, z)
    return i < 0 || this.grid[i] !== 0
  }
  // a circle of radius r free of walls?
  free(x: number, z: number, r: number) {
    return !this.blocked(x - r, z) && !this.blocked(x + r, z) && !this.blocked(x, z - r) && !this.blocked(x, z + r) &&
      !this.blocked(x - r * 0.7, z - r * 0.7) && !this.blocked(x + r * 0.7, z - r * 0.7) && !this.blocked(x - r * 0.7, z + r * 0.7) && !this.blocked(x + r * 0.7, z + r * 0.7)
  }
  zoneOf(x: number, z: number): ZoneId {
    const i = this.idx(x, z)
    return this.zoneIds[i < 0 ? 0 : this.zone[i]]
  }
  setGate(g: GateSpot, closed: boolean) {
    for (let dz = -GATE_BLOCK - 1; dz <= GATE_BLOCK + 1; dz++) for (let dx = -GATE_BLOCK - 1; dx <= GATE_BLOCK + 1; dx++) {
      const x = g.x + dx, z = g.z + dz
      const i = this.idx(x, z)
      if (i < 0) continue
      if (Math.hypot(dx, dz) <= GATE_BLOCK) {
        if (closed && this.grid[i] === 0) this.grid[i] = 2
        if (!closed && this.grid[i] === 2) this.grid[i] = 0
      }
    }
  }
  terrainHeight(x: number, z: number) {
    const i = this.idx(x, z)
    if (i < 0) return 5
    const d = this.dist[i]
    if (d <= 0) return 0
    const zid = this.zoneIds[this.zone[i]]
    const top = zid === 'cave' ? 5 : zid === 'canyon' ? 4.6 : 3.6
    return Math.min(top, d * 1.25) + Math.max(0, noise(x * 0.3, z * 0.3)) * 0.8 * Math.min(1, d / 2)
  }

  // ── the ground mesh: one low-poly sheet, flat shaded, coloured by land
  buildTerrain(): THREE.Mesh {
    const step = 1
    const nx = W / step + 1, nz = H / step + 1
    const pos = new Float32Array(nx * nz * 3)
    const col = new Float32Array(nx * nz * 3)
    const c = new THREE.Color(), c2 = new THREE.Color(), cl = new THREE.Color()
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const x = X0 + i * step + (i > 0 && i < nx - 1 ? (hash2(i, j) - 0.5) * 0.35 : 0)
      const z = Z0 + j * step + (j > 0 && j < nz - 1 ? (hash2(j, i) - 0.5) * 0.35 : 0)
      const k = j * nx + i
      // sample the four cells round the vertex: highest wins (crisp cliff edges)
      let h = 0
      for (const [ox, oz] of [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]]) h = Math.max(h, this.terrainHeight(x + ox, z + oz))
      const zone = ZONES[zoneAt(x, z)]
      pos[k * 3] = x
      pos[k * 3 + 1] = h > 0 ? h : (hash2(x * 3.1, z * 1.7) - 0.5) * 0.12
      pos[k * 3 + 2] = z
      c.setHex(zone.ground)
      c2.setHex(zone.ground2)
      c.lerp(c2, Math.max(0, noise(x * 0.15 + 3, z * 0.15)) * 0.9 + hash2(x, z) * 0.15)
      // worn paths: darker winding bands
      const band = Math.abs(noise(x * 0.045 + 11, z * 0.045 - 7))
      if (band < 0.09) c.lerp(c2.setHex(zone.ground2).multiplyScalar(0.78), (1 - band / 0.09) * 0.75)
      if (h > 0.05) {
        cl.setHex(zone.cliff)
        const t = Math.min(1, h / 1.2)
        c.lerp(cl, t)
        // grass back on top of the plateau
        if (h > 2.6) c.lerp(c2.setHex(zone.ground2).multiplyScalar(0.8), 0.55)
      }
      col[k * 3] = c.r; col[k * 3 + 1] = c.g; col[k * 3 + 2] = c.b
    }
    const index: number[] = []
    for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) {
      const a = j * nx + i, b = a + 1, cc = a + nx, d = cc + 1
      if ((i + j) % 2) index.push(a, cc, b, b, cc, d)
      else index.push(a, cc, d, a, d, b)
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('color', new THREE.BufferAttribute(col, 3))
    g.setIndex(index)
    g.computeVertexNormals()
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true })
    const mesh = new THREE.Mesh(g, mat)
    mesh.receiveShadow = true
    return mesh
  }

  // ── scenery: instanced, never collides, never hides a walkable spot
  buildDecor(): THREE.Object3D[] {
    const r = rng(338)
    type Item = { x: number; y: number; z: number; s: number; rot: number; color: number }
    const lists = new Map<string, Item[]>()
    const add = (k: string, it: Item) => { if (!lists.has(k)) lists.set(k, []); lists.get(k)!.push(it) }
    const hidesWalk = (x: number, z: number, reach: number) => {
      for (let k = 1; k <= reach; k++) for (const ox of [-1.5, 0, 1.5]) {
        const i = this.idx(x + ox, z - k)
        if (i >= 0 && this.grid[i] === 0) return true
      }
      return false
    }
    for (let n = 0; n < 9000; n++) {
      const x = X0 + r() * W, z = Z0 + r() * H
      const i = this.idx(x, z)
      if (i < 0) continue
      const d = this.dist[i]
      const zid = this.zoneIds[this.zone[i]]
      const y = this.terrainHeight(x, z)
      if (d === 0) {
        // small things on the walkable ground
        if (r() > 0.55) continue
        if (zid === 'meadow') add(r() < 0.6 ? 'tuft' : 'flower', { x, y: 0, z, s: 0.6 + r() * 0.6, rot: r() * 6.3, color: r() < 0.5 ? 0xffffff : [0xffe14a, 0xff7fa8, 0xb48cff][Math.floor(r() * 3)] })
        else if (zid === 'forest') add(r() < 0.7 ? 'tuft' : 'sprout', { x, y: 0, z, s: 0.6 + r() * 0.5, rot: r() * 6.3, color: r() < 0.5 ? 0x2f7a4a : 0xff6f8f })
        else if (zid === 'canyon') add('pebble', { x, y: 0, z, s: 0.3 + r() * 0.5, rot: r() * 6.3, color: 0xb57a4a })
        else if (zid === 'cave') add(r() < 0.5 ? 'shard' : 'pebble', { x, y: 0, z, s: 0.3 + r() * 0.4, rot: r() * 6.3, color: r() < 0.5 ? 0x8ff0ff : 0x3a3a70 })
        else add(r() < 0.5 ? 'pebble' : 'tile', { x, y: 0, z, s: 0.5 + r() * 0.7, rot: r() * 6.3, color: 0x8d8670 })
        continue
      }
      if (d < 2.5 || d > 30) continue
      if (hidesWalk(x, z, 6)) continue
      if (r() > 0.6) continue
      const s = 0.8 + r() * 0.9
      if (zid === 'meadow') add(r() < 0.75 ? 'tree' : 'bush', { x, y, z, s, rot: r() * 6.3, color: [0x4cae4f, 0x63c25a, 0x3d9a48][Math.floor(r() * 3)] })
      else if (zid === 'forest') add(r() < 0.5 ? 'giantShroom' : 'pine', { x, y, z, s: s * 1.1, rot: r() * 6.3, color: [0xe04f6a, 0xb56cff, 0xff9f40][Math.floor(r() * 3)] })
      else if (zid === 'canyon') add(r() < 0.7 ? 'spire' : 'cactus', { x, y, z, s, rot: r() * 6.3, color: [0xc0733f, 0xa65f34, 0xd88b52][Math.floor(r() * 3)] })
      else if (zid === 'cave') add(r() < 0.6 ? 'crystal' : 'stalag', { x, y, z, s: s * 1.2, rot: r() * 6.3, color: [0x6fe7ff, 0xc58bff, 0x7fa0ff][Math.floor(r() * 3)] })
      else add(r() < 0.6 ? 'pillar' : 'block', { x, y, z, s, rot: r() * 6.3, color: [0xcfc5a0, 0xb0a582][Math.floor(r() * 2)] })
    }
    // landmark: the ruins' tower, seen on the minimap and from the cave
    add('obelisk', { x: 0, y: 0, z: -138, s: 1, rot: 0, color: 0xd8cfa8 })

    const geos: Record<string, () => THREE.BufferGeometry> = {
      tuft: () => new THREE.ConeGeometry(0.12, 0.35, 3).translate(0, 0.17, 0),
      flower: () => new THREE.IcosahedronGeometry(0.1, 0).translate(0, 0.12, 0),
      sprout: () => new THREE.SphereGeometry(0.12, 5, 3, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, 0.1, 0),
      pebble: () => new THREE.DodecahedronGeometry(0.25, 0).scale(1, 0.5, 1),
      shard: () => new THREE.OctahedronGeometry(0.22, 0).scale(0.6, 1.6, 0.6).translate(0, 0.2, 0),
      tile: () => new THREE.BoxGeometry(0.8, 0.06, 0.8),
      tree: () => merge([
        new THREE.CylinderGeometry(0.15, 0.2, 1, 5).translate(0, 0.5, 0),
        new THREE.IcosahedronGeometry(0.95, 0).translate(0, 1.6, 0),
        new THREE.IcosahedronGeometry(0.6, 0).translate(0.3, 2.3, 0.1),
      ], [0x7a4f2c, null, null]),
      bush: () => new THREE.IcosahedronGeometry(0.7, 0).scale(1, 0.7, 1).translate(0, 0.4, 0),
      giantShroom: () => merge([
        new THREE.CylinderGeometry(0.25, 0.35, 1.8, 6).translate(0, 0.9, 0),
        new THREE.SphereGeometry(1.2, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.7, 1).translate(0, 1.7, 0),
      ], [0xf2e6d0, null]),
      pine: () => merge([
        new THREE.CylinderGeometry(0.12, 0.16, 0.8, 5).translate(0, 0.4, 0),
        new THREE.ConeGeometry(0.9, 1.6, 6).translate(0, 1.4, 0),
        new THREE.ConeGeometry(0.65, 1.2, 6).translate(0, 2.2, 0),
      ], [0x5a3d2a, 0x2c6a45, 0x2f7a4c]),
      spire: () => new THREE.DodecahedronGeometry(0.8, 0).scale(0.8, 2.4, 0.8).translate(0, 1.2, 0),
      cactus: () => merge([
        new THREE.CylinderGeometry(0.22, 0.25, 1.6, 6).translate(0, 0.8, 0),
        new THREE.CylinderGeometry(0.12, 0.12, 0.6, 5).rotateZ(Math.PI / 2).translate(0.35, 0.9, 0),
        new THREE.CylinderGeometry(0.12, 0.12, 0.5, 5).translate(0.62, 1.15, 0),
      ], [0x4f9a4a, 0x4f9a4a, 0x4f9a4a]),
      crystal: () => merge([
        new THREE.OctahedronGeometry(0.5, 0).scale(0.6, 2.2, 0.6).translate(0, 1, 0),
        new THREE.OctahedronGeometry(0.35, 0).scale(0.6, 2, 0.6).rotateZ(0.5).translate(0.4, 0.6, 0),
        new THREE.OctahedronGeometry(0.3, 0).scale(0.6, 2, 0.6).rotateZ(-0.6).translate(-0.35, 0.5, 0.1),
      ], [null, null, null]),
      stalag: () => new THREE.ConeGeometry(0.5, 2.2, 5).translate(0, 1.1, 0),
      pillar: () => merge([
        new THREE.CylinderGeometry(0.45, 0.5, 2.4, 8).translate(0, 1.2, 0),
        new THREE.BoxGeometry(1.2, 0.3, 1.2).translate(0, 2.5, 0),
      ], [null, null]),
      block: () => new THREE.BoxGeometry(1.1, 0.7, 0.9).translate(0, 0.35, 0),
      obelisk: () => merge([
        new THREE.BoxGeometry(5, 1.2, 5).translate(0, 0.6, 0),
        new THREE.CylinderGeometry(1, 1.6, 12, 4).translate(0, 7.2, 0),
        new THREE.OctahedronGeometry(1.4, 0).translate(0, 14.5, 0),
      ], [null, null, 0xc58bff]),
    }
    const out: THREE.Object3D[] = []
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sv = new THREE.Vector3(), pv = new THREE.Vector3()
    const up = new THREE.Vector3(0, 1, 0)
    const col = new THREE.Color()
    for (const [k, items] of lists) {
      const geo = geos[k]()
      const glow = k === 'crystal' || k === 'shard' || k === 'obelisk'
      const mat = new THREE.MeshLambertMaterial({ flatShading: true, vertexColors: geo.hasAttribute('color'), emissive: glow ? 0x332255 : 0x000000 })
      const mesh = new THREE.InstancedMesh(geo, mat, items.length)
      items.forEach((it, n) => {
        q.setFromAxisAngle(up, it.rot)
        m4.compose(pv.set(it.x, it.y, it.z), q, sv.set(it.s, it.s, it.s))
        mesh.setMatrixAt(n, m4)
        mesh.setColorAt(n, col.setHex(it.color))
      })
      mesh.castShadow = !['tuft', 'flower', 'sprout', 'pebble', 'tile', 'shard'].includes(k)
      mesh.receiveShadow = false
      mesh.computeBoundingSphere()
      out.push(mesh)
    }
    return out
  }

  // solid scenery inside the lands: trees, rocks, crystals, pillars to walk round
  buildProps(avoid: { x: number; z: number; r: number }[]): THREE.Object3D[] {
    const r = rng(77)
    const kinds: Record<ZoneId, { geo: () => THREE.BufferGeometry; colors: number[]; rad: number; n: number }> = {
      meadow: { geo: () => merge([new THREE.CylinderGeometry(0.22, 0.3, 1.2, 6).translate(0, 0.6, 0), new THREE.IcosahedronGeometry(1.2, 0).translate(0, 2, 0), new THREE.IcosahedronGeometry(0.8, 0).translate(0.4, 2.8, 0.2)], [0x7a4f2c, null, null]), colors: [0x4cae4f, 0x63c25a, 0xe0a030, 0x3d9a48], rad: 0.9, n: 70 },
      forest: { geo: () => merge([new THREE.CylinderGeometry(0.3, 0.45, 2.2, 7).translate(0, 1.1, 0), new THREE.SphereGeometry(1.5, 9, 5, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.7, 1).translate(0, 2.1, 0)], [0xf2e6d0, null]), colors: [0xe04f6a, 0xb56cff, 0xff9f40, 0x6fd0ff], rad: 1.0, n: 60 },
      canyon: { geo: () => merge([new THREE.DodecahedronGeometry(1, 0).scale(1, 1.8, 1).translate(0, 1.2, 0), new THREE.DodecahedronGeometry(0.6, 0).translate(0.8, 0.4, 0.3)], [null, null]), colors: [0xc0733f, 0xa65f34, 0xb06a3a], rad: 1.1, n: 55 },
      cave: { geo: () => merge([new THREE.OctahedronGeometry(0.7, 0).scale(0.7, 2.6, 0.7).translate(0, 1.4, 0), new THREE.OctahedronGeometry(0.45, 0).scale(0.7, 2.2, 0.7).rotateZ(0.5).translate(0.55, 0.8, 0), new THREE.DodecahedronGeometry(0.6, 0).scale(1.3, 0.5, 1.2)], [null, null, 0x2c2a55]), colors: [0x6fe7ff, 0xc58bff, 0x7fa0ff], rad: 0.9, n: 50 },
      ruins: { geo: () => merge([new THREE.CylinderGeometry(0.55, 0.6, 3, 8).translate(0, 1.5, 0), new THREE.BoxGeometry(1.4, 0.35, 1.4).translate(0, 3.1, 0), new THREE.BoxGeometry(1.5, 0.3, 1.5).translate(0, 0.15, 0)], [null, null, null]), colors: [0xcfc5a0, 0xb0a582, 0xd8cfa8], rad: 0.85, n: 45 },
    }
    const out: THREE.Object3D[] = []
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), col = new THREE.Color()
    for (const zid of this.zoneIds) {
      const k = kinds[zid]
      const items: { x: number; z: number; s: number; rot: number; c: number }[] = []
      let tries = 0
      while (items.length < k.n && tries++ < 6000) {
        const x = X0 + r() * W, z = Z0 + r() * H
        if (zoneAt(x, z) !== zid || inside(x, z) < 3.5) continue
        if (Math.hypot(x - START.x, z - START.z) < 7) continue
        if (GATES.some((g) => Math.hypot(g.x - x, g.z - z) < 10)) continue
        if (CORRIDORS.some(([x1, z1, x2, z2]) => segDist(x, z, x1, z1, x2, z2) < 7)) continue
        if (avoid.some((a) => Math.hypot(a.x - x, a.z - z) < a.r + 2.2)) continue
        if (items.some((o) => Math.hypot(o.x - x, o.z - z) < 4.5)) continue
        items.push({ x, z, s: 0.8 + r() * 0.5, rot: r() * 6.3, c: k.colors[Math.floor(r() * k.colors.length)] })
      }
      const geo = k.geo()
      const glow = zid === 'cave'
      const mesh = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ flatShading: true, vertexColors: true, emissive: glow ? 0x221144 : 0 }), items.length)
      items.forEach((it, n) => {
        q.setFromAxisAngle(up, it.rot)
        m4.compose(new THREE.Vector3(it.x, 0, it.z), q, new THREE.Vector3(it.s, it.s, it.s))
        mesh.setMatrixAt(n, m4)
        mesh.setColorAt(n, col.setHex(it.c))
        // block the ground under it
        const rad = k.rad * it.s
        for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) {
          const cx = Math.floor(it.x) + dx + 0.5, cz = Math.floor(it.z) + dz + 0.5
          if (Math.hypot(cx - it.x, cz - it.z) <= rad) { const i = this.idx(cx, cz); if (i >= 0 && this.grid[i] === 0) this.grid[i] = 3 }
        }
      })
      mesh.castShadow = true
      mesh.computeBoundingSphere()
      out.push(mesh)
    }
    return out
  }

  // where each kind of target stands (fixed by the seed)
  spawnPoints(): { id: string; x: number; z: number }[] {
    const r = rng(1123)
    const out: { id: string; x: number; z: number }[] = []
    const fixed: [string, number, number][] = [
      ['kingSlime', 0, 52], ['sparkRock', -18, 88],
      ['wolfAlpha', -68, 40], ['mushroomKing', -82, -2],
      ['canyonTitan', 82, -2],
      ['spectre', 0, -74],
      ['guardian', 0, -124],
    ]
    for (const [id, x, z] of fixed) out.push({ id, x, z })
    const counts: Record<string, number> = {
      sapling: 18, mushroom: 10, slime: 8, bunny: 5, beetle: 5, boulder: 6,
      toadstool: 9, shroomling: 9, wolf: 7, moth: 6,
      crab: 7, goblin: 8, boar: 5, outcrop: 6,
      bat: 7, crystalSlime: 6, golem: 4, cluster: 6,
      skeleton: 6, wisp: 6, gargoyle: 4, urn: 6,
    }
    for (const id in counts) {
      const def = TARGETS[id]
      let placed = 0, tries = 0
      while (placed < counts[id] && tries++ < 5000) {
        const x = X0 + r() * W, z = Z0 + r() * H
        if (zoneAt(x, z) !== def.zone) continue
        if (inside(x, z) < def.size + 1.6) continue
        if (GATES.some((g) => Math.hypot(g.x - x, g.z - z) < 9)) continue
        if (out.some((o) => Math.hypot(o.x - x, o.z - z) < Math.max(2.6, TARGETS[o.id].size + def.size + 1.2))) continue
        // monsters that bite keep away from the start
        if (def.kind === 'mon' && def.atk && Math.hypot(x - START.x, z - START.z) < 12) continue
        if (def.id === 'mushroom' && Math.hypot(x - START.x, z - START.z) > 24) continue
        out.push({ id, x, z })
        placed++
      }
    }
    return out
  }
}

// merge geometries; colours: hex per part, null = white (tinted by the instance)
function merge(parts: THREE.BufferGeometry[], colors: (number | null)[]) {
  const geos = parts.map((p, i) => {
    const g = p.index ? p.toNonIndexed() : p
    const n = g.attributes.position.count
    const c = new THREE.Color(colors[i] ?? 0xffffff)
    const arr = new Float32Array(n * 3)
    for (let k = 0; k < n; k++) { arr[k * 3] = c.r; arr[k * 3 + 1] = c.g; arr[k * 3 + 2] = c.b }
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
    if (!g.attributes.normal) g.computeVertexNormals()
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
export { merge }

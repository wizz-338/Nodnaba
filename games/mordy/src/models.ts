// Every model is made here from low-poly shapes (no files to download).
// Mordy follows the original design sheet: a chubby white cat, a big round
// head, the curl on the forehead, half-closed eyes, the tongue out with a
// fang, pink cheeks and paws, the blue scarf and the X on the belly.
import * as THREE from 'three'
import { WeaponId } from './config'

const geoCache = new Map<string, THREE.BufferGeometry>()
export const G = (key: string, make: () => THREE.BufferGeometry) => {
  let g = geoCache.get(key)
  if (!g) { g = make(); geoCache.set(key, g) }
  return g
}

let toonRamp: THREE.DataTexture | null = null
function ramp() {
  if (toonRamp) return toonRamp
  const d = new Uint8Array([90, 90, 90, 255, 185, 185, 185, 255, 255, 255, 255, 255])
  toonRamp = new THREE.DataTexture(d, 3, 1, THREE.RGBAFormat)
  toonRamp.minFilter = toonRamp.magFilter = THREE.NearestFilter
  toonRamp.needsUpdate = true
  return toonRamp
}
export const toon = (color: number, extra: Partial<THREE.MeshToonMaterialParameters> = {}) =>
  new THREE.MeshToonMaterial({ color, gradientMap: ramp(), ...extra })
export const lam = (color: number, extra: Partial<THREE.MeshLambertMaterialParameters> = {}) =>
  new THREE.MeshLambertMaterial({ color, flatShading: true, ...extra })

function part(geo: THREE.BufferGeometry, mat: THREE.Material, x = 0, y = 0, z = 0, parent?: THREE.Object3D) {
  const m = new THREE.Mesh(geo, mat)
  m.position.set(x, y, z)
  m.castShadow = true
  parent?.add(m)
  return m
}
const sphere = (r: number, w = 10, h = 8) => G(`s${r}-${w}-${h}`, () => new THREE.SphereGeometry(r, w, h))
const ico = (r: number, d = 0) => G(`i${r}-${d}`, () => new THREE.IcosahedronGeometry(r, d))
const box = (x: number, y: number, z: number) => G(`b${x}-${y}-${z}`, () => new THREE.BoxGeometry(x, y, z))
const cone = (r: number, h: number, s = 6) => G(`c${r}-${h}-${s}`, () => new THREE.ConeGeometry(r, h, s))
const cyl = (a: number, b: number, h: number, s = 7) => G(`y${a}-${b}-${h}-${s}`, () => new THREE.CylinderGeometry(a, b, h, s))
const capsule = (r: number, l: number) => G(`p${r}-${l}`, () => new THREE.CapsuleGeometry(r, l, 3, 8))
const oct = (r: number) => G(`o${r}`, () => new THREE.OctahedronGeometry(r, 0))
const dode = (r: number) => G(`d${r}`, () => new THREE.DodecahedronGeometry(r, 0))

// ───────────────────────────── Mordy
export interface MordyRig {
  root: THREE.Group // moves on the map
  body: THREE.Group // bounces, squashes
  head: THREE.Group
  armL: THREE.Group
  armR: THREE.Group
  legL: THREE.Group
  legR: THREE.Group
  tail: THREE.Group
  flap: THREE.Group
  tongue: THREE.Mesh
  mats: THREE.Material[]
}

export function buildMordy(): MordyRig {
  const white = toon(0xfbf7f4)
  const shade = toon(0xe9e1e6)
  const pink = toon(0xff9fb4)
  const cheek = toon(0xff8fa6, { transparent: true, opacity: 0.85 })
  const dark = toon(0x3b1d26)
  const red = toon(0xe0465e)
  const blue = toon(0x2f6fe0)
  const blueD = toon(0x2356b8)
  const outline = new THREE.MeshBasicMaterial({ color: 0x2a1a2a, side: THREE.BackSide })
  const mats = [white, shade, pink, dark, red, blue, blueD]

  const root = new THREE.Group()
  const body = new THREE.Group()
  root.add(body)

  // body: chubby pear
  const torso = part(sphere(0.44, 14, 10), white, 0, 0.46, 0, body)
  torso.scale.set(1.05, 0.98, 0.92)
  const tOut = part(sphere(0.44, 14, 10), outline, 0, 0.46, 0, body)
  tOut.scale.set(1.1, 1.03, 0.97); tOut.castShadow = false
  // belly X
  const x1 = part(box(0.16, 0.03, 0.02), shade, 0, 0.4, 0.405, body); x1.rotation.z = 0.785
  const x2 = part(box(0.16, 0.03, 0.02), shade, 0, 0.4, 0.405, body); x2.rotation.z = -0.785
  x1.material = x2.material = toon(0xc9bcc4)

  // legs (pivot at the hip)
  const leg = (sx: number) => {
    const g = new THREE.Group(); g.position.set(sx, 0.2, 0.02); body.add(g)
    part(capsule(0.13, 0.1), white, 0, -0.08, 0, g)
    const pad = part(sphere(0.07, 8, 6), pink, 0, -0.17, 0.09, g); pad.scale.set(1, 0.5, 0.6)
    return g
  }
  const legL = leg(-0.19), legR = leg(0.19)

  // arms (pivot at the shoulder)
  const arm = (sx: number) => {
    const g = new THREE.Group(); g.position.set(sx, 0.62, 0.04); body.add(g)
    const a = part(capsule(0.1, 0.16), white, sx * 0.25, -0.12, 0.02, g); a.rotation.z = sx > 0 ? 0.5 : -0.5
    const pad = part(sphere(0.06, 8, 6), pink, sx * 0.55, -0.22, 0.08, g); pad.scale.set(1, 0.8, 0.5)
    return g
  }
  const armL = arm(-0.36), armR = arm(0.36)

  // tail: big fluffy curve up the back
  const tail = new THREE.Group(); tail.position.set(0, 0.3, -0.38); body.add(tail)
  const t1 = part(capsule(0.14, 0.28), white, 0, 0.12, -0.12, tail); t1.rotation.x = -0.9
  const t2 = part(capsule(0.15, 0.22), white, 0, 0.38, -0.3, tail); t2.rotation.x = -0.2
  part(sphere(0.15, 10, 8), shade, 0, 0.58, -0.3, tail)

  // scarf
  const scarf = part(G('scarf', () => new THREE.TorusGeometry(0.34, 0.085, 6, 16)), blue, 0, 0.78, 0.02, body)
  scarf.rotation.x = Math.PI / 2 - 0.15
  const knot = part(sphere(0.1, 8, 6), blueD, 0.16, 0.72, 0.32, body)
  knot.scale.set(1, 0.8, 0.7)
  const flap = new THREE.Group(); flap.position.set(0.18, 0.7, 0.34); body.add(flap)
  const f1 = part(G('flap', () => new THREE.ConeGeometry(0.11, 0.32, 4).translate(0, -0.16, 0).rotateX(Math.PI)), blue, 0, 0, 0, flap)
  f1.rotation.z = 0.35; f1.scale.set(1, 1, 0.35)
  const f2 = part(G('flap', () => new THREE.ConeGeometry(0.11, 0.32, 4).translate(0, -0.16, 0).rotateX(Math.PI)), blueD, 0.08, 0.02, -0.02, flap)
  f2.rotation.z = -0.2; f2.scale.set(0.8, 0.85, 0.35)

  // head
  const head = new THREE.Group(); head.position.set(0, 1.12, 0.02); body.add(head)
  const skull = part(sphere(0.52, 16, 12), white, 0, 0, 0, head)
  skull.scale.set(1.12, 0.94, 0.98)
  const hOut = part(sphere(0.52, 16, 12), outline, 0, 0, 0, head)
  hOut.scale.set(1.17, 0.99, 1.03); hOut.castShadow = false
  // cheeks fluff
  for (const sx of [-1, 1]) {
    const f = part(cone(0.12, 0.22, 4), white, sx * 0.56, -0.1, 0.05, head)
    f.rotation.z = sx * -1.9
  }
  // ears
  for (const sx of [-1, 1]) {
    const e = part(cone(0.2, 0.38, 4), white, sx * 0.36, 0.42, -0.02, head)
    e.rotation.z = sx * -0.38; e.rotation.y = Math.PI / 4
    const ei = part(cone(0.11, 0.24, 4), pink, sx * 0.355, 0.4, 0.06, head)
    ei.rotation.z = sx * -0.38; ei.rotation.y = Math.PI / 4
  }
  // the curl on the forehead
  // a soft swirl seen from the front, leaning forward like the sheet's
  const curl = part(G('curl', () => new THREE.TorusGeometry(0.12, 0.065, 6, 14, Math.PI * 1.7)), white, 0, 0.6, 0.06, head)
  curl.rotation.set(-0.35, 0, -0.5)
  part(sphere(0.075, 8, 6), shade, -0.01, 0.6, 0.1, head)
  const tuft = part(sphere(0.16, 10, 8), white, 0, 0.47, 0.02, head)
  tuft.scale.set(1.3, 0.7, 1.1)
  // half-closed eyes: lower half-spheres (the lid is the head's white)
  for (const sx of [-1, 1]) {
    const eye = part(G('eye', () => new THREE.SphereGeometry(0.1, 10, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2)), dark, sx * 0.2, 0.06, 0.46, head)
    eye.scale.set(1.35, 0.55, 0.45); eye.rotation.x = -0.25; eye.rotation.z = sx * 0.12
    const lid = part(box(0.27, 0.025, 0.03), dark, sx * 0.2, 0.07, 0.49, head)
    lid.rotation.z = sx * 0.12
    const shine = part(sphere(0.02, 6, 4), toon(0xffffff), sx * 0.2 + 0.04, 0.035, 0.5, head)
    shine.castShadow = false
  }
  // cheeks
  for (const sx of [-1, 1]) {
    const c = part(sphere(0.1, 8, 6), cheek, sx * 0.34, -0.1, 0.38, head)
    c.scale.set(1, 0.6, 0.35); c.castShadow = false
  }
  // grin, fang, tongue
  const mouth = part(sphere(0.08, 8, 6), dark, 0.02, -0.17, 0.47, head)
  mouth.scale.set(1.4, 0.7, 0.4)
  const fang = part(cone(0.025, 0.07, 4), toon(0xffffff), -0.06, -0.15, 0.5, head)
  fang.rotation.x = Math.PI
  const tongue = part(sphere(0.085, 10, 8), red, 0.05, -0.25, 0.48, head)
  tongue.scale.set(0.85, 1.05, 0.45)
  part(box(0.012, 0.08, 0.01), toon(0xb8324a), 0.05, -0.26, 0.52, head)

  return { root, body, head, armL, armR, legL, legR, tail, flap, tongue, mats }
}

// ───────────────────────────── monsters & objects
export interface Model {
  group: THREE.Group
  mats: THREE.MeshLambertMaterial[]
  height: number
  anim: (t: number, move: number, attack: number) => void
}

function kit() {
  const mats: THREE.MeshLambertMaterial[] = []
  const M = (c: number, extra: Partial<THREE.MeshLambertMaterialParameters> = {}) => { const m = lam(c, extra); mats.push(m); return m }
  const group = new THREE.Group()
  const inner = new THREE.Group()
  group.add(inner)
  return { mats, M, group, inner }
}
const eyes = (M: (c: number) => THREE.MeshLambertMaterial, parent: THREE.Object3D, y: number, z: number, gap: number, r = 0.07, color = 0x1a1020) => {
  const m = M(color)
  for (const s of [-1, 1]) part(sphere(r, 6, 5), m, s * gap, y, z, parent).castShadow = false
}

type Builder = () => Model

const B: Record<string, Builder> = {
  sapling() {
    const { mats, M, group, inner } = kit()
    part(cyl(0.1, 0.14, 0.7, 5), M(0x8a5a33), 0, 0.35, 0, inner)
    const leaf = M(0x5cc25a)
    part(ico(0.5), leaf, 0, 0.95, 0, inner)
    part(ico(0.32), leaf, 0.25, 1.3, 0.1, inner)
    part(ico(0.12), M(0xff6f8f), -0.25, 1.15, 0.3, inner)
    return { group, mats, height: 1.6, anim: (t) => { inner.rotation.z = Math.sin(t * 1.3) * 0.04 } }
  },
  mushroom() {
    const { mats, M, group, inner } = kit()
    part(cyl(0.12, 0.16, 0.4, 6), M(0xfff2dc), 0, 0.2, 0, inner)
    const cap = part(G('cap', () => new THREE.SphereGeometry(0.36, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2)), M(0xff9a3c), 0, 0.38, 0, inner)
    cap.scale.y = 0.8
    const dot = M(0xffffff)
    for (const [x, z] of [[0.15, 0.15], [-0.18, 0.05], [0.02, -0.2]]) part(sphere(0.06, 5, 4), dot, x, 0.6, z, inner)
    return { group, mats, height: 0.9, anim: (t) => { inner.scale.y = 1 + Math.sin(t * 2) * 0.03 } }
  },
  toadstool() {
    const { mats, M, group, inner } = kit()
    part(cyl(0.18, 0.26, 0.7, 6), M(0xf6ecd8), 0, 0.35, 0, inner)
    const cap = part(G('cap2', () => new THREE.SphereGeometry(0.6, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2)), M(0xc93a6a), 0, 0.66, 0, inner)
    cap.scale.y = 0.75
    const dot = M(0xfff4a0, { emissive: 0x554400 })
    for (const [x, z] of [[0.25, 0.2], [-0.3, 0.1], [0.05, -0.32], [-0.05, 0.35]]) part(sphere(0.08, 5, 4), dot, x, 0.95, z, inner)
    return { group, mats, height: 1.4, anim: (t) => { inner.scale.y = 1 + Math.sin(t * 1.6) * 0.03 } }
  },
  slime() {
    const { mats, M, group, inner } = kit()
    const b = part(sphere(0.55, 10, 8), M(0x6fe08a, { transparent: true, opacity: 0.88 }), 0, 0.42, 0, inner)
    b.scale.set(1, 0.78, 1)
    part(sphere(0.18, 6, 5), M(0xb8ffcc), -0.18, 0.62, 0.22, inner)
    eyes(M, inner, 0.5, 0.45, 0.17, 0.08)
    return { group, mats, height: 1, anim: (t, mv) => { const s = Math.abs(Math.sin(t * (mv > 0.1 ? 7 : 3))); inner.scale.set(1 + s * 0.12, 1 - s * 0.15, 1 + s * 0.12); inner.position.y = mv > 0.1 ? s * 0.25 : 0 } }
  },
  bunny() {
    const { mats, M, group, inner } = kit()
    const fur = M(0xfff1e6)
    const b = part(sphere(0.4, 10, 8), fur, 0, 0.38, 0, inner); b.scale.set(1, 0.9, 1.1)
    const hd = part(sphere(0.3, 10, 8), fur, 0, 0.72, 0.22, inner); hd.scale.set(1, 0.95, 0.95)
    for (const s of [-1, 1]) { const e = part(capsule(0.07, 0.42), fur, s * 0.12, 1.12, 0.12, inner); e.rotation.z = s * -0.15; part(capsule(0.035, 0.3), M(0xffb3c7), s * 0.12, 1.12, 0.17, inner).rotation.z = s * -0.15 }
    eyes(M, inner, 0.76, 0.48, 0.12, 0.05)
    part(sphere(0.04, 5, 4), M(0xff7fa0), 0, 0.68, 0.51, inner)
    part(sphere(0.13, 6, 5), fur, 0, 0.42, -0.45, inner)
    return { group, mats, height: 1.4, anim: (t, mv) => { inner.position.y = mv > 0.1 ? Math.abs(Math.sin(t * 11)) * 0.35 : 0 } }
  },
  beetle() {
    const { mats, M, group, inner } = kit()
    const shell = part(G('shell', () => new THREE.SphereGeometry(0.6, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2)), M(0x3b4fa8), 0, 0.25, -0.05, inner)
    shell.scale.set(0.9, 0.8, 1.2)
    part(box(0.02, 0.45, 1.3), M(0x1f2a66), 0, 0.5, -0.05, inner)
    const hd = part(sphere(0.25, 8, 6), M(0x22285a), 0, 0.33, 0.62, inner); hd.scale.set(1, 0.8, 0.9)
    const horn = part(cone(0.07, 0.5, 5), M(0xffc94a), 0, 0.6, 0.78, inner); horn.rotation.x = 0.6
    eyes(M, inner, 0.4, 0.82, 0.12, 0.05, 0xffe14a)
    const legs: THREE.Mesh[] = []
    const lm = M(0x1a1a33)
    for (const s of [-1, 1]) for (const z of [-0.35, 0.05, 0.4]) { const l = part(box(0.38, 0.06, 0.06), lm, s * 0.6, 0.12, z, inner); l.rotation.z = s * -0.4; legs.push(l) }
    return { group, mats, height: 1.1, anim: (t, mv) => { legs.forEach((l, i) => { l.rotation.y = mv > 0.1 ? Math.sin(t * 14 + i) * 0.4 : 0 }) } }
  },
  boulder() {
    const { mats, M, group, inner } = kit()
    const r = part(dode(0.95), M(0x9aa0ab), 0, 0.6, 0, inner); r.scale.set(1, 0.75, 0.9)
    const r2 = part(dode(0.5), M(0x80868f), 0.6, 0.35, 0.3, inner); r2.rotation.set(0.4, 0.3, 0)
    part(dode(0.35), M(0x6fbf55), -0.2, 1.15, 0, inner).scale.set(1.2, 0.4, 1)
    return { group, mats, height: 1.5, anim: () => {} }
  },
  sparkRock() {
    const { mats, M, group, inner } = kit()
    const r = part(dode(1.3), M(0x8d93a0), 0, 0.85, 0, inner); r.scale.set(1, 0.8, 0.9)
    const gem = M(0xffd34a, { emissive: 0x664400 })
    const gems: THREE.Mesh[] = []
    for (const [x, y, z, s] of [[0.5, 1.5, 0.5, 0.3], [-0.6, 1.1, 0.7, 0.22], [0.1, 1.9, -0.2, 0.26]]) { const g = part(oct(s), gem, x, y, z, inner); g.scale.y = 1.6; gems.push(g) }
    return { group, mats, height: 2.4, anim: (t) => { gems.forEach((g, i) => { g.rotation.y = t * 1.5 + i }) } }
  },
  kingSlime() {
    const { mats, M, group, inner } = kit()
    const b = part(sphere(1.6, 14, 10), M(0x4fd47a, { transparent: true, opacity: 0.9 }), 0, 1.25, 0, inner)
    b.scale.set(1, 0.78, 1)
    part(sphere(0.5, 8, 6), M(0xb8ffcc), -0.6, 1.8, 0.6, inner)
    eyes(M, inner, 1.5, 1.38, 0.5, 0.18)
    const crown = M(0xffd34a, { emissive: 0x553300 })
    part(cyl(0.6, 0.7, 0.35, 8), crown, 0, 2.5, 0, inner)
    for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; part(cone(0.14, 0.4, 4), crown, Math.cos(a) * 0.6, 2.85, Math.sin(a) * 0.6, inner) }
    part(oct(0.16), M(0xff4f6f, { emissive: 0x440011 }), 0, 2.55, 0.68, inner)
    return { group, mats, height: 3.4, anim: (t, mv, at) => { const s = Math.abs(Math.sin(t * (mv > 0.1 ? 5 : 2))); inner.scale.set(1 + s * 0.08 + at * 0.2, 1 - s * 0.1 - at * 0.25, 1 + s * 0.08 + at * 0.2) } }
  },
  shroomling() {
    const { mats, M, group, inner } = kit()
    const st = part(capsule(0.22, 0.3), M(0xf3e7cf), 0, 0.42, 0, inner)
    st.scale.set(1, 1, 0.9)
    const cap = part(G('cap3', () => new THREE.SphereGeometry(0.5, 9, 5, 0, Math.PI * 2, 0, Math.PI / 2)), M(0xa45cff), 0, 0.72, 0, inner)
    cap.scale.y = 0.85
    const dot = M(0xffffff)
    for (const [x, z] of [[0.2, 0.25], [-0.25, 0.1], [0.05, -0.3]]) part(sphere(0.07, 5, 4), dot, x, 1.0, z, inner)
    eyes(M, inner, 0.55, 0.2, 0.09, 0.05)
    const legs = [part(capsule(0.07, 0.1), M(0xe6d4b4), -0.1, 0.1, 0, inner), part(capsule(0.07, 0.1), M(0xe6d4b4), 0.1, 0.1, 0, inner)]
    return { group, mats, height: 1.3, anim: (t, mv) => { legs[0].position.y = 0.1 + Math.max(0, Math.sin(t * 12)) * 0.12 * mv; legs[1].position.y = 0.1 + Math.max(0, -Math.sin(t * 12)) * 0.12 * mv; inner.rotation.z = Math.sin(t * 6) * 0.08 * mv } }
  },
  wolf() {
    const { mats, M, group, inner } = kit()
    const fur = M(0x6a7690), light = M(0xc9d2e4)
    const b = part(capsule(0.3, 0.6), fur, 0, 0.6, 0, inner); b.rotation.x = Math.PI / 2
    const hd = part(box(0.42, 0.38, 0.42), fur, 0, 0.85, 0.55, inner)
    part(box(0.22, 0.18, 0.28), light, 0, 0.75, 0.82, inner)
    part(sphere(0.05, 5, 4), M(0x111111), 0, 0.82, 0.97, inner)
    for (const s of [-1, 1]) part(cone(0.1, 0.24, 4), fur, s * 0.14, 1.12, 0.5, inner)
    eyes(M, inner, 0.92, 0.77, 0.11, 0.045, 0xffd34a)
    const tail = part(cone(0.12, 0.55, 5), light, 0, 0.75, -0.65, inner); tail.rotation.x = -2.1
    const legs: THREE.Mesh[] = []
    for (const [x, z] of [[-0.17, 0.3], [0.17, 0.3], [-0.17, -0.3], [0.17, -0.3]]) legs.push(part(capsule(0.08, 0.3), fur, x, 0.25, z, inner))
    return { group, mats, height: 1.4, anim: (t, mv, at) => { legs.forEach((l, i) => { l.rotation.x = Math.sin(t * 14 + (i % 2 ? 0 : Math.PI) + (i > 1 ? Math.PI : 0)) * 0.6 * mv }); tail.rotation.z = Math.sin(t * 8) * 0.3; hd.position.z = 0.55 + at * 0.25 } }
  },
  moth() {
    const { mats, M, group, inner } = kit()
    part(capsule(0.16, 0.35), M(0xffe9a8), 0, 1.2, 0, inner).rotation.x = Math.PI / 2
    const glow = part(sphere(0.18, 8, 6), M(0xfff17a, { emissive: 0xaa9900 }), 0, 1.15, -0.35, inner)
    glow.castShadow = false
    eyes(M, inner, 1.28, 0.3, 0.08, 0.06)
    const wm = M(0x9fe6c7, { side: THREE.DoubleSide, transparent: true, opacity: 0.9 })
    const wg = G('wing', () => new THREE.CircleGeometry(0.45, 5).rotateX(-Math.PI / 2).translate(0.42, 0, 0))
    const wl = part(wg, wm, 0, 1.25, 0, inner), wr = part(wg, wm, 0, 1.25, 0, inner)
    wr.scale.x = -1
    return { group, mats, height: 1.8, anim: (t) => { const a = Math.sin(t * 18) * 0.8; wl.rotation.z = a; wr.rotation.z = -a; inner.position.y = Math.sin(t * 2.5) * 0.15 } }
  },
  wolfAlpha() {
    const m = B.wolf()
    m.group.scale.setScalar(1.7)
    m.mats[0].color.setHex(0x3a3f55)
    const crown = lam(0xff4f4f, { emissive: 0x330000 }); m.mats.push(crown)
    const scar = part(box(0.05, 0.3, 0.02), crown, 0.1, 0.92, 0.77, m.group.children[0] as THREE.Group)
    scar.rotation.z = 0.5
    m.height = 2.4
    return m
  },
  mushroomKing() {
    const { mats, M, group, inner } = kit()
    const st = part(capsule(0.8, 1.2), M(0xf3e7cf), 0, 1.4, 0, inner); st.scale.set(1, 1, 0.9)
    const cap = part(G('capK', () => new THREE.SphereGeometry(1.9, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2)), M(0xd8325a), 0, 2.5, 0, inner)
    cap.scale.y = 0.8
    const dot = M(0xffffff)
    for (let i = 0; i < 8; i++) { const a = i * 0.8; part(sphere(0.22, 6, 5), dot, Math.cos(a) * 1.1, 3.4 - (i % 2) * 0.35, Math.sin(a) * 1.1, inner) }
    const crown = M(0xffd34a, { emissive: 0x553300 })
    part(cyl(0.5, 0.6, 0.35, 8), crown, 0, 4.05, 0, inner)
    for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; part(cone(0.12, 0.35, 4), crown, Math.cos(a) * 0.5, 4.35, Math.sin(a) * 0.5, inner) }
    eyes(M, inner, 1.8, 0.72, 0.3, 0.12, 0x2a0a10)
    const brow = M(0x5a1a2a)
    for (const s of [-1, 1]) { const b = part(box(0.35, 0.08, 0.05), brow, s * 0.3, 2.0, 0.74, inner); b.rotation.z = s * 0.35 }
    const arms = [-1, 1].map((s) => { const a = part(capsule(0.22, 0.6), M(0xe6d4b4), s * 1.0, 1.4, 0.1, inner); a.rotation.z = s * 0.6; return a })
    return { group, mats, height: 4.8, anim: (t, mv, at) => { inner.rotation.z = Math.sin(t * 2) * 0.05; arms.forEach((a, i) => { a.rotation.z = (i ? 0.6 : -0.6) * (1 + at * 1.5) }); inner.scale.y = 1 - at * 0.15 } }
  },
  crab() {
    const { mats, M, group, inner } = kit()
    const shell = M(0xb0603a)
    const b = part(dode(0.65), shell, 0, 0.5, 0, inner); b.scale.set(1.2, 0.6, 0.9)
    part(dode(0.3), M(0x8a8f99), -0.2, 0.85, -0.1, inner)
    part(dode(0.22), M(0x8a8f99), 0.3, 0.8, 0.1, inner)
    eyes(M, inner, 0.85, 0.5, 0.18, 0.07, 0x111111)
    const claws = [-1, 1].map((s) => { const c = part(dode(0.3), M(0xd0784a), s * 0.75, 0.5, 0.55, inner); c.scale.set(1, 0.7, 1.3); return c })
    return { group, mats, height: 1.2, anim: (t, mv, at) => { claws.forEach((c, i) => { c.position.y = 0.5 + Math.sin(t * 6 + i * 3) * 0.08 + at * 0.3 }); inner.rotation.y = Math.sin(t * 10) * 0.1 * mv } }
  },
  goblin() {
    const { mats, M, group, inner } = kit()
    const skin = M(0x6cbf4a)
    part(capsule(0.25, 0.35), M(0x7a5233), 0, 0.55, 0, inner)
    const hd = part(sphere(0.32, 9, 7), skin, 0, 1.08, 0.05, inner); hd.scale.set(1.1, 0.95, 1)
    for (const s of [-1, 1]) { const e = part(cone(0.1, 0.38, 4), skin, s * 0.38, 1.12, 0, inner); e.rotation.z = s * -1.3 }
    eyes(M, inner, 1.12, 0.33, 0.12, 0.06, 0xff3b3b)
    part(cyl(0.34, 0.36, 0.14, 8), M(0xffc94a), 0, 1.35, 0, inner)
    part(sphere(0.07, 6, 5), M(0xfff6b0, { emissive: 0xaa8800 }), 0, 1.38, 0.33, inner)
    const pick = new THREE.Group(); pick.position.set(0.38, 0.75, 0.1); inner.add(pick)
    part(cyl(0.04, 0.04, 0.8, 5), M(0x8a5a33), 0, 0.3, 0, pick)
    const head = part(box(0.6, 0.08, 0.1), M(0xb0b6c0), 0, 0.7, 0, pick); head.rotation.z = 0.2
    return { group, mats, height: 1.6, anim: (t, mv, at) => { pick.rotation.x = -0.4 - at * 1.6 + Math.sin(t * 10) * 0.1 * mv; inner.rotation.z = Math.sin(t * 12) * 0.06 * mv } }
  },
  boar() {
    const { mats, M, group, inner } = kit()
    const fur = M(0x7a4a33)
    const b = part(sphere(0.6, 10, 8), fur, 0, 0.65, 0, inner); b.scale.set(0.95, 0.85, 1.3)
    part(box(0.3, 0.3, 0.6), M(0x4a2a1a), 0, 1.05, -0.1, inner)
    const hd = part(sphere(0.38, 8, 6), fur, 0, 0.7, 0.7, inner)
    part(cyl(0.16, 0.18, 0.15, 7), M(0xd08a7a), 0, 0.62, 1.05, inner).rotation.x = Math.PI / 2
    const tusk = M(0xfff4dc)
    for (const s of [-1, 1]) { const t = part(cone(0.05, 0.3, 4), tusk, s * 0.18, 0.62, 0.98, inner); t.rotation.x = -0.6 }
    eyes(M, inner, 0.85, 0.98, 0.15, 0.05, 0xff3b3b)
    const legs: THREE.Mesh[] = []
    for (const [x, z] of [[-0.25, 0.4], [0.25, 0.4], [-0.25, -0.4], [0.25, -0.4]]) legs.push(part(capsule(0.1, 0.25), M(0x4a2a1a), x, 0.22, z, inner))
    return { group, mats, height: 1.5, anim: (t, mv) => { legs.forEach((l, i) => { l.rotation.x = Math.sin(t * 13 + i * 1.6) * 0.5 * mv }) } }
  },
  outcrop() {
    const { mats, M, group, inner } = kit()
    part(dode(0.8), M(0xa4623a), 0, 0.45, 0, inner).scale.set(1.1, 0.6, 1)
    const gem = M(0x8ff0ff, { emissive: 0x115566 })
    for (const [x, y, z, s, r] of [[0, 1, 0, 0.35, 0], [0.4, 0.8, 0.2, 0.25, 0.5], [-0.35, 0.8, 0.1, 0.22, -0.5]]) { const g = part(oct(s), gem, x, y, z, inner); g.scale.y = 2; g.rotation.z = r }
    return { group, mats, height: 1.8, anim: () => {} }
  },
  canyonTitan() {
    const { mats, M, group, inner } = kit()
    const rock = M(0xa4623a), dark = M(0x7a4a2c)
    part(dode(1.5), rock, 0, 2.2, 0, inner).scale.set(1.2, 1, 0.9)
    part(dode(0.9), dark, 0, 3.7, 0.2, inner)
    const eye = M(0xffb340, { emissive: 0xaa5500 })
    for (const s of [-1, 1]) part(box(0.35, 0.12, 0.1), eye, s * 0.35, 3.75, 0.95, inner)
    const arms = [-1, 1].map((s) => { const g = new THREE.Group(); g.position.set(s * 1.8, 3, 0); inner.add(g); part(dode(0.6), dark, 0, -0.6, 0, g); part(dode(0.8), rock, 0, -1.6, 0.2, g); return g })
    const legs = [-1, 1].map((s) => part(dode(0.7), dark, s * 0.8, 0.7, 0, inner))
    part(oct(0.5), M(0x8ff0ff, { emissive: 0x115566 }), 0.6, 3.2, -0.9, inner).scale.y = 2
    return { group, mats, height: 5, anim: (t, mv, at) => { arms.forEach((a, i) => { a.rotation.x = Math.sin(t * 3 + i * 3) * 0.25 * mv - at * 1.8 }); legs.forEach((l, i) => { l.position.y = 0.7 + Math.max(0, Math.sin(t * 5 + i * 3)) * 0.3 * mv }) } }
  },
  bat() {
    const { mats, M, group, inner } = kit()
    part(sphere(0.32, 8, 6), M(0x4a3a7a), 0, 1.4, 0, inner)
    for (const s of [-1, 1]) part(cone(0.08, 0.2, 4), M(0x4a3a7a), s * 0.15, 1.75, 0, inner)
    eyes(M, inner, 1.45, 0.27, 0.11, 0.06, 0x8ff0ff)
    const wm = M(0x7a5ac0, { side: THREE.DoubleSide })
    const wg = G('batwing', () => new THREE.CircleGeometry(0.55, 3).rotateX(-Math.PI / 2).translate(0.5, 0, 0))
    const wl = part(wg, wm, 0.2, 1.4, 0, inner), wr = part(wg, wm, -0.2, 1.4, 0, inner)
    wr.scale.x = -1
    part(oct(0.12), M(0x8ff0ff, { emissive: 0x226677 }), 0, 1.2, 0.25, inner)
    return { group, mats, height: 2, anim: (t) => { const a = Math.sin(t * 20) * 0.9; wl.rotation.z = a; wr.rotation.z = -a; inner.position.y = Math.sin(t * 3) * 0.2 } }
  },
  crystalSlime() {
    const { mats, M, group, inner } = kit()
    const b = part(G('cslime', () => new THREE.IcosahedronGeometry(0.6, 1)), M(0x7fd3ff, { transparent: true, opacity: 0.85, emissive: 0x113355 }), 0, 0.5, 0, inner)
    b.scale.set(1, 0.8, 1)
    for (const [x, z, r] of [[0.2, 0.1, 0.3], [-0.25, -0.1, -0.4], [0, -0.25, 0]]) { const g = part(oct(0.16), M(0xc58bff, { emissive: 0x331155 }), x, 0.95, z, inner); g.scale.y = 2; g.rotation.z = r }
    eyes(M, inner, 0.55, 0.5, 0.17, 0.07)
    return { group, mats, height: 1.4, anim: (t, mv) => { const s = Math.abs(Math.sin(t * (mv > 0.1 ? 6 : 2.5))); inner.scale.set(1 + s * 0.1, 1 - s * 0.12, 1 + s * 0.1) } }
  },
  golem() {
    const { mats, M, group, inner } = kit()
    const st = M(0x3a3d72), cr = M(0x8ff0ff, { emissive: 0x1a5566 })
    part(box(1, 0.9, 0.7), st, 0, 1.2, 0, inner)
    part(box(0.6, 0.5, 0.55), st, 0, 1.95, 0.05, inner)
    for (const s of [-1, 1]) part(box(0.15, 0.08, 0.05), cr, s * 0.14, 2.0, 0.33, inner)
    for (const [x, y, z] of [[0.3, 1.75, -0.3], [-0.35, 1.7, -0.25], [0, 2.3, -0.1]]) { const g = part(oct(0.2), cr, x, y, z, inner); g.scale.y = 2.2 }
    const arms = [-1, 1].map((s) => { const g = new THREE.Group(); g.position.set(s * 0.68, 1.5, 0); inner.add(g); part(box(0.35, 0.9, 0.35), st, 0, -0.45, 0, g); part(oct(0.28), cr, 0, -1.0, 0, g); return g })
    const legs = [-1, 1].map((s) => part(box(0.35, 0.7, 0.4), st, s * 0.28, 0.4, 0, inner))
    return { group, mats, height: 2.6, anim: (t, mv, at) => { arms.forEach((a, i) => { a.rotation.x = Math.sin(t * 4 + i * 3) * 0.3 * mv - at * 1.5 }); legs.forEach((l, i) => { l.position.y = 0.4 + Math.max(0, Math.sin(t * 5 + i * 3)) * 0.15 * mv }) } }
  },
  cluster() {
    const { mats, M, group, inner } = kit()
    part(dode(0.6), M(0x2c2a55), 0, 0.3, 0, inner).scale.set(1.3, 0.5, 1.2)
    const cs = [M(0xc58bff, { emissive: 0x331155 }), M(0x8ff0ff, { emissive: 0x115566 })]
    const gems: THREE.Mesh[] = []
    for (let i = 0; i < 6; i++) { const a = i * 1.05; const g = part(oct(0.3 + (i % 3) * 0.08), cs[i % 2], Math.cos(a) * 0.45, 0.9, Math.sin(a) * 0.45, inner); g.scale.y = 2.4; g.rotation.set(Math.sin(a) * 0.4, 0, Math.cos(a) * 0.4); gems.push(g) }
    return { group, mats, height: 2, anim: () => {} }
  },
  spectre() {
    const { mats, M, group, inner } = kit()
    const body = part(G('ghost', () => new THREE.ConeGeometry(0.9, 2.2, 9, 1, true).rotateX(Math.PI)), M(0xc9b8ff, { transparent: true, opacity: 0.75, emissive: 0x3a2a77, side: THREE.DoubleSide }), 0, 1.9, 0, inner)
    part(sphere(0.85, 10, 8), M(0xd8ccff, { transparent: true, opacity: 0.85, emissive: 0x3a2a77 }), 0, 2.9, 0, inner)
    for (const s of [-1, 1]) part(cone(0.25, 0.5, 4), M(0xd8ccff, { transparent: true, opacity: 0.85 }), s * 0.5, 3.7, 0, inner)
    eyes(M, inner, 2.95, 0.78, 0.3, 0.14, 0x8ff0ff)
    const orbs = [0, 1, 2].map((i) => part(oct(0.25), M(0x8ff0ff, { emissive: 0x2288aa }), 0, 2, 0, inner))
    return { group, mats, height: 4.2, anim: (t, mv, at) => { inner.position.y = 0.4 + Math.sin(t * 2) * 0.25; body.rotation.y = t; orbs.forEach((o, i) => { const a = t * 1.8 + i * 2.1; o.position.set(Math.cos(a) * 1.5, 2.4 + Math.sin(t * 3 + i) * 0.3, Math.sin(a) * 1.5) }); inner.scale.setScalar(1 + at * 0.15) } }
  },
  skeleton() {
    const { mats, M, group, inner } = kit()
    const bone = M(0xf1ecdc)
    part(box(0.5, 0.55, 0.3), M(0x6f6a5a), 0, 0.95, 0, inner)
    for (let i = 0; i < 3; i++) part(box(0.52, 0.05, 0.32), bone, 0, 0.8 + i * 0.15, 0.01, inner)
    const hd = part(sphere(0.3, 8, 6), bone, 0, 1.5, 0, inner); hd.scale.set(1, 1, 0.95)
    eyes(M, inner, 1.52, 0.25, 0.11, 0.07, 0xff3b3b)
    part(cyl(0.32, 0.32, 0.2, 7), M(0x8a8f99), 0, 1.72, 0, inner)
    for (const s of [-1, 1]) part(cyl(0.05, 0.05, 0.6, 5), bone, s * 0.14, 0.35, 0, inner)
    const sh = part(cyl(0.38, 0.38, 0.08, 6), M(0x7a5233), -0.45, 1.0, 0.25, inner); sh.rotation.z = Math.PI / 2; sh.rotation.y = 0.3
    part(cyl(0.18, 0.18, 0.1, 6), M(0xffd34a), -0.5, 1.0, 0.28, inner).rotation.z = Math.PI / 2
    const sword = new THREE.Group(); sword.position.set(0.4, 1.05, 0.1); inner.add(sword)
    part(box(0.08, 0.9, 0.03), M(0xc9d2e4), 0, 0.45, 0, sword)
    part(box(0.3, 0.06, 0.06), M(0xffd34a), 0, 0.02, 0, sword)
    return { group, mats, height: 2, anim: (t, mv, at) => { sword.rotation.x = -at * 1.8 + Math.sin(t * 10) * 0.1 * mv; inner.rotation.z = Math.sin(t * 9) * 0.05 * mv } }
  },
  wisp() {
    const { mats, M, group, inner } = kit()
    const core = part(sphere(0.38, 10, 8), M(0x7ff0d0, { emissive: 0x2a8a70, transparent: true, opacity: 0.9 }), 0, 1.4, 0, inner)
    const flame = part(cone(0.32, 0.9, 7), M(0x4fd0ff, { emissive: 0x1a5a88, transparent: true, opacity: 0.75 }), 0, 1.9, 0, inner)
    eyes(M, inner, 1.45, 0.33, 0.12, 0.06)
    core.castShadow = flame.castShadow = false
    return { group, mats, height: 2.4, anim: (t) => { inner.position.y = Math.sin(t * 3) * 0.25; flame.scale.set(1 + Math.sin(t * 13) * 0.1, 1 + Math.sin(t * 9) * 0.2, 1) } }
  },
  gargoyle() {
    const { mats, M, group, inner } = kit()
    const st = M(0x8d8670), dk = M(0x6f6a5a)
    const b = part(sphere(0.5, 8, 6), st, 0, 0.9, 0, inner); b.scale.set(1, 1.1, 0.9)
    const hd = part(box(0.5, 0.42, 0.45), st, 0, 1.6, 0.15, inner)
    for (const s of [-1, 1]) { const h = part(cone(0.08, 0.35, 4), dk, s * 0.2, 1.95, 0.1, inner); h.rotation.z = s * -0.4 }
    eyes(M, inner, 1.65, 0.39, 0.12, 0.06, 0xffb340)
    const wm = M(0x6f6a5a, { side: THREE.DoubleSide })
    const wg = G('gwing', () => new THREE.CircleGeometry(0.8, 4).rotateY(Math.PI / 2).translate(0, 0.4, -0.6))
    const wl = part(wg, wm, 0.35, 1.2, -0.2, inner), wr = part(wg, wm, -0.35, 1.2, -0.2, inner)
    wl.rotation.y = 0.5; wr.rotation.y = -0.5 + Math.PI
    for (const s of [-1, 1]) part(box(0.2, 0.45, 0.25), dk, s * 0.25, 0.22, 0.05, inner)
    return { group, mats, height: 2.3, anim: (t, mv, at) => { wl.rotation.y = 0.5 + Math.sin(t * 6) * 0.3; wr.rotation.y = Math.PI - 0.5 - Math.sin(t * 6) * 0.3; inner.position.y = at * 0.4 } }
  },
  urn() {
    const { mats, M, group, inner } = kit()
    const u = part(G('urn', () => new THREE.LatheGeometry([[0.01, 0], [0.4, 0.05], [0.55, 0.45], [0.45, 0.9], [0.25, 1.05], [0.3, 1.2], [0.01, 1.2]].map(([x, y]) => new THREE.Vector2(x, y)), 8)), M(0xc98a4a), 0, 0, 0, inner)
    part(cyl(0.555, 0.555, 0.1, 8), M(0x2a5a8a), 0, 0.5, 0, inner)
    part(oct(0.12), M(0xc58bff, { emissive: 0x331155 }), 0, 0.5, 0.55, inner)
    u.castShadow = true
    return { group, mats, height: 1.6, anim: () => {} }
  },
  guardian() {
    const { mats, M, group, inner } = kit()
    const st = M(0xcfc5a0), dk = M(0x8d8670), glow = M(0xc58bff, { emissive: 0x6a2aaa })
    // a great stone cat-sphinx with floating hands
    const body = part(box(2.6, 2.2, 3), st, 0, 1.6, -0.4, inner)
    const hd = part(box(2, 1.7, 1.7), st, 0, 3.6, 0.9, inner)
    for (const s of [-1, 1]) { const e = part(cone(0.5, 1, 4), st, s * 0.75, 4.8, 0.8, inner); e.rotation.y = Math.PI / 4 }
    for (const s of [-1, 1]) part(box(0.45, 0.2, 0.1), glow, s * 0.45, 3.75, 1.78, inner)
    part(box(2.1, 0.3, 1.8), M(0x2a5a8a), 0, 4.5, 0.9, inner)
    part(oct(0.35), glow, 0, 4.9, 1.6, inner)
    part(box(0.3, 1.0, 0.3), dk, 0, 2.9, 1.9, inner)
    const hands = [-1, 1].map((s) => { const g = new THREE.Group(); g.position.set(s * 2.6, 2.4, 1); inner.add(g); part(box(1, 0.8, 1.2), dk, 0, 0, 0, g); part(oct(0.3), glow, 0, 0.6, 0, g); return g })
    const rings = part(G('gring', () => new THREE.TorusGeometry(2.4, 0.08, 4, 24)), glow, 0, 1.2, 0, inner)
    rings.rotation.x = Math.PI / 2
    return { group, mats, height: 6, anim: (t, mv, at) => { hands.forEach((h, i) => { h.position.y = 2.4 + Math.sin(t * 2 + i * 3) * 0.4 + at * 2; h.position.z = 1 + at * 1.5 }); rings.rotation.z = t * 0.8; hd.rotation.y = Math.sin(t * 0.7) * 0.15 } }
  },
  // ── gates
  rockWall() {
    const { mats, M, group, inner } = kit()
    const st = M(0x8c929e), dk = M(0x6b707b)
    for (let i = -4; i <= 4; i++) { const r = part(dode(1.1 + (i % 2) * 0.3), i % 2 ? st : dk, 0, 0.9 + Math.abs(i % 3) * 0.3, i * 1.05, inner); r.rotation.set(i, i * 2, 0) }
    for (let i = -3; i <= 3; i += 2) part(dode(0.8), st, 0.2, 2.2, i * 1.1, inner)
    return { group, mats, height: 3.2, anim: () => {} }
  },
  bramble() {
    const { mats, M, group, inner } = kit()
    const vine = M(0x3f6a2a), thorn = M(0xd8c87a), rose = M(0xff4f8f)
    for (let i = 0; i < 14; i++) {
      const v = part(G('vine', () => new THREE.TorusGeometry(1, 0.13, 4, 10, Math.PI)), vine, 0, 0.3 + (i % 3) * 0.5, -4 + i * 0.6, inner)
      v.rotation.set(0, Math.PI / 2 + (i % 2) * 0.5, i * 0.7)
      if (i % 2) part(cone(0.08, 0.3, 4), thorn, 0.3, 1.2 + (i % 3) * 0.3, -4 + i * 0.6, inner)
      if (i % 4 === 0) part(ico(0.18), rose, -0.2, 1.6, -4 + i * 0.6, inner)
    }
    return { group, mats, height: 2.4, anim: (t) => { inner.rotation.x = Math.sin(t) * 0.02 } }
  },
  crystalGate() {
    const { mats, M, group, inner } = kit()
    const cs = [M(0x8ff0ff, { emissive: 0x115566, transparent: true, opacity: 0.9 }), M(0xc58bff, { emissive: 0x331155, transparent: true, opacity: 0.9 })]
    for (let i = -4; i <= 4; i++) { const g = part(oct(0.7 + (i % 2) * 0.2), cs[(i + 4) % 2], 0, 1.4, i * 0.95, inner); g.scale.set(0.8, 2.6 + Math.abs(i % 3) * 0.4, 0.8); g.rotation.x = i * 0.08 }
    return { group, mats, height: 3.8, anim: () => {} }
  },
  sealGate() {
    const { mats, M, group, inner } = kit()
    const st = M(0xcfc5a0), dk = M(0x8d8670), glow = M(0xc58bff, { emissive: 0x6a2aaa, transparent: true, opacity: 0.85 })
    for (const s of [-1, 1]) { part(box(1.4, 4.6, 1.4), st, 0, 2.3, s * 3.6, inner); part(box(1.7, 0.4, 1.7), dk, 0, 4.8, s * 3.6, inner) }
    part(box(1.2, 0.8, 8.6), st, 0, 4.6, 0, inner)
    part(box(0.5, 3.8, 5.8), M(0x7a5233), 0, 1.9, 0, inner)
    const seal = part(G('seal', () => new THREE.TorusGeometry(1.4, 0.12, 4, 20)), glow, 0.35, 2.2, 0, inner)
    seal.rotation.y = Math.PI / 2
    const chains = [-1, 1].map((s) => { const c = part(box(0.12, 0.12, 6.4), glow, 0.4, 2.2 + s * 0.8, 0, inner); c.rotation.x = s * 0.35; return c })
    return { group, mats, height: 5.4, anim: (t) => { seal.rotation.x = t * 0.7; chains.forEach((c) => { c.visible = true }) } }
  },
}

export function buildTarget(id: string): Model {
  const b = B[id]
  if (!b) throw new Error('no model for ' + id)
  return b()
}

// ───────────────────────────── weapons (the toys round Mordy)
export function buildWeapon(id: WeaponId): { group: THREE.Group; glow: THREE.MeshLambertMaterial[] } {
  const g = new THREE.Group()
  const glow: THREE.MeshLambertMaterial[] = []
  const L = (c: number, extra: Partial<THREE.MeshLambertMaterialParameters> = {}) => { const m = lam(c, extra); glow.push(m); return m }
  if (id === 'glove') {
    const p = part(sphere(0.26, 10, 8), L(0xffffff), 0, 0, 0, g); p.scale.set(1, 0.85, 1.1)
    const pad = L(0xff9fb4)
    part(sphere(0.12, 8, 6), pad, 0, -0.05, 0.2, g).scale.set(1.2, 0.8, 0.5)
    for (let i = -1; i <= 1; i++) part(sphere(0.06, 6, 5), pad, i * 0.11, 0.1, 0.24, g)
    part(cyl(0.2, 0.22, 0.14, 8), L(0x2f6fe0), 0, 0, -0.26, g).rotation.x = Math.PI / 2
  } else if (id === 'hammer') {
    part(cyl(0.05, 0.06, 0.9, 6), L(0x8a5a33), 0, -0.45, 0, g)
    const fish = part(sphere(0.3, 10, 8), L(0x7fd3ff), 0, 0.05, 0, g); fish.scale.set(1.7, 0.95, 0.75)
    part(G('ftail', () => new THREE.ConeGeometry(0.25, 0.35, 4).rotateZ(Math.PI / 2)), L(0x4fa8e0), 0.62, 0.05, 0, g).scale.set(1, 1, 0.3)
    part(sphere(0.06, 6, 5), L(0x111111), -0.35, 0.12, 0.17, g)
    part(G('fbelly', () => new THREE.SphereGeometry(0.2, 8, 4, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2)), L(0xeaf6ff), 0, 0.02, 0, g).scale.set(2.2, 0.8, 0.9)
  } else if (id === 'rod') {
    const stick = part(cyl(0.035, 0.05, 1.1, 5), L(0xffd34a), 0, 0, 0, g); stick.rotation.z = 0.5
    part(cyl(0.07, 0.07, 0.1, 6), L(0xe0465e), -0.22, -0.4, 0, g).rotation.x = Math.PI / 2
    const lure = new THREE.Group(); lure.name = 'lure'; lure.position.set(0.4, 0.3, 0); g.add(lure)
    part(sphere(0.1, 8, 6), L(0xff6fae), 0, 0, 0, lure)
    for (let i = 0; i < 3; i++) { const f = part(cone(0.05, 0.25, 3), L([0x7fd3ff, 0xffe14a, 0x9fe68a][i]), 0, 0.13, 0, lure); f.rotation.z = (i - 1) * 0.6 }
  } else if (id === 'yarn') {
    part(sphere(0.28, 10, 8), L(0xff6fae), 0, 0, 0, g)
    const s = L(0xffa0cc)
    for (let i = 0; i < 4; i++) { const t = part(G('yarnring', () => new THREE.TorusGeometry(0.28, 0.025, 4, 16)), s, 0, 0, 0, g); t.rotation.set(i * 0.8, i * 1.3, 0) }
  } else if (id === 'bell') {
    part(sphere(0.25, 10, 8), L(0xffd700, { emissive: 0x443300 }), 0, 0, 0, g)
    part(box(0.3, 0.04, 0.3), L(0x5a4a00), 0, -0.08, 0.13, g)
    part(sphere(0.05, 6, 5), L(0x5a4a00), 0, -0.14, 0.2, g)
    part(G('bellring', () => new THREE.TorusGeometry(0.22, 0.05, 4, 14)), L(0xe0465e), 0, 0.15, 0, g).rotation.x = Math.PI / 2
    part(G('bellbow', () => new THREE.TorusGeometry(0.06, 0.03, 4, 8)), L(0xe0465e), 0, 0.33, 0, g)
  } else {
    const m = L(0xd8ccff, { transparent: true, opacity: 0.8, emissive: 0x4a2aaa })
    part(sphere(0.3, 10, 8), m, 0, 0, 0, g).scale.set(1.1, 0.95, 1)
    for (const s of [-1, 1]) part(cone(0.11, 0.2, 4), m, s * 0.19, 0.28, 0, g).rotation.z = s * -0.3
    const tail = part(cone(0.18, 0.5, 6), m, 0, -0.35, -0.1, g); tail.rotation.x = Math.PI + 0.4
    for (const s of [-1, 1]) part(sphere(0.045, 5, 4), L(0x8ff0ff, { emissive: 0x2288aa }), s * 0.11, 0.03, 0.27, g)
  }
  g.traverse((o) => { if ((o as THREE.Mesh).isMesh) o.castShadow = true })
  return { group: g, glow }
}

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
export type Mood = 'smug' | 'blink' | 'joy' | 'hurt' | 'dead'
export interface MordyRig {
  setFace: (m: Mood) => void
  root: THREE.Group // moves on the map
  body: THREE.Group // bounces, squashes, leans
  head: THREE.Group
  armL: THREE.Group
  armR: THREE.Group
  legL: THREE.Group
  legR: THREE.Group
  tail: THREE.Group
  tail2: THREE.Group
  flap: THREE.Group // the scarf's ends
  flap2: THREE.Group
  earL: THREE.Group
  earR: THREE.Group
  lids: THREE.Group[] // the eyes, closed by scaling
  tongue: THREE.Object3D
  mats: THREE.Material[]
}

// ── Mordy's face, painted after the original art: where a point of the face
// (x right, y up, on the head's front) lands on the picture
const FACE = { phi: 2.1, t0: 0.75, t1: 2.2, rx: 0.53 * 1.14, ry: 0.53 * 0.95, w: 512, h: 320 }
const faceCanvas = typeof document !== 'undefined' ? document.createElement('canvas') : (null as unknown as HTMLCanvasElement)
if (faceCanvas) { faceCanvas.width = FACE.w; faceCanvas.height = FACE.h }
const fx = (x: number) => FACE.w / 2 + (Math.asin(Math.max(-1, Math.min(1, x / FACE.rx))) / FACE.phi) * FACE.w
const fy = (y: number) => ((Math.acos(Math.max(-1, Math.min(1, y / FACE.ry))) - FACE.t0) / (FACE.t1 - FACE.t0)) * FACE.h
function drawFace(mood: Mood) {
  const c = faceCanvas.getContext('2d')!
  c.clearRect(0, 0, FACE.w, FACE.h)
  c.lineCap = 'round'; c.lineJoin = 'round'
  const lid = '#2b1216', iris = '#4a1518', mouth = '#7c1e2a'
  // blush with its three little strokes
  for (const sx of [-1, 1]) {
    const x = fx(sx * 0.37), y = fy(-0.07)
    c.fillStyle = '#ffadbd'
    c.beginPath(); c.ellipse(x, y, 40, 30, 0, 0, Math.PI * 2); c.fill()
    c.strokeStyle = '#ec7d93'; c.lineWidth = 5
    for (const k of [-1, 0, 1]) { c.beginPath(); c.moveTo(x + k * 13 - 5, y + 9); c.lineTo(x + k * 13 + 5, y - 9); c.stroke() }
  }
  // the two dots over the eyes
  c.fillStyle = '#d65468'
  for (const sx of [-1, 1]) { c.beginPath(); c.ellipse(fx(sx * 0.15), fy(0.25), 11, 9, 0, 0, Math.PI * 2); c.fill() }
  // eyes
  for (const sx of [-1, 1]) {
    const x = fx(sx * 0.225), y = fy(0.07), w = 64
    if (mood === 'smug') {
      // a flat heavy lid, the eye a half moon under it, looking aside
      c.fillStyle = '#fbe9ec'
      c.beginPath(); c.moveTo(x - w, y); c.quadraticCurveTo(x - w * 0.6, y + 30, x, y + 32); c.quadraticCurveTo(x + w * 0.7, y + 30, x + w, y); c.closePath(); c.fill()
      c.save(); c.beginPath(); c.moveTo(x - w, y); c.quadraticCurveTo(x - w * 0.6, y + 30, x, y + 32); c.quadraticCurveTo(x + w * 0.7, y + 30, x + w, y); c.closePath(); c.clip()
      c.fillStyle = iris; c.beginPath(); c.arc(x + 14, y - 2, 34, 0, Math.PI * 2); c.fill()
      c.fillStyle = 'rgba(255,255,255,0.85)'; c.beginPath(); c.arc(x + 2, y + 10, 6, 0, Math.PI * 2); c.fill()
      c.restore()
      c.strokeStyle = lid; c.lineWidth = 15
      c.beginPath(); c.moveTo(x - w - 4, y - 2 + (sx < 0 ? 3 : 0)); c.lineTo(x + w + 4, y - 2 + (sx > 0 ? 3 : 0)); c.stroke()
    } else if (mood === 'blink') {
      c.strokeStyle = lid; c.lineWidth = 13
      c.beginPath(); c.moveTo(x - w, y + 4); c.quadraticCurveTo(x, y + 18, x + w, y + 4); c.stroke()
    } else if (mood === 'joy') {
      c.strokeStyle = lid; c.lineWidth = 13
      c.beginPath(); c.moveTo(x - w * 0.8, y + 18); c.quadraticCurveTo(x, y - 30, x + w * 0.8, y + 18); c.stroke()
    } else if (mood === 'hurt') {
      c.strokeStyle = lid; c.lineWidth = 13
      c.beginPath(); c.moveTo(x - sx * 44, y - 22); c.lineTo(x + sx * 34, y + 2); c.lineTo(x - sx * 44, y + 26); c.stroke()
    } else {
      c.strokeStyle = lid; c.lineWidth = 12
      for (const d of [-1, 1]) { c.beginPath(); c.moveTo(x - 30, y - 24 * d); c.lineTo(x + 30, y + 24 * d); c.stroke() }
    }
  }
  // the grin: a wide open mouth, one fang, the tongue out to the side
  const mx = fx(0.01), my = fy(-0.09)
  if (mood === 'hurt' || mood === 'dead') {
    c.strokeStyle = mouth; c.lineWidth = 10
    c.beginPath(); c.moveTo(mx - 40, my + 10); c.quadraticCurveTo(mx - 20, my - 6, mx, my + 6); c.quadraticCurveTo(mx + 20, my - 6, mx + 40, my + 10); c.stroke()
    return
  }
  const open = mood === 'joy' ? 1.35 : 1
  c.fillStyle = mouth; c.strokeStyle = '#4a0f18'; c.lineWidth = 5
  c.beginPath()
  c.moveTo(mx - 58, my - 6)
  c.quadraticCurveTo(mx - 30, my + 4, mx - 4, my - 4)
  c.quadraticCurveTo(mx + 28, my + 4, mx + 58, my - 8)
  c.quadraticCurveTo(mx + 46, my + 44 * open, mx + 2, my + 46 * open)
  c.quadraticCurveTo(mx - 44, my + 44 * open, mx - 58, my - 6)
  c.closePath(); c.fill(); c.stroke()
  // fang
  c.fillStyle = '#ffffff'
  c.beginPath(); c.moveTo(mx - 40, my - 2); c.lineTo(mx - 28, my - 1); c.lineTo(mx - 33, my + 15); c.closePath(); c.fill()
  // tongue, hanging out at the right
  c.fillStyle = '#f2808f'; c.strokeStyle = '#c24a5c'; c.lineWidth = 5
  const tx = mx + 30, ty = my + 22 * open
  c.beginPath(); c.moveTo(tx - 22, ty - 8); c.quadraticCurveTo(tx - 26, ty + 34, tx + 2, ty + 38); c.quadraticCurveTo(tx + 30, ty + 34, tx + 24, ty - 10); c.closePath(); c.fill(); c.stroke()
  c.strokeStyle = '#d4586c'; c.lineWidth = 4
  c.beginPath(); c.moveTo(tx, ty + 2); c.lineTo(tx + 1, ty + 22); c.stroke()
}

export function buildMordy(): MordyRig {
  const white = toon(0xffffff)
  const shade = toon(0xece4e8)
  const pink = toon(0xff9cb4)
  const pinkD = toon(0xf07a98)
  const cheek = toon(0xff8aa6, { transparent: true, opacity: 0.8 })
  const dark = toon(0x2e1820)
  const red = toon(0xe8506a)
  const blue = toon(0x2d6ee8)
  const blueL = toon(0x5a95ff)
  const blueD = toon(0x1f52b8)
  const xmark = toon(0xb3a4b0)
  const shine = toon(0xffffff)
  const ink = new THREE.MeshBasicMaterial({ color: 0x7c7886, side: THREE.BackSide })
  const mats = [white, shade, pink, pinkD, dark, red, blue, blueL, blueD, xmark]
  // an ink outline: the same shape a little bigger, faces turned inside out
  const line = (m: THREE.Mesh, k = 1.07) => {
    const o = new THREE.Mesh(m.geometry, ink)
    o.scale.setScalar(k)
    o.castShadow = false
    m.add(o)
    return m
  }

  const root = new THREE.Group()
  const body = new THREE.Group()
  root.add(body)

  // body: a chubby pear, the belly forward
  const torso = line(part(sphere(0.44, 16, 12), white, 0, 0.47, 0, body), 1.05)
  torso.scale.set(1.06, 1, 0.94)
  for (const r of [0.785, -0.785]) {
    const x = part(box(0.1, 0.028, 0.03), xmark, 0, 0.38, 0.41, body)
    x.rotation.z = r
  }

  // legs: short and round, the hip inside the body so nothing floats
  const leg = (sx: number) => {
    const g = new THREE.Group(); g.position.set(sx, 0.25, 0.02); body.add(g)
    line(part(capsule(0.14, 0.1), white, 0, -0.08, 0, g), 1.08)
    const foot = line(part(sphere(0.15, 10, 8), white, 0, -0.19, 0.05, g), 1.08)
    foot.scale.set(1, 0.62, 1.2)
    const pad = part(sphere(0.07, 8, 6), pink, 0, -0.2, 0.2, g); pad.scale.set(1.1, 0.7, 0.5)
    for (const tx of [-0.06, 0, 0.06]) { const t = part(sphere(0.028, 6, 4), pink, tx, -0.15, 0.22, g); t.castShadow = false }
    return g
  }
  const legL = leg(-0.2), legR = leg(0.2)

  // arms: the shoulder sunk in the body, a round paw with a pink pad
  const arm = (sx: number) => {
    const g = new THREE.Group(); g.position.set(sx * 0.36, 0.62, 0.04); body.add(g)
    const a = line(part(capsule(0.105, 0.2), white, sx * 0.1, -0.13, 0.02, g), 1.08)
    a.rotation.z = sx * 0.45
    const paw = line(part(sphere(0.12, 10, 8), white, sx * 0.18, -0.29, 0.04, g), 1.08)
    paw.scale.set(1, 0.9, 0.95)
    const pad = part(sphere(0.06, 8, 6), pink, sx * 0.2, -0.3, 0.14, g); pad.scale.set(1, 0.85, 0.45)
    return g
  }
  const armL = arm(-1), armR = arm(1)

  // tail: two pieces, so it can lag and swing
  const tail = new THREE.Group(); tail.position.set(0, 0.32, -0.38); body.add(tail)
  const t1 = line(part(capsule(0.12, 0.26), white, 0, 0.1, -0.12, tail), 1.08); t1.rotation.x = -0.95
  const tail2 = new THREE.Group(); tail2.position.set(0, 0.24, -0.26); tail.add(tail2)
  const t2 = line(part(capsule(0.13, 0.22), white, 0, 0.16, -0.04, tail2), 1.08); t2.rotation.x = -0.25
  line(part(sphere(0.15, 10, 8), shade, 0, 0.34, -0.06, tail2), 1.07)

  // head: big and round
  const head = new THREE.Group(); head.position.set(0, 1.14, 0.03); body.add(head)
  const skull = line(part(sphere(0.53, 20, 14), white, 0, 0, 0, head), 1.045)
  skull.scale.set(1.14, 0.95, 1)
  // fluff at the cheeks
  for (const sx of [-1, 1]) {
    // round tufts at the cheeks, as in the art (two soft bumps a side)
    const f = line(part(sphere(0.13, 12, 9), white, sx * 0.55, -0.14, 0.04, head), 1.07)
    f.scale.set(1, 0.8, 0.8)
    const f2 = line(part(sphere(0.09, 10, 8), white, sx * 0.6, -0.02, 0.0, head), 1.08)
    f2.scale.set(0.9, 0.8, 0.8)
  }
  // ears, each on its own pivot so they can twitch
  const ear = (sx: number) => {
    const g = new THREE.Group(); g.position.set(sx * 0.33, 0.36, -0.02); g.rotation.z = sx * -0.36; head.add(g)
    const e = line(part(G('ear', () => new THREE.ConeGeometry(0.2, 0.36, 8).translate(0, 0.16, 0)), white, 0, 0, 0, g), 1.08)
    e.scale.set(1, 1, 0.62)
    const ei = part(G('earIn', () => new THREE.ConeGeometry(0.12, 0.24, 8).translate(0, 0.12, 0)), pink, 0, 0.02, 0.07, g)
    ei.scale.set(1, 1, 0.4)
    return g
  }
  const earL = ear(-1), earR = ear(1)

  // the curl on the forehead: one lock of fur rolling forward
  // a swirl that rises from the forehead and rolls in on itself, facing
  // forward like the one in the art (a soft-serve lock of fur)
  const swirl: THREE.Vector3[] = []
  for (let i = 0; i <= 28; i++) {
    const a = (i / 28) * Math.PI * 2.6
    const r = 0.17 * (1 - (i / 28) * 0.82)
    swirl.push(new THREE.Vector3(-Math.sin(a) * r * 0.9, 0.1 + r - Math.cos(a) * r + i * 0.004, 0.02 + Math.sin(a * 0.5) * 0.02))
  }
  const curlPath = new THREE.CatmullRomCurve3(swirl)
  const curl = line(part(G('curl', () => new THREE.TubeGeometry(curlPath, 48, 0.065, 8, false)), white, 0.03, 0.43, 0.16, head), 1.1)
  curl.rotation.set(-0.15, 0, 0.1)
  const tuft = line(part(sphere(0.2, 12, 10), white, 0.02, 0.42, 0.12, head), 1.06); tuft.scale.set(1.15, 0.65, 1)

  // the face is drawn, not modelled: the original art's flat eyes, dots,
  // blush and grin painted on the front of the head, one picture per mood
  const faceTex = new THREE.CanvasTexture(faceCanvas)
  faceTex.colorSpace = THREE.SRGBColorSpace
  faceTex.anisotropy = 4
  const faceMat = toon(0xffffff, { map: faceTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })
  const mask = new THREE.Mesh(G('faceMask', () => new THREE.SphereGeometry(0.53 * 1.012, 32, 20, Math.PI / 2 - FACE.phi / 2, FACE.phi, FACE.t0, FACE.t1 - FACE.t0)), faceMat)
  mask.renderOrder = 2
  skull.add(mask)
  let mood = ''
  const setFace = (m: Mood) => { if (m === mood) return; mood = m; drawFace(m); faceTex.needsUpdate = true }
  setFace('smug')
  const lids: THREE.Group[] = []
  const tongue = new THREE.Group()
  head.add(tongue)

  // the scarf: thick, a light band, the knot at the side and two ends that swing
  const scarf = line(part(G('scarf', () => new THREE.TorusGeometry(0.34, 0.11, 8, 20)), blue, 0, 0.8, 0.02, body), 1.05)
  scarf.rotation.x = Math.PI / 2 - 0.12; scarf.scale.set(1, 1, 0.8)
  const band = part(G('band', () => new THREE.TorusGeometry(0.4, 0.03, 4, 20)), blueL, 0, 0.8, 0.02, body)
  band.rotation.x = Math.PI / 2 - 0.12
  const knot = line(part(sphere(0.12, 10, 8), blueD, 0.2, 0.74, 0.3, body), 1.08)
  knot.scale.set(1, 0.85, 0.75)
  const flap = new THREE.Group(); flap.position.set(0.22, 0.7, 0.33); body.add(flap)
  const end = (mat: THREE.Material, x: number, rz: number, len: number) => {
    const f = line(part(G('scarfEnd' + len, () => new THREE.BoxGeometry(0.15, len, 0.05).translate(0, -len / 2, 0)), mat, x, 0, 0, flap), 1.1)
    f.rotation.z = rz
    return f
  }
  end(blue, 0, 0.3, 0.3)
  const flap2 = new THREE.Group(); flap2.position.set(0.06, -0.02, -0.03); flap.add(flap2)
  const f2 = line(part(G('scarfEnd2', () => new THREE.BoxGeometry(0.14, 0.26, 0.05).translate(0, -0.13, 0)), blueD, 0, 0, 0, flap2), 1.1)
  f2.rotation.z = -0.15

  return { root, body, head, armL, armR, legL, legR, tail, tail2, flap, flap2, earL, earR, lids, tongue, mats, setFace }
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
const eyes = (M: (c: number, extra?: Partial<THREE.MeshLambertMaterialParameters>) => THREE.MeshLambertMaterial, parent: THREE.Object3D, y: number, z: number, gap: number, r = 0.07, color = 0x1a1020, brow = false) => {
  const c = new THREE.Color(color)
  const bright = c.r + c.g + c.b > 1.2
  if (bright) {
    // glowing eyes: round and bright with a white shine (no dark socket, no
    // frown: the game stays cute even when the eyes glow)
    const glow = M(color, { emissive: color, emissiveIntensity: 0.7 })
    const shine = M(0xffffff, { emissive: 0xffffff })
    for (const s of [-1, 1]) {
      const e = part(sphere(r * 1.1, 10, 8), glow, s * gap, y, z, parent); e.scale.set(1, 1.1, 0.6); e.castShadow = false
      const sh = part(sphere(r * 0.3, 6, 4), shine, s * gap + r * 0.3, y + r * 0.35, z + r * 0.55, parent); sh.castShadow = false
    }
    return
  }
  const white = M(0xffffff), pupil = M(color), shine = M(0xffffff, { emissive: 0xffffff })
  for (const s of [-1, 1]) {
    const w = part(sphere(r * 1.3, 10, 8), white, s * gap, y, z, parent); w.scale.set(1, 1.15, 0.55); w.castShadow = false
    const pu = part(sphere(r * 0.8, 8, 6), pupil, s * gap, y - r * 0.1, z + r * 0.55, parent); pu.scale.set(1, 1.2, 0.5); pu.castShadow = false
    const sh = part(sphere(r * 0.28, 6, 4), shine, s * gap + r * 0.3, y + r * 0.3, z + r * 0.8, parent); sh.castShadow = false
    if (brow) { const b = part(box(r * 2.2, r * 0.35, r * 0.5), pupil, s * gap, y + r * 1.55, z + r * 0.3, parent); b.rotation.z = s * 0.22; b.castShadow = false }
  }
}
// a small dark mouth with teeth, for the angry ones
const grin = (M: (c: number) => THREE.MeshLambertMaterial, parent: THREE.Object3D, y: number, z: number, w: number, teeth = 2) => {
  const m = part(sphere(w / 2, 8, 6), M(0x2a1018), 0, y, z, parent); m.scale.set(1, 0.45, 0.35); m.castShadow = false
  const tm = M(0xfffbe8)
  for (let i = 0; i < teeth; i++) { const t = part(cone(w * 0.09, w * 0.2, 4), tm, (i - (teeth - 1) / 2) * w * 0.3, y + w * 0.08, z + w * 0.12, parent); t.rotation.x = Math.PI; t.castShadow = false }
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
    const b = part(G('slimeB', () => new THREE.SphereGeometry(0.55, 14, 10).translate(0, 0.25, 0)), M(0x5fd47a, { transparent: true, opacity: 0.92 }), 0, 0.2, 0, inner)
    b.scale.set(1, 0.82, 1)
    part(sphere(0.16, 8, 6), M(0xd8ffe0, { emissive: 0x335533 }), -0.22, 0.75, 0.25, inner).scale.set(1, 0.6, 0.6)
    part(sphere(0.07, 6, 4), M(0xd8ffe0, { emissive: 0x335533 }), -0.05, 0.86, 0.3, inner)
    eyes(M, inner, 0.55, 0.43, 0.17, 0.075)
    const mouth = part(sphere(0.07, 8, 6), M(0x1a4a2a), 0, 0.38, 0.5, inner); mouth.scale.set(1.4, 0.6, 0.4)
    return { group, mats, height: 1, anim: (t, mv, at) => {
      // a bounce: squash on landing, stretch in the air
      const ph = (t * (mv > 0.1 ? 1.6 : 0.7)) % 1, air = mv > 0.1 ? Math.sin(ph * Math.PI) : 0
      const land = mv > 0.1 ? Math.max(0, 1 - ph * 5) : Math.abs(Math.sin(t * 3)) * 0.4
      inner.position.y = air * 0.45
      inner.scale.set(1 + land * 0.18 - air * 0.08 + at * 0.25, 1 - land * 0.2 + air * 0.15 - at * 0.3, 1 + land * 0.18 - air * 0.08 + at * 0.25)
      mouth.scale.y = 0.6 + at * 1.2
    } }
  },

  bunny() {
    const { mats, M, group, inner } = kit()
    const fur = M(0xfff4ea), pink = M(0xffb3c7)
    const b = part(sphere(0.4, 12, 8), fur, 0, 0.38, -0.05, inner); b.scale.set(1, 0.92, 1.15)
    const hd = part(sphere(0.31, 12, 10), fur, 0, 0.74, 0.22, inner); hd.scale.set(1.08, 0.95, 0.95)
    const ears = [-1, 1].map((s) => {
      const g = new THREE.Group(); g.position.set(s * 0.12, 0.98, 0.12); g.rotation.z = s * -0.18; inner.add(g)
      part(G('bear', () => new THREE.CapsuleGeometry(0.075, 0.38, 3, 8).translate(0, 0.25, 0)), fur, 0, 0, 0, g).scale.set(1, 1, 0.6)
      part(G('bearIn', () => new THREE.CapsuleGeometry(0.04, 0.28, 3, 6).translate(0, 0.25, 0)), pink, 0, 0, 0.035, g).scale.set(1, 1, 0.4)
      return g
    })
    eyes(M, inner, 0.79, 0.47, 0.13, 0.055)
    part(sphere(0.04, 6, 4), M(0xff7fa0), 0, 0.7, 0.52, inner)
    for (const s of [-1, 1]) part(sphere(0.06, 6, 4), M(0xffc6d4), s * 0.19, 0.66, 0.44, inner).scale.set(1, 0.6, 0.4)
    const feet = [-1, 1].map((s) => { const f = part(sphere(0.12, 8, 6), fur, s * 0.17, 0.08, 0.12, inner); f.scale.set(0.9, 0.6, 1.4); return f })
    part(sphere(0.14, 8, 6), fur, 0, 0.42, -0.5, inner)
    return { group, mats, height: 1.4, anim: (t, mv) => {
      // hops: crouch, jump, ears flop behind
      const ph = (t * 1.8) % 1, hop = mv > 0.1 ? Math.max(0, Math.sin(ph * Math.PI * 1.25)) : 0
      inner.position.y = hop * 0.38
      inner.rotation.x = mv > 0.1 ? (hop - 0.4) * -0.25 : 0
      const squash = mv > 0.1 && ph > 0.8 ? 0.85 : 1 + Math.sin(t * 2.5) * 0.02
      b.scale.y = 0.92 * squash
      ears.forEach((e, i) => { e.rotation.x = -hop * 0.7 + (mv > 0.1 ? 0 : Math.max(0, Math.sin(t * 1.3 + i * 2) - 0.9) * 3) })
      feet.forEach((f) => { f.rotation.x = hop * -0.6 })
    } }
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
    const fur = M(0x6a7690), light = M(0xd4dbea), dark = M(0x3d4458)
    const body = new THREE.Group(); body.position.y = 0.62; inner.add(body)
    const torso = part(capsule(0.3, 0.55), fur, 0, 0, -0.08, body); torso.rotation.x = Math.PI / 2
    const chest = part(sphere(0.36, 10, 8), fur, 0, 0.06, 0.3, body); chest.scale.set(1, 1.05, 0.95)
    for (let i = 0; i < 7; i++) { const a = -1.2 + i * 0.4; const c = part(cone(0.12, 0.32, 5), light, Math.sin(a) * 0.3, 0.1 + Math.cos(a) * 0.22, 0.42, body); c.rotation.set(1.2, 0, -a) }
    const hd = new THREE.Group(); hd.position.set(0, 0.25, 0.55); body.add(hd)
    const skull = part(sphere(0.26, 10, 8), fur, 0, 0, 0, hd); skull.scale.set(1, 0.9, 1)
    const snout = part(G('snout', () => new THREE.CylinderGeometry(0.1, 0.16, 0.3, 7).rotateX(Math.PI / 2)), light, 0, -0.07, 0.25, hd)
    part(sphere(0.05, 6, 4), M(0x111111), 0, -0.02, 0.41, hd)
    for (const s of [-1, 1]) { const e = part(cone(0.1, 0.24, 5), fur, s * 0.15, 0.24, -0.04, hd); e.rotation.z = s * -0.25; part(cone(0.05, 0.14, 4), dark, s * 0.15, 0.22, 0.0, hd).rotation.z = s * -0.25 }
    eyes(M, hd, 0.06, 0.2, 0.11, 0.045, 0xffd34a)
    grin(M, hd, -0.15, 0.36, 0.14, 2)
    const tail = new THREE.Group(); tail.position.set(0, 0.1, -0.5); body.add(tail)
    part(G('wtail', () => new THREE.ConeGeometry(0.14, 0.6, 7).translate(0, 0.3, 0)), fur, 0, 0, 0, tail).rotation.x = -0.6
    part(sphere(0.1, 6, 5), light, 0, 0.45, -0.25, tail)
    const legs: THREE.Group[] = []
    for (const [x, z] of [[-0.17, 0.3], [0.17, 0.3], [-0.17, -0.32], [0.17, -0.32]]) {
      const g = new THREE.Group(); g.position.set(x, 0.42, z); inner.add(g)
      part(capsule(0.075, 0.26), fur, 0, -0.18, 0, g)
      part(sphere(0.085, 6, 5), dark, 0, -0.36, 0.03, g).scale.set(1, 0.6, 1.3)
      legs.push(g)
    }
    return { group, mats, height: 1.4, anim: (t, mv, at) => {
      legs.forEach((l, i) => { l.rotation.x = Math.sin(t * 13 + (i === 0 || i === 3 ? 0 : Math.PI)) * 0.7 * mv })
      body.position.y = 0.62 + Math.abs(Math.sin(t * 13)) * 0.06 * mv
      // the wind-up: crouch back with the head low, then the bite
      body.position.z = -at * 0.25; body.rotation.x = at * 0.25
      hd.rotation.x = Math.sin(t * 13) * 0.06 * mv + at * 0.3
      tail.rotation.z = Math.sin(t * (mv > 0.1 ? 10 : 4)) * 0.4; tail.rotation.x = -mv * 0.4
    } }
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
    m.mats[2].color.setHex(0x1f2233)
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
    const skin = M(0x74c24e), cloth = M(0x7a5233), dark = M(0x4a3020)
    const body = part(sphere(0.32, 10, 8), cloth, 0, 0.55, 0, inner); body.scale.set(1, 1.05, 0.9)
    part(box(0.6, 0.08, 0.45), dark, 0, 0.42, 0, inner)
    const hd = new THREE.Group(); hd.position.set(0, 1.08, 0.04); inner.add(hd)
    const skull = part(sphere(0.36, 12, 10), skin, 0, 0, 0, hd); skull.scale.set(1.15, 0.95, 1)
    for (const s of [-1, 1]) { const e = part(cone(0.11, 0.42, 5), skin, s * 0.44, 0.04, -0.02, hd); e.rotation.z = s * -1.25; e.scale.set(1, 1, 0.5) }
    const nose = part(cone(0.07, 0.22, 6), M(0x5aa83a), 0, -0.02, 0.4, hd); nose.rotation.x = 1.4
    eyes(M, hd, 0.07, 0.3, 0.14, 0.06, 0x2a1a10, true)
    grin(M, hd, -0.17, 0.3, 0.24, 3)
    // a miner's helmet and its lamp
    const helm = part(G('ghelm', () => new THREE.SphereGeometry(0.39, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2)), M(0xffc94a), 0, 0.08, 0, hd); helm.scale.set(1.08, 0.75, 1.02)
    part(cyl(0.42, 0.42, 0.05, 12), M(0xe0a830), 0, 0.08, 0, hd)
    part(cyl(0.08, 0.08, 0.06, 8), M(0xfff6b0, { emissive: 0xccaa22 }), 0, 0.22, 0.36, hd).rotation.x = 1.3
    const feet = [-1, 1].map((s) => part(sphere(0.12, 8, 6), dark, s * 0.15, 0.1, 0.06, inner))
    const pick = new THREE.Group(); pick.position.set(0.36, 0.7, 0.1); inner.add(pick)
    part(cyl(0.035, 0.04, 0.85, 5), M(0x8a5a33), 0, 0.3, 0, pick)
    part(G('pickHead', () => new THREE.TorusGeometry(0.3, 0.05, 4, 10, Math.PI * 0.8).rotateZ(Math.PI * 0.1)), M(0xb0b6c0), 0, 0.55, 0, pick).rotation.y = Math.PI / 2
    return { group, mats, height: 1.6, anim: (t, mv, at) => {
      pick.rotation.x = -0.3 - at * 2 + Math.sin(t * 11) * 0.15 * mv
      inner.rotation.z = Math.sin(t * 11) * 0.08 * mv
      inner.position.y = Math.abs(Math.sin(t * 11)) * 0.08 * mv
      feet.forEach((f, i) => { f.position.z = 0.06 + Math.sin(t * 11 + i * Math.PI) * 0.12 * mv })
      hd.rotation.x = -at * 0.25
    } }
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
    eyes(M, inner, 3.8, 0.9, 0.34, 0.13, 0xffb340)
    grin(M, inner, 3.4, 0.92, 0.5, 4)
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
    const st = M(0x434780), st2 = M(0x34376a), cr = M(0x8ff0ff, { emissive: 0x1a6677 }), cr2 = M(0xc58bff, { emissive: 0x3a1a66 })
    const body = new THREE.Group(); body.position.y = 1.2; inner.add(body)
    const torso = part(dode(0.75), st, 0, 0.1, 0, body); torso.scale.set(1.25, 1, 0.9)
    part(dode(0.45), st2, 0, -0.45, 0.05, body).scale.set(1.3, 0.6, 1)
    // the head sunk between the shoulders, a glowing visor
    const hd = part(dode(0.36), st2, 0, 0.75, 0.25, body); hd.scale.set(1.2, 0.85, 1)
    part(box(0.48, 0.09, 0.08), cr, 0, 0.77, 0.56, body)
    for (const [x, y, z, r, m] of [[0.35, 0.75, -0.35, 0.4, 0], [-0.4, 0.65, -0.3, -0.5, 1], [0.05, 0.95, -0.25, 0.1, 0], [-0.55, 0.3, 0.2, -1.1, 1]] as [number, number, number, number, number][]) {
      const g = part(oct(0.22), m ? cr2 : cr, x, y, z, body); g.scale.y = 2.4; g.rotation.z = r
    }
    const arms = [-1, 1].map((s) => {
      const g = new THREE.Group(); g.position.set(s * 0.95, 0.45, 0); body.add(g)
      part(dode(0.32), st2, 0, 0, 0, g)
      part(dode(0.3), st, 0, -0.45, 0.05, g).scale.set(0.9, 1.2, 0.9)
      part(dode(0.42), st2, 0, -0.95, 0.1, g)
      const k = part(oct(0.12), cr, s * 0.12, -0.9, 0.42, g); k.scale.y = 1.8
      return g
    })
    const legs = [-1, 1].map((s) => { const l = part(dode(0.34), st2, s * 0.4, 0.32, 0, inner); l.scale.set(1, 1.15, 1.1); return l })
    return { group, mats, height: 2.7, anim: (t, mv, at) => {
      // heavy steps: a sway from foot to foot, a drop as each lands
      const ph = t * 4.5
      body.rotation.z = Math.sin(ph) * 0.1 * mv
      body.position.y = 1.2 - Math.abs(Math.cos(ph)) * 0.1 * mv + Math.sin(t * 1.5) * 0.02
      legs.forEach((l, i) => { l.position.y = 0.32 + Math.max(0, Math.sin(ph + i * Math.PI)) * 0.25 * mv; l.position.z = Math.sin(ph + i * Math.PI) * 0.2 * mv })
      // the slam: both fists up, then down
      arms.forEach((a, i) => { a.rotation.x = Math.sin(ph + i * Math.PI) * 0.3 * mv - at * 2.6; a.rotation.z = (i ? 1 : -1) * (0.1 + at * 0.2) })
      body.rotation.x = -at * 0.2
    } }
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
    const bone = M(0xf1ecdc), boneD = M(0xcfc6b0), rust = M(0x8a6a4a)
    const body = new THREE.Group(); body.position.y = 0.75; inner.add(body)
    part(cyl(0.05, 0.05, 0.6, 5), boneD, 0, 0.3, -0.05, body)
    for (let i = 0; i < 3; i++) { const r = part(G('rib', () => new THREE.TorusGeometry(0.2, 0.035, 4, 10, Math.PI * 1.4).rotateZ(-Math.PI * 0.2)), bone, 0, 0.25 + i * 0.13, 0.02, body); r.rotation.x = Math.PI / 2; r.scale.set(1.1 - i * 0.12, 1, 1) }
    part(sphere(0.15, 8, 6), boneD, 0, 0, 0, body).scale.set(1.3, 0.55, 0.9)
    const hd = new THREE.Group(); hd.position.set(0, 0.82, 0.02); body.add(hd)
    const skull = part(sphere(0.25, 10, 8), bone, 0, 0.05, 0, hd); skull.scale.set(1, 1.05, 1)
    const jaw = part(box(0.3, 0.1, 0.22), bone, 0, -0.16, 0.06, hd)
    for (const s of [-1, 1]) { const k = part(sphere(0.075, 8, 6), M(0x1a1020), s * 0.1, 0.06, 0.2, hd); k.scale.set(1, 1.1, 0.5); part(sphere(0.035, 6, 4), M(0xff3b3b, { emissive: 0xff2020 }), s * 0.1, 0.06, 0.24, hd) }
    part(cone(0.035, 0.07, 3), M(0x1a1020), 0, -0.04, 0.24, hd).rotation.x = Math.PI
    const helm = part(G('shelm', () => new THREE.SphereGeometry(0.28, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2.3)), rust, 0, 0.1, -0.01, hd); helm.scale.set(1.05, 1, 1.05)
    part(box(0.05, 0.2, 0.05), rust, 0, 0.38, 0, hd)
    const legs = [-1, 1].map((s) => { const g = new THREE.Group(); g.position.set(s * 0.12, 0.75, 0); inner.add(g); part(cyl(0.04, 0.035, 0.7, 5), bone, 0, -0.36, 0, g); part(box(0.1, 0.06, 0.18), boneD, 0, -0.72, 0.05, g); return g })
    const shield = new THREE.Group(); shield.position.set(-0.36, 0.35, 0.2); body.add(shield)
    const sh = part(cyl(0.3, 0.3, 0.06, 7), M(0x7a5233), 0, 0, 0, shield); sh.rotation.x = Math.PI / 2
    part(cyl(0.12, 0.12, 0.08, 7), M(0xffd34a), 0, 0, 0.02, shield).rotation.x = Math.PI / 2
    const sword = new THREE.Group(); sword.position.set(0.34, 0.35, 0.1); body.add(sword)
    part(cyl(0.025, 0.025, 0.25, 4), boneD, 0, -0.05, 0, sword)
    part(box(0.08, 0.85, 0.025), M(0xc9d2e4), 0, 0.5, 0, sword)
    part(box(0.28, 0.06, 0.06), M(0xffd34a), 0, 0.08, 0, sword)
    return { group, mats, height: 2, anim: (t, mv, at) => {
      legs.forEach((l, i) => { l.rotation.x = Math.sin(t * 9 + i * Math.PI) * 0.55 * mv })
      body.rotation.z = Math.sin(t * 9) * 0.07 * mv + (Math.random() - 0.5) * 0.02
      jaw.position.y = -0.16 - Math.max(0, Math.sin(t * 14)) * 0.05 * (mv + at)
      sword.rotation.x = -at * 2.2 + Math.sin(t * 9) * 0.15 * mv
      shield.rotation.y = at * 0.4
    } }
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
    const st = M(0x938c76), dk = M(0x6f6a5a)
    const body = new THREE.Group(); body.position.y = 1.1; inner.add(body)
    const torso = part(sphere(0.45, 10, 8), st, 0, 0, 0, body); torso.scale.set(1, 1.15, 0.9); torso.rotation.x = 0.3
    const hd = new THREE.Group(); hd.position.set(0, 0.55, 0.3); body.add(hd)
    part(sphere(0.3, 10, 8), st, 0, 0, 0, hd).scale.set(1.1, 0.95, 1)
    const snout = part(box(0.3, 0.18, 0.22), st, 0, -0.08, 0.28, hd); snout.rotation.x = 0.15
    grin(M, hd, -0.16, 0.38, 0.22, 4)
    for (const s of [-1, 1]) { const h = part(G('ghorn', () => new THREE.ConeGeometry(0.07, 0.38, 5).translate(0, 0.19, 0)), dk, s * 0.2, 0.2, -0.05, hd); h.rotation.set(-0.6, 0, s * -0.5) }
    eyes(M, hd, 0.06, 0.25, 0.12, 0.055, 0xffb340)
    // wings: a scalloped membrane on a bone
    const wshape = new THREE.Shape()
    wshape.moveTo(0, 0); wshape.lineTo(1.1, 0.55); wshape.quadraticCurveTo(0.95, 0.25, 1.0, 0.05); wshape.quadraticCurveTo(0.8, -0.05, 0.75, -0.25)
    wshape.quadraticCurveTo(0.55, -0.15, 0.45, -0.4); wshape.quadraticCurveTo(0.3, -0.2, 0, -0.2)
    const wg = G('gwing2', () => new THREE.ShapeGeometry(wshape))
    const wm = M(0x7d7764, { side: THREE.DoubleSide })
    const wings = [-1, 1].map((s) => { const g = new THREE.Group(); g.position.set(s * 0.25, 0.25, -0.3); body.add(g); const w = part(wg, wm, 0, 0, 0, g); w.scale.x = s; w.rotation.x = -0.3; return g })
    const tail = part(G('gtail', () => new THREE.ConeGeometry(0.08, 0.8, 5).translate(0, -0.4, 0)), dk, 0, -0.3, -0.35, body); tail.rotation.x = -0.9
    const arms = [-1, 1].map((s) => { const a = part(capsule(0.09, 0.3), st, s * 0.42, -0.05, 0.2, body); a.rotation.set(-0.5, 0, s * 0.3); return a })
    for (const s of [-1, 1]) part(capsule(0.11, 0.2), dk, s * 0.22, -0.55, 0.05, body)
    return { group, mats, height: 2.3, anim: (t, mv, at) => {
      const f = Math.sin(t * 7)
      wings.forEach((w, i) => { w.rotation.y = (i ? -1 : 1) * (0.3 + f * 0.55); w.rotation.z = (i ? -1 : 1) * f * 0.2 })
      body.position.y = 1.1 + Math.sin(t * 7 + 1) * 0.1 + at * 0.5
      body.rotation.x = at * 0.5
      tail.rotation.z = Math.sin(t * 3) * 0.4
      arms.forEach((a) => { a.rotation.x = -0.5 - at * 1.2 })
    } }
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
    const st = M(0xd6cca6), dk = M(0x9d9474), blue = M(0x2a5a9a), gold = M(0xffcf4a, { emissive: 0x443300 }), glow = M(0xc58bff, { emissive: 0x7a3acc })
    // a great stone cat, lying like a sphinx, with floating paws
    const body = part(sphere(1.5, 14, 10), st, 0, 1.5, -0.9, inner); body.scale.set(1.05, 0.85, 1.5)
    part(box(3.3, 0.5, 3.8), dk, 0, 0.25, -0.5, inner)
    const chest = part(sphere(1.2, 12, 10), st, 0, 2.3, 0.6, inner); chest.scale.set(1.1, 1.1, 0.9)
    const hd = new THREE.Group(); hd.position.set(0, 3.9, 1.0); inner.add(hd)
    part(sphere(1.05, 14, 10), st, 0, 0, 0, hd).scale.set(1.12, 0.95, 1)
    for (const s of [-1, 1]) { const e = part(G('gear', () => new THREE.ConeGeometry(0.42, 0.85, 6).translate(0, 0.4, 0)), st, s * 0.66, 0.7, -0.1, hd); e.rotation.z = s * -0.35; e.scale.z = 0.6 }
    // the striped headdress over the shoulders
    for (let i = 0; i < 5; i++) { const b = part(box(2.5 - i * 0.12, 0.16, 1.3), i % 2 ? blue : gold, 0, 0.35 - i * 0.32, -0.45 - i * 0.05, hd); b.rotation.x = 0.25 }
    part(box(0.25, 0.9, 0.25), gold, 0, -1.25, 0.75, hd)
    for (const s of [-1, 1]) { const e = part(box(0.42, 0.13, 0.1), glow, s * 0.4, 0.05, 0.98, hd); e.rotation.z = s * -0.15 }
    part(oct(0.28), glow, 0, 0.62, 0.85, hd)
    const muzz = part(sphere(0.32, 8, 6), st, 0, -0.35, 0.85, hd); muzz.scale.set(1.4, 0.7, 0.7)
    part(sphere(0.09, 6, 4), dk, 0, -0.22, 1.05, hd)
    const hands = [-1, 1].map((s) => {
      const g = new THREE.Group(); g.position.set(s * 2.6, 2.4, 1.2); inner.add(g)
      part(sphere(0.6, 10, 8), st, 0, 0, 0, g).scale.set(1, 0.75, 1.2)
      for (let k = -1; k <= 1; k++) { const c = part(cone(0.09, 0.32, 5), dk, k * 0.25, -0.15, 0.65, g); c.rotation.x = Math.PI / 2 + 0.4 }
      part(oct(0.25), glow, 0, 0.5, 0, g)
      return g
    })
    const ring = part(G('gring', () => new THREE.TorusGeometry(2.6, 0.08, 4, 32)), glow, 0, 1.0, 0, inner)
    ring.rotation.x = Math.PI / 2
    const tail = part(G('gtail2', () => new THREE.TorusGeometry(1.1, 0.22, 6, 12, Math.PI)), st, 1.3, 0.6, -2.4, inner); tail.rotation.set(Math.PI / 2, 0, 0.4)
    return { group, mats, height: 6, anim: (t, mv, at) => {
      hands.forEach((h, i) => { h.position.y = 2.4 + Math.sin(t * 2 + i * 3) * 0.4 + at * 2.2; h.position.z = 1.2 + at * 1.4; h.rotation.x = -at * 0.6 })
      ring.rotation.z = t * 0.8
      hd.rotation.y = Math.sin(t * 0.7) * 0.15
      hd.rotation.x = -at * 0.15
      inner.scale.y = 1 + Math.sin(t * 1.4) * 0.015
    } }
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

// the same ink line as Mordy's round every solid part
const INK = new THREE.MeshBasicMaterial({ color: 0x4a3a52, side: THREE.BackSide })
function inkOutline(root: THREE.Object3D) {
  const list: THREE.Mesh[] = []
  root.traverse((o) => { if (o instanceof THREE.Mesh && !o.userData.ink) list.push(o) })
  for (const m of list) {
    const mat = m.material as THREE.Material
    if (mat.transparent || mat.side === THREE.DoubleSide || !m.castShadow) continue
    if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere()
    const r = m.geometry.boundingSphere!.radius * Math.max(m.scale.x, m.scale.y, m.scale.z)
    if (r < 0.1) continue
    const o = new THREE.Mesh(m.geometry, INK)
    o.userData.ink = true
    o.scale.setScalar(1 + Math.min(0.14, 0.04 / r))
    m.add(o)
  }
}
export function buildTarget(id: string): Model {
  const b = B[id]
  if (!b) throw new Error('no model for ' + id)
  const m = b()
  const def = id
  if (!['rockWall', 'bramble', 'crystalGate', 'sealGate', 'cluster', 'outcrop'].includes(def)) inkOutline(m.group)
  return m
}

// ───────────────────────────── weapons (the toys round Mordy)
export interface WeaponModel { group: THREE.Group; glow: THREE.MeshLambertMaterial[]; tiers: THREE.Object3D[][]; spin?: THREE.Object3D }
// Each toy grows as it levels: Lv3 a first trim, Lv6 gold, Lv9 its crowning part and a glow.
export function buildWeapon(id: WeaponId): WeaponModel {
  const g = new THREE.Group()
  const glow: THREE.MeshLambertMaterial[] = []
  const tiers: THREE.Object3D[][] = [[], [], []]
  const L = (c: number, extra: Partial<THREE.MeshLambertMaterialParameters> = {}) => { const m = lam(c, extra); glow.push(m); return m }
  const T = (k: number, o: THREE.Object3D) => { tiers[k].push(o); return o }
  const gold = () => L(0xffcf3a, { emissive: 0x553300 })
  let spin: THREE.Object3D | undefined
  if (id === 'glove') {
    // a puffy cat-paw boxing mitt
    const mitt = part(sphere(0.3, 14, 10), L(0xffffff), 0, 0.02, 0.02, g); mitt.scale.set(1.05, 0.9, 1.15)
    const thumb = part(sphere(0.12, 8, 6), L(0xffffff), 0.27, -0.04, 0.08, g); thumb.scale.set(0.8, 1, 1.1)
    const pad = L(0xff8fb0)
    part(sphere(0.14, 10, 8), pad, 0, -0.07, 0.27, g).scale.set(1.25, 0.85, 0.45)
    for (let i = -1; i <= 1; i++) part(sphere(0.062, 8, 6), pad, i * 0.12, 0.1, 0.3, g).scale.set(1, 1.1, 0.5)
    part(cyl(0.22, 0.25, 0.2, 12), L(0x2d6ee8), 0, 0, -0.28, g).rotation.x = Math.PI / 2
    T(0, part(G('gstripe', () => new THREE.TorusGeometry(0.235, 0.03, 4, 16)), L(0xffffff), 0, 0, -0.33, g))
    T(1, part(G('gcuff', () => new THREE.TorusGeometry(0.25, 0.05, 6, 16)), gold(), 0, 0, -0.2, g))
    for (let i = -1; i <= 1; i++) T(1, part(cone(0.04, 0.1, 5), gold(), i * 0.12, 0.2, 0.15, g))
    const flame = L(0xffa040, { emissive: 0xff6a00, transparent: true, opacity: 0.85 })
    for (let i = 0; i < 4; i++) { const f = part(cone(0.07, 0.3, 5), flame, Math.cos(i * 1.57) * 0.2, 0.25, -0.1 + Math.sin(i * 1.57) * 0.15, g); f.castShadow = false; T(2, f) }
  } else if (id === 'hammer') {
    // a big fish on a wrapped handle
    part(cyl(0.05, 0.065, 1.0, 7), L(0x8a5a33), 0, -0.5, 0, g)
    for (let i = 0; i < 3; i++) part(cyl(0.07, 0.07, 0.05, 8), L(0xe0465e), 0, -0.85 + i * 0.1, 0, g)
    const fish = part(sphere(0.32, 14, 10), L(0x6ec8ff), 0, 0.05, 0, g); fish.scale.set(1.7, 0.95, 0.72)
    part(G('fbelly', () => new THREE.SphereGeometry(0.22, 10, 5, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2)), L(0xeaf8ff), 0, 0.02, 0, g).scale.set(2.3, 0.85, 0.95)
    const tail = part(G('ftail', () => new THREE.ConeGeometry(0.28, 0.4, 4).rotateZ(Math.PI / 2)), L(0x3f9ae0), 0.68, 0.05, 0, g); tail.scale.set(1, 1, 0.3)
    part(G('ffin', () => new THREE.ConeGeometry(0.14, 0.3, 4)), L(0x3f9ae0), 0.05, 0.36, 0, g).scale.set(1.4, 1, 0.3)
    for (const sz of [-1, 1]) {
      const e = part(sphere(0.085, 8, 6), L(0xffffff), -0.36, 0.13, sz * 0.17, g); e.scale.set(1, 1, 0.5)
      part(sphere(0.045, 6, 5), L(0x111111), -0.4, 0.13, sz * 0.205, g)
    }
    part(sphere(0.05, 6, 4), L(0xff7a9a), -0.53, -0.02, 0, g)
    T(0, part(cyl(0.09, 0.09, 0.12, 8), L(0xb0b6c0), 0, -0.12, 0, g))
    for (let i = 0; i < 3; i++) { const sc = part(sphere(0.07, 6, 4), gold(), -0.1 + i * 0.17, 0.2, 0.2, g); sc.scale.set(1, 1, 0.4); T(1, sc) }
    const crown = gold()
    T(2, part(cyl(0.13, 0.15, 0.1, 8), crown, -0.2, 0.36, 0, g))
    for (let i = 0; i < 4; i++) T(2, part(cone(0.04, 0.12, 4), crown, -0.2 + Math.cos(i * 1.57) * 0.1, 0.46, Math.sin(i * 1.57) * 0.1, g))
  } else if (id === 'rod') {
    // a toy fishing rod: grip, reel, the line and a feather lure
    const rod = new THREE.Group(); rod.rotation.z = 0.5; g.add(rod)
    part(cyl(0.03, 0.045, 1.2, 6), L(0xffd34a), 0, 0.1, 0, rod)
    part(cyl(0.06, 0.06, 0.32, 8), L(0x2d6ee8), 0, -0.42, 0, rod)
    const reel = part(cyl(0.1, 0.1, 0.06, 10), L(0xe0465e), 0.08, -0.25, 0, rod); reel.rotation.z = Math.PI / 2
    part(sphere(0.04, 6, 4), L(0xffffff), 0, 0.72, 0, rod)
    const lure = new THREE.Group(); lure.name = 'lure'; lure.position.set(0.55, -0.1, 0); g.add(lure)
    part(cyl(0.006, 0.006, 0.55, 3), L(0xffffff), -0.1, 0.33, 0, lure).rotation.z = 0.35
    part(sphere(0.1, 8, 6), L(0xff6fae), 0, 0, 0, lure)
    for (let i = 0; i < 3; i++) { const f = part(G('feather', () => new THREE.ConeGeometry(0.06, 0.3, 4).translate(0, -0.15, 0)), L([0x7fd3ff, 0xffe14a, 0x9fe68a][i]), 0, -0.05, 0, lure); f.rotation.z = (i - 1) * 0.5; f.scale.z = 0.4 }
    for (let i = 0; i < 2; i++) { const f = part(G('feather', () => new THREE.ConeGeometry(0.06, 0.3, 4).translate(0, -0.15, 0)), L([0xff8a3a, 0xc58bff][i]), 0, -0.05, 0, lure); f.rotation.z = (i ? 1 : -1) * 0.95; f.scale.z = 0.4; T(0, f) }
    T(1, part(cyl(0.105, 0.105, 0.07, 10), gold(), 0.08, -0.25, 0, rod)).rotation.z = Math.PI / 2
    const star = part(G('star', () => { const sh = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 - Math.PI / 2, r = i % 2 ? 0.06 : 0.14; if (i) sh.lineTo(Math.cos(a) * r, Math.sin(a) * r); else sh.moveTo(Math.cos(a) * r, Math.sin(a) * r) } return new THREE.ExtrudeGeometry(sh, { depth: 0.04, bevelEnabled: false }).translate(0, 0, -0.02) }), L(0xffe14a, { emissive: 0x886600 }), 0, 0.82, 0, rod)
    T(2, star)
  } else if (id === 'yarn') {
    // a ball of wool, wound round, a loose end
    const ball = new THREE.Group(); g.add(ball); spin = ball
    part(sphere(0.29, 14, 10), L(0xff6fae), 0, 0, 0, ball)
    const st = L(0xffa6cf)
    for (let i = 0; i < 5; i++) { const t = part(G('yarnring', () => new THREE.TorusGeometry(0.29, 0.022, 4, 20)), st, 0, 0, 0, ball); t.rotation.set(i * 0.7, i * 1.25, i * 0.3) }
    const end = part(G('yend', () => new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0.2, -0.2, 0), new THREE.Vector3(0.35, -0.3, 0.05), new THREE.Vector3(0.38, -0.45, -0.05), new THREE.Vector3(0.5, -0.5, 0)]), 8, 0.022, 4)), st, 0, 0, 0, g)
    end.castShadow = false
    for (const sx of [-1, 1]) { const n = part(cyl(0.02, 0.02, 0.75, 5), L(0xc9d2e4), sx * 0.08, 0.1, 0, ball); n.rotation.set(0.3, 0, sx * 0.5); T(0, n); T(0, part(sphere(0.045, 6, 4), L(0xe0465e), sx * 0.26, 0.42, 0.11, ball)) }
    T(1, part(G('yarnGold', () => new THREE.TorusGeometry(0.3, 0.025, 4, 20)), gold(), 0, 0, 0, ball)).rotation.x = 1.2
    const rb = [0xff5a5a, 0xffd34a, 0x6fe08a, 0x5a95ff]
    for (let i = 0; i < 4; i++) { const t = part(G('yarnRb', () => new THREE.TorusGeometry(0.31, 0.018, 4, 20)), L(rb[i], { emissive: rb[i], emissiveIntensity: 0.3 }), 0, 0, 0, ball); t.rotation.set(i * 0.5 + 0.2, i * 0.9, 0); T(2, t) }
  } else if (id === 'bell') {
    // a cat's bell on a collar bow
    const gb = L(0xffd23a, { emissive: 0x443300 })
    part(sphere(0.26, 14, 10), gb, 0, 0, 0, g)
    part(G('bellslot', () => new THREE.TorusGeometry(0.26, 0.022, 4, 20, Math.PI)), L(0x5a4a00), 0, -0.02, 0, g).rotation.set(Math.PI / 2, 0, Math.PI)
    part(box(0.03, 0.12, 0.03), L(0x5a4a00), 0, -0.2, 0.17, g)
    part(sphere(0.05, 6, 5), L(0x5a4a00), 0, -0.16, 0.2, g)
    part(G('bellring', () => new THREE.TorusGeometry(0.23, 0.055, 6, 16)), L(0xe0465e), 0, 0.17, 0, g).rotation.x = Math.PI / 2
    const bow = L(0xe0465e)
    for (const sx of [-1, 1]) { const b = part(cone(0.1, 0.2, 4), bow, sx * 0.11, 0.32, 0.05, g); b.rotation.z = sx * Math.PI / 2; b.scale.z = 0.4 }
    part(sphere(0.05, 6, 5), bow, 0, 0.32, 0.05, g)
    T(0, part(G('bellband', () => new THREE.TorusGeometry(0.262, 0.018, 4, 20)), L(0xfff4c0), 0, 0.08, 0, g)).rotation.x = Math.PI / 2
    for (const sx of [-1, 1]) { const b = part(cone(0.09, 0.22, 4), gold(), sx * 0.22, 0.3, 0.05, g); b.rotation.z = sx * (Math.PI / 2 + 0.4); b.scale.z = 0.4; T(1, b) }
    const halo = part(G('halo', () => new THREE.TorusGeometry(0.3, 0.03, 4, 24)), L(0xfff6a0, { emissive: 0xffcc00 }), 0, 0.55, 0, g); halo.rotation.x = Math.PI / 2; halo.castShadow = false
    T(2, halo)
  } else {
    // a ghost cat: see-through, round ears, a wisp for a tail, glowing eyes
    const m = L(0xe2d8ff, { transparent: true, opacity: 0.82, emissive: 0x4a2aaa })
    part(sphere(0.3, 12, 10), m, 0, 0, 0, g).scale.set(1.12, 0.95, 1)
    for (const s of [-1, 1]) { const e = part(cone(0.11, 0.2, 6), m, s * 0.19, 0.28, 0, g); e.rotation.z = s * -0.3 }
    const tail = part(G('gwisp', () => new THREE.ConeGeometry(0.2, 0.6, 8).rotateX(Math.PI).translate(0, -0.3, 0)), m, 0, -0.1, -0.12, g); tail.rotation.x = 0.6
    for (const s of [-1, 1]) { const e = part(sphere(0.055, 6, 5), L(0x8ff0ff, { emissive: 0x44ccee }), s * 0.11, 0.03, 0.27, g); e.scale.set(1.2, 0.7, 0.6) }
    part(sphere(0.03, 5, 4), L(0xff8fb8), 0, -0.05, 0.3, g)
    const crown = gold()
    T(1, part(cyl(0.09, 0.1, 0.07, 6), crown, 0, 0.32, 0, g))
    for (let i = 0; i < 3; i++) T(1, part(cone(0.03, 0.08, 4), crown, Math.cos(i * 2.1) * 0.07, 0.39, Math.sin(i * 2.1) * 0.07, g))
    const fl = L(0x8ff0ff, { emissive: 0x2a8aaa, transparent: true, opacity: 0.7 })
    for (let i = 0; i < 3; i++) { const f = part(cone(0.06, 0.25, 5), fl, Math.cos(i * 2.1) * 0.12, -0.45, -0.3 + Math.sin(i * 2.1) * 0.08, g); f.rotation.x = Math.PI + 0.6; f.castShadow = false; T(2, f) }
    T(0, part(G('gscarf', () => new THREE.TorusGeometry(0.2, 0.04, 4, 14)), L(0x5a95ff), 0, -0.12, 0.02, g)).rotation.x = Math.PI / 2
  }
  inkOutline(g)
  return { group: g, glow, tiers, spin }
}

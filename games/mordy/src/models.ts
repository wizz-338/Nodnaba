// Every model is made here from low-poly shapes (no files to download).
// Mordy follows the original design sheet: a chubby white cat, a big round
// head, the curl on the forehead, half-closed eyes, the tongue out with a
// fang, pink cheeks and paws, the blue scarf and the X on the belly.
import * as THREE from 'three'
import { WeaponId, TARGETS, ZONES } from './config'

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
    const x = fx(sx * 0.225), y = fy(0.065), w = 61
    if (mood === 'smug') {
      // a flat heavy lid, the eye a half moon under it, looking aside
      c.fillStyle = '#fbe9ec'
      c.beginPath(); c.moveTo(x - w, y); c.quadraticCurveTo(x - w * 0.6, y + 30, x, y + 32); c.quadraticCurveTo(x + w * 0.7, y + 30, x + w, y); c.closePath(); c.fill()
      c.save(); c.beginPath(); c.moveTo(x - w, y); c.quadraticCurveTo(x - w * 0.6, y + 30, x, y + 32); c.quadraticCurveTo(x + w * 0.7, y + 30, x + w, y); c.closePath(); c.clip()
      c.fillStyle = iris; c.beginPath(); c.arc(x + 7, y - 2, 37, 0, Math.PI * 2); c.fill()
      c.fillStyle = 'rgba(255,255,255,0.85)'; c.beginPath(); c.arc(x + 2, y + 10, 6, 0, Math.PI * 2); c.fill()
      c.restore()
      c.strokeStyle = lid; c.lineWidth = 18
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
  // Crooked smirk, single left fang and tongue at the right corner.
  const mx = fx(0.01), my = fy(-0.09)
  if (mood === 'hurt' || mood === 'dead') {
    c.strokeStyle = mouth; c.lineWidth = 10
    c.beginPath(); c.moveTo(mx - 40, my + 10); c.quadraticCurveTo(mx - 20, my - 6, mx, my + 6); c.quadraticCurveTo(mx + 20, my - 6, mx + 40, my + 10); c.stroke()
    return
  }
  c.save()
  c.translate(mx, my)
  c.scale(1, mood === 'joy' ? 1.55 : 1)
  c.fillStyle = mouth; c.strokeStyle = '#420c20'; c.lineWidth = 6
  const outline = new Path2D('M-60 -4 C-43 21 26 -19 54 -7 Q60 -7 62 -14 C56 7 36 -1 16 7 Q-47 49 -60 -4 Z')
  c.fill(outline); c.stroke(outline)
  c.fillStyle = '#fff'
  c.fill(new Path2D('M-51 5 L-31 5 L-42 20 Z'))
  const tongue = new Path2D('M12 3 Q30 -7 48 -5 C81 34 41 57 31 24 Q24 6 12 3 Z')
  c.fillStyle = '#ff6789'; c.fill(tongue); c.stroke(tongue)
  c.strokeStyle = '#cd344f'; c.lineWidth = 3
  c.stroke(new Path2D('M32 0 Q42 4 45 17'))
  c.restore()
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
  const ink = new THREE.MeshBasicMaterial({ color: 0x222442, side: THREE.BackSide })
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
  const carbon = toon(0x151938)
  const led = toon(0x27dfff, {emissive:0x08c6ff})
  const yellow = toon(0xffee22)
  for (const side of [-1,1]) {
    const arm = side < 0 ? armL : armR
    part(cyl(.142,.144,.13,12),carbon,side*.128,-.19,.04,arm).rotation.z=side*.48
    part(cyl(.148,.148,.04,12),yellow,side*.14,-.21,.04,arm).rotation.z=side*.48
    for (const [offset,radius,mat] of [[.585,.228,carbon],[.65,.17,led],[.68,.115,carbon]] as const) {
      part(cyl(radius,radius,.105,16),mat,side*offset,.102,.016,head).rotation.z=Math.PI/2
    }
    part(box(.105,.12,.2),yellow,side*.558,.296,0,head).rotation.z=side*-.4
  }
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

  // Sideways S curl, extruded so the silhouette stays visible from above.
  const curl = G('forelock', () => {
    const shape = new THREE.Shape()
    shape.moveTo(.04, .02)
    shape.bezierCurveTo(-.22,-.04,-.25,.15,-.09,.23)
    shape.bezierCurveTo(.02,.28,-.04,.34,-.085,.29)
    shape.bezierCurveTo(-.24,.32,-.09,.51,.07,.45)
    shape.bezierCurveTo(.24,.39,.28,.19,.13,.14)
    shape.bezierCurveTo(.16,.08,.12,.02,.04,.02)
    return new THREE.ExtrudeGeometry(shape, {depth:.12,bevelThickness:.045,bevelSize:.024,bevelSegments:3})
  })
  line(part(curl,white,0,.32,.29,head),1.07).rotation.x = -.52
  for (const s of [-1,1]) {
    part(sphere(.064),white,s*.4,.45,.09,head).scale.set(1,1.36,.6)
  }
  part(cone(.3,.29,4),blue,0,.674,.367,body).rotation.x = Math.PI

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
// A shared mechanical chassis with animated legs, fins or thrusters.
// Only the inner rig is scaled here. The game owns the hit and spawn scale.
export function buildTarget(id: string): Model {
  const def = TARGETS[id]
  const {group,inner,mats,M} = kit()
  const shell = M(0x313856), dark = M(0x090e28), white = M(0xc4dafa)
  const light = (c: number) => M(c,{emissive:c, emissiveIntensity:.88})
  const zone = ZONES[def.zone].neon
  const glow = light(zone)
  const big = def.kind === 'elite' || def.boss
  const accent = light(big ? 0xffb21d : def.flee ? 0x48ffcc : 0xff1454)
  const block = (w:number,h:number,d:number,m:THREE.Material,x:number,y:number,z:number,parent=inner) =>
    part(box(w,h,d),m,x,y,z,parent)

  if (def.kind === 'gate') {
    for (const s of [-1,1]) {
      block(1,3.2,.65,shell,0,1.6,s*3.4)
      block(1.02,2.5,.14,glow,0,1.65,s*3.3)
      block(.96,.3,.88,dark,0,3.25,s*3.4)
    }
    block(.24,2.8,6.4,M(zone,{transparent:true,opacity:.26}),0,1.4,0)
    for (let k=0;k<5;k++) block(.3,.064,6.4,accent,0,.25+k*.53,0)
    return {group,mats,height:3.2,anim(t) { accent.emissiveIntensity=.6+.4*Math.sin(t*5) }}
  }

  const size = def.size
  inner.scale.setScalar(size)
  if (def.kind === 'env') {
    const hp = id === 'sapling', power = id === 'mushroom' || id === 'toadstool'
    const display = light(hp ? 0xff4276 : power ? 0xffb018 : zone)
    const tall = power || id === 'cluster' || id === 'urn'
    const h = tall ? 2.1 : 1.25
    if (tall) {
      part(cyl(.69,.69,h,8),display,0,h/2,0,inner)
      for (const s of [-1,1]) block(.23,h,.72,dark,s*.64,h/2,0)
      part(cyl(.46,.49,.22,8),display,0,h+.19,0,inner)
    } else {
      block(1.6,h,1.45,shell,0,h/2,0)
      for (const s of [-1,1]) block(.19,h,1.56,white,s*.57,h/2,0)
    }
    for (const y of [.12,h]) block(1.65,.23,1.55,dark,0,y,0)
    block(1.61,.08,1.6,display,0,h-.19,0)
    if (hp) {
      block(.92,.06,.29,display,0,h+.14,0)
      block(.29,.06,.92,display,0,h+.14,0)
    } else if (!tall) {
      for (const s of [-1,0,1]) block(.16,.06,.8,display,s*.36,h+.14,0).rotation.y=.43
    }
    if (def.drops) part(oct(.48),accent,0,h+.82,0,inner)
    return {group,mats,height:size*(h+(def.drops ? 1.4 : .35)),anim(t) { display.emissiveIntensity=.6+.3*Math.sin(t*4) }}
  }

  const hound = ['wolf','wolfAlpha','boar'].includes(id)
  const wing = def.flying || id === 'gargoyle'
  const tank = def.hard || id === 'guardian'
  const hover = wing || ['slime','kingSlime','shroomling','mushroomKing'].includes(id)
  const trim = M(def.flee ? 0xf7e664 : tank ? 0xff8227 : hound ? 0x9872ff : wing ? 0x56bbff : 0xff396a)
  const y = hover ? 1.27 : .94
  const face = new THREE.Group()
  inner.add(face)
  face.position.set(0,y,hound ? .67 : 0)
  face.rotation.x = -.33
  if (hound) {
    block(1.18,.84,1.68,shell,0,.87,-.25)
    block(.24,.24,1.15,glow,0,1.26,-1.23).rotation.x=.73
  }
  if (tank) block(1.73,1.16,1.38,shell,0,0,0,face)
  else part(ico(.96,1),shell,0,0,0,face).scale.set(1,.84,.85)
  block(1.45,.61,.37,dark,0,0,.65,face)
  block(1.15,.18,.1,accent,0,.02,.86,face)
  block(.22,.3,.12,white,0,.02,.87,face)
  block(1.22,.17,.8,trim,0,.66,0,face)
  const fins: THREE.Group[] = [], legs: THREE.Mesh[] = []
  for (const s of [-1,1]) {
    block(.35,.58,.94,trim,s*.8,.17,.02,face).rotation.z=-s*.24
    if (def.flee || hound || big) {
      const length = def.flee ? 1.32 : .77
      block(.28,length,.31,trim,s*.64,.56+length*.31,-.07,face).rotation.z=-s*.35
      block(.14,length*.75,.18,glow,s*.68,.63+length*.31,.04,face).rotation.z=-s*.35
    }
    if (hover || big || id === 'crab') {
      const f = new THREE.Group()
      f.position.set(s*.82,y,0)
      inner.add(f)
      fins.push(f)
      const len = wing ? 1.38 : .65
      block(len,.28,.88,white,s*len/2,0,0,f)
      block(len,.11,.22,accent,s*len/2,.08,.44,f)
      if (!wing || big) {
        block(.56,.64,.75,dark,s*len,-.22,.12,f)
        block(.44,.18,.56,glow,s*len,-.59,.12,f)
      }
    }
    if (!hover) {
      for (const z of hound || tank ? [-.62,.62] : [.12]) {
        legs.push(block(.46,.72,.51,trim,s*.56,.41,z))
        block(.52,.24,.7,dark,s*.56,.15,z+.06)
      }
    }
  }
  if (big) {
    const ring = part(G('halo',()=>new THREE.TorusGeometry(1.28,.049,6,36)),accent,0,y+.83,-.38,inner)
    ring.rotation.x = 1.05
    part(oct(.29),glow,0,y+1.23,0,inner)
  }
  const warningMat = new THREE.MeshBasicMaterial({color:0xff2354,transparent:true,depthWrite:false})
  const warning = part(G('warning',()=>new THREE.RingGeometry(.91,1,48).rotateX(-Math.PI/2)),
    warningMat,0,.04-(def.flying ? .4 : 0),0,group)
  warning.castShadow=false
  warning.scale.setScalar(size+(def.reach ?? 1.2)+.6)
  warning.visible=false
  return {
    group,mats,height:size*(y+(big || def.flee ? 1.55 : 1)),
    anim(t,move,attack) {
      warning.visible = attack>0
      warningMat.opacity = .3+attack*.7
      face.rotation.x = -.33+attack*.66
      inner.position.y = size*((hover ? Math.sin(t*5)*.14 : Math.abs(Math.sin(t*10))*.12*move)+attack*.18)
      inner.rotation.x = move*.14-attack*.27
      for (let i=0;i<fins.length;i++) fins[i].rotation.z=(i ? 1 : -1)*(.32+Math.sin(t*8)*(wing ? .48 : .15)+attack)
      for (let i=0;i<legs.length;i++) legs[i].rotation.x=Math.sin(t*14+i*2.4)*.72*move
    }
  }
}

const INK = new THREE.MeshBasicMaterial({ color: 0x111328, side: THREE.BackSide })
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

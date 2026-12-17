// Effects, all pooled: particles, absorbed orbs, rings (telegraphs and
// shockwaves), swing arcs, damage numbers.
import * as THREE from 'three'

const tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), tmpS = new THREE.Vector3(), tmpP = new THREE.Vector3(), tmpE = new THREE.Euler()
const tmpC = new THREE.Color()

// the height of the ground (set by the game); every y given to the effects is above it
let ground = (_x: number, _z: number) => 0
export function setGround(fn: (x: number, z: number) => number) { ground = fn }
const groundRing = (x: number, z: number, r: number) => {
  let h = ground(x, z)
  for (let k = 0; k < 8 && r > 0.8; k++) { const a = (k / 8) * Math.PI * 2; h = Math.max(h, ground(x + Math.cos(a) * r, z + Math.sin(a) * r)) }
  return h
}

interface P { alive: boolean; x: number; y: number; z: number; fl: number; vx: number; vy: number; vz: number; life: number; max: number; size: number; rot: number; spin: number; grav: number }

export class Particles {
  mesh: THREE.InstancedMesh
  list: P[] = []
  next = 0
  constructor(scene: THREE.Scene, n = 360) {
    const geo = new THREE.TetrahedronGeometry(0.12, 0)
    const mat = new THREE.MeshBasicMaterial({ color: 0xffffff })
    this.mesh = new THREE.InstancedMesh(geo, mat, n)
    this.mesh.frustumCulled = false
    for (let i = 0; i < n; i++) {
      this.list.push({ alive: false, x: 0, y: 0, z: 0, fl: 0, vx: 0, vy: 0, vz: 0, life: 0, max: 1, size: 1, rot: 0, spin: 0, grav: 0 })
      this.mesh.setMatrixAt(i, tmpM.makeScale(0, 0, 0))
      this.mesh.setColorAt(i, tmpC.set(0xffffff))
    }
    scene.add(this.mesh)
  }
  burst(x: number, y: number, z: number, color: number, count: number, speed = 4, size = 1, grav = 9, dx = 0, dz = 0) {
    const fl = ground(x, z)
    y += fl
    for (let k = 0; k < count; k++) {
      const i = this.next = (this.next + 1) % this.list.length
      const p = this.list[i]
      const a = Math.random() * Math.PI * 2, e = Math.random() * 0.9 + 0.2
      const s = speed * (0.4 + Math.random() * 0.8)
      Object.assign(p, { alive: true, x, y, z, fl, vx: Math.cos(a) * s * Math.cos(e) + dx * speed, vy: Math.sin(e) * s + 1, vz: Math.sin(a) * s * Math.cos(e) + dz * speed, life: 0, max: 0.45 + Math.random() * 0.4, size: size * (0.6 + Math.random() * 0.8), rot: Math.random() * 6, spin: (Math.random() - 0.5) * 18, grav })
      this.mesh.setColorAt(i, tmpC.set(color).offsetHSL(0, 0, (Math.random() - 0.5) * 0.15))
    }
    this.mesh.instanceColor!.needsUpdate = true
  }
  update(dt: number) {
    const n = this.list.length
    for (let i = 0; i < n; i++) {
      const p = this.list[i]
      if (!p.alive) continue
      p.life += dt
      if (p.life >= p.max) { p.alive = false; this.mesh.setMatrixAt(i, tmpM.makeScale(0, 0, 0)); continue }
      p.vy -= p.grav * dt
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt
      if (p.y < p.fl + 0.05) { p.y = p.fl + 0.05; p.vy *= -0.3; p.vx *= 0.6; p.vz *= 0.6 }
      p.rot += p.spin * dt
      const s = p.size * (1 - p.life / p.max)
      tmpQ.setFromEuler(tmpE.set(p.rot, p.rot * 0.7, 0))
      this.mesh.setMatrixAt(i, tmpM.compose(tmpP.set(p.x, p.y, p.z), tmpQ, tmpS.set(s, s, s)))
    }
    this.mesh.instanceMatrix.needsUpdate = true
  }
}

// orbs that fly out of a kill and into Mordy
interface Orb { alive: boolean; x: number; y: number; z: number; fl: number; vx: number; vy: number; vz: number; t: number; onArrive?: () => void }
export class Orbs {
  mesh: THREE.InstancedMesh
  list: Orb[] = []
  constructor(scene: THREE.Scene, n = 80) {
    this.mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.16, 0), new THREE.MeshBasicMaterial({ color: 0xffffff }), n)
    this.mesh.frustumCulled = false
    for (let i = 0; i < n; i++) { this.list.push({ alive: false, x: 0, y: 0, z: 0, fl: 0, vx: 0, vy: 0, vz: 0, t: 0 }); this.mesh.setMatrixAt(i, tmpM.makeScale(0, 0, 0)); this.mesh.setColorAt(i, tmpC.set(0xffffff)) }
    scene.add(this.mesh)
  }
  spawn(x: number, y: number, z: number, color: number, onArrive?: () => void) {
    let i = this.list.findIndex((o) => !o.alive)
    if (i < 0) { onArrive?.(); return }
    const a = Math.random() * Math.PI * 2
    const fl = ground(x, z)
    Object.assign(this.list[i], { alive: true, x, y: y + fl, z, fl, vx: Math.cos(a) * 4, vy: 5 + Math.random() * 3, vz: Math.sin(a) * 4, t: 0, onArrive })
    this.mesh.setColorAt(i, tmpC.set(color))
    this.mesh.instanceColor!.needsUpdate = true
  }
  update(dt: number, tx: number, ty: number, tz: number) {
    ty += ground(tx, tz)
    this.list.forEach((o, i) => {
      if (!o.alive) return
      o.t += dt
      if (o.t < 0.35) {
        o.vy -= 14 * dt
      } else {
        // home in, faster and faster
        const dx = tx - o.x, dy = ty - o.y, dz = tz - o.z
        const d = Math.hypot(dx, dy, dz)
        const sp = 8 + o.t * 30
        if (d < 0.4 || o.t > 2) { o.alive = false; this.mesh.setMatrixAt(i, tmpM.makeScale(0, 0, 0)); o.onArrive?.(); return }
        o.vx += (dx / d * sp - o.vx) * Math.min(1, dt * 10)
        o.vy += (dy / d * sp - o.vy) * Math.min(1, dt * 10)
        o.vz += (dz / d * sp - o.vz) * Math.min(1, dt * 10)
      }
      o.x += o.vx * dt; o.y = Math.max(o.fl + 0.2, o.y + o.vy * dt); o.z += o.vz * dt
      const s = 1 + Math.sin(o.t * 20) * 0.2
      this.mesh.setMatrixAt(i, tmpM.compose(tmpP.set(o.x, o.y, o.z), tmpQ.identity(), tmpS.set(s, s, s)))
    })
    this.mesh.instanceMatrix.needsUpdate = true
  }
}

// rings on the ground: shockwaves (grow, fade) and telegraphs (fill up, then strike)
interface Ring { mesh: THREE.Mesh; fill: THREE.Mesh; alive: boolean; t: number; max: number; r0: number; r1: number; kind: 'wave' | 'warn' }
export class Rings {
  list: Ring[] = []
  constructor(scene: THREE.Scene, n = 40) {
    const rg = new THREE.RingGeometry(0.85, 1, 40).rotateX(-Math.PI / 2)
    const cg = new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2)
    for (let i = 0; i < n; i++) {
      const mesh = new THREE.Mesh(rg, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false }))
      const fill = new THREE.Mesh(cg, new THREE.MeshBasicMaterial({ color: 0xff3b3b, transparent: true, opacity: 0.25, depthWrite: false }))
      mesh.visible = fill.visible = false
      mesh.renderOrder = fill.renderOrder = 2
      scene.add(mesh, fill)
      this.list.push({ mesh, fill, alive: false, t: 0, max: 1, r0: 0, r1: 1, kind: 'wave' })
    }
  }
  get() { return this.list.find((r) => !r.alive) ?? this.list[0] }
  wave(x: number, z: number, r1: number, color: number, time = 0.4, r0 = 0.3) {
    const r = this.get()
    Object.assign(r, { alive: true, t: 0, max: time, r0, r1, kind: 'wave' })
    r.mesh.position.set(x, groundRing(x, z, r1) + 0.08, z)
    ;(r.mesh.material as THREE.MeshBasicMaterial).color.setHex(color)
    r.mesh.visible = true; r.fill.visible = false
    return r
  }
  warn(x: number, z: number, radius: number, time: number) {
    const r = this.get()
    Object.assign(r, { alive: true, t: 0, max: time, r0: radius, r1: radius, kind: 'warn' })
    const gy = groundRing(x, z, radius)
    r.mesh.position.set(x, gy + 0.07, z); r.fill.position.set(x, gy + 0.06, z)
    ;(r.mesh.material as THREE.MeshBasicMaterial).color.setHex(0xff3b3b)
    r.mesh.scale.setScalar(radius)
    r.mesh.visible = r.fill.visible = true
    return r
  }
  update(dt: number) {
    for (const r of this.list) {
      if (!r.alive) continue
      r.t += dt
      const k = Math.min(1, r.t / r.max)
      if (r.kind === 'wave') {
        r.mesh.scale.setScalar(r.r0 + (r.r1 - r.r0) * (1 - (1 - k) * (1 - k)))
        ;(r.mesh.material as THREE.MeshBasicMaterial).opacity = 1 - k
      } else {
        r.fill.scale.setScalar(r.r0 * k)
        ;(r.mesh.material as THREE.MeshBasicMaterial).opacity = 0.6 + Math.sin(r.t * 20) * 0.3
        ;(r.fill.material as THREE.MeshBasicMaterial).opacity = 0.18 + k * 0.25
      }
      if (k >= 1) { r.alive = false; r.mesh.visible = r.fill.visible = false }
    }
  }
}

// a quick crescent where a weapon swings
export class Arcs {
  list: { mesh: THREE.Mesh; t: number; alive: boolean }[] = []
  constructor(scene: THREE.Scene, n = 12) {
    const g = new THREE.RingGeometry(0.6, 1, 18, 1, -0.9, 1.8).rotateX(-Math.PI / 2)
    for (let i = 0; i < n; i++) {
      const mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, side: THREE.DoubleSide, depthWrite: false }))
      mesh.visible = false
      mesh.renderOrder = 3
      scene.add(mesh)
      this.list.push({ mesh, t: 0, alive: false })
    }
  }
  swing(x: number, y: number, z: number, angle: number, size: number, color: number) {
    const a = this.list.find((v) => !v.alive) ?? this.list[0]
    a.alive = true; a.t = 0
    a.mesh.position.set(x, y + ground(x, z), z)
    a.mesh.rotation.set(0, -angle, 0)
    a.mesh.scale.setScalar(size)
    ;(a.mesh.material as THREE.MeshBasicMaterial).color.setHex(color)
    a.mesh.visible = true
  }
  update(dt: number) {
    for (const a of this.list) {
      if (!a.alive) continue
      a.t += dt
      const k = a.t / 0.22
      ;(a.mesh.material as THREE.MeshBasicMaterial).opacity = 1 - k
      a.mesh.scale.multiplyScalar(1 + dt * 2)
      if (k >= 1) { a.alive = false; a.mesh.visible = false }
    }
  }
}

// damage numbers and floating words, as DOM (crisp, bold, cheap at this count)
export class Floaters {
  els: { el: HTMLDivElement; x: number; y: number; z: number; t: number; max: number; alive: boolean; rise: number }[] = []
  constructor(root: HTMLElement, n = 40) {
    for (let i = 0; i < n; i++) {
      const el = document.createElement('div')
      el.className = 'fl'
      el.style.display = 'none'
      root.appendChild(el)
      this.els.push({ el, x: 0, y: 0, z: 0, t: 0, max: 1, alive: false, rise: 1 })
    }
  }
  show(x: number, y: number, z: number, text: string, cls: string, max = 0.8, rise = 1.4) {
    let f = this.els.find((e) => !e.alive)
    if (!f) f = this.els.reduce((a, b) => (a.t > b.t ? a : b))
    f.alive = true; f.t = 0; f.max = max; f.rise = rise
    f.x = x + (Math.random() - 0.5) * 0.5; f.y = y; f.z = z + (Math.random() - 0.5) * 0.3
    f.el.className = 'fl ' + cls
    if (text.charCodeAt(0) === 60) f.el.innerHTML = text; else f.el.textContent = text
    f.el.style.display = ''
  }
  update(dt: number, project: (x: number, y: number, z: number) => [number, number, boolean]) {
    for (const f of this.els) {
      if (!f.alive) continue
      f.t += dt
      if (f.t >= f.max) { f.alive = false; f.el.style.display = 'none'; continue }
      const k = f.t / f.max
      const [sx, sy, ok] = project(f.x, f.y + k * f.rise, f.z)
      if (!ok) { f.el.style.display = 'none'; continue }
      f.el.style.display = ''
      const pop = k < 0.15 ? 0.6 + k / 0.15 * 0.6 : 1.2 - Math.min(0.2, (k - 0.15) * 0.5)
      f.el.style.transform = `translate(${sx}px,${sy}px) translate(-50%,-50%) scale(${pop})`
      f.el.style.opacity = String(k > 0.7 ? 1 - (k - 0.7) / 0.3 : 1)
    }
  }
}

// ── a ribbon behind each striking weapon: points in world space (ground
// included), widest at the head, fading to nothing at the tail; it faces
// the camera
const TRAIL_N = 14
export class Trails {
  list: { mesh: THREE.Mesh; pts: { x: number; y: number; z: number; t: number }[]; on: boolean; width: number }[] = []
  constructor(scene: THREE.Scene, n = 6) {
    for (let i = 0; i < n; i++) {
      const geo = new THREE.BufferGeometry()
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(TRAIL_N * 2 * 3), 3))
      geo.setAttribute('alpha', new THREE.BufferAttribute(new Float32Array(TRAIL_N * 2), 1))
      const idx: number[] = []
      for (let k = 0; k < TRAIL_N - 1; k++) { const a = k * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2) }
      geo.setIndex(idx)
      const mat = new THREE.ShaderMaterial({
        uniforms: { uColor: { value: new THREE.Color() } },
        vertexShader: 'attribute float alpha; varying float vA; void main(){ vA = alpha; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
        fragmentShader: 'uniform vec3 uColor; varying float vA; void main(){ gl_FragColor = vec4(mix(uColor, vec3(1.0), vA * 0.55), vA * 0.85); }',
        transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      })
      const mesh = new THREE.Mesh(geo, mat)
      mesh.frustumCulled = false
      mesh.visible = false
      mesh.renderOrder = 4
      scene.add(mesh)
      this.list.push({ mesh, pts: [], on: false, width: 0.3 })
    }
  }
  // called every frame for trail i: where its head is, and whether it draws now
  feed(i: number, x: number, y: number, z: number, on: boolean, color: number, width: number, time: number) {
    const tr = this.list[i]
    if (!tr) return
    tr.on = on
    tr.width = width
    ;(tr.mesh.material as THREE.ShaderMaterial).uniforms.uColor.value.setHex(color)
    if (on) {
      const last = tr.pts[0]
      if (!last || Math.hypot(last.x - x, last.y - y, last.z - z) > 0.05) tr.pts.unshift({ x, y, z, t: time })
      else { last.t = time }
      if (tr.pts.length > TRAIL_N) tr.pts.length = TRAIL_N
    }
  }
  update(time: number, cam: THREE.Vector3) {
    const life = 0.16
    for (const tr of this.list) {
      while (tr.pts.length && time - tr.pts[tr.pts.length - 1].t > life) tr.pts.pop()
      if (tr.pts.length < 2) { tr.mesh.visible = false; continue }
      tr.mesh.visible = true
      const pos = tr.mesh.geometry.attributes.position as THREE.BufferAttribute
      const al = tr.mesh.geometry.attributes.alpha as THREE.BufferAttribute
      const n = tr.pts.length
      for (let k = 0; k < TRAIL_N; k++) {
        const j = Math.min(k, n - 1)
        const p = tr.pts[j]
        const a = tr.pts[Math.max(0, j - 1)], b = tr.pts[Math.min(n - 1, j + 1)]
        // across the ribbon: the path's direction × the view direction
        tmpP.set(b.x - a.x, b.y - a.y, b.z - a.z)
        tmpS.set(cam.x - p.x, cam.y - p.y, cam.z - p.z)
        tmpP.cross(tmpS).normalize()
        const fade = k >= n ? 0 : (1 - k / (n - 1)) * Math.max(0, 1 - (time - p.t) / life)
        const w = tr.width * (0.25 + 0.75 * fade)
        pos.setXYZ(k * 2, p.x + tmpP.x * w, p.y + tmpP.y * w, p.z + tmpP.z * w)
        pos.setXYZ(k * 2 + 1, p.x - tmpP.x * w, p.y - tmpP.y * w, p.z - tmpP.z * w)
        al.setX(k * 2, fade); al.setX(k * 2 + 1, fade)
      }
      pos.needsUpdate = true; al.needsUpdate = true
    }
  }
}

// ── impact stars: a flat flash that pops where a hit lands (a 4-point star
// with a soft core), and a bigger one for kills
function starTexture() {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const x = c.getContext('2d')!
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 40)
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,0.8)'); g.addColorStop(1, 'rgba(255,255,255,0)')
  x.fillStyle = g; x.fillRect(0, 0, 128, 128)
  x.fillStyle = '#fff'
  x.beginPath()
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2 - Math.PI / 2, r = k % 2 ? 11 : 62
    x.lineTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r)
  }
  x.closePath(); x.fill()
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}
export class Stars {
  list: { s: THREE.Sprite; t: number; max: number; size: number; alive: boolean }[] = []
  constructor(scene: THREE.Scene, n = 24) {
    const tex = starTexture()
    for (let i = 0; i < n; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending }))
      s.visible = false
      s.renderOrder = 6
      scene.add(s)
      this.list.push({ s, t: 0, max: 0.14, size: 1, alive: false })
    }
  }
  pop(x: number, y: number, z: number, color: number, size = 1, time = 0.14) {
    const a = this.list.find((v) => !v.alive) ?? this.list.reduce((m, v) => (v.t / v.max > m.t / m.max ? v : m))
    a.alive = true; a.t = 0; a.max = time; a.size = size
    a.s.position.set(x, y + ground(x, z), z)
    ;(a.s.material as THREE.SpriteMaterial).color.setHex(color)
    ;(a.s.material as THREE.SpriteMaterial).rotation = Math.random() * 0.8 - 0.4
    a.s.visible = true
  }
  update(dt: number) {
    for (const a of this.list) {
      if (!a.alive) continue
      a.t += dt
      const k = a.t / a.max
      if (k >= 1) { a.alive = false; a.s.visible = false; continue }
      const sc = a.size * (k < 0.3 ? 0.4 + (k / 0.3) * 0.9 : 1.3 - (k - 0.3) * 0.5)
      a.s.scale.setScalar(sc)
      ;(a.s.material as THREE.SpriteMaterial).opacity = k < 0.4 ? 1 : 1 - (k - 0.4) / 0.6
    }
  }
}

// One draw for contact shadows and reflected light, including on low quality.
export class Reflections {
  mesh: THREE.InstancedMesh
  constructor(scene: THREE.Scene) {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 96
    const c = canvas.getContext('2d')!
    const gradient = c.createRadialGradient(48,48,0,48,48,48)
    gradient.addColorStop(0,'#030519df')
    gradient.addColorStop(.28,'#080b20bd')
    gradient.addColorStop(.37,'#ffffff87')
    gradient.addColorStop(.52,'#ffffff44')
    gradient.addColorStop(1,'#ffffff00')
    c.fillStyle = gradient
    c.fillRect(0,0,96,96)
    const material = new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(canvas), transparent:true, depthWrite:false})
    this.mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2),material,192)
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = -1
    scene.add(this.mesh)
  }
  add(x:number,z:number,r:number,color:number) {
    const i = this.mesh.count
    if (i >= this.mesh.instanceMatrix.count) return
    this.mesh.setMatrixAt(i,tmpM.makeScale(r*5,1,r*5).setPosition(x,.02,z))
    this.mesh.setColorAt(i,tmpC.setHex(color))
    this.mesh.count++
  }
  update(p:{x:number;z:number},targets:import('./game').Target[]) {
    this.mesh.count=0
    this.add(p.x,p.z,.88,0x24ecff)
    for (const t of targets) {
      if (!t.alive || !t.model.group.visible || t.gate) continue
      const color = t.def.kind === 'env'
        ? t.def.id === 'sapling' ? 0xff307b : t.def.reward.atk ? 0xff9c0e : 0x27dfff
        : t.def.flee ? 0xaaff42 : 0xff1961
      this.add(t.x,t.z,t.def.size,t.flash ? 0xffffff : color)
    }
    this.mesh.instanceMatrix.needsUpdate = true
    this.mesh.instanceColor!.needsUpdate = true
  }
}

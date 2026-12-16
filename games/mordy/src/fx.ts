// Effects, all pooled: particles, absorbed orbs, rings (telegraphs and
// shockwaves), swing arcs, damage numbers.
import * as THREE from 'three'

const tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), tmpS = new THREE.Vector3(), tmpP = new THREE.Vector3(), tmpE = new THREE.Euler()
const tmpC = new THREE.Color()

interface P { alive: boolean; x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number; max: number; size: number; rot: number; spin: number; grav: number }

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
      this.list.push({ alive: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, life: 0, max: 1, size: 1, rot: 0, spin: 0, grav: 0 })
      this.mesh.setMatrixAt(i, tmpM.makeScale(0, 0, 0))
      this.mesh.setColorAt(i, tmpC.set(0xffffff))
    }
    scene.add(this.mesh)
  }
  burst(x: number, y: number, z: number, color: number, count: number, speed = 4, size = 1, grav = 9) {
    for (let k = 0; k < count; k++) {
      const i = this.next = (this.next + 1) % this.list.length
      const p = this.list[i]
      const a = Math.random() * Math.PI * 2, e = Math.random() * 0.9 + 0.2
      const s = speed * (0.4 + Math.random() * 0.8)
      Object.assign(p, { alive: true, x, y, z, vx: Math.cos(a) * s * Math.cos(e), vy: Math.sin(e) * s + 1, vz: Math.sin(a) * s * Math.cos(e), life: 0, max: 0.45 + Math.random() * 0.4, size: size * (0.6 + Math.random() * 0.8), rot: Math.random() * 6, spin: (Math.random() - 0.5) * 18, grav })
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
      if (p.y < 0.05) { p.y = 0.05; p.vy *= -0.3; p.vx *= 0.6; p.vz *= 0.6 }
      p.rot += p.spin * dt
      const s = p.size * (1 - p.life / p.max)
      tmpQ.setFromEuler(tmpE.set(p.rot, p.rot * 0.7, 0))
      this.mesh.setMatrixAt(i, tmpM.compose(tmpP.set(p.x, p.y, p.z), tmpQ, tmpS.set(s, s, s)))
    }
    this.mesh.instanceMatrix.needsUpdate = true
  }
}

// orbs that fly out of a kill and into Mordy
interface Orb { alive: boolean; x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number; onArrive?: () => void }
export class Orbs {
  mesh: THREE.InstancedMesh
  list: Orb[] = []
  constructor(scene: THREE.Scene, n = 80) {
    this.mesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.16, 0), new THREE.MeshBasicMaterial({ color: 0xffffff }), n)
    this.mesh.frustumCulled = false
    for (let i = 0; i < n; i++) { this.list.push({ alive: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, t: 0 }); this.mesh.setMatrixAt(i, tmpM.makeScale(0, 0, 0)); this.mesh.setColorAt(i, tmpC.set(0xffffff)) }
    scene.add(this.mesh)
  }
  spawn(x: number, y: number, z: number, color: number, onArrive?: () => void) {
    let i = this.list.findIndex((o) => !o.alive)
    if (i < 0) { onArrive?.(); return }
    const a = Math.random() * Math.PI * 2
    Object.assign(this.list[i], { alive: true, x, y, z, vx: Math.cos(a) * 4, vy: 5 + Math.random() * 3, vz: Math.sin(a) * 4, t: 0, onArrive })
    this.mesh.setColorAt(i, tmpC.set(color))
    this.mesh.instanceColor!.needsUpdate = true
  }
  update(dt: number, tx: number, ty: number, tz: number) {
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
      o.x += o.vx * dt; o.y = Math.max(0.2, o.y + o.vy * dt); o.z += o.vz * dt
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
    r.mesh.position.set(x, 0.08, z)
    ;(r.mesh.material as THREE.MeshBasicMaterial).color.setHex(color)
    r.mesh.visible = true; r.fill.visible = false
    return r
  }
  warn(x: number, z: number, radius: number, time: number) {
    const r = this.get()
    Object.assign(r, { alive: true, t: 0, max: time, r0: radius, r1: radius, kind: 'warn' })
    r.mesh.position.set(x, 0.07, z); r.fill.position.set(x, 0.06, z)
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
    a.mesh.position.set(x, y, z)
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
    f.el.textContent = text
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

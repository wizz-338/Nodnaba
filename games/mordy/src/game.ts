// The game: Mordy, her toys, every target, bosses' attacks, growth, camera.
import * as THREE from 'three'
import {
  PLAYER, TARGETS, TargetDef, WEAPONS, WeaponId, StatKey, STAT_INFO, MAX_SLOTS, MAX_WEAPON_LV,
  levelMult, levelRange, levelSize, upgradeCost, hitDamage, hurtDamage, SEALS_NEEDED, ZONES, ZoneId,
} from './config'
import { World, GATES, START, GateSpot } from './world'
import { buildMordy, buildTarget, buildWeapon, MordyRig, Model, G } from './models'
import { Particles, Orbs, Rings, Arcs, Floaters } from './fx'
import { sfx } from './audio'
import { SaveData, Settings, writeSave } from './save'
import { Input } from './input'

const rand = (a: number, b: number) => a + Math.random() * (b - a)
const damp = (k: number, dt: number) => 1 - Math.exp(-k * dt)

export class Target {
  def: TargetDef
  x: number; z: number; homeX: number; homeZ: number
  hp: number
  alive = true
  respawnAt = 0
  model: Model
  kx = 0; kz = 0 // knockback
  state: 'idle' | 'chase' | 'return' | 'flee' = 'idle'
  atkT = 0
  windup = 0
  flash = 0
  wobble = 0
  dying = 0
  pop = 0
  wanderT = 0; wx = 0; wz = 0
  aggro = false
  skillT = 4
  skillN = 0
  summoned = 0
  minion = false
  gone = false // minion removed for good
  gate?: GateSpot
  leap: null | { fx: number; fz: number; tx: number; tz: number; t: number; dur: number } = null
  moving = 0
  angle = 0
  active = false
  baseY = 0
  constructor(def: TargetDef, x: number, z: number, model: Model) {
    this.def = def; this.x = this.homeX = x; this.z = this.homeZ = z; this.hp = def.hp; this.model = model
    this.angle = Math.random() * Math.PI * 2
    this.baseY = def.flying ? 0.4 : 0
    this.skillT = rand(3, 5)
  }
}

interface Hazard { kind: 'circle' | 'ring'; x: number; z: number; r: number; t: number; delay: number; dmg: number; speed?: number; max?: number; width?: number; done?: boolean; from: Target }

class WeaponInst {
  id: WeaponId; slot: number; lv: number
  group: THREE.Group
  glow: THREE.MeshLambertMaterial[]
  cd = 0
  striking = false
  t = 0; dur = 0.2
  target: Target | null = null
  hit = false
  hops: Target[] = []; hop = 0
  pos = new THREE.Vector3()
  rest = new THREE.Vector3()
  from = new THREE.Vector3()
  // ghost
  gx = 0; gz = 0; gy = 1.2
  constructor(id: WeaponId, slot: number, lv: number) {
    this.id = id; this.slot = slot; this.lv = lv
    const b = buildWeapon(id)
    this.group = b.group; this.glow = b.glow
  }
}

const STAT_COLOR: Record<StatKey, number> = { maxHp: 0xff5d73, regen: 0x5fe08a, atk: 0xffb340, def: 0x7cc4ff, aspd: 0xffe14a, shards: 0xc58bff }

export interface UIHooks {
  toast(text: string, kind?: string): void
  stats(): void
  slots(): void
  boss(t: Target | null): void
  death(on: boolean): void
  victory(): void
  pulse(stat: StatKey): void
}

export class Game {
  scene = new THREE.Scene()
  camera: THREE.PerspectiveCamera
  renderer: THREE.WebGLRenderer
  world: World
  sun: THREE.DirectionalLight
  mordy: MordyRig
  targets: Target[] = []
  weapons: WeaponInst[] = []
  hazards: Hazard[] = []
  particles: Particles
  orbs: Orbs
  rings: Rings
  arcs: Arcs
  floaters: Floaters
  beads: THREE.InstancedMesh
  save: SaveData
  settings: Settings
  input: Input
  ui!: UIHooks
  p = { x: 0, z: 0, hp: 100, angle: 0, hurtT: 99, dead: false, deadT: 0, inv: 0, atkT: 0, hitT: 0, absorbT: 0, upT: 0, moving: 0, reviveT: 0 }
  time = 0 // game seconds
  freeze = 0 // hit stop
  shakeAmp = 0
  camPos = new THREE.Vector3()
  camLook = new THREE.Vector3()
  hinted = new Set<string>()
  bossShown: Target | null = null
  zone: ZoneId = 'meadow'
  fogColor = new THREE.Color()
  paused = false
  saveT = 0
  private tmpV = new THREE.Vector3()

  constructor(canvas: HTMLCanvasElement, save: SaveData, settings: Settings, input: Input, floatRoot: HTMLElement) {
    this.save = save; this.settings = settings; this.input = input
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: settings.quality === 'high', powerPreference: 'high-performance' })
    this.applyQuality()
    this.renderer.shadowMap.enabled = settings.shadows
    this.renderer.shadowMap.type = THREE.PCFShadowMap
    this.renderer.outputColorSpace = THREE.SRGBColorSpace
    this.camera = new THREE.PerspectiveCamera(38, 1, 1, 160)
    this.world = new World()

    const hemi = new THREE.HemisphereLight(0xeaf6ff, 0x5a6a4a, 1.6)
    this.scene.add(hemi)
    this.sun = new THREE.DirectionalLight(0xfff1d8, 2.2)
    this.sun.castShadow = true
    this.sun.shadow.mapSize.set(settings.quality === 'high' ? 2048 : 1024, settings.quality === 'high' ? 2048 : 1024)
    const sc = this.sun.shadow.camera
    sc.left = -20; sc.right = 20; sc.top = 20; sc.bottom = -20; sc.near = 1; sc.far = 70
    this.sun.shadow.bias = -0.0008
    this.scene.add(this.sun, this.sun.target)
    this.scene.fog = new THREE.Fog(0xbfe9ff, 34, 75)

    this.particles = new Particles(this.scene)
    this.orbs = new Orbs(this.scene)
    this.rings = new Rings(this.scene)
    this.arcs = new Arcs(this.scene)
    this.floaters = new Floaters(floatRoot)
    this.beads = new THREE.InstancedMesh(G('bead', () => new THREE.OctahedronGeometry(0.06, 0)), new THREE.MeshBasicMaterial({ color: 0xffffff }), MAX_SLOTS * 9)
    this.beads.frustumCulled = false
    for (let i = 0; i < MAX_SLOTS * 9; i++) { this.beads.setMatrixAt(i, new THREE.Matrix4().makeScale(0, 0, 0)); this.beads.setColorAt(i, new THREE.Color(0xffffff)) }
    this.scene.add(this.beads)

    this.mordy = buildMordy()
    this.mordy.root.scale.setScalar(1.3)
    this.scene.add(this.mordy.root)
  }

  applyQuality() {
    const dpr = Math.min(devicePixelRatio || 1, this.settings.quality === 'high' ? 2 : 1.25)
    this.renderer.setPixelRatio(dpr)
  }

  // steps of building, so the loading bar can move between them
  buildTerrain() {
    this.scene.add(this.world.buildTerrain())
  }
  buildDecor() {
    for (const o of this.world.buildDecor()) this.scene.add(o)
  }
  buildTargets() {
    const spots = this.world.spawnPoints()
    for (const s of spots) this.addTarget(s.id, s.x, s.z)
    for (const o of this.world.buildProps(spots.map((s) => ({ x: s.x, z: s.z, r: TARGETS[s.id].size })))) this.scene.add(o)
    for (const g of GATES) {
      if (this.save.gates.includes(g.id)) continue
      const t = this.addTarget(g.id, g.x, g.z)
      t.gate = g
      t.model.group.rotation.y = -g.angle
      t.angle = -g.angle
      this.world.setGate(g, true)
    }
    this.p.x = this.save.x; this.p.z = this.save.z
    if (this.world.blocked(this.p.x, this.p.z)) { this.p.x = START.x; this.p.z = START.z }
    this.p.hp = this.save.stats.maxHp
    this.rebuildWeapons()
    this.camPos.set(this.p.x, 22, this.p.z + 13)
  }
  addTarget(id: string, x: number, z: number) {
    const def = TARGETS[id]
    const model = buildTarget(id)
    const t = new Target(def, x, z, model)
    model.group.position.set(x, 0, z)
    model.group.rotation.y = t.angle
    model.group.visible = false
    if (def.kind === 'env' || def.kind === 'gate') model.group.rotation.y = def.kind === 'env' ? Math.random() * 6.28 : 0
    this.scene.add(model.group)
    this.targets.push(t)
    return t
  }

  rebuildWeapons() {
    for (const w of this.weapons) this.scene.remove(w.group)
    this.weapons = []
    this.save.equipped.forEach((id, slot) => {
      if (!id || slot >= this.save.slots) return
      const w = new WeaponInst(id, slot, this.save.weapons[id] ?? 1)
      this.styleWeapon(w)
      w.pos.set(this.p.x, 1, this.p.z)
      w.gx = this.p.x; w.gz = this.p.z
      this.scene.add(w.group)
      this.weapons.push(w)
    })
  }
  styleWeapon(w: WeaponInst) {
    w.group.scale.setScalar(levelSize(w.lv) * (w.id === 'hammer' ? 1.15 : 1))
    const c = new THREE.Color(WEAPONS[w.id].color)
    const e = w.lv >= 9 ? new THREE.Color(0xffc040).multiplyScalar(0.55) : w.lv >= 6 ? c.clone().multiplyScalar(0.45) : w.lv >= 3 ? c.clone().multiplyScalar(0.2) : new THREE.Color(0)
    for (const m of w.glow) if (m.emissive && m.userData.base === undefined) m.userData.base = m.emissive.getHex()
    for (const m of w.glow) m.emissive.copy(e).add(new THREE.Color(m.userData.base ?? 0))
  }

  // ── stats derived
  get stats() { return this.save.stats }
  cdOf(w: WeaponInst) { return WEAPONS[w.id].cd / (1 + Math.min(PLAYER.aspdCap, this.stats.aspd)) }
  rangeOf(w: WeaponInst) { return WEAPONS[w.id].range * levelRange(w.lv) }
  rawOf(w: WeaponInst) { return this.stats.atk * WEAPONS[w.id].mult * levelMult(w.lv) }

  // how hard this target is for Mordy now: seconds to kill (Infinity: hopeless)
  ttk(t: Target) {
    let dps = 0, best = 0
    for (const w of this.weapons) {
      const r = hitDamage(this.rawOf(w), t.def, w.id)
      best = Math.max(best, r.blocked ? 0 : r.dmg)
      let per = r.dmg
      if (w.id === 'hammer' && r.blocked) per = r.dmg
      dps += per / this.cdOf(w)
    }
    if (best <= 1) return Infinity
    return t.hp / Math.max(1, dps)
  }

  // ── main step
  update(dt: number) {
    this.input.update()
    const realDt = dt
    if (this.freeze > 0) { this.freeze -= dt; dt = 0 }
    if (dt > 0) {
      this.time += dt
      this.save.time += dt
      this.updatePlayer(dt)
      this.updateWeapons(dt)
      this.updateTargets(dt)
      this.updateHazards(dt)
    }
    this.animateMordy(realDt)
    this.particles.update(realDt)
    this.orbs.update(realDt, this.p.x, 0.8, this.p.z)
    this.rings.update(dt)
    this.arcs.update(realDt)
    this.updateCamera(realDt)
    this.floaters.update(realDt, (x, y, z) => this.project(x, y, z))
    this.saveT += realDt
    if (this.saveT > 8) { this.saveT = 0; this.persist() }
  }

  persist() {
    this.save.x = Math.round(this.p.x * 10) / 10
    this.save.z = Math.round(this.p.z * 10) / 10
    if (this.p.dead) { this.save.x = START.x; this.save.z = START.z }
    writeSave(this.save)
  }

  project(x: number, y: number, z: number): [number, number, boolean] {
    const v = this.tmpV.set(x, y, z).project(this.camera)
    const el = this.renderer.domElement
    return [(v.x * 0.5 + 0.5) * el.clientWidth, (-v.y * 0.5 + 0.5) * el.clientHeight, v.z < 1 && v.z > -1]
  }

  // ── Mordy
  updatePlayer(dt: number) {
    const p = this.p
    p.inv = Math.max(0, p.inv - dt)
    p.hurtT += dt
    if (p.dead) {
      p.deadT += dt
      if (p.deadT > PLAYER.reviveSeconds) this.revive()
      return
    }
    const maxHp = this.stats.maxHp
    const regen = this.stats.regen * (p.hurtT > PLAYER.calmAfter ? PLAYER.calmRegenMul : 1)
    p.hp = Math.min(maxHp, p.hp + regen * dt)
    const ix = this.input.x, iz = this.input.z
    const mag = Math.min(1, Math.hypot(ix, iz))
    p.moving += ((mag > 0.05 ? 1 : 0) - p.moving) * damp(12, dt)
    if (mag > 0.05) {
      const sp = PLAYER.speed * mag
      let nx = p.x + ix * sp * dt, nz = p.z + iz * sp * dt
      const r = PLAYER.radius
      if (!this.world.free(nx, p.z, r)) nx = p.x
      if (!this.world.free(nx, nz, r)) nz = p.z
      // solid things push Mordy out
      for (const t of this.targets) {
        if (!t.alive || !t.active || t.def.flying || t.def.kind === 'gate') continue
        if (t.def.kind !== 'env' && !t.def.boss && t.def.kind !== 'elite') continue
        const min = t.def.size * 0.85 + r
        const dx = nx - t.x, dz = nz - t.z, d = Math.hypot(dx, dz)
        if (d < min && d > 0.001) {
          const ox = t.x + (dx / d) * min, oz = t.z + (dz / d) * min
          if (this.world.free(ox, oz, r)) { nx = ox; nz = oz }
        }
      }
      p.x = nx; p.z = nz
      const want = Math.atan2(ix, iz)
      let da = want - p.angle
      da = Math.atan2(Math.sin(da), Math.cos(da))
      p.angle += da * damp(14, dt)
    }
    const z = this.world.zoneOf(p.x, p.z)
    if (z !== this.zone) {
      this.zone = z
      this.ui.toast(`${ZONES[z].name}`, 'zone')
    }
  }

  hurt(atk: number, src?: Target) {
    const p = this.p
    if (p.dead || p.inv > 0) return
    const d = hurtDamage(atk, this.stats.def)
    p.hp -= d
    p.hurtT = 0
    p.hitT = 0.25
    this.floaters.show(p.x, 2.4, p.z, `-${fmt(d)}`, 'hurt', 0.7)
    sfx.hurt()
    this.shake(0.12)
    if (p.hp <= 0) this.die()
  }
  die() {
    const p = this.p
    p.dead = true; p.deadT = 0; p.hp = 0
    sfx.death()
    this.ui.death(true)
    for (const t of this.targets) { t.aggro = false; t.windup = 0 }
    this.hazards = []
  }
  revive() {
    const p = this.p
    p.dead = false
    p.x = START.x; p.z = START.z
    p.hp = this.stats.maxHp
    p.inv = 2
    p.reviveT = 0.5
    sfx.revive()
    this.ui.death(false)
    this.particles.burst(p.x, 0.5, p.z, 0xffffff, 24, 5)
    this.rings.wave(p.x, p.z, 3, 0xffffff, 0.5)
  }

  // ── toys
  orbitPoint(slot: number, out: THREE.Vector3) {
    const a = this.time * 0.9 + slot * (Math.PI / 2) + Math.PI / 4
    const r = 1.25
    out.set(this.p.x + Math.cos(a) * r, 1.15 + Math.sin(this.time * 3 + slot) * 0.12, this.p.z + Math.sin(a) * r * 0.85)
    return out
  }
  nearestTarget(range: number, x = this.p.x, z = this.p.z, skip?: Set<Target>) {
    let best: Target | null = null, bd = 1e9
    for (const t of this.targets) {
      if (!t.alive || !t.active || skip?.has(t)) continue
      const d = Math.hypot(t.x - x, t.z - z) - t.def.size
      if (d <= range && d < bd) { bd = d; best = t }
    }
    return best
  }
  updateWeapons(dt: number) {
    const p = this.p
    for (const w of this.weapons) {
      w.cd -= dt
      this.orbitPoint(w.slot, w.rest)
      const def = WEAPONS[w.id]
      if (w.id === 'ghost') { this.updateGhost(w, dt); continue }
      if (!w.striking) {
        w.pos.lerp(w.rest, damp(10, dt))
        if (w.cd <= 0 && !p.dead) {
          const range = this.rangeOf(w)
          if (w.id === 'bell') {
            const r = (def.radius ?? 3.6) * levelRange(w.lv) * (1 + (w.lv - 1) * 0.05)
            if (this.nearestTarget(r)) {
              w.cd = this.cdOf(w)
              w.striking = true; w.t = 0; w.dur = 0.35
              this.rings.wave(p.x, p.z, r, 0xffd700, 0.4)
              this.rings.wave(p.x, p.z, r * 0.7, 0xffffff, 0.3)
              sfx.wave()
              for (const t of this.targets) if (t.alive && t.active && Math.hypot(t.x - p.x, t.z - p.z) - t.def.size <= r) this.damage(t, this.rawOf(w), 'bell')
              p.atkT = 0.2
            }
            continue
          }
          const t = this.nearestTarget(range)
          if (t) {
            w.cd = this.cdOf(w)
            w.striking = true; w.t = 0; w.hit = false; w.target = t
            w.from.copy(w.pos)
            w.dur = w.id === 'glove' ? 0.2 : w.id === 'hammer' ? 0.45 : w.id === 'rod' ? 0.42 : 0
            if (w.id === 'yarn') {
              w.hops = [t]
              const n = (def.chains ?? 3) + Math.floor((w.lv - 1) / 2)
              const seen = new Set([t])
              let last = t
              for (let k = 1; k < n; k++) {
                const nx = this.nearestTarget(4.5, last.x, last.z, seen)
                if (!nx) break
                seen.add(nx); w.hops.push(nx); last = nx
              }
              w.hop = 0
              w.dur = 0.14 * w.hops.length + 0.18
            }
            p.atkT = 0.2
            sfx.swish()
            const ang = Math.atan2(t.x - p.x, t.z - p.z)
            if (!this.input.active) { let da = ang - p.angle; da = Math.atan2(Math.sin(da), Math.cos(da)); p.angle += da * 0.5 }
          }
        }
      }
      if (w.striking) this.strike(w, dt)
      w.group.position.copy(w.pos)
      w.group.rotation.y = this.time * (w.id === 'yarn' && w.striking ? 14 : 1.2) + w.slot
      if (w.id === 'hammer') w.group.rotation.z = w.striking ? -1.2 + Math.min(1, w.t / w.dur) * 2.4 : Math.sin(this.time * 2) * 0.2
    }
    this.updateBeads()
  }
  strike(w: WeaponInst, dt: number) {
    w.t += dt
    const k = Math.min(1, w.t / w.dur)
    const t = w.target
    if (w.id === 'bell') {
      const s = levelSize(w.lv) * (1 + Math.sin(k * Math.PI) * 0.6)
      w.group.scale.setScalar(s)
      w.pos.lerp(w.rest, damp(10, dt))
      if (k >= 1) { w.striking = false; w.group.scale.setScalar(levelSize(w.lv)) }
      return
    }
    if (!t) { w.striking = false; return }
    const raw = this.rawOf(w)
    if (w.id === 'glove' || w.id === 'rod') {
      const tx = t.x, tz = t.z, ty = 0.6 + (t.def.flying ? 1 : 0)
      const out = k < 0.5 ? k / 0.5 : 1 - (k - 0.5) / 0.5
      const e = 1 - (1 - out) * (1 - out)
      w.pos.set(w.rest.x + (tx - w.rest.x) * e, w.rest.y + (ty - w.rest.y) * e, w.rest.z + (tz - w.rest.z) * e)
      if (!w.hit && k >= 0.5) {
        w.hit = true
        this.damage(t, raw, w.id)
        const ang = Math.atan2(tx - this.p.x, tz - this.p.z)
        this.arcs.swing(tx, ty, tz, ang + Math.PI / 2, 0.9 * levelSize(w.lv), WEAPONS[w.id].color)
        if (w.id === 'rod' && t.alive && t.def.kind !== 'env' && t.def.kind !== 'gate' && !t.def.boss) {
          const pull = (WEAPONS.rod.pull ?? 3) * (t.def.kind === 'elite' ? 0.4 : 1)
          const dx = this.p.x - t.x, dz = this.p.z - t.z, d = Math.hypot(dx, dz)
          if (d > 1.5) { t.kx += (dx / d) * pull * 5; t.kz += (dz / d) * pull * 5 }
          t.aggro = true
        }
      }
    } else if (w.id === 'hammer') {
      // up over the target, then down
      const tx = t.x, tz = t.z
      if (k < 0.6) {
        const e = k / 0.6
        w.pos.set(w.from.x + (tx - w.from.x) * e, w.from.y + (3 - w.from.y) * Math.sin(e * Math.PI / 2), w.from.z + (tz - w.from.z) * e)
      } else if (k < 0.75) {
        const e = (k - 0.6) / 0.15
        w.pos.set(tx, 3 - 2.6 * e * e, tz)
      } else {
        w.pos.lerp(w.rest, damp(14, dt))
      }
      if (!w.hit && k >= 0.75) {
        w.hit = true
        this.damage(t, raw, 'hammer', true)
        const sr = (WEAPONS.hammer.splash ?? 1.5) * levelSize(w.lv)
        for (const o of this.targets) if (o !== t && o.alive && o.active && Math.hypot(o.x - tx, o.z - tz) - o.def.size < sr) this.damage(o, raw * 0.5, 'hammer')
        this.rings.wave(tx, tz, sr + 0.6, 0x7fd3ff, 0.3)
        this.particles.burst(tx, 0.2, tz, 0xd8c8a0, 10, 5, 1.2)
        this.shake(0.18)
      }
    } else if (w.id === 'yarn') {
      const hopT = 0.14
      const i = Math.floor(w.t / hopT)
      if (i < w.hops.length) {
        const cur = w.hops[i]
        const prev = i === 0 ? w.from : this.tmpV.set(w.hops[i - 1].x, 0.7, w.hops[i - 1].z)
        const e = (w.t - i * hopT) / hopT
        w.pos.set(prev.x + (cur.x - prev.x) * e, 0.7 + Math.sin(e * Math.PI) * 0.8 + (prev.y - 0.7) * (1 - e), prev.z + (cur.z - prev.z) * e)
        if (i > w.hop - 1 && e > 0.9) {
          w.hop = i + 1
          this.damage(cur, raw * Math.pow(0.85, i), 'yarn')
          this.particles.burst(cur.x, 0.8, cur.z, 0xff6fae, 5, 3, 0.8)
        }
      } else {
        w.pos.lerp(w.rest, damp(16, dt))
      }
    }
    this.particles.list.length && Math.random() < 0.5 && this.particles.burst(w.pos.x, w.pos.y, w.pos.z, WEAPONS[w.id].color, 1, 0.6, 0.6, 0)
    if (k >= 1) { w.striking = false; w.target = null }
  }
  updateGhost(w: WeaponInst, dt: number) {
    const p = this.p
    const hunt = (WEAPONS.ghost.hunt ?? 12) * levelRange(w.lv)
    let t = w.target
    if (!t || !t.alive || Math.hypot(t.x - p.x, t.z - p.z) > hunt + 2) t = w.target = p.dead ? null : this.nearestTarget(hunt)
    let tx: number, tz: number, ty: number
    if (t) { tx = t.x; tz = t.z; ty = 0.9 + (t.def.flying ? 1 : 0) } else { tx = w.rest.x; tz = w.rest.z; ty = w.rest.y + 0.4 }
    const dx = tx - w.gx, dz = tz - w.gz, d = Math.hypot(dx, dz)
    const sp = (t ? 9 : 7) * (1 + (w.lv - 1) * 0.04)
    const reach = t ? t.def.size + 0.6 : 0.2
    if (d > reach) { const m = Math.min(d - reach, sp * dt); w.gx += (dx / d) * m; w.gz += (dz / d) * m }
    w.gy += (ty + Math.sin(this.time * 5) * 0.2 - w.gy) * damp(6, dt)
    w.pos.set(w.gx, w.gy, w.gz)
    if (t && d <= reach + 0.8 && w.cd <= 0) {
      w.cd = this.cdOf(w)
      this.damage(t, this.rawOf(w), 'ghost')
      this.arcs.swing(t.x, ty, t.z, Math.atan2(dx, dz) + Math.PI / 2, 0.8 * levelSize(w.lv), 0xb98cff)
    }
    w.group.position.copy(w.pos)
    w.group.rotation.y = Math.atan2(dx, dz)
    if (Math.random() < 0.3) this.particles.burst(w.gx, w.gy - 0.2, w.gz, 0xb98cff, 1, 0.4, 0.5, -1)
  }
  updateBeads() {
    // the magic thread: beads from Mordy to each toy, sagging a little
    const m = new THREE.Matrix4(), c = new THREE.Color()
    const n = 9
    for (let s = 0; s < MAX_SLOTS; s++) {
      const w = this.weapons.find((v) => v.slot === s)
      for (let i = 0; i < n; i++) {
        const idx = s * n + i
        if (!w || this.p.dead) { this.beads.setMatrixAt(idx, m.makeScale(0, 0, 0)); continue }
        const k = (i + 1) / (n + 1)
        const ax = this.p.x, ay = 0.95, az = this.p.z
        const bx = w.pos.x, by = w.pos.y, bz = w.pos.z
        const sag = Math.sin(k * Math.PI) * (0.35 + Math.hypot(bx - ax, bz - az) * 0.04)
        const sc = w.id === 'ghost' ? 0.7 : 1
        m.makeScale(sc, sc, sc).setPosition(ax + (bx - ax) * k, ay + (by - ay) * k - sag, az + (bz - az) * k)
        this.beads.setMatrixAt(idx, m)
        this.beads.setColorAt(idx, c.setHex(WEAPONS[w.id].color).lerp(new THREE.Color(0xffffff), 0.35))
      }
    }
    this.beads.instanceMatrix.needsUpdate = true
    if (this.beads.instanceColor) this.beads.instanceColor.needsUpdate = true
  }

  // ── hitting things
  damage(t: Target, raw: number, weapon: WeaponId, heavy = false) {
    if (!t.alive) return
    if (t.def.id === 'sealGate' && !SEALS_NEEDED.every((s) => this.save.seals.includes(s))) {
      if (this.hintOnce('seal', 6)) this.ui.toast('🔒 봉인되어 있다. 버섯왕과 협곡 거인의 봉인을 모아야 한다', 'hint')
      this.floaters.show(t.x, t.model.height, t.z, '🔒', 'blocked', 0.6)
      return
    }
    const r = hitDamage(raw, t.def, weapon)
    t.hp -= r.dmg
    t.flash = 0.12
    t.wobble = 0.25
    const y = t.model.height * 0.8 + t.baseY
    this.floaters.show(t.x, y, t.z, r.weak ? `${fmt(r.dmg)}!` : fmt(r.dmg), r.blocked ? 'blocked' : r.weak ? 'weak' : heavy ? 'heavy' : 'dmg', r.weak ? 0.9 : 0.7)
    this.particles.burst(t.x, y * 0.6, t.z, r.blocked ? 0xbfc4cc : t.model.mats[0]?.color.getHex() ?? 0xffffff, r.blocked ? 2 : heavy ? 8 : 4, heavy ? 5 : 3.5, heavy ? 1.2 : 0.8)
    sfx.hit(heavy, r.blocked)
    this.freeze = Math.max(this.freeze, heavy ? 0.06 : 0.018)
    if (t.def.kind === 'mon' || t.def.kind === 'elite') {
      t.aggro = true
      const dx = t.x - this.p.x, dz = t.z - this.p.z, d = Math.hypot(dx, dz) || 1
      const kb = (heavy ? 6 : 2.2) * (t.def.kind === 'elite' ? 0.3 : 1)
      t.kx += (dx / d) * kb; t.kz += (dz / d) * kb
    }
    if (t.def.boss) t.aggro = true
    if (r.blocked && this.hintOnce('hard:' + t.def.id, 0)) {
      const hasHammer = !!this.save.weapons.hammer
      this.ui.toast(hasHammer && t.def.hard && weapon !== 'hammer'
        ? `${t.def.name}: 너무 단단해! 🐟 생선 망치를 장착하거나 ⚔ 공격력을 올리자`
        : `${t.def.name}: 너무 단단해! ⚔ 공격력을 더 올리고 오자`, 'hint')
    }
    if (t.hp <= 0) this.kill(t)
  }
  hintOnce(key: string, every: number) {
    const k = key + ':' + (every ? Math.floor(this.time / every) : 0)
    if (this.hinted.has(k)) return false
    this.hinted.add(k)
    return true
  }

  kill(t: Target) {
    t.alive = false
    t.hp = 0
    t.dying = 0.3
    t.windup = 0
    t.leap = null
    const def = t.def
    t.respawnAt = def.kind === 'gate' || t.minion ? 0 : this.time + def.respawn
    const c = t.model.mats[0]?.color.getHex() ?? 0xffffff
    const big = def.kind === 'elite' || def.boss || def.kind === 'gate'
    this.particles.burst(t.x, t.model.height * 0.5, t.z, c, big ? 50 : 16, big ? 8 : 5, big ? 1.8 : 1.1)
    this.particles.burst(t.x, t.model.height * 0.5, t.z, 0xffffff, big ? 20 : 6, big ? 6 : 4, 0.8)
    this.rings.wave(t.x, t.z, def.size + 1.5, 0xffffff, 0.35)
    sfx.kill()
    if (big) { this.shake(0.5); this.freeze = 0.14; sfx.slam() }
    this.hazards = this.hazards.filter((h) => h.from !== t)
    // what it gives: straight into Mordy
    const mul = t.minion ? 0.3 : 1
    const entries = Object.entries(def.reward) as [StatKey, number][]
    entries.forEach(([k, v], ei) => {
      const amount = round2(v * mul)
      if (!amount) return
      this.stats[k] = round2(this.stats[k] + amount)
      if (k === 'maxHp') this.p.hp += amount
      const n = Math.min(6, big ? 6 : 2 + ei)
      for (let i = 0; i < n; i++) {
        const lastOne = i === n - 1
        this.orbs.spawn(t.x, t.model.height * 0.6, t.z, STAT_COLOR[k], () => {
          this.p.absorbT = 0.3
          sfx.pickup(1 + ei * 0.15 + i * 0.05)
          if (lastOne) {
            this.floaters.show(this.p.x, 2.7 + ei * 0.35, this.p.z, `${STAT_INFO[k].icon} +${statText(k, amount)}`, 'stat', 1.2, 1)
            sfx.stat()
            this.ui.pulse(k)
          }
        })
      }
    })
    this.save.kills[def.id] = (this.save.kills[def.id] ?? 0) + 1
    const first = !this.save.firstKills.includes(def.id)
    if (first && !t.minion) this.save.firstKills.push(def.id)
    // a new slot first, so a toy that drops with it goes straight into it
    const drops = [...(def.drops ?? [])].sort((a, b) => Number(!!b.slot) - Number(!!a.slot))
    for (const d of drops) {
      if (t.minion) break
      const chance = first ? d.first : d.later
      if (Math.random() >= chance) continue
      if (d.weapon) this.giveWeapon(d.weapon, t)
      if (d.slot && this.save.slots < MAX_SLOTS) this.unlockSlot()
      if (d.seal && !this.save.seals.includes(d.seal)) {
        this.save.seals.push(d.seal)
        this.ui.toast(`◆ 고대 봉인 ${this.save.seals.length}/${SEALS_NEEDED.length} 획득`, 'big')
      }
    }
    if (def.kind === 'gate' && t.gate) {
      this.world.setGate(t.gate, false)
      this.save.gates.push(def.id)
      sfx.gate()
      this.ui.toast(`길이 열렸다! ${def.id === 'rockWall' ? '→ 바위 협곡' : def.id === 'sealGate' ? '→ 고대 유적' : '→ 수정 동굴'}`, 'big')
      this.shake(0.6)
    } else if (big) {
      this.ui.toast(`${def.name} 처치!`, 'big')
    }
    if (def.id === 'guardian' && !this.save.cleared) {
      this.save.cleared = true
      sfx.win()
      setTimeout(() => this.ui.victory(), 1500)
    }
    this.ui.stats()
    this.persist()
  }

  giveWeapon(id: WeaponId, from?: Target) {
    const had = this.save.weapons[id]
    const name = WEAPONS[id].name
    if (!had) {
      this.save.weapons[id] = 1
      const free = this.save.equipped.findIndex((e, i) => i < this.save.slots && !e)
      if (free >= 0) this.save.equipped[free] = id
      this.ui.toast(`${WEAPONS[id].icon} ${name} 획득! ${WEAPONS[id].desc}${free < 0 ? ' (슬롯을 눌러 장착)' : ''}`, 'big')
    } else if (had < MAX_WEAPON_LV) {
      this.save.weapons[id] = had + 1
      this.ui.toast(`${WEAPONS[id].icon} ${name} 강화! Lv.${had + 1}`, 'big')
    } else {
      this.stats.shards += 3
      this.ui.toast(`${WEAPONS[id].icon} ${name}은 최대 레벨 → 💎 +3`, 'big')
    }
    if (from) this.orbs.spawn(from.x, 1.5, from.z, WEAPONS[id].color)
    this.celebrate()
    this.rebuildWeapons()
    this.ui.slots()
  }
  unlockSlot() {
    this.save.slots++
    // fill it with a toy not in use
    const owned = (Object.keys(this.save.weapons) as WeaponId[]).filter((w) => !this.save.equipped.includes(w))
    if (owned.length) this.save.equipped[this.save.slots - 1] = owned[0]
    this.ui.toast(`🔓 무기 슬롯 ${this.save.slots}개!`, 'big')
    this.celebrate()
    this.rebuildWeapons()
    this.ui.slots()
  }
  upgrade(id: WeaponId) {
    const lv = this.save.weapons[id]
    if (!lv || lv >= MAX_WEAPON_LV) return false
    const cost = upgradeCost(lv)
    if (this.stats.shards < cost) return false
    this.stats.shards -= cost
    this.save.weapons[id] = lv + 1
    this.celebrate()
    this.rebuildWeapons()
    this.ui.stats(); this.ui.slots()
    this.ui.toast(`${WEAPONS[id].icon} ${WEAPONS[id].name} Lv.${lv + 1}!`, 'big')
    this.persist()
    return true
  }
  equip(slot: number, id: WeaponId | null) {
    if (slot >= this.save.slots) return
    const at = id ? this.save.equipped.indexOf(id) : -1
    if (at >= 0) this.save.equipped[at] = this.save.equipped[slot]
    this.save.equipped[slot] = id
    this.rebuildWeapons()
    this.ui.slots()
    this.persist()
  }
  celebrate() {
    this.p.upT = 1
    sfx.upgrade()
    this.rings.wave(this.p.x, this.p.z, 2.5, 0xffe14a, 0.5)
    this.particles.burst(this.p.x, 1, this.p.z, 0xffe14a, 24, 5, 1, 4)
  }

  shake(a: number) { this.shakeAmp = Math.min(0.9, Math.max(this.shakeAmp, a * this.settings.shake)) }

  // ── everything on the map
  updateTargets(dt: number) {
    const p = this.p
    for (const t of this.targets) {
      if (t.gone) continue
      const d = Math.hypot(t.x - p.x, t.z - p.z)
      t.active = d < 42 || (t.aggro && d < 60)
      const g = t.model.group
      if (!t.alive) {
        if (t.dying > 0) {
          t.dying -= dt
          const k = Math.max(0, t.dying / 0.3)
          g.scale.setScalar(k)
          if (t.dying <= 0) { g.visible = false; if (t.minion) { t.gone = true; this.scene.remove(g) } }
        } else if (t.respawnAt > 0 && this.time >= t.respawnAt && Math.hypot(t.homeX - p.x, t.homeZ - p.z) > 3) {
          this.respawn(t)
        }
        continue
      }
      g.visible = d < 36
      if (!t.active) continue
      this.updateTarget(t, d, dt)
      // draw
      t.flash = Math.max(0, t.flash - dt)
      t.wobble = Math.max(0, t.wobble - dt)
      if (t.pop > 0) t.pop = Math.max(0, t.pop - dt)
      const sc = t.pop > 0 ? 1 - t.pop / 0.4 + Math.sin((1 - t.pop / 0.4) * Math.PI) * 0.25 : 1
      g.scale.set(sc * (1 + t.wobble * 0.3), sc * (1 - t.wobble * 0.25), sc * (1 + t.wobble * 0.3))
      for (const m of t.model.mats) {
        if (m.userData.e === undefined) m.userData.e = m.emissive.getHex()
        if (t.flash > 0) m.emissive.setHex(0xff5050)
        else if (m.emissive.getHex() !== m.userData.e) m.emissive.setHex(m.userData.e)
      }
      let y = t.baseY
      if (t.leap) {
        const k = t.leap.t / t.leap.dur
        y += Math.sin(k * Math.PI) * 4
      }
      g.position.set(t.x, y, t.z)
      if (t.def.kind !== 'env' && t.def.kind !== 'gate') {
        let da = t.angle - g.rotation.y
        da = Math.atan2(Math.sin(da), Math.cos(da))
        g.rotation.y += da * damp(10, dt)
      }
      const atk = t.windup > 0 ? 1 - t.windup / 0.5 : 0
      t.model.anim(this.time + t.homeX, t.moving, Math.max(0, atk))
    }
    // monsters do not stack
    const act = this.targets.filter((t) => t.alive && t.active && (t.def.kind === 'mon' || t.def.kind === 'elite'))
    for (let i = 0; i < act.length; i++) for (let j = i + 1; j < act.length; j++) {
      const a = act[i], b = act[j]
      const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz), min = (a.def.size + b.def.size) * 0.8
      if (d < min && d > 0.001) {
        const push = (min - d) * 0.5
        const nx = dx / d, nz = dz / d
        if (this.world.free(a.x - nx * push, a.z - nz * push, a.def.size * 0.5)) { a.x -= nx * push; a.z -= nz * push }
        if (this.world.free(b.x + nx * push, b.z + nz * push, b.def.size * 0.5)) { b.x += nx * push; b.z += nz * push }
      }
    }
    // the boss bar
    let boss: Target | null = null
    for (const t of this.targets) if (t.alive && (t.def.boss || t.def.kind === 'elite') && t.aggro && Math.hypot(t.x - p.x, t.z - p.z) < 22) boss = t
    if (boss !== this.bossShown) { this.bossShown = boss; this.ui.boss(boss) }
  }

  respawn(t: Target) {
    t.alive = true
    t.hp = t.def.hp
    t.x = t.homeX; t.z = t.homeZ
    t.kx = t.kz = 0
    t.aggro = false
    t.summoned = 0
    t.skillN = 0
    t.pop = 0.4
    t.model.group.visible = true
    t.model.group.position.set(t.x, t.baseY, t.z)
    this.particles.burst(t.x, 0.3, t.z, 0xe8e0c8, 8, 2.5, 0.9)
  }

  moveTarget(t: Target, vx: number, vz: number, dt: number) {
    const r = t.def.size * 0.55
    const nx = t.x + vx * dt, nz = t.z + vz * dt
    if (t.def.flying || this.world.free(nx, t.z, r)) t.x = nx
    if (t.def.flying || this.world.free(t.x, nz, r)) t.z = nz
    if (t.def.flying && this.world.blocked(t.x, t.z) && this.world.dist[this.world.idx(t.x, t.z)] > 3) { t.x -= vx * dt; t.z -= vz * dt }
  }

  updateTarget(t: Target, d: number, dt: number) {
    const def = t.def
    const p = this.p
    if (def.kind === 'env' || def.kind === 'gate') return
    // knockback first
    if (Math.abs(t.kx) + Math.abs(t.kz) > 0.01) {
      this.moveTarget(t, t.kx, t.kz, dt)
      t.kx *= Math.exp(-8 * dt); t.kz *= Math.exp(-8 * dt)
    }
    if (t.leap) { this.updateLeap(t, dt); return }
    const homeD = Math.hypot(t.x - t.homeX, t.z - t.homeZ)
    const leash = def.boss ? 24 : def.kind === 'elite' ? 20 : 16
    const speed = def.speed ?? 2
    const edge = d - def.size - PLAYER.radius
    t.atkT -= dt
    let vx = 0, vz = 0
    if (p.dead) t.aggro = false
    if (def.flee) {
      if (d < (def.aggro ?? 5) && !p.dead) {
        const a = Math.atan2(t.z - p.z, t.x - p.x) + Math.sin(this.time * 2 + t.homeX) * 0.6
        vx = Math.cos(a) * speed; vz = Math.sin(a) * speed
        t.state = 'flee'
      } else if (homeD > 9) { const a = Math.atan2(t.homeZ - t.z, t.homeX - t.x); vx = Math.cos(a) * speed * 0.5; vz = Math.sin(a) * speed * 0.5 }
      else this.wander(t, dt, speed, (x, z) => { vx = x; vz = z })
    } else if (def.atk && !p.dead && (d < (def.aggro ?? 5) || t.aggro) && homeD < leash) {
      t.state = 'chase'
      t.aggro = true
      if (edge > (def.reach ?? 1.2) * 0.7 && t.windup <= 0) {
        const a = Math.atan2(p.z - t.z, p.x - t.x)
        vx = Math.cos(a) * speed; vz = Math.sin(a) * speed
      }
      t.angle = Math.atan2(p.x - t.x, p.z - t.z)
      // a hit: wind up, then strike if Mordy is still there
      if (t.windup > 0) {
        t.windup -= dt
        if (t.windup <= 0) {
          if (edge <= (def.reach ?? 1.2) + 0.6) {
            this.hurt(def.atk, t)
            this.arcs.swing(p.x, 0.8, p.z, t.angle + Math.PI / 2, 1, 0xff5050)
          }
          t.atkT = def.atkCd ?? 1.4
        }
      } else if (edge <= (def.reach ?? 1.2) && t.atkT <= 0) {
        t.windup = 0.5
      }
      if (def.boss || def.kind === 'elite') this.bossSkill(t, d, dt)
    } else {
      if (t.aggro || homeD > 2) {
        t.state = 'return'
        if (homeD > 0.6) { const a = Math.atan2(t.homeZ - t.z, t.homeX - t.x); vx = Math.cos(a) * speed * 1.2; vz = Math.sin(a) * speed * 1.2 }
        if (homeD < 1.5 || homeD > leash + 10) { t.aggro = false; t.hp = def.hp; if (homeD > leash + 10) { t.x = t.homeX; t.z = t.homeZ } }
        t.windup = 0
      } else {
        t.state = 'idle'
        this.wander(t, dt, speed, (x, z) => { vx = x; vz = z })
      }
    }
    const mv = Math.hypot(vx, vz)
    t.moving += ((mv > 0.1 ? Math.min(1, mv / speed) : 0) - t.moving) * damp(10, dt)
    if (mv > 0.1) { this.moveTarget(t, vx, vz, dt); if (t.state !== 'chase') t.angle = Math.atan2(vx, vz) }
  }
  wander(t: Target, dt: number, speed: number, set: (x: number, z: number) => void) {
    t.wanderT -= dt
    if (t.wanderT <= 0) {
      t.wanderT = rand(2, 4.5)
      const a = Math.random() * Math.PI * 2, r = Math.random() * 3
      t.wx = t.homeX + Math.cos(a) * r; t.wz = t.homeZ + Math.sin(a) * r
    }
    const dx = t.wx - t.x, dz = t.wz - t.z, dd = Math.hypot(dx, dz)
    if (dd > 0.3 && t.wanderT < 3) set((dx / dd) * speed * 0.35, (dz / dd) * speed * 0.35)
  }

  // ── bosses and elites: their own attacks, always shown before they land
  bossSkill(t: Target, d: number, dt: number) {
    t.skillT -= dt
    const def = t.def
    const p = this.p
    const hpK = t.hp / def.hp
    // summons at set health
    const summonAt = def.id === 'mushroomKing' ? [0.5, 0.25] : def.id === 'guardian' ? [0.66, 0.33] : def.id === 'wolfAlpha' ? [0.6] : []
    if (t.summoned < summonAt.length && hpK < summonAt[t.summoned]) {
      t.summoned++
      const kind = def.id === 'mushroomKing' ? 'shroomling' : def.id === 'guardian' ? 'wisp' : 'wolf'
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2
        const x = t.x + Math.cos(a) * (def.size + 1.5), z = t.z + Math.sin(a) * (def.size + 1.5)
        if (this.world.blocked(x, z)) continue
        const m = this.addTarget(kind, x, z)
        m.minion = true; m.aggro = true; m.pop = 0.4; m.active = true
        m.model.group.visible = true
        this.particles.burst(x, 0.5, z, 0xc58bff, 10, 3)
      }
      sfx.roar()
      this.ui.toast(`${def.name}이(가) 부하를 불렀다!`, 'hint')
    }
    if (t.skillT > 0 || d > 16) return
    const fast = def.id === 'guardian' && hpK < 0.5
    t.skillN++
    const atk = def.atk ?? 10
    switch (def.id) {
      case 'kingSlime': {
        t.skillT = 5.5
        const tx = p.x, tz = p.z
        t.leap = { fx: t.x, fz: t.z, tx, tz, t: 0, dur: 1.0 }
        this.hazard({ kind: 'circle', x: tx, z: tz, r: 2.6, delay: 1.0, dmg: atk * 1.6, from: t })
        break
      }
      case 'wolfAlpha': {
        t.skillT = 5
        // a lunge through where Mordy stands
        const a = Math.atan2(p.z - t.z, p.x - t.x)
        const tx = p.x + Math.cos(a) * 2, tz = p.z + Math.sin(a) * 2
        t.leap = { fx: t.x, fz: t.z, tx, tz, t: 0, dur: 0.8 }
        this.hazard({ kind: 'circle', x: p.x, z: p.z, r: 2, delay: 0.75, dmg: atk * 1.3, from: t })
        break
      }
      case 'mushroomKing': {
        t.skillT = 4.6
        this.hazard({ kind: 'circle', x: p.x, z: p.z, r: 2.3, delay: 1.1, dmg: atk * 1.2, from: t })
        for (let i = 0; i < 2; i++) { const a = Math.random() * 6.28; this.hazard({ kind: 'circle', x: p.x + Math.cos(a) * 3.5, z: p.z + Math.sin(a) * 3.5, r: 2.3, delay: 1.3, dmg: atk * 1.2, from: t }) }
        sfx.warn()
        break
      }
      case 'canyonTitan': {
        t.skillT = 5.5
        if (t.skillN % 2) this.hazard({ kind: 'ring', x: t.x, z: t.z, r: 0, delay: 0.7, dmg: atk * 1.1, speed: 8, max: 11, width: 1.4, from: t })
        else for (const o of [0, 1]) this.hazard({ kind: 'circle', x: p.x + (o ? rand(-2, 2) : 0), z: p.z + (o ? rand(-2, 2) : 0), r: 2.4, delay: 1.2, dmg: atk * 1.3, from: t })
        sfx.warn()
        break
      }
      case 'spectre': {
        t.skillT = 5
        const a = Math.random() * 6.28
        const nx = p.x + Math.cos(a) * 3.5, nz = p.z + Math.sin(a) * 3.5
        if (!this.world.blocked(nx, nz)) {
          this.particles.burst(t.x, 2, t.z, 0xc9b8ff, 20, 4)
          t.x = nx; t.z = nz
          this.particles.burst(t.x, 2, t.z, 0xc9b8ff, 20, 4)
        }
        this.hazard({ kind: 'circle', x: t.x, z: t.z, r: 3.6, delay: 1.0, dmg: atk * 1.3, from: t })
        break
      }
      case 'guardian': {
        t.skillT = fast ? 3.3 : 4.6
        const k = t.skillN % 3
        if (k === 1) for (let i = 0; i < 3; i++) this.hazard({ kind: 'circle', x: p.x + rand(-1, 1) * i, z: p.z + rand(-1, 1) * i, r: 2.5, delay: 0.9 + i * 0.4, dmg: atk * 1.2, from: t })
        else if (k === 2) this.hazard({ kind: 'ring', x: t.x, z: t.z, r: 0, delay: 0.8, dmg: atk * 1.2, speed: 8, max: 15, width: 1.5, from: t })
        else {
          for (let i = 0; i < 6; i++) { const a = i * 1.047 + this.time; this.hazard({ kind: 'circle', x: t.x + Math.cos(a) * 6, z: t.z + Math.sin(a) * 6, r: 2.2, delay: 1.2, dmg: atk, from: t }) }
          this.hazard({ kind: 'circle', x: p.x, z: p.z, r: 2.2, delay: 1.2, dmg: atk, from: t })
        }
        sfx.warn()
        break
      }
    }
  }
  updateLeap(t: Target, dt: number) {
    const l = t.leap!
    l.t += dt
    const k = Math.min(1, l.t / l.dur)
    const x = l.fx + (l.tx - l.fx) * k, z = l.fz + (l.tz - l.fz) * k
    if (!this.world.blocked(x, z)) { t.x = x; t.z = z }
    t.moving = 1
    if (k >= 1) t.leap = null
  }
  hazard(h: Omit<Hazard, 't'>) {
    const hz: Hazard = { ...h, t: 0 }
    if (hz.kind === 'circle') this.rings.warn(hz.x, hz.z, hz.r, hz.delay)
    else this.rings.warn(hz.x, hz.z, 2.2, hz.delay)
    this.hazards.push(hz)
  }
  updateHazards(dt: number) {
    const p = this.p
    for (const h of this.hazards) {
      h.t += dt
      if (h.kind === 'circle') {
        if (!h.done && h.t >= h.delay) {
          h.done = true
          this.rings.wave(h.x, h.z, h.r + 0.5, 0xff7a4a, 0.35)
          this.particles.burst(h.x, 0.3, h.z, 0xff9a6a, 12, 5, 1)
          sfx.slam()
          this.shake(0.25)
          if (Math.hypot(p.x - h.x, p.z - h.z) < h.r + PLAYER.radius * 0.5) this.hurt(h.dmg)
        }
      } else if (h.t >= h.delay) {
        if (!h.done) {
          h.done = true
          h.r = 0.5
          this.rings.wave(h.x, h.z, h.max!, 0xff7a4a, h.max! / h.speed!, 0.5)
          sfx.slam(); this.shake(0.3)
        }
        const prev = h.r
        h.r += h.speed! * dt
        const pd = Math.hypot(p.x - h.x, p.z - h.z)
        if ((h as any).hit !== true && pd > prev - h.width! / 2 && pd < h.r + h.width! / 2 && h.r <= h.max!) { (h as any).hit = true; this.hurt(h.dmg) }
      }
    }
    this.hazards = this.hazards.filter((h) => (h.kind === 'circle' ? !h.done : h.r < (h.max ?? 0) || !h.done))
  }

  // ── Mordy's moves (all made in code: idle, walk, attack, hit, absorb, level, death, revive)
  animateMordy(dt: number) {
    const m = this.mordy, p = this.p, t = this.time
    m.root.position.set(p.x, 0, p.z)
    p.atkT = Math.max(0, p.atkT - dt)
    p.hitT = Math.max(0, p.hitT - dt)
    p.absorbT = Math.max(0, p.absorbT - dt)
    p.upT = Math.max(0, p.upT - dt)
    p.reviveT = Math.max(0, p.reviveT - dt)
    const mv = p.moving
    if (p.dead) {
      const k = Math.min(1, p.deadT / 0.5)
      m.body.rotation.x = -k * 1.45
      m.body.position.y = 0.25 * k
      m.root.rotation.y = p.angle
      m.legL.rotation.x = m.legR.rotation.x = -k
      return
    }
    m.body.rotation.x = 0
    const bounce = Math.abs(Math.sin(t * 12)) * 0.13 * mv
    let y = bounce
    let spin = 0
    if (p.upT > 0) { const k = 1 - p.upT; y += Math.sin(Math.min(1, k * 1.6) * Math.PI) * 0.9; spin = k < 0.62 ? (k / 0.62) * Math.PI * 2 : 0 }
    m.body.position.y = y
    m.root.rotation.y = p.angle + spin
    const breath = 1 + Math.sin(t * 2.4) * 0.025 * (1 - mv)
    const squash = p.hitT > 0 ? 1 - Math.sin((p.hitT / 0.25) * Math.PI) * 0.15 : 1
    const gulp = p.absorbT > 0 ? 1 + Math.sin((p.absorbT / 0.3) * Math.PI) * 0.1 : 1
    const rev = p.reviveT > 0 ? 1 - p.reviveT / 0.5 : 1
    m.body.scale.set(gulp * (2 - squash) * rev, breath * squash * gulp * rev, gulp * (2 - squash) * rev)
    m.legL.rotation.x = Math.sin(t * 12) * 0.7 * mv
    m.legR.rotation.x = -Math.sin(t * 12) * 0.7 * mv
    const swipe = p.atkT > 0 ? Math.sin((p.atkT / 0.2) * Math.PI) : 0
    m.armL.rotation.x = -Math.sin(t * 12) * 0.6 * mv
    m.armR.rotation.x = Math.sin(t * 12) * 0.6 * mv - swipe * 1.6
    m.armR.rotation.z = swipe * 0.6
    if (p.upT > 0) { m.armL.rotation.z = -2.4; m.armR.rotation.z = 2.4 } else m.armL.rotation.z = 0
    m.tail.rotation.z = Math.sin(t * (mv > 0.2 ? 9 : 2.2)) * (0.25 + mv * 0.2)
    m.tail.rotation.x = -mv * 0.3
    m.flap.rotation.x = 0.3 + mv * 0.9 + Math.sin(t * 14) * 0.25 * mv + Math.sin(t * 2) * 0.05
    m.head.rotation.z = Math.sin(t * 1.3) * 0.04 + (p.absorbT > 0 ? 0.1 : 0)
    m.head.rotation.x = p.absorbT > 0 ? -0.25 : mv * 0.06
    m.tongue.scale.y = 1.05 + Math.sin(t * 6) * 0.08
    const flashing = p.hitT > 0 || (p.inv > 0 && Math.floor(t * 12) % 2 === 0)
    for (const mat of m.mats) {
      const mm = mat as THREE.MeshToonMaterial
      if (mm.userData.e === undefined) mm.userData.e = mm.emissive.getHex()
      mm.emissive.setHex(flashing ? (p.hitT > 0 ? 0x992222 : 0x444444) : mm.userData.e)
    }
    if (p.upT > 0 && Math.random() < 0.5) this.particles.burst(p.x + rand(-0.6, 0.6), 1.2, p.z + rand(-0.6, 0.6), 0xffe14a, 1, 1.5, 0.7, -1)
  }

  // ── camera: quarter view, follows softly
  resize(w: number, h: number) {
    this.renderer.setSize(w, h, false)
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()
  }
  updateCamera(dt: number) {
    const p = this.p
    const portrait = this.camera.aspect < 1
    // keep about 15 units of ground across a phone, a little more on PC
    const fov = THREE.MathUtils.degToRad(this.camera.fov)
    const wantW = portrait ? 11.5 : 21
    const hfov = 2 * Math.atan(Math.tan(fov / 2) * this.camera.aspect)
    const D = portrait ? Math.max(16, wantW / 2 / Math.tan(hfov / 2)) : Math.max(21, wantW / 2 / Math.tan(hfov / 2))
    const pitch = THREE.MathUtils.degToRad(58)
    const tx = p.x, tz = p.z - (portrait ? 0.8 : 0)
    this.camLook.x += (tx - this.camLook.x) * damp(7, dt)
    this.camLook.z += (tz - this.camLook.z) * damp(7, dt)
    this.camLook.y = 0.6
    this.camPos.set(this.camLook.x, this.camLook.y + D * Math.sin(pitch), this.camLook.z + D * Math.cos(pitch))
    this.shakeAmp = Math.max(0, this.shakeAmp - dt * 2.2)
    const s = this.shakeAmp * this.shakeAmp
    this.camera.position.set(this.camPos.x + (Math.random() - 0.5) * s, this.camPos.y + (Math.random() - 0.5) * s, this.camPos.z + (Math.random() - 0.5) * s)
    this.camera.lookAt(this.camLook)
    this.sun.position.set(p.x + 10, 26, p.z + 8)
    this.sun.target.position.set(p.x, 0, p.z)
    // fog and sky blend into each land's colour
    this.fogColor.setHex(ZONES[this.zone].fog)
    const fog = this.scene.fog as THREE.Fog
    fog.color.lerp(this.fogColor, damp(1.5, dt))
    fog.near = D + 8; fog.far = D + 55
    this.scene.background = fog.color
  }

  render() { this.renderer.render(this.scene, this.camera) }
}

export function fmt(n: number) {
  n = Math.round(n)
  if (n >= 1e6) return (n / 1e6).toFixed(n >= 1e7 ? 0 : 1) + 'M'
  if (n >= 1e4) return (n / 1e3).toFixed(n >= 1e5 ? 0 : 1) + 'K'
  return String(n)
}
const round2 = (v: number) => Math.round(v * 1000) / 1000
export function statText(k: StatKey, v: number) {
  if (k === 'aspd') return `${Math.round(v * 1000) / 10}%`
  if (k === 'regen') return `${Math.round(v * 10) / 10}/s`
  return fmt(v)
}

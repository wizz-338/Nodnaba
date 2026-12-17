import * as THREE from 'three'
import { ZONES } from './config'
import { OCC, occlude } from './shaders'
import { World, W, H, X0, Z0, CLIFF, CHASM, WATER, PATHS, ARENA, rng } from './world'

const hex = (n: number) => '#' + n.toString(16).padStart(6, '0')
const pink = 0xff299c
const cyan = 0x34ebff

// Bake pools of light and road paint once. A second, repeating texture keeps
// the steel seams, drainage grilles and rivets crisp even at close range.
function plates() {
  const cv = document.createElement('canvas')
  cv.width = cv.height = 1024
  const c = cv.getContext('2d')!, r = rng(732)
  c.fillStyle = '#485473'
  c.fillRect(0, 0, 1024, 1024)
  for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
    c.save()
    c.translate(i * 256, j * 256)
    c.fillStyle = 'white'
    c.fillRect(3, 3, 252, 252)
    c.fillStyle = 'rgb(210 225 255 / ' + r() + ')'
    c.fillRect(3, 6, 252, 249)
    c.strokeStyle = '#b5c3dd'
    c.lineWidth = 2
    c.strokeRect(11, 11, 236, 236)
    for (const x of [17,239]) for (const y of [17,239]) {
      c.fillStyle = '#697591'
      c.fillRect(x - 2, y - 2, 5, 5)
    }
    if (r() < 0.36) {
      c.fillStyle = '#66738b'
      for (let k = 0; k < 12; k++) c.fillRect(30 + k * 8, 18, 5, 19)
      c.fillRect(192, 227, 42, 5)
    }
    c.restore()
  }
  for (let i = 0; i < 40000; i++) {
    c.fillStyle = 'rgba(48,58,92,0.14)'
    c.fillRect(r()*1024, r()*1024, 1 + r()*6, 1)
  }
  const t = new THREE.CanvasTexture(cv)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(W / 12, H / 12)
  t.anisotropy = 4
  return t
}

type Bridge = { x: number; z: number; angle: number; len: number }
export function cityFloor(world: World, bridges: Bridge[]) {
  const cv = document.createElement('canvas'), S = 14
  cv.width = W * S; cv.height = H * S
  const c = cv.getContext('2d')!, random = rng(347)
  c.scale(S, S)
  c.translate(-X0, -Z0)
  for (let i = 0; i < W*H; i++) {
    const g = world.grid[i], zone = ZONES[world.zoneIds[world.zone[i]]]
    const x = X0 + i % W, z = Z0 + Math.floor(i / W)
    c.fillStyle = g === CLIFF || g === CHASM ? '#080c21' : g === WATER ? '#007994' : hex(zone.ground)
    c.fillRect(x, z, 1, 1)
    if (g === WATER) {
      c.fillStyle = '#2efaff78'
      c.fillRect(x, z + random(), random(), .08)
    }
  }
  c.lineJoin = 'bevel'
  for (const { pts, w } of PATHS) {
    c.beginPath()
    for (const [x,z] of pts) c.lineTo(x,z)
    for (const [width, color] of [[w*3.6,'#121e37'],[w*3.3,'#7f9dbc'],[w*3.16,'#283351']] as const) {
      c.lineWidth = width
      c.strokeStyle = color
      c.stroke()
    }
    c.strokeStyle = '#f7c361'
    c.lineWidth = .1
    c.setLineDash([.9, .6])
    c.stroke()
    c.setLineDash([])
    for (let i = 1; i < pts.length; i += 2) {
      const [x,z] = pts[i], [a,b] = pts[i-1]
      c.save()
      c.translate(x,z)
      c.rotate(Math.atan2(z-b,x-a))
      c.fillStyle = '#d5efff88'
      for (let k = -3; k <= 3; k++) c.fillRect(-1.8, k*.43, 1.35, .22)
      c.restore()
    }
  }
  for (const b of bridges) {
    c.save()
    c.translate(b.x,b.z)
    c.rotate(b.angle)
    c.fillStyle = '#142743'
    c.fillRect(-b.len/2,-1.55,b.len,3.1)
    for (const side of [-1,1]) {
      c.fillStyle = '#42ffff'
      c.fillRect(-b.len/2,side*1.46,b.len,.12)
    }
    c.restore()
  }
  for (const [x,z,r] of [[0,52,5],[-81,-2,7],[81,-2,7],[ARENA.x,ARENA.z,ARENA.r]]) {
    for (const dr of [0,.27,.8]) {
      c.beginPath()
      c.arc(x,z,r+dr,0,Math.PI*2)
      c.strokeStyle = dr === .8 ? '#ffeb77' : '#65edff'
      c.lineWidth = dr === 0 ? .14 : .07
      if (dr === .8) c.setLineDash([.22,.38])
      c.stroke()
      c.setLineDash([])
    }
  }
  c.globalCompositeOperation = 'lighter'
  for (let i = 0; i < W*H; i++) {
    if (world.grid[i] !== CLIFF || world.dist[i] > 1.1 || random() > .18) continue
    const x = X0 + i % W, z = Z0 + Math.floor(i / W)
    const color = hex(random() < .34 ? pink : ZONES[world.zoneIds[world.zone[i]]].neon)
    const grad = c.createRadialGradient(x,z,0,x,z,6)
    grad.addColorStop(0,color+'a0')
    grad.addColorStop(1,color+'00')
    c.fillStyle = grad
    c.fillRect(x-6,z-6,12,12)
  }
  const map = new THREE.CanvasTexture(cv)
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 4
  const geo = new THREE.PlaneGeometry(W,H).rotateX(-Math.PI / 2)
  geo.setAttribute('uv1', geo.attributes.uv)
  const detail = plates()
  detail.channel = 1
  const floor = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ map, lightMap: detail, lightMapIntensity: 0.32 }))
  // Modulate the albedo independently of the baked pools and dynamic shadows.
  floor.material.onBeforeCompile = sh => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      diffuseColor.rgb *= pow(texture2D(lightMap, vLightMapUv).rgb, vec3(1.7));`)
  }
  floor.position.set(X0+W/2,0,Z0+H/2)
  floor.receiveShadow = true
  // Local launch pad uses a separate high-resolution decal.
  const pad = document.createElement('canvas')
  pad.width=pad.height=512
  const ctx = pad.getContext('2d')!
  ctx.translate(256,256)
  ctx.fillStyle = '#071b33e0'
  ctx.beginPath()
  ctx.arc(0,0,238,0,Math.PI*2)
  ctx.fill()
  ctx.shadowBlur=10
  ctx.shadowColor='#13dfff'
  for (const [radius,width,dash] of [[233,3,0],[222,7,37],[206,2,0],[164,12,62],[146,2,0],[90,4,9]]) {
    ctx.beginPath()
    ctx.arc(0,0,radius,0,Math.PI*2)
    ctx.lineWidth=width
    ctx.setLineDash(dash ? [dash,9] : [])
    ctx.strokeStyle = radius === 164 ? '#328dbb' : '#61fdff'
    ctx.stroke()
  }
  ctx.shadowBlur=0
  ctx.fillStyle='#ddff49'
  for (let k=0;k<4;k++) {
    ctx.rotate(Math.PI/2)
    for (let n=-1;n<=1;n++) ctx.fillRect(174,n*14-4,21,8)
  }
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(5.8,5.8).rotateX(-Math.PI/2),
    new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(pad),transparent:true,depthWrite:false}))
  plate.position.set(2,.01,84)
  plate.renderOrder=-2
  const ground = new THREE.Group()
  ground.add(floor,plate)
  return ground
}

// Batch by neighborhood so offscreen towers cost no draw calls.
class Blocks {
  cells = new Map<string, { matrix: THREE.Matrix4; color: number }[]>()
  box(x: number, y: number, z: number, w: number, h: number, d: number, color: number, lit = false, angle = 0) {
    const key = [Number(lit), Math.floor(x/24), Math.floor(z/24)].join('/')
    if (!this.cells.has(key)) this.cells.set(key, [])
    const matrix = new THREE.Matrix4().makeRotationY(angle).scale(new THREE.Vector3(w,h,d)).setPosition(x,y,z)
    this.cells.get(key)!.push({matrix, color})
  }
  build() {
    const group = new THREE.Group()
    const cube = new THREE.BoxGeometry()
    const materials = [new THREE.MeshLambertMaterial(), new THREE.MeshBasicMaterial()]
    for (const m of materials) occlude(m, -.35, true)
    for (const [key, items] of this.cells) {
      const lit = Number(key[0])
      const mesh = new THREE.InstancedMesh(cube, materials[lit], items.length)
      items.forEach(({matrix,color},i) => {
        mesh.setMatrixAt(i,matrix)
        mesh.setColorAt(i,new THREE.Color(color))
      })
      mesh.receiveShadow = !lit
      group.add(mesh)
    }
    return group
  }
}

export function skyline(world: World) {
  const b = new Blocks(), r = rng(801)
  for (let i = 0; i < W*H; i++) {
    if (world.grid[i] !== CLIFF) continue
    const x = X0 + i%W + .5, z = Z0 + Math.floor(i/W) + .5
    const neon = ZONES[world.zoneIds[world.zone[i]]].neon
    const dist = world.dist[i]
    if (dist < 1.6) {
      b.box(x,.43,z,1,.9,1,0x141b38)
      b.box(x,.9,z,1,.09,1,r()>.22 ? neon : 0x28375c,true)
      b.box(x,1,z,.94,.15,.94,0x31446b)
    }
    if (dist < 1.9 || dist > 11 || (x-.5)%3 || (z-.5)%3) continue
    const base = dist < 4 ? 2 : 4
    const h = base + r()*base*1.5
    const col = r() < .3 ? pink : neon
    const width = 2.45+r()*.48
    b.box(x,h/2,z,width,h,width, r() > .45 ? 0x131932 : 0x21294a)
    b.box(x,h,z,width+.08,.14,width+.08,col,true)
    b.box(x,h+.15,z,width,.23,width,0x24335d)
    b.box(x+.25,h+.46,z-.2,1.5,.5,1.4,0x171e39)
    for (let y=1; y<h-.35; y+=.67) {
      b.box(x,y,z,width+.04,.31,width+.04,0x060d22)
      for (let j=-1; j<=1; j++) {
        if (r()>.4) b.box(x+j*.73,y,z+width/2+.03,.56,.19,.03,r()>.4 ? col : 0x5562cb,true)
      }
    }
    if (r()>.55) {
      b.box(x-.6,h+.94,z,.06,1.8,.06,0x152133)
      b.box(x-.6,h+1.87,z,.12,.18,.12,pink,true)
    }
  }
  return b.build()
}

export function streetProps(w: World) {
  const b = new Blocks()
  for (const {x,z,r,zone,kind,tint} of w.props) {
    const neon = tint < .28 ? pink : ZONES[zone].neon
    const height = [1.3,2.2,3.4][kind] * r
    const width = r*1.55
    b.box(x,height/2,z,width,height,width,0x161d39)
    b.box(x,height,z,width+.05,.1,width+.05,neon,true)
    b.box(x,height+.1,z,width,.14,width,0x273252)
    for(let j=-1;j<=1;j++) b.box(x+j*r*.32,height+.18,z,.18*r,.04,r,0x0a102a)
    if (kind === 2) {
      b.box(x,height*.63,z+r*.78,width*.78,height*.58,.06,neon,true)
      for(let j=-1;j<=1;j++) b.box(x,height*.63+j*height*.16,z+r*.84,r*.65,.14,.1,0x151435)
    } else {
      for (const j of [-1,1]) b.box(x+j*width*.44,height/2,z,.12,height,width+.07,0x445779)
      b.box(x,height*.68,z+r*.78,r*.85,.12,.04,neon,true)
    }
  }
  return b.build()
}

export class Rain {
  mesh: THREE.LineSegments
  constructor() {
    const r = rng(12), points: number[] = []
    for (let i = 0; i < 580; i++) {
      const x = r()*32-16, y = r()*14, z = r()*32-16
      points.push(x,y,z,x+.10,y+.48,z)
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position',new THREE.Float32BufferAttribute(points,3))
    this.mesh = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0xa5ddff, transparent:true, opacity:.28, depthWrite:false }))
  }
  update(dt: number) {
    const p = OCC.uPlayer.value
    const pos = this.mesh.geometry.attributes.position
    for (let i=0; i<pos.count; i+=2) {
      let x = pos.getX(i)-dt*2.4, y = pos.getY(i)-dt*14
      if (y<0) y+=14
      if (x< -16) x+=32
      pos.setXY(i,x,y)
      pos.setXY(i+1,x+.1,y+.48)
    }
    pos.needsUpdate = true
    this.mesh.position.set(p.x,0,p.z)
  }
}

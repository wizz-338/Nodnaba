// MORDY: Endless Hunt — all the numbers of the game in one place.
// Tune here; nothing else hard-codes a balance value.

export type StatKey = 'maxHp' | 'regen' | 'atk' | 'def' | 'aspd' | 'shards'
export type WeaponId = 'glove' | 'hammer' | 'rod' | 'yarn' | 'bell' | 'ghost'
export type ZoneId = 'meadow' | 'forest' | 'canyon' | 'cave' | 'ruins'
export type Kind = 'env' | 'mon' | 'elite' | 'boss' | 'gate'

export const PLAYER = {
  maxHp: 100,
  regen: 1, // per second
  atk: 10,
  def: 0,
  aspd: 0, // +% attack speed (0.25 = 25 % faster)
  speed: 6.2, // units per second
  radius: 0.55,
  // regen is this many times faster when nothing hit Mordy for a while
  calmRegenMul: 4,
  calmAfter: 3,
  aspdCap: 1.5,
  reviveSeconds: 2.2,
}

export const STAT_INFO: Record<StatKey, { label: string; color: string }> = {
  maxHp: { label: '최대 체력', color: '#ff5d73' },
  regen: { label: '체력 재생', color: '#5fe08a' },
  atk: { label: '공격력', color: '#ffb340' },
  def: { label: '방어력', color: '#7cc4ff' },
  aspd: { label: '공격 속도', color: '#ffe14a' },
  shards: { label: '수정 조각', color: '#c58bff' },
}

export type Rarity = 'common' | 'rare' | 'epic' | 'legend'
export const RARITY: Record<Rarity, { name: string; color: string }> = {
  common: { name: '일반', color: '#9fb4d0' },
  rare: { name: '희귀', color: '#4aa8ff' },
  epic: { name: '영웅', color: '#b57bff' },
  legend: { name: '전설', color: '#ffb81f' },
}

export interface WeaponDef {
  id: WeaponId
  name: string
  rarity: Rarity
  desc: string
  mult: number // damage = atk × mult × level bonus
  cd: number // seconds between attacks
  range: number
  pierce?: number // part of the armour ignored (0..1)
  splash?: number // radius of a splash around the target
  chains?: number // yarn: targets hit in one throw
  pull?: number // rod: how far a target is pulled
  radius?: number // bell: shockwave radius
  hunt?: number // ghost: how far it looks for prey
  color: number
}

export const WEAPONS: Record<WeaponId, WeaponDef> = {
  glove: {
    id: 'glove', name: '고양이 발 장갑', rarity: 'common', desc: '빠른 근접 연타. 한 마리에 강함',
    mult: 1, cd: 0.4, range: 2.5, color: 0xffb3c7,
  },
  hammer: {
    id: 'hammer', name: '생선 망치', rarity: 'rare', desc: '느리고 무거운 한 방. 단단한 적의 방어 60% 무시',
    mult: 3, cd: 1.25, range: 2.7, pierce: 0.6, splash: 1.6, color: 0x7fd3ff,
  },
  rod: {
    id: 'rod', name: '장난감 낚싯대', rarity: 'rare', desc: '긴 사거리. 멀리 있는 적을 끌어당김',
    mult: 1.3, cd: 1.0, range: 7.5, pull: 3.2, color: 0xffd34a,
  },
  yarn: {
    id: 'yarn', name: '털실 뭉치', rarity: 'epic', desc: '적 사이를 튕기는 연쇄 공격. 무리에 강함',
    mult: 0.9, cd: 0.85, range: 6.5, chains: 3, color: 0xff6fae,
  },
  bell: {
    id: 'bell', name: '고양이 방울', rarity: 'epic', desc: '주기적인 범위 충격파. 주변 전체 공격',
    mult: 1.2, cd: 2.1, range: 3.6, radius: 3.6, color: 0xffd700,
  },
  ghost: {
    id: 'ghost', name: '유령 고양이', rarity: 'legend', desc: '혼자 날아다니며 적을 추적해 공격',
    mult: 1.0, cd: 0.55, range: 1.6, hunt: 12, color: 0xb98cff,
  },
}

export const WEAPON_ORDER: WeaponId[] = ['glove', 'hammer', 'rod', 'yarn', 'bell', 'ghost']
export const MAX_SLOTS = 4
export const MAX_WEAPON_LV = 10
export const levelMult = (lv: number) => 1 + 0.35 * (lv - 1)
export const levelRange = (lv: number) => 1 + 0.05 * (lv - 1)
export const levelSize = (lv: number) => 1 + 0.09 * (lv - 1)
// shards to go from lv to lv + 1
export const upgradeCost = (lv: number) => 2 + lv * 2

export interface Drop {
  weapon?: WeaponId
  slot?: boolean // unlocks one more weapon slot (first kill only)
  seal?: string // a seal of the ruins' gate (first kill only)
  first: number // chance on the first kill
  later: number // chance on every later kill
}

export interface TargetDef {
  id: string
  name: string
  kind: Kind
  zone: ZoneId
  hp: number
  armor: number
  atk?: number // damage of one hit on Mordy
  atkCd?: number
  reach?: number
  speed?: number
  aggro?: number // starts chasing within this distance
  flee?: boolean // runs away from Mordy
  flying?: boolean
  hard?: boolean // the hammer's armour pierce counts
  reward: Partial<Record<StatKey, number>>
  drops?: Drop[]
  respawn: number // seconds
  weak?: WeaponId[] // × 1.6
  resist?: WeaponId[] // × 0.5
  size: number // radius on the ground
  boss?: boolean
}

const T = (d: TargetDef) => d

export const TARGETS: Record<string, TargetDef> = {
  // ── 초원 meadow (start)
  sapling: T({ id: 'sapling', name: '작은 나무', kind: 'env', zone: 'meadow', hp: 30, armor: 0, reward: { maxHp: 6 }, respawn: 14, size: 0.6 }),
  mushroom: T({ id: 'mushroom', name: '야생 버섯', kind: 'env', zone: 'meadow', hp: 45, armor: 0, reward: { atk: 1 }, respawn: 16, size: 0.5 }),
  slime: T({ id: 'slime', name: '슬라임', kind: 'mon', zone: 'meadow', hp: 55, armor: 0, atk: 4, atkCd: 1.4, reach: 1.1, speed: 2.2, aggro: 4.5, reward: { regen: 0.2 }, respawn: 14, size: 0.6 }),
  bunny: T({ id: 'bunny', name: '통통토끼', kind: 'mon', zone: 'meadow', hp: 70, armor: 0, speed: 5.4, flee: true, aggro: 5, reward: { aspd: 0.01 }, respawn: 18, weak: ['rod'], size: 0.5 }),
  beetle: T({ id: 'beetle', name: '장수풍뎅이', kind: 'mon', zone: 'meadow', hp: 170, armor: 6, hard: true, atk: 7, atkCd: 1.5, reach: 1.3, speed: 2.4, aggro: 5, reward: { def: 1 }, respawn: 26, weak: ['hammer'], size: 0.7 }),
  boulder: T({ id: 'boulder', name: '바위', kind: 'env', zone: 'meadow', hp: 220, armor: 10, hard: true, reward: { def: 2 }, respawn: 32, weak: ['hammer'], size: 0.9 }),
  sparkRock: T({ id: 'sparkRock', name: '반짝이는 바위', kind: 'env', zone: 'meadow', hp: 420, armor: 12, hard: true, reward: { def: 3 }, drops: [{ weapon: 'rod', first: 1, later: 0.15 }], respawn: 60, weak: ['hammer'], size: 1.2 }),
  kingSlime: T({ id: 'kingSlime', name: '킹 슬라임', kind: 'elite', zone: 'meadow', hp: 3000, armor: 4, atk: 14, atkCd: 1.6, reach: 2, speed: 2, aggro: 7, reward: { maxHp: 30, regen: 1 }, drops: [{ weapon: 'hammer', first: 1, later: 0.3 }, { slot: true, first: 1, later: 0 }], respawn: 110, size: 1.7 }),

  // ── 버섯 숲 mushroom forest
  toadstool: T({ id: 'toadstool', name: '독버섯', kind: 'env', zone: 'forest', hp: 300, armor: 0, reward: { atk: 2 }, respawn: 18, size: 0.7 }),
  shroomling: T({ id: 'shroomling', name: '버섯돌이', kind: 'mon', zone: 'forest', hp: 380, armor: 4, atk: 12, atkCd: 1.4, reach: 1.2, speed: 2.8, aggro: 5.5, reward: { atk: 3 }, respawn: 22, size: 0.65 }),
  wolf: T({ id: 'wolf', name: '숲 늑대', kind: 'mon', zone: 'forest', hp: 520, armor: 6, atk: 16, atkCd: 1.1, reach: 1.4, speed: 5.4, aggro: 7, reward: { aspd: 0.02 }, respawn: 32, weak: ['yarn'], size: 0.75 }),
  moth: T({ id: 'moth', name: '반딧불 나방', kind: 'mon', zone: 'forest', hp: 320, armor: 0, flying: true, atk: 10, atkCd: 1.3, reach: 1.3, speed: 3.4, aggro: 5, reward: { regen: 0.5 }, respawn: 24, weak: ['rod', 'yarn'], resist: ['hammer'], size: 0.6 }),
  wolfAlpha: T({ id: 'wolfAlpha', name: '늑대 우두머리', kind: 'elite', zone: 'forest', hp: 6000, armor: 10, atk: 28, atkCd: 1.2, reach: 1.9, speed: 5.8, aggro: 8, reward: { aspd: 0.05, maxHp: 40 }, drops: [{ weapon: 'yarn', first: 1, later: 0.25 }], respawn: 140, weak: ['yarn'], size: 1.2 }),
  mushroomKing: T({ id: 'mushroomKing', name: '버섯왕', kind: 'boss', zone: 'forest', hp: 40000, armor: 12, atk: 34, atkCd: 2.2, reach: 2.6, speed: 1.8, aggro: 9, reward: { atk: 25, maxHp: 80 }, drops: [{ weapon: 'bell', first: 1, later: 0.4 }, { slot: true, first: 1, later: 0 }, { seal: 'forest', first: 1, later: 0 }], respawn: 170, size: 2.2, boss: true }),

  // ── 바위 협곡 rocky canyon
  crab: T({ id: 'crab', name: '바위 게', kind: 'mon', zone: 'canyon', hp: 1400, armor: 25, hard: true, atk: 22, atkCd: 1.4, reach: 1.4, speed: 2.6, aggro: 5, reward: { def: 4 }, respawn: 30, weak: ['hammer'], size: 0.85 }),
  goblin: T({ id: 'goblin', name: '고블린 광부', kind: 'mon', zone: 'canyon', hp: 1100, armor: 10, atk: 28, atkCd: 1.3, reach: 1.4, speed: 4, aggro: 6.5, reward: { atk: 6 }, respawn: 34, size: 0.7 }),
  boar: T({ id: 'boar', name: '협곡 멧돼지', kind: 'mon', zone: 'canyon', hp: 1800, armor: 14, atk: 32, atkCd: 1.6, reach: 1.5, speed: 4.6, aggro: 7, reward: { maxHp: 25 }, respawn: 40, weak: ['rod'], size: 0.95 }),
  outcrop: T({ id: 'outcrop', name: '수정 원석', kind: 'env', zone: 'canyon', hp: 900, armor: 28, hard: true, reward: { shards: 1, def: 1 }, respawn: 42, weak: ['hammer'], size: 0.9 }),
  canyonTitan: T({ id: 'canyonTitan', name: '협곡 거인', kind: 'boss', zone: 'canyon', hp: 90000, armor: 35, hard: true, atk: 60, atkCd: 2.4, reach: 3, speed: 2.2, aggro: 9, reward: { def: 20, maxHp: 200 }, drops: [{ slot: true, first: 1, later: 0 }, { seal: 'canyon', first: 1, later: 0 }], respawn: 180, weak: ['hammer'], resist: ['yarn'], size: 2.5, boss: true }),

  // ── 수정 동굴 crystal cave
  bat: T({ id: 'bat', name: '수정 박쥐', kind: 'mon', zone: 'cave', hp: 2600, armor: 10, flying: true, atk: 40, atkCd: 1.1, reach: 1.3, speed: 5.6, aggro: 7, reward: { aspd: 0.025 }, respawn: 28, weak: ['yarn', 'rod'], resist: ['hammer'], size: 0.6 }),
  crystalSlime: T({ id: 'crystalSlime', name: '수정 슬라임', kind: 'mon', zone: 'cave', hp: 3800, armor: 30, hard: true, atk: 36, atkCd: 1.5, reach: 1.2, speed: 2.3, aggro: 5, reward: { regen: 1, shards: 1 }, respawn: 32, weak: ['hammer'], size: 0.75 }),
  golem: T({ id: 'golem', name: '수정 골렘', kind: 'mon', zone: 'cave', hp: 9000, armor: 50, hard: true, atk: 60, atkCd: 2, reach: 1.9, speed: 2, aggro: 6, reward: { shards: 3, def: 5 }, respawn: 55, weak: ['hammer'], resist: ['glove'], size: 1.1 }),
  cluster: T({ id: 'cluster', name: '수정 무더기', kind: 'env', zone: 'cave', hp: 3000, armor: 40, hard: true, reward: { shards: 2 }, respawn: 45, weak: ['hammer'], size: 1 }),
  spectre: T({ id: 'spectre', name: '수정 망령', kind: 'elite', zone: 'cave', hp: 30000, armor: 20, flying: true, atk: 70, atkCd: 1.6, reach: 2, speed: 3.2, aggro: 8, reward: { regen: 2, atk: 15 }, drops: [{ weapon: 'ghost', first: 1, later: 0.3 }], respawn: 150, weak: ['bell'], resist: ['hammer'], size: 1.3 }),

  // ── 고대 유적 ancient ruins
  skeleton: T({ id: 'skeleton', name: '해골 기사', kind: 'mon', zone: 'ruins', hp: 12000, armor: 60, hard: true, atk: 80, atkCd: 1.5, reach: 1.6, speed: 3, aggro: 6.5, reward: { def: 5 }, respawn: 40, weak: ['hammer'], size: 0.75 }),
  wisp: T({ id: 'wisp', name: '도깨비불', kind: 'mon', zone: 'ruins', hp: 8000, armor: 20, flying: true, atk: 70, atkCd: 1.2, reach: 1.4, speed: 4.4, aggro: 7, reward: { atk: 8 }, respawn: 34, weak: ['bell', 'ghost'], resist: ['hammer'], size: 0.6 }),
  gargoyle: T({ id: 'gargoyle', name: '가고일', kind: 'mon', zone: 'ruins', hp: 16000, armor: 55, hard: true, atk: 90, atkCd: 1.8, reach: 1.8, speed: 3.2, aggro: 7, reward: { maxHp: 60 }, respawn: 50, weak: ['hammer', 'rod'], size: 0.95 }),
  urn: T({ id: 'urn', name: '고대 항아리', kind: 'env', zone: 'ruins', hp: 5000, armor: 30, hard: true, reward: { shards: 3, regen: 0.5 }, respawn: 40, size: 0.7 }),
  guardian: T({ id: 'guardian', name: '고대 수호자', kind: 'boss', zone: 'ruins', hp: 900000, armor: 110, hard: true, atk: 120, atkCd: 2.6, reach: 3.4, speed: 2, aggro: 12, reward: { atk: 100, maxHp: 500, def: 30 }, drops: [], respawn: 180, weak: ['hammer', 'bell'], resist: ['yarn'], size: 3, boss: true }),

  // ── gates (one-time: once broken they stay open)
  rockWall: T({ id: 'rockWall', name: '무너진 바위벽', kind: 'gate', zone: 'canyon', hp: 1600, armor: 22, hard: true, reward: { def: 3 }, respawn: 0, weak: ['hammer'], size: 5.6 }),
  bramble: T({ id: 'bramble', name: '거대 가시덤불', kind: 'gate', zone: 'cave', hp: 14000, armor: 30, reward: { regen: 1 }, respawn: 0, weak: ['glove', 'bell'], resist: ['hammer'], size: 5.6 }),
  crystalGate: T({ id: 'crystalGate', name: '수정 장벽', kind: 'gate', zone: 'cave', hp: 12000, armor: 60, hard: true, reward: { shards: 4 }, respawn: 0, weak: ['hammer'], size: 5.6 }),
  sealGate: T({ id: 'sealGate', name: '고대 봉인문', kind: 'gate', zone: 'ruins', hp: 60000, armor: 70, hard: true, reward: { atk: 10 }, respawn: 0, size: 5.6 }),
}

// The seal gate cannot be hurt until both seals are taken.
export const SEALS_NEEDED = ['forest', 'canyon']

export interface ZoneDef {
  id: ZoneId
  name: string
  ground: number // ground colour
  ground2: number // second shade
  ground3: number // patches
  dirt: number // paths
  cliff: number // rock
  top: number // the cover on cliff tops
  top2: number
  fog: number
  tier: number
}

export const ZONES: Record<ZoneId, ZoneDef> = {
  meadow: { id: 'meadow', name: '초원', ground: 0x74bf48, ground2: 0x5aa83c, ground3: 0x98d158, dirt: 0xc99a5c, cliff: 0x9d9a90, top: 0x66b444, top2: 0x4d9a3a, fog: 0xbfe6ff, tier: 1 },
  forest: { id: 'forest', name: '버섯 숲', ground: 0x3f8a48, ground2: 0x2f723e, ground3: 0x6a9a3a, dirt: 0x9a6a3c, cliff: 0x75707e, top: 0x2f7a40, top2: 0x245c34, fog: 0x9fd0c0, tier: 2 },
  canyon: { id: 'canyon', name: '바위 협곡', ground: 0xd39a5e, ground2: 0xbd8048, ground3: 0xe2b474, dirt: 0xa8683a, cliff: 0xb36a3c, top: 0xc29048, top2: 0x9a8c4a, fog: 0xffd9b0, tier: 3 },
  cave: { id: 'cave', name: '수정 동굴', ground: 0x3e4282, ground2: 0x30346c, ground3: 0x584a9c, dirt: 0x2a2a5a, cliff: 0x34305e, top: 0x3a3872, top2: 0x4a3a8c, fog: 0x6a6fb8, tier: 4 },
  ruins: { id: 'ruins', name: '고대 유적', ground: 0x86a85c, ground2: 0x74964c, ground3: 0xa8b070, dirt: 0xc8bc98, cliff: 0x938a74, top: 0x7a9a50, top2: 0x5a7a40, fog: 0xd8d0b0, tier: 5 },
}

// Damage that one hit of `raw` power does to a target.
export function hitDamage(raw: number, def: TargetDef, weapon: WeaponId): { dmg: number; weak: boolean; resist: boolean; blocked: boolean } {
  const weak = !!def.weak?.includes(weapon)
  const resist = !!def.resist?.includes(weapon)
  let r = raw * (weak ? 1.6 : 1) * (resist ? 0.5 : 1)
  const pierce = def.hard ? WEAPONS[weapon].pierce ?? 0 : 0
  const armor = def.armor * (1 - pierce)
  const dmg = Math.max(1, Math.round(r - armor))
  return { dmg, weak, resist, blocked: r - armor < r * 0.2 }
}

// Damage a monster's hit does to Mordy.
export const hurtDamage = (atk: number, def: number) => Math.max(1, Math.round((atk * 50) / (50 + def)))

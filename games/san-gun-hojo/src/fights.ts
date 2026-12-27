// The two fights of the demo, placed in corridor A (world x, depth y; the
// back wall is y 0). Fixed layouts: the same push from the same place always
// ends the same way.
import type { FightDef } from './sim'

// where the king is in S03/S04 (leaning on the pillar, then seated)
export const KING = { x: 1380, y: 44 }

// S03 · 왕에게 닿기. The first blow comes from the man in front.
// Where he goes is the player's choice, and it changes the fight:
//   →  into the commander (both fall: the commander is hurt before he comes)
//   ↗  into the man by the wall
//   ←  past 호조, far down the corridor (time to breathe)
//   ↑ ↓ ↘ ↙ ↖  the wall or the floor's edge: a hard slam
export const S03: FightDef = {
  id: 'S03',
  mode: 'reach',
  length: 1700,
  hojo: { x: 960, y: 110 },
  foes: [
    { role: 'blocker', kind: 'soldier', x: 1050, y: 110, aside: { x: 1000, y: 24 } },
    { role: 'commander', kind: 'commander', x: 1185, y: 104, aside: { x: 1210, y: 26 } },
    { role: 'troop', kind: 'troop', x: 1100, y: 56, aside: { x: 1105, y: 24 } },
    { role: 'troop', kind: 'troop', x: 1245, y: 158, aside: { x: 1240, y: 180 } },
    { role: 'troop', kind: 'troop', x: 1295, y: 120, aside: { x: 1300, y: 180 } },
  ],
  safe: [{ x: KING.x, y: KING.y, r: 64 }],
  firstAt: 1.0,
  lesson: true,
}

// S04 · 한 사람이 남는다. The stranger keeps to 호조's left, the way out.
// The men who gave way stand by the walls.
export const S04: FightDef = {
  id: 'S04',
  mode: 'duel',
  length: 1700,
  hojo: { x: 1260, y: 112 },
  foes: [
    { role: 'stranger', kind: 'stranger', x: 1030, y: 112, aside: { x: 1080, y: 112 } },
    { role: 'troop', kind: 'troop', x: 1000, y: 24 },
    { role: 'troop', kind: 'troop', x: 1210, y: 26 },
    { role: 'troop', kind: 'troop', x: 1105, y: 24 },
    { role: 'troop', kind: 'troop', x: 1240, y: 180 },
    { role: 'troop', kind: 'troop', x: 1300, y: 180 },
  ],
  safe: [{ x: KING.x, y: KING.y, r: 64 }],
  firstAt: 1.2,
}

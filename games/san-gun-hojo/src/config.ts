// Every number the fight is tuned by. World units: the corridor floor is
// `depth` deep (0 = the back wall, depth = the front edge); a person is about
// 104 units tall. One step of 호조's ordinary walk is `step`.
export const C = {
  step: 1 / 60,
  depth: 200,
  walkStep: 44, // 한 걸음
  walkSpeed: 92, // 호조's ordinary walk (S01, S06, after a fight)
  hojo: {
    hp: 6, r: 20, speed: 230,
    parryActive: 0.2,       // keyboard: how long a press of 받아치기 catches a blow
    parryActiveTouch: 0.25, // touch: a little more forgiving
    parryRecover: 0.18,     // a missed parry: stuck this long after the window
    strikeTime: 0.3, strikeHitAt: 0.09, strikeReach: 80, strikeDepth: 36,
    hurtTime: 0.45, invuln: 0.75,
  },
  choose: {
    window: 1.1, windowTouch: 1.4, // real seconds to pick a direction
    slow: 0.05,                     // the world's speed meanwhile
    hitstop: 0.1,                   // the freeze when a blow is caught
    diagGrace: 0.07,                // keys: wait this long for a second arrow (diagonals)
  },
  push: {
    speed: 1400, decel: 3400,       // a man slides about 290
    chain: 0.8,                     // the speed handed to the one it hits
    keep: 0.35,                     // the speed it keeps after hitting
    wallSpeed: 240,                 // faster than this into a wall = a slam
    stop: 50, maxT: 1.1,
    others: 0.3,                    // everyone else's speed while a body flies
  },
  down: 2.3, rise: 0.45,
  attackGap: 0.38,
  kinds: {
    // S03: the one in front, then the commander; the others only stand
    soldier: { hp: 5, r: 21, speed: 120, reach: 78, windup: [0.62, 0.7, 0.58], strike: 0.12, recover: 0.6, cd: [1.0, 1.6], mass: 1, hover: 120 },
    commander: { hp: 8, r: 22, speed: 125, reach: 84, windup: [0.7, 0.52, 0.8, 0.6], strike: 0.12, recover: 0.55, cd: [0.9, 1.4], mass: 1.1, hover: 110 },
    troop: { hp: 99, r: 21, speed: 110, reach: 0, windup: [1], strike: 0.1, recover: 0.5, cd: [9, 9], mass: 1, hover: 0 },
    // S04: the stranger, an equal; never falls, two exchanges
    stranger: { hp: 99, r: 21, speed: 165, reach: 84, windup: [0.56, 0.44, 0.72, 0.5, 0.42, 0.64], strike: 0.12, recover: 0.42, cd: [0.9, 1.6], mass: 1.15, hover: 150 },
  },
  dmg: { domino: 1, wall: 2, strikeDown: 2, strikeOpen: 1 },
  duel: { exchanges: 2, pushesPerExchange: 3, hitsPerExchange: 3, limit: 45, back: 210, apart: 2.2 },
} as const

export type EnemyKind = keyof typeof C.kinds

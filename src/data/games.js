import { MANO_SURVIVOR_HASH, MANO_SURVIVOR_PC_HASH } from '../route'

// One place for a game's name and link, so the GAME menu, NEWS, the ARTIST
// profile and the game itself always agree.
export const GAMES = {
  survivor: {
    title: 'MANO SURVIVOR',
    demo: true,
    href: MANO_SURVIVOR_HASH,
    platform: '모바일 전용 9:16',
  },
  // the same game (the same content, save and updates), played on a PC
  survivorPc: {
    title: 'MANO SURVIVOR',
    demo: true,
    href: MANO_SURVIVOR_PC_HASH,
    platform: 'PC 전용 16:9',
  },
  // MORDY: Endless Hunt — a page of its own (games/mordy/, Three.js), so
  // its link is a real address, not a hash route
  mordy: {
    title: 'MORDY',
    subtitle: 'ENDLESS HUNT',
    demo: true,
    href: './games/mordy/',
    platform: '모바일 · PC',
  },
  warehouse: {
    title: '차별 종족의 불법 무기창고',
    demo: true,
    href: './games/warehouse/',
    platform: '모바일 가로 · PC',
  },
}

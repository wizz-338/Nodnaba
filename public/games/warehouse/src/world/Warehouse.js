// the one hall, as it was published: its size, what stands in it and where
// (world units are the painting's pixels)
export const L = -3344, R = 5016, B = 5720, TOP = 262
export const posts = []
export const DOOR = { x0: 244, x1: 464, y0: 122, y1: 259 }
export const BENCH = { block: [720, 270, 915, 338], stand: [776, 372], scale: [775, 231], board: [843, 372] }
export const SHELVES = {
  A: { block: [1036, 235, 1185, 316], stand: [1110, 350], x: 1111, half: 24.5, floors: [173, 239, 286], foot: 308, box: [1034, 142, 1187, 310] },
  B: { block: [1250, 318, 1390, 399], stand: [1320, 432], x: 1321, half: 23, floors: [263, 322, 363], foot: 386, box: [1252, 232, 1392, 388] },
}
// where parcels are set down before the door
export const SPOTS = [[306, 322], [376, 310], [448, 324], [338, 378], [424, 382]]
export const ORDER_SPOT = [500, 372]
const fixed = [BENCH.block, SHELVES.A.block, SHELVES.B.block]
for (let a = -1; a <= 2; a++) for (let j = 0; j < 5; j++) {
  const u = a * 1672 + (a <= 0 ? 60 : -60), w = 460 + j * 1110, painted = j === 0 && (a === 0 || a === 1)
  fixed.push([u - 53, j === 0 ? 0 : w - 74, u + 53, w + 5])
  if (!painted) posts.push({ u, w, kind: a <= 0 ? 1 : 2, alpha: 1 })
}
export const blocks = fixed

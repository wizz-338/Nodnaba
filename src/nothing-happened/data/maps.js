// Maps are data: layers from the sky to the foreground, objects, and per-era
// overrides, so one place can look different in 2026 and in 2041.
//
// layers (drawn in this order; the spec's layer number in `depth`):
//   scroll  how much it follows the camera (0 = the sky, 1 = the room, >1 = closer)
//   drift   logical pixels per second it moves by itself; tile: repeats sideways
//   window  only seen through the map's window opening
//   front   drawn after the objects and the person
// objects: x, y is the top left corner. `use` makes one interactive:
//   { at, range, label, promptY, action: { type: 'dialogue', id } | { type: 'phone' } }
//   draw: 'curtain' | 'clock' picks a special painter; sway for curtains.

const BEDROOM = {
  id: 'bedroom',
  name: '주인공의 방',
  width: 1200,
  bounds: { min: 40, max: 1160 },
  window: { x: 330, y: 34, w: 381, h: 195 },
  spawn: { sit: 220, stand: 238 },
  lights: [330, 461, 587].map((x) => ({ x, w: x === 330 ? 124 : 119 })), // the panes the sun comes through
  layers: [
    { id: 'sky', depth: 1, art: 'backgrounds/bedroom-2026/sky', y: 0, scroll: 0, window: true },
    { id: 'clouds-far', depth: 2, art: 'backgrounds/bedroom-2026/clouds-far', y: -10, scroll: 0.06, drift: -1.6, tile: true, window: true },
    { id: 'clouds-near', depth: 3, art: 'backgrounds/bedroom-2026/clouds-near', y: -20, scroll: 0.14, drift: -3.6, tile: true, window: true },
    { id: 'city', depth: 4, art: 'backgrounds/bedroom-2026/city', y: 90, scroll: 0.3, tile: true, window: true },
    { id: 'room', depth: 5, art: 'backgrounds/bedroom-2026/room', y: 0, scroll: 1 },
    { id: 'foreground', depth: 7, art: 'backgrounds/bedroom-2026/foreground', y: 0, scroll: 1.3, front: true },
  ],
  objects: [
    { id: 'curtain-left', art: 'objects/curtain-left', x: 300, y: 20, draw: 'curtain', sway: 5, phase: 0 },
    { id: 'curtain-right', art: 'objects/curtain-right', x: 648, y: 20, draw: 'curtain', sway: 4, phase: 1.9 },
    { id: 'window', use: { at: 520, range: 92, label: '창문', promptY: 196, action: { type: 'dialogue', id: 'window' } } },
    { id: 'bed', art: 'objects/bed', x: 24, y: 196 },
    { id: 'nightstand', art: 'objects/nightstand', x: 246, y: 240 },
    { id: 'phone', art: 'objects/phone', x: 262, y: 229, use: { at: 272, range: 40, label: '스마트폰', promptY: 214, action: { type: 'phone' } } },
    { id: 'clock', art: 'objects/clock', x: 752, y: 96, draw: 'clock', use: { at: 770, range: 34, label: '시계', promptY: 88, action: { type: 'dialogue', id: 'clock' } } },
    { id: 'desk', art: 'objects/desk', x: 800, y: 214 },
    { id: 'chair', art: 'objects/chair', x: 822, y: 222 },
    { id: 'sketchbook', art: 'objects/sketchbook', x: 876, y: 222, use: { at: 896, range: 48, label: '스케치북', promptY: 206, action: { type: 'dialogue', id: 'sketchbook' } } },
    { id: 'fridge', art: 'objects/fridge', x: 976, y: 156, use: { at: 1014, range: 44, label: '냉장고 메모', promptY: 148, action: { type: 'dialogue', id: 'fridge' } } },
    { id: 'door', art: 'objects/door', x: 1080, y: 148, use: { at: 1126, range: 44, label: '현관문', promptY: 140, action: { type: 'dialogue', id: 'door' } } },
  ],
  // e.g. 2041: { layers: { sky: { art: 'backgrounds/bedroom-2041/sky' } },
  //              objects: { sketchbook: null, bed: { art: 'objects/bed-2041' } }, add: [ {...} ] }
  eras: { 2026: {} },
}

export const MAPS = { bedroom: BEDROOM }

const override = (list, by = {}) =>
  list.filter((x) => by[x.id] !== null).map((x) => (by[x.id] ? { ...x, ...by[x.id] } : x))

// a map as it looks in one era (an unknown era looks like the base map)
export function resolveMap(map, era) {
  const e = map.eras?.[era] || {}
  return { ...map, ...(e.map || {}), era, layers: override(map.layers, e.layers), objects: [...override(map.objects, e.objects), ...(e.add || [])] }
}

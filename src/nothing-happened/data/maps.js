// Maps are data: layers from the sky to the foreground, objects, and per-era
// overrides, so one place can look different in 2026 and in 2041.
//
// layers (drawn in this order; the spec's layer number in `depth`):
//   scroll  how much it follows the camera (0 = the sky, 1 = the room, >1 = closer)
//   drift   logical pixels per second it moves by itself; tile: repeats sideways
//   window  only seen through the map's window opening
//   front   drawn after the objects and the person
// objects: x, y is the top left corner. `use` makes one interactive:
//   { at, range, label, promptY, do: effects }  (effects and conditions: game/Story.js)
//   item: { id: effects }: what an item in hand does here instead
//   draw: 'curtain' | 'clock' picks a special painter; sway for curtains.
//   states: [{ if, art }]: other pictures once something changed; if: is it there at all.
//   glow: { if, x, y, r }: warm light spreading from it.
// entries: where one stands on coming in, by name. sounds: what is heard here.
// arrive: [{ x, if?, do }]: happens once the person walks past x.

const OUT = { travel: { scene: 'hallway', entry: 'home', light: true } }
// `state` stays (the door has been opened once); `now` is only while one walks through it
const DOOR = [
  {
    when: [
      { if: { is: ['door', 'state', 'open'] }, do: [{ sound: 'door' }, OUT] },
      {
        if: { item: 'door-key' },
        do: [{ talk: 'door-found', then: [{ used: 'door-key' }, { set: ['door', 'state', 'open'] }, { solve: 'going-out' }, { set: ['door', 'now', 'open'] }, { sound: 'door' }, { wait: 1.5, then: [OUT] }] }],
      },
      { if: { flag: 'seen:door' }, do: [{ clue: 'missing-key' }, { talk: 'door-again' }] },
      { do: [{ clue: 'missing-key' }, { talk: 'door' }] },
    ],
  },
]

const BEDROOM = {
  id: 'bedroom',
  name: '주인공의 방',
  width: 1200,
  bounds: { min: 40, max: 1160 },
  window: { x: 330, y: 34, w: 381, h: 195 },
  spawn: { sit: 220, stand: 238 },
  entries: { start: { x: 238, facing: 1 }, door: { x: 1112, facing: -1 } },
  sounds: ['bgm-bedroom', 'wind', 'birds', 'clock', 'car', 'curtain'],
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
    { id: 'window', use: { at: 520, range: 92, label: '창문', promptY: 196, do: [{ talk: 'window' }] } },
    { id: 'shelf', use: { at: 170, range: 46, label: '선반', promptY: 92, do: [{ inspect: 'shelf' }] } },
    { id: 'bed', art: 'objects/bed', x: 24, y: 196, use: { at: 80, range: 42, label: '침대', promptY: 186, do: [{ talk: 'bed' }] } },
    { id: 'nightstand', art: 'objects/nightstand', x: 246, y: 240 },
    { id: 'phone', art: 'objects/phone', x: 262, y: 229, use: { at: 272, range: 40, label: '스마트폰', promptY: 214, do: [{ phone: true }] } },
    { id: 'clock', art: 'objects/clock', x: 752, y: 96, draw: 'clock', use: { at: 770, range: 34, label: '시계', promptY: 88, do: [{ inspect: 'clock' }] } },
    {
      id: 'box', art: 'objects/box', x: 674, y: 226, states: [{ if: { is: ['box', 'state', 'open'] }, art: 'objects/box-open' }],
      use: { at: 702, range: 34, label: '오래된 보관함', promptY: 226, do: [{ inspect: 'box' }] },
    },
    {
      id: 'desk', art: 'objects/desk', x: 800, y: 214, states: [{ if: { is: ['desk', 'drawer', 'open'] }, art: 'objects/desk-open' }],
      use: { at: 836, range: 36, label: '책상', promptY: 204, do: [{ inspect: 'desk' }], item: { 'brass-key': [{ inspect: 'desk' }, { click: 'drawer' }] } },
    },
    { id: 'desk-book', art: 'objects/desk-book', x: 838, y: 229 },
    { id: 'chair', art: 'objects/chair', x: 822, y: 222 },
    { id: 'sketchbook', art: 'objects/sketchbook', x: 876, y: 222, use: { at: 896, range: 40, label: '스케치북', promptY: 206, do: [{ inspect: 'sketchbook' }] } },
    { id: 'fridge', art: 'objects/fridge', x: 976, y: 156, use: { at: 1014, range: 44, label: '냉장고 메모', promptY: 148, do: [{ inspect: 'fridge' }] } },
    {
      id: 'door', art: 'objects/door', x: 1080, y: 148, states: [{ if: { is: ['door', 'now', 'open'] }, art: 'objects/door-open' }],
      glow: { if: { is: ['door', 'now', 'open'] }, x: 1126, y: 222, r: 420 },
      use: { at: 1126, range: 44, label: '현관문', promptY: 140, do: DOOR, item: { 'door-key': DOOR } },
    },
  ],
  // e.g. 2041: { layers: { sky: { art: 'backgrounds/bedroom-2041/sky' } },
  //              objects: { sketchbook: null, bed: { art: 'objects/bed-2041' } }, add: [ {...} ] }
  eras: { 2026: {} },
}

const HALLWAY = {
  id: 'hallway',
  name: '건물 복도',
  width: 960,
  bounds: { min: 40, max: 796 },
  window: { x: 452, y: 52, w: 181, h: 163 },
  spawn: { stand: 112 },
  entries: { start: { x: 112, facing: 1 }, home: { x: 112, facing: 1 } },
  sounds: ['bgm-bedroom', 'wind', 'birds', 'life', 'car'],
  lights: [{ x: 452, w: 87 }, { x: 546, w: 87 }],
  layers: [
    { id: 'sky', depth: 1, art: 'backgrounds/bedroom-2026/sky', y: 0, scroll: 0, window: true },
    { id: 'clouds-far', depth: 2, art: 'backgrounds/bedroom-2026/clouds-far', y: -14, scroll: 0.06, drift: -1.6, tile: true, window: true },
    { id: 'clouds-near', depth: 3, art: 'backgrounds/bedroom-2026/clouds-near', y: -34, scroll: 0.14, drift: -3.6, tile: true, window: true },
    { id: 'city', depth: 4, art: 'backgrounds/bedroom-2026/city', y: 74, scroll: 0.3, tile: true, window: true },
    { id: 'room', depth: 5, art: 'backgrounds/hallway-2026/room', y: 0, scroll: 1 },
  ],
  objects: [
    { id: 'home-door', art: 'objects/door', x: 50, y: 140, use: { at: 96, range: 46, label: '우리 집', promptY: 132, do: [{ sound: 'door' }, { travel: { scene: 'bedroom', entry: 'door' } }] } },
    { id: 'neighbour', art: 'objects/door-neighbour', x: 290, y: 140, use: { at: 336, range: 46, label: '이웃집', promptY: 132, do: [{ talk: 'neighbour' }] } },
    { id: 'window', use: { at: 542, range: 80, label: '창문', promptY: 170, do: [{ talk: 'hall-window' }] } },
    { id: 'stairs', use: { at: 790, range: 34, label: '계단', promptY: 196, do: [{ talk: 'stairs', then: [{ panel: 'ending' }] }] } },
  ],
  arrive: [{ x: 772, if: { not: { flag: 'episode1:end' } }, do: [{ flag: 'episode1:end' }, { talk: 'stairs', then: [{ panel: 'ending' }] }] }],
  eras: { 2026: {} },
}

export const MAPS = { bedroom: BEDROOM, hallway: HALLWAY }

const override = (list, by = {}) =>
  list.filter((x) => by[x.id] !== null).map((x) => (by[x.id] ? { ...x, ...by[x.id] } : x))

// a map as it looks in one era (an unknown era looks like the base map)
export function resolveMap(map, era) {
  const e = map.eras?.[era] || {}
  return { ...map, ...(e.map || {}), era, layers: override(map.layers, e.layers), objects: [...override(map.objects, e.objects), ...(e.add || [])] }
}

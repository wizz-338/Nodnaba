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
// Since DEV 0.0.3 (outside):
//   height, floorY: a map taller than the screen, and where the feet are
//   camera: { y, deadZone, lookAhead, follow } (data/gameConfig.js CAMERA)
//   scrollY on a layer: how much it moves up and down (default: as `scroll`)
//   npcs: who is about (data/npcs.js); emitters: sounds with a place, heard
//         louder nearer: { sound, x, range, every: [a, b] seconds }
//   exits: ways on, some for later versions (to: null = not yet)
//   outdoor: the light is the sky's (systems/AtmosphereSystem.js OutdoorAir)
// `{era}` in a picture's name is the era the map is shown in.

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
  entries: { start: { x: 112, facing: 1 }, home: { x: 112, facing: 1 }, stairs: { x: 762, facing: -1 } },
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
    // DEV 0.0.3: the stairs go down to the street (they used to end episode 1 here)
    {
      id: 'stairs',
      use: {
        at: 790,
        range: 34,
        label: '계단 내려가기',
        promptY: 196,
        do: [
          {
            when: [
              { if: { flag: 'street:been' }, do: [{ travel: { scene: 'neighborhood', entry: 'building', dark: true } }] },
              { do: [{ flag: 'episode1:end' }, { flag: 'street:been' }, { talk: 'stairs', then: [{ travel: { scene: 'neighborhood', entry: 'building', dark: true } }] }] },
            ],
          },
        ],
      },
    },
  ],
  eras: { 2026: {} },
}

// ---- DEV 0.0.3: the street outside, 2026-12-18, a winter morning
// The world is 2400 x 480; the screen sees 640 x 360 of it, from y 120 down
// (from y 0 when looking up at the sky). Pictures: assets/temp/backgrounds/neighborhood-2026.
const N = 'backgrounds/neighborhood-{era}/'
const FLOOR = 446
const look = (id) => [{ inspect: id }]

const NEIGHBORHOOD = {
  id: 'neighborhood', // the same place in every era: only `eras` differ
  name: '동네 골목',
  width: 2400,
  height: 480,
  floorY: FLOOR,
  outdoor: true,
  camera: { y: 120, top: -210, deadZone: 18, lookAhead: 40 },
  bounds: { min: 64, max: 2350 },
  spawn: { stand: 300 },
  entries: { start: { x: 300, facing: 1 }, building: { x: 300, facing: 1 }, store: { x: 1224, facing: -1 } },
  sounds: ['bgm-street', 'wind-winter', 'car'],
  emitters: [
    { sound: 'chime', x: 1222, range: 300, every: [13, 25] }, // the shop's door
    { sound: 'bag', x: 1300, range: 220, every: [17, 32] },
    { sound: 'voices', x: 1180, range: 460, every: [9, 18] }, // grandma and the owner, chatting now and then
    { sound: 'playground', x: 1790, range: 560, every: [8, 15] },
    { sound: 'bird', x: 1560, range: 640, every: [5, 11] }, // the bare tree
    { sound: 'bird', x: 260, range: 520, every: [9, 17] },
    { sound: 'traffic', x: 2420, range: 1500, every: [6, 13] }, // the big road
  ],
  npcs: ['grandma', 'owner', 'worker', 'walker', 'child', 'guardian'],
  exits: [
    { id: 'building', x: 298, to: 'hallway' },
    { id: 'alley', x: 556, to: null }, // the inner alley: a later version
    { id: 'store', x: 1222, to: 'convenience_store' }, // inside the shop (DEV 0.0.4)
    { id: 'bus', x: 2300, to: null }, // the bus: a later version
  ],
  layers: [
    { id: 'sky', depth: 1, art: `${N}sky`, y: 0, scroll: 0 },
    { id: 'clouds-far', depth: 2, art: `${N}clouds-far`, y: 24, scroll: 0.03, drift: -1.1, tile: true },
    { id: 'clouds-near', depth: 3, art: `${N}clouds-near`, y: -28, scroll: 0.1, drift: -2.6, tile: true },
    { id: 'mountains', depth: 4, art: `${N}mountains`, y: 168, scroll: 0.15, tile: true },
    { id: 'far', depth: 5, art: `${N}far`, y: 242, scroll: 0.35, tile: true },
    { id: 'villas', depth: 6, art: `${N}villas`, y: 190, scroll: 0.75 },
    { id: 'street', depth: 7, art: `${N}street`, y: 0, scroll: 1 },
    { id: 'foreground', depth: 9, art: `${N}foreground`, y: 352, scroll: 1.15, front: true },
  ],
  objects: [
    { id: 'building', use: { at: 298, range: 32, label: '꽃잎빌라 입구', promptY: 352, do: [{ sound: 'door' }, { travel: { scene: 'hallway', entry: 'stairs' } }] } },
    { id: 'mailbox', use: { at: 374, range: 18, label: '우편함', promptY: 360, do: look('mailbox') } },
    { id: 'alley', use: { at: 556, range: 22, label: '안쪽 골목', promptY: 350, do: [{ talk: 'alley' }] } },
    { id: 'pole-notice', use: { at: 610, range: 16, label: '전봇대 공고문', promptY: 316, do: look('pole-notice') } },
    { id: 'laundry-sign', use: { at: 730, range: 30, label: '세탁소 간판', promptY: 290, do: look('laundry-sign') } },
    { id: 'store-door', use: { at: 1224, range: 18, label: '편의점 들어가기', promptY: 342, do: [{ sound: 'chime' }, { travel: { scene: 'convenience_store', entry: 'door' } }] } },
    { id: 'boxes', use: { at: 1305, range: 18, label: '상자', promptY: 386, do: look('boxes') } },
    { id: 'bicycle', art: 'objects/bicycle', x: 1410, y: FLOOR - 46, use: { at: 1442, range: 22, label: '자전거', promptY: 386, do: look('bicycle') } },
    { id: 'pots', art: 'objects/pots', x: 1486, y: FLOOR - 42, use: { at: 1520, range: 20, label: '화분', promptY: 390, do: look('pots') } },
    { id: 'bench', art: 'objects/bench', x: 1566, y: FLOOR - 34, use: { at: 1598, range: 20, label: '벤치', promptY: 398, do: look('bench') } },
    { id: 'umbrella', art: 'objects/umbrella', x: 1634, y: FLOOR - 46, use: { at: 1644, range: 12, label: '두고 간 우산', promptY: 388, do: look('umbrella') } },
    { id: 'sky', use: { at: 1690, range: 22, label: '하늘 보기', promptY: 330, do: [{ gaze: true }] } },
    { id: 'swing', use: { at: 1900, range: 24, label: '그네', promptY: 360, do: look('swing') } },
    { id: 'car', art: 'objects/car', x: 2016, y: FLOOR - 64, use: { at: 2090, range: 30, label: '주차된 차', promptY: 370, do: [{ talk: 'car' }] } },
    { id: 'bus-sign', use: { at: 2300, range: 26, label: '버스정류장 표지판', promptY: 316, do: look('bus-sign') } },
  ],
  // toward the bus stop: the end of what this version has, never a forced stop
  arrive: [{ x: 2262, if: { not: { flag: 'street:bus' } }, do: [{ flag: 'street:bus' }, { talk: 'bus-stop', then: [{ notice: 'dev-end' }] }] }],
  // Only 2026 exists. 2029, 2033, 2037 and 2041 will be added here as
  // { layers: {...}, objects: {...}, add: [...], npcs: [...] } with their own
  // pictures (backgrounds/neighborhood-2033/...); data/events.js says what the
  // morning of 2026 should change in them.
  eras: { 2026: {} },
}

// ---- DEV 0.0.4: inside the corner shop, the same winter morning (EPISODE 03)
// A small shop that has been there for decades, not a chain. 960 x 360; the
// street shows through the front window (the street's own pictures, so the
// sky outside is the same sky). Pictures: assets/temp/backgrounds/store-2026.
const S = 'backgrounds/store-2026/'
const STORE_FLOOR = 322
const RADIO_X = 690
const LEAVE = [{ sound: 'chime' }, { travel: { scene: 'neighborhood', entry: 'store' } }]
// the owner says goodbye once a visit; leaving is never kept back by anything
const STORE_EXIT = [
  {
    when: [
      { if: { is: ['store-door', 'now', 'bid'] }, do: LEAVE },
      { if: { radio: 'fixed' }, do: [{ set: ['store-door', 'now', 'bid'] }, { talk: 'owner-bye-fixed', then: LEAVE }] },
      { do: [{ set: ['store-door', 'now', 'bid'] }, { talk: 'owner-bye', then: LEAVE }] },
    ],
  },
]
const askFirst = (then) => [{ when: [{ if: { flag: 'store:permission' }, do: then }, { do: [{ talk: 'store-shelf-ask' }] }] }]

const CONVENIENCE_STORE = {
  id: 'convenience_store',
  name: '모퉁이 편의점',
  width: 960,
  floorY: STORE_FLOOR,
  bounds: { min: 70, max: 930 },
  window: { x: 136, y: 46, w: 164, h: 150 },
  spawn: { stand: 100 },
  entries: { start: { x: 100, facing: 1 }, door: { x: 100, facing: 1 } },
  sounds: ['fridge', 'heater', 'clock-store'],
  radio: { x: RADIO_X, range: 760 }, // where its sound comes from
  emitters: [
    { sound: 'paper', x: 735, range: 260, every: [14, 26] }, // the owner, turning a page
    { sound: 'goods', x: 400, range: 300, every: [19, 34] },
    { sound: 'bag', x: 600, range: 260, every: [23, 40] },
  ],
  lights: [{ x: 136, w: 80 }, { x: 220, w: 80 }],
  layers: [
    { id: 'sky', depth: 1, art: `${N.replace('{era}', '2026')}sky`, y: -60, scroll: 0, window: true },
    { id: 'outside', depth: 2, art: `${S}outside`, y: 30, scroll: 0.85, window: true },
    { id: 'room', depth: 5, art: `${S}room`, y: 0, scroll: 1 },
  ],
  npcs: ['owner'],
  objects: [
    { id: 'store-door', use: { at: 100, range: 30, label: '밖으로 나가기', promptY: 150, do: STORE_EXIT } },
    { id: 'store-window', use: { at: 220, range: 44, label: '창밖', promptY: 186, do: [{ talk: 'store-window' }] } },
    { id: 'store-clock', use: { at: 318, range: 10, label: '벽시계', promptY: 70, do: [{ talk: 'store-clock' }] } },
    { id: 'store-shelf', use: { at: 385, range: 30, label: '과자 진열대', promptY: 170, do: [{ inspect: 'store-shelf' }] } },
    { id: 'store-photo', use: { at: 446, range: 12, label: '벽에 걸린 사진', promptY: 76, do: [{ inspect: 'store-photo' }] } },
    { id: 'battery-rack', use: { at: 494, range: 18, label: '건전지 진열대', promptY: 150, do: [{ inspect: 'battery-rack' }] } },
    { id: 'schedule', use: { at: 540, range: 14, label: '방송 안내표', promptY: 92, do: [{ inspect: 'schedule' }] } },
    { id: 'register', use: { at: 590, range: 14, label: '금전등록기', promptY: 160, do: [{ talk: 'store-register' }] } },
    {
      id: 'radio', art: 'objects/radio', x: RADIO_X - 22, y: 199,
      states: [{ if: { radio: 'playing' }, art: 'objects/radio-on' }],
      use: { at: RADIO_X, range: 16, label: '라디오', promptY: 172, do: [{ inspect: 'radio' }] },
    },
    { id: 'ledger', use: { at: 736, range: 16, label: '장부와 영수증', promptY: 186, do: [{ inspect: 'ledger' }] } },
    { id: 'toolbox', use: { at: 778, range: 12, label: '계산대 아래 공구함', promptY: 252, do: askFirst([{ inspect: 'toolbox' }]) } },
    // the counter's front: before the owner (who is behind it), behind the player
    { id: 'counter', art: `${S}counter`, x: 548, y: 228, front: true },
    { id: 'fridge', use: { at: 828, range: 24, label: '음료 냉장고', promptY: 120, do: [{ talk: 'store-fridge' }] } },
    { id: 'calendar', use: { at: 868, range: 10, label: '달력', promptY: 96, do: [{ talk: 'store-calendar' }] } },
    { id: 'heater', use: { at: 892, range: 10, label: '전기난로', promptY: 236, do: [{ talk: 'store-heater' }] } },
    { id: 'coffee-corner', use: { at: 916, range: 14, label: '난로 옆 탁자', promptY: 210, do: [{ inspect: 'coffee-corner' }] } },
  ],
  eras: { 2026: {} },
}

export const MAPS = { bedroom: BEDROOM, hallway: HALLWAY, neighborhood: NEIGHBORHOOD, convenience_store: CONVENIENCE_STORE }
export const ERAS = ['2026', '2029', '2033', '2037', '2041'] // planned; only 2026 has a map yet

const override = (list, by = {}) =>
  list.filter((x) => by[x.id] !== null).map((x) => (by[x.id] ? { ...x, ...by[x.id] } : x))

const inEra = (x, era) => (x.art?.includes('{era}') ? { ...x, art: x.art.replaceAll('{era}', era) } : x)

// a map as it looks in one era (an unknown era looks like the base map)
export function resolveMap(map, era) {
  const e = map.eras?.[era] || {}
  return {
    ...map,
    ...(e.map || {}),
    era,
    layers: override(map.layers, e.layers).map((l) => inEra(l, era)),
    objects: [...override(map.objects, e.objects), ...(e.add || [])].map((o) => inEra(o, era)),
    npcs: e.npcs || map.npcs || [],
  }
}

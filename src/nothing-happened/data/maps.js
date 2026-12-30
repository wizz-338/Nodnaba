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
  // DEV 0.0.8: the same room that night (EPISODE 07). The room's own pictures stay; the game
  // lights it as it runs (scenes/BedroomScene.js: the moon, the string lights, the lamps).
  // Everything at home is optional: one can go straight to bed.
  times: {
    night: {
      map: { sounds: ['room-night', 'clock', 'city-far'], light: 'room', name: '주인공의 방 (밤)' },
      layers: {
        sky: { art: 'backgrounds/bedroom-2026-night/sky' },
        'clouds-far': { art: 'backgrounds/bedroom-2026-night/clouds-far', drift: -0.9 },
        'clouds-near': { art: 'backgrounds/bedroom-2026-night/clouds-near', drift: -1.8 },
        city: { art: 'backgrounds/bedroom-2026-night/city' },
      },
      objects: {
        window: { use: { at: 520, range: 92, label: '창문', promptY: 196, do: [{ talk: 'night-window' }] } },
        bed: { use: { at: 80, range: 42, label: '침대', promptY: 186, do: [{ talk: 'night-bed' }] } },
        phone: { use: { at: 272, range: 40, label: '스마트폰', promptY: 214, do: [{ talk: 'night-phone' }] } },
        desk: { use: { at: 836, range: 36, label: '책상', promptY: 204, do: [{ talk: 'night-desk' }], item: { 'brass-key': [{ inspect: 'desk' }, { click: 'drawer' }] } } },
        sketchbook: { use: { at: 896, range: 40, label: '스케치북', promptY: 206, do: [{ talk: 'night-sketchbook' }] } },
        fridge: { use: { at: 1014, range: 44, label: '냉장고', promptY: 148, do: [{ talk: 'night-fridge' }] } },
      },
      add: [
        { id: 'curtains-closed', art: 'objects/curtains-closed', x: 296, y: 20, if: { is: ['room', 'curtain', 'closed'] } },
        { id: 'coat', art: 'objects/coat-on-chair', x: 822, y: 222, if: { is: ['room', 'coat', 'hung'] } },
        { id: 'bag', art: 'objects/bag-down', x: 938, y: 272, if: { is: ['room', 'bag', 'down'] } },
        { id: 'coat-hang', if: { not: { is: ['room', 'coat', 'hung'] } }, use: { at: 850, range: 10, label: '외투 걸기', promptY: 200, do: [{ act: ['coat'] }] } },
        { id: 'bag-drop', if: { not: { is: ['room', 'bag', 'down'] } }, use: { at: 952, range: 10, label: '가방 내려놓기', promptY: 220, do: [{ act: ['bag'] }] } },
        { id: 'light-switch', art: 'objects/light-switch', x: 1058, y: 150, use: { at: 1062, range: 14, label: '방 불 스위치', promptY: 140, do: [{ act: ['switch'] }] } },
      ],
    },
  },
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
  // DEV 0.0.8: coming home. The hall light is on; outside the window, the town at night
  times: {
    night: {
      map: { sounds: ['room-night', 'city-far'], light: 'hall' },
      layers: {
        sky: { art: 'backgrounds/bedroom-2026-night/sky' },
        'clouds-far': { art: 'backgrounds/bedroom-2026-night/clouds-far', drift: -0.9 },
        'clouds-near': { art: 'backgrounds/bedroom-2026-night/clouds-near', drift: -1.8 },
        city: { art: 'backgrounds/bedroom-2026-night/city' },
      },
      objects: {
        neighbour: { use: { at: 336, range: 46, label: '이웃집', promptY: 132, do: [{ talk: 'night-neighbour' }] } },
        window: { use: { at: 542, range: 80, label: '창문', promptY: 170, do: [{ talk: 'night-hall-window' }] } },
      },
    },
  },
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
  entries: { start: { x: 300, facing: 1 }, building: { x: 300, facing: 1 }, store: { x: 1224, facing: -1 }, 'bus-stop': { x: 2310, facing: -1 } },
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
    { id: 'bus', x: 2300, to: 'bus_stop' }, // the bus stop (DEV 0.0.5)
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
    { id: 'bus-sign', use: { at: 2280, range: 16, label: '버스정류장 표지판', promptY: 316, do: look('bus-sign') } },
    { id: 'to-bus-stop', use: { at: 2334, range: 18, label: '버스정류장으로', promptY: 340, do: [{ travel: { scene: 'bus_stop', entry: 'street' } }] } },
  ],
  // toward the bus stop: a thought once, then on round the corner (DEV 0.0.5:
  // the makers' note that ended DEV 0.0.3 and 0.0.4 here is gone)
  arrive: [{ x: 2262, if: { not: { flag: 'street:bus' } }, do: [{ flag: 'street:bus' }, { talk: 'bus-stop' }] }],
  // Only 2026 exists. 2029, 2033, 2037 and 2041 will be added here as
  // { layers: {...}, objects: {...}, add: [...], npcs: [...] } with their own
  // pictures (backgrounds/neighborhood-2033/...); data/events.js says what the
  // morning of 2026 should change in them.
  eras: { 2026: {} },
  // DEV 0.0.8: the same street that night (EPISODE 07). Nothing has moved; the light has.
  // Pictures: backgrounds/neighborhood-2026-night (scripts/nothing-happened-night.py).
  times: {
    night: {
      map: {
        air: 'night',
        playerArt: 'characters/protagonist-night',
        sounds: ['wind-night', 'city-far'],
        emitters: [
          { sound: 'steps-far', x: 900, range: 900, every: [18, 34] },
          { sound: 'door-far', x: 1700, range: 800, every: [26, 48] },
          { sound: 'chime', x: 1222, range: 300, every: [30, 52] },
          { sound: 'traffic', x: 2420, range: 1500, every: [12, 24] },
        ],
        arrive: [],
      },
      layers: Object.fromEntries(['sky', 'clouds-far', 'clouds-near', 'mountains', 'far', 'villas', 'street', 'foreground'].map((k) => [k, { art: `backgrounds/neighborhood-2026-night/${k}` }])),
      objects: {
        // in at the door: home (the way back is a memory, once)
        building: {
          use: {
            at: 298,
            range: 32,
            label: '꽃잎빌라 입구',
            promptY: 352,
            do: [{ when: [{ if: { not: { flag: 'home:in' } }, do: [{ flag: 'home:in' }, { memory: 'memory_road_back_home' }, { event: ['event_evening_routine_2026', 'home'] }] }] }, { sound: 'door' }, { travel: { scene: 'hallway', entry: 'stairs' } }],
          },
        },
        alley: { use: { at: 556, range: 22, label: '안쪽 골목', promptY: 350, do: [{ talk: 'night-alley' }] } },
        'laundry-sign': { use: { at: 730, range: 30, label: '세탁소 간판', promptY: 290, do: [{ talk: 'night-laundry' }] } },
        boxes: { use: { at: 1305, range: 18, label: '편의점 앞', promptY: 386, do: [{ talk: 'night-store-front' }] } },
        bench: { use: { at: 1598, range: 20, label: '벤치', promptY: 398, do: [{ talk: 'night-bench' }] } },
        umbrella: { use: { at: 1644, range: 12, label: '두고 간 우산', promptY: 388, do: [{ talk: 'night-umbrella' }] } },
        sky: { use: { at: 1690, range: 22, label: '하늘 보기', promptY: 330, do: [{ gaze: { line: 'night-sky-line' } }] } },
        swing: { use: { at: 1900, range: 24, label: '그네', promptY: 360, do: [{ talk: 'night-swing' }] } },
        car: { use: { at: 2090, range: 30, label: '주차된 차', promptY: 370, do: [{ talk: 'night-car' }] } },
        'to-bus-stop': { use: { at: 2334, range: 18, label: '버스정류장 쪽', promptY: 340, do: [{ talk: 'night-bus-stop' }] } },
      },
      // fewer people out: grandma on her way in, someone home from work, the neighbour's walk
      npcs: ['grandma', 'worker', 'walker'],
      npcAt: {
        grandma: {
          art: 'characters/grandma-night',
          home: { x: 470, facing: -1 },
          area: [440, 520],
          speed: 9,
          base: 'look',
          routine: [{ look: [3, 6] }, { wait: [2, 4] }, { wander: [450, 505] }, { look: [4, 7] }, { wait: [1, 3] }],
          talk: [
            {
              when: [
                { if: { flag: 'night:grandma' }, do: [{ talk: 'grandma-night-again' }] },
                { if: { event: ['event_grandmother_photo_2026', 'completed'] }, do: [{ flag: 'night:grandma' }, { talk: 'grandma-night-thanks' }] },
                { if: { talked: ['grandma', 1] }, do: [{ flag: 'night:grandma' }, { talk: 'grandma-night-hello' }] },
                { do: [{ flag: 'night:grandma' }, { talk: 'grandma-night-stranger' }] },
              ],
            },
          ],
        },
        worker: {
          art: 'characters/worker-night',
          home: { x: 2150, facing: -1 },
          area: [340, 2260],
          routine: [{ walk: 360 }, { wait: [8, 12] }, { walk: 1180 }, { look: [2, 3] }, { walk: 2240 }, { wait: [10, 16] }],
          talk: [{ talk: 'worker-night' }],
        },
        walker: {
          art: 'characters/walker-night',
          home: { x: 1480, facing: 1 },
          area: [1100, 1980],
          routine: [{ wander: [1450, 1700] }, { look: [4, 7] }, { wander: [1200, 1400] }, { look: [3, 6] }, { wait: [2, 4] }],
          talk: [{ talk: 'walker-night' }],
        },
      },
    },
  },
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
// DEV 0.0.8: at closing time, a word on the way out (once a visit)
const STORE_EXIT_NIGHT = [{ when: [{ if: { is: ['store-door', 'now', 'bid'] }, do: LEAVE }, { do: [{ set: ['store-door', 'now', 'bid'] }, { talk: 'owner-night-leave', then: LEAVE }] }] }]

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
  // DEV 0.0.8: the same shop at closing time. The morning's radio and ledger stay as they
  // were left (fixed or not, solved or not): nothing is undone, nothing is asked again.
  times: {
    night: {
      map: { light: 'shop', emitters: [{ sound: 'goods', x: 400, range: 300, every: [16, 30] }, { sound: 'paper', x: 735, range: 260, every: [20, 34] }] },
      layers: {
        sky: { art: 'backgrounds/neighborhood-2026-night/sky' },
        outside: { art: 'backgrounds/store-2026-night/outside' },
      },
      objects: {
        'store-door': { use: { at: 100, range: 30, label: '밖으로 나가기', promptY: 150, do: STORE_EXIT_NIGHT } },
        'store-window': { use: { at: 220, range: 44, label: '창밖', promptY: 186, do: [{ talk: 'night-store-window' }] } },
        'store-shelf': { use: { at: 385, range: 30, label: '과자 진열대', promptY: 170, do: [{ talk: 'store-shelf-night' }] } },
        'battery-rack': { use: { at: 494, range: 18, label: '건전지 진열대', promptY: 150, do: [{ talk: 'store-rack-night' }] } },
        radio: { use: { at: RADIO_X, range: 16, label: '라디오', promptY: 172, do: [{ when: [{ if: { radio: 'fixed' }, do: [{ talk: 'radio-night-on' }] }, { do: [{ talk: 'radio-night-off' }] }] }] } },
        ledger: { use: { at: 736, range: 16, label: '장부', promptY: 186, do: [{ when: [{ if: { event: ['event_store_ledger_2026', 'completed'] }, do: [{ talk: 'ledger-night-done' }] }, { do: [{ talk: 'ledger-night-open' }] }] }] } },
        toolbox: null,
        'coffee-corner': { use: { at: 916, range: 14, label: '난로 옆 탁자', promptY: 210, do: [{ talk: 'store-corner-night' }] } },
      },
      add: [{ id: 'store-mop', art: 'objects/store-mop', x: 136, y: STORE_FLOOR - 58, use: { at: 150, range: 10, label: '대걸레', promptY: 252, do: [{ talk: 'store-mop' }] } }],
      // the owner behind the counter: at closing time his own talk (data/dialogue-night.js)
      npcAt: {
        owner: {
          talk: [{ when: [{ if: { not: { event: ['event_night_store_2026', 'not_started'] } }, do: [{ talk: 'owner-night-again' }] }, { do: [{ talk: 'owner-night' }] }] }],
        },
      },
    },
  },
}

// ---- DEV 0.0.5: the bus stop on the big road, the 23, the company's stop (EPISODE 04)
// The bus stop: 1600 x 480, wider and more open than the street; the same sky
// and clouds (the street's pictures) over a road the buses really stop on. The
// road and what is across it are drawn before the buses, the pavement and the
// shelter after (the `hook` layer: scenes/BusStopScene.js draws the buses and cars).
const B = 'backgrounds/busstop-2026/'
const STOP_FLOOR = 446
const passOn = (n, what) => [{ pass: n }, { append: ['event_bus_route_2026', 'waiting', what] }]
const BUS_STOP = {
  id: 'bus_stop',
  name: '꽃잎빌라 앞 정류장',
  width: 1600,
  height: 480,
  floorY: STOP_FLOOR,
  outdoor: true,
  camera: { y: 120, top: -230, deadZone: 18, lookAhead: 40 },
  bounds: { min: 40, max: 1560 },
  spawn: { stand: 90 },
  entries: { start: { x: 90, facing: 1 }, street: { x: 90, facing: 1 } },
  sounds: ['bgm-street', 'wind-winter', 'car'],
  emitters: [
    { sound: 'traffic', x: 800, range: 1400, every: [7, 13] },
    { sound: 'voices', x: 900, range: 520, every: [10, 19] },
    { sound: 'bird', x: 300, range: 600, every: [11, 20] }, // the street tree
    { sound: 'footstep', x: 1100, range: 400, every: [6, 12] },
  ],
  // where a bus stops (its front door is by the pole); see systems/BusSystem.js
  bus: { stop: 1020, door: 990, back: 842, length: 330, from: -420, to: 2100, roadY: 404 },
  npcs: ['grandpa', 'uni-student', 'commuter-woman', 'commuter-man', 'schoolkid'],
  exits: [{ id: 'street', x: 40, to: 'neighborhood' }],
  layers: [
    { id: 'sky', depth: 1, art: `${N}sky`, y: 0, scroll: 0 },
    { id: 'clouds-far', depth: 2, art: `${N}clouds-far`, y: 16, scroll: 0.03, drift: -1.1, tile: true },
    { id: 'clouds-near', depth: 3, art: `${N}clouds-near`, y: -40, scroll: 0.1, drift: -2.6, tile: true },
    { id: 'mountains', depth: 4, art: `${N}mountains`, y: 176, scroll: 0.15, tile: true },
    { id: 'far', depth: 5, art: `${B}apartments`, y: 196, scroll: 0.3, tile: true },
    { id: 'across', depth: 6, art: `${B}across`, y: 150, scroll: 0.7 },
    { id: 'road', depth: 7, art: `${B}road`, y: 0, scroll: 1 },
    { id: 'buses', depth: 8, hook: 'buses' },
    { id: 'stop', depth: 9, art: `${B}stop`, y: 0, scroll: 1 },
    { id: 'glare', depth: 9.5, hook: 'glare' },
    { id: 'foreground', depth: 10, art: `${B}front`, y: 400, scroll: 1.15, front: true },
  ],
  objects: [
    { id: 'to-street', use: { at: 54, range: 22, label: '골목으로', promptY: 340, do: [{ travel: { scene: 'neighborhood', entry: 'bus-stop' } }] } },
    { id: 'stop-tree', use: { at: 300, range: 26, label: '가로수', promptY: 380, do: [...passOn(0.5, 'look:tree'), { talk: 'stop-tree' }] } },
    { id: 'stop-ad', use: { at: 520, range: 30, label: '광고판', promptY: 330, do: [...passOn(0.5, 'look:ad'), { inspect: 'stop-ad' }] } },
    { id: 'route-map', use: { at: 662, range: 20, label: '노선 안내도', promptY: 330, do: [...passOn(0.5, 'look:route-map'), { inspect: 'route-map' }] } },
    { id: 'wallet-spot', if: { all: [{ not: { item: 'wallet' } }, { not: { event: ['event_lost_wallet_2026', 'returned'] } }] }, art: 'objects/wallet', x: 724, y: STOP_FLOOR - 9,
      use: { at: 730, range: 10, label: '벤치 아래', promptY: 372, do: [{ when: [{ if: { event: ['event_lost_wallet_2026', 'left'] }, do: [{ talk: 'wallet-again' }] }, { do: [{ talk: 'wallet-found' }] }] }] } },
    { id: 'stop-bench', use: { at: 800, range: 18, label: '벤치', promptY: 382, do: [{ when: [{ if: { event: ['event_waiting_together_2026', ['not_started', 'declined']] }, do: [{ talk: 'bench-ask' }] }, { do: [{ talk: 'bench-later' }] }] }] } },
    { id: 'stop-display', use: { at: 850, range: 14, label: '도착 안내 전광판', promptY: 300, do: [...passOn(0.5, 'look:display'), { inspect: 'stop-display' }] } },
    { id: 'timetable', use: { at: 880, range: 14, label: '종이 버스 시간표', promptY: 340, do: [...passOn(0.5, 'look:timetable'), { inspect: 'timetable' }] } },
    // the bus at the stop: its front door (scenes/BusStopScene.js turns it on and off)
    { id: 'bus-door', use: { at: 990, range: 22, label: '버스 타기', promptY: 336, do: [{ bus: 'door' }] } },
    { id: 'stop-sign', use: { at: 1012, range: 12, label: '정류장 표지판', promptY: 316, do: [{ talk: 'stop-wait' }] } },
    { id: 'stop-bin', use: { at: 1046, range: 10, label: '쓰레기통', promptY: 384, do: [{ talk: 'stop-bin' }] } },
    { id: 'stop-sky', use: { at: 1230, range: 24, label: '하늘 보기', promptY: 330, do: [{ gaze: { line: 'sky-stop', memory: 'memory_winter_sky', flag: 'stop:sky', pass: 2, what: 'sky' } }] } },
    { id: 'crosswalk', use: { at: 1380, range: 40, label: '횡단보도', promptY: 380, do: [{ talk: 'crosswalk' }] } },
    { id: 'stop-lamp', use: { at: 1500, range: 16, label: '가로등', promptY: 330, do: [{ talk: 'stop-lamp' }] } },
  ],
  eras: { 2026: {} },
}

// Inside the 23: 760 x 360, a small walk from the front door to the back. The
// windows are one long cut-out; behind it, six layers of the city go by at their
// own speeds (`drift`, px a second: the sky slowest, the poles fastest), each of
// its own width so they never line up the same way twice.
const C = 'backgrounds/citybus-2026/'
const BUS_FLOOR = 326
const CITY_BUS = {
  id: 'city_bus',
  name: '23번 버스',
  width: 760,
  floorY: BUS_FLOOR,
  moving: true, // a gentle sway (switched off in the settings or by the system's "reduce motion")
  bounds: { min: 90, max: 682 }, // up to the driver, never past him
  spawn: { stand: 640 },
  entries: { start: { x: 640, facing: -1 }, door: { x: 640, facing: -1 } },
  window: { x: 40, y: 62, w: 720, h: 128 },
  lights: [{ x: 40, w: 240 }, { x: 330, w: 150 }, { x: 488, w: 150 }], // the low sun through the panes
  sounds: ['bus-engine', 'bus-road'],
  emitters: [
    { sound: 'indicator', x: 700, range: 900, every: [16, 30] },
    { sound: 'bag', x: 600, range: 300, every: [20, 35] },
  ],
  npcs: ['driver', 'sleeper', 'phone-rider', 'window-rider', 'seat-lady', 'commuter-woman', 'commuter-man'],
  layers: [
    { id: 'sky', depth: 1, art: `${N}sky`, y: -40, scroll: 0, window: true },
    { id: 'clouds', depth: 2, art: `${N}clouds-far`, y: 10, scroll: 0, drift: -6, tile: true, window: true },
    { id: 'hills', depth: 3, art: `${C}hills`, y: 70, scroll: 0, drift: -12, tile: true, window: true },
    { id: 'city', depth: 4, art: `${C}city`, y: 54, scroll: 0, drift: -38, tile: true, window: true },
    { id: 'shops', depth: 5, art: `${C}shops`, y: 74, scroll: 0, drift: -110, tile: true, window: true },
    { id: 'poles', depth: 6, art: `${C}poles`, y: 40, scroll: 0, drift: -260, tile: true, window: true },
    { id: 'near', depth: 7, art: `${C}near`, y: 150, scroll: 0, drift: -420, tile: true, window: true },
    { id: 'room', depth: 9, art: `${C}room`, y: 0, scroll: 1 },
  ],
  objects: [
    { id: 'back-door', use: { at: 306, range: 20, label: '뒷문', promptY: 150, do: [{ when: [{ if: { is: ['city-bus', 'stage', 'arrived'] }, do: [{ bus: 'getoff' }] }, { if: { is: ['city-bus', 'stage', 'announced'] }, do: [{ bus: 'bell' }] }, { do: [{ talk: 'door-moving' }] }] }] } },
    { id: 'bus-bell', use: { at: 360, range: 12, label: '하차 벨', promptY: 140, do: [{ bus: 'bell' }] } },
    { id: 'bus-seat', use: { at: 440, range: 14, label: '빈자리', promptY: 150, do: [{ bus: 'seat' }] } },
    { id: 'bus-window', use: { at: 480, range: 18, label: '창밖 보기', promptY: 120, do: [{ bus: 'window' }] } },
    { id: 'bus-window-back', use: { at: 200, range: 30, label: '창밖 보기', promptY: 120, do: [{ bus: 'window' }] } },
    { id: 'route-board', use: { at: 540, range: 16, label: '노선 안내판', promptY: 100, do: [{ ride: 5 }, { inspect: 'bus-route-board' }] } },
    { id: 'bus-strap', use: { at: 600, range: 14, label: '손잡이', promptY: 90, do: [{ talk: 'strap' }] } },
    { id: 'card-reader', use: { at: 638, range: 8, label: '교통카드 단말기', promptY: 150, do: [{ talk: 'card-reader' }] } },
    { id: 'front-door', use: { at: 656, range: 8, label: '앞문', promptY: 150, do: [{ talk: 'front-door' }] } },
  ],
  eras: { 2026: {} },
}

// The company's stop: 1400 x 480, the industrial estate in the morning. The 23
// pulls away at the start; the company's door is the end of this version.
const D = 'backgrounds/industrial-2026/'
const INDUSTRIAL = {
  id: 'industrial_district_stop',
  name: '한빛산업단지 정류장',
  width: 1400,
  height: 480,
  floorY: STOP_FLOOR,
  outdoor: true,
  camera: { y: 120, top: -230, deadZone: 18, lookAhead: 40 },
  bounds: { min: 60, max: 1340 },
  spawn: { stand: 420 },
  entries: { start: { x: 420, facing: 1 }, bus: { x: 420, facing: 1 }, company: { x: 1030, facing: -1 }, shops: { x: 1320, facing: -1 } },
  sounds: ['wind-winter', 'car'],
  emitters: [
    { sound: 'traffic', x: 700, range: 1300, every: [8, 15] },
    { sound: 'footstep', x: 900, range: 500, every: [3, 6] },
    { sound: 'voices', x: 1000, range: 500, every: [12, 22] },
  ],
  bus: { stop: 450, door: 420, back: 272, length: 330, from: -420, to: 1900, roadY: 404, leaving: true },
  npcs: ['commuter-woman', 'commuter-man', 'commuter-a', 'commuter-b'],
  layers: [
    { id: 'sky', depth: 1, art: `${N}sky`, y: 0, scroll: 0 },
    { id: 'clouds-far', depth: 2, art: `${N}clouds-far`, y: 30, scroll: 0.03, drift: -1.1, tile: true },
    { id: 'clouds-near', depth: 3, art: `${N}clouds-near`, y: -20, scroll: 0.1, drift: -2.6, tile: true },
    { id: 'far', depth: 4, art: `${D}far`, y: 196, scroll: 0.3, tile: true },
    { id: 'buildings', depth: 5, art: `${D}buildings`, y: 0, scroll: 1 },
    { id: 'buses', depth: 6, hook: 'buses' },
    { id: 'street', depth: 7, art: `${D}street`, y: 0, scroll: 1 },
  ],
  objects: [
    { id: 'industrial-sign', use: { at: 340, range: 14, label: '정류장 표지판', promptY: 316, do: [{ talk: 'industrial-sign' }] } },
    // EPISODE 05: in to work (after work, the door only offers the day not had, if one came
    // here from a save made before the office existed)
    { id: 'company-door', use: { at: 1060, range: 26, label: '온결테크 본관 입구', promptY: 330, do: [{ act: ['company-door'] }] } },
    { id: 'estate-map', use: { at: 760, range: 16, label: '단지 안내도', promptY: 330, do: [{ inspect: 'estate-map' }] } },
    { id: 'estate-sky', use: { at: 600, range: 22, label: '하늘 보기', promptY: 330, do: [{ gaze: true }] } },
    // DEV 0.0.7: after work, the way to the shops; or straight home
    { id: 'to-shops', if: { flag: 'evening:start' }, use: { at: 1330, range: 18, label: '상점거리 쪽으로', promptY: 330, do: [{ talk: 'to-shops', then: [{ travel: { scene: 'evening_shopping_street', entry: 'start' } }] }] } },
    { id: 'go-home', if: { all: [{ flag: 'evening:start' }, { not: { flag: 'home:done' } }] }, use: { at: 290, range: 18, label: '집으로 간다', promptY: 330, do: [{ talk: 'go-home-ask' }] } },
  ],
  eras: { 2026: {} },
}

// ---- DEV 0.0.7: the evening after work (EPISODE 06). The walks share one evening sky.
const EV = 'backgrounds/evening-2026/'
const EVE_FLOOR = 446
const eveningSky = (far = { art: `${EV}far`, y: 196, scroll: 0.3, tile: true }) => [
  { id: 'sky', depth: 1, art: `${EV}sky`, y: 0, scroll: 0 },
  { id: 'clouds-far', depth: 2, art: `${EV}clouds-far`, y: 24, scroll: 0.03, drift: -0.8, tile: true },
  { id: 'clouds-near', depth: 3, art: `${EV}clouds-near`, y: -36, scroll: 0.1, drift: -1.8, tile: true },
  { id: 'far', depth: 4, ...far },
]
const homeAsk = (at) => ({ id: 'go-home', if: { all: [{ flag: 'evening:start' }, { not: { flag: 'home:done' } }, { not: { flag: 'farewell:pending' } }] }, use: { at, range: 16, label: '집으로 간다', promptY: 320, do: [{ talk: 'go-home-ask' }] } })

const SHOPS = {
  id: 'evening_shopping_street',
  name: '저녁 상점거리',
  width: 1800,
  height: 480,
  floorY: EVE_FLOOR,
  outdoor: true,
  camera: { y: 120, top: -210, deadZone: 18, lookAhead: 40 },
  bounds: { min: 40, max: 1760 },
  spawn: { stand: 90 },
  entries: { start: { x: 90, facing: 1 }, alley: { x: 612, facing: 1 }, crossing: { x: 1720, facing: -1 }, hill: { x: 1380, facing: -1 } },
  sounds: ['street-evening', 'wind-winter'],
  emitters: [
    { sound: 'voices', x: 300, range: 500, every: [10, 18] },
    { sound: 'sizzle', x: 1020, range: 380, every: [6, 11] },
    { sound: 'chime', x: 1560, range: 400, every: [16, 30] },
    { sound: 'footstep', x: 900, range: 500, every: [4, 7] },
  ],
  npcs: ['friend_minseok', 'shop-grandma', 'shop-passer', 'shop-passer-2'],
  // short things Minseok says on the way, each once (systems/CompanionSystem.js)
  barks: [
    { id: 'b-restaurant', x: 280, lines: ['여기 가게 아직도 있네.'] },
    { id: 'b-stationery', x: 520, lines: ['여기 문구점도 없어졌네.', '옛날에는 여기 진짜 자주 왔는데.'] },
    { id: 'b-pharmacy', x: 1300, if: { item: 'old-photo' }, lines: ['너 그때 기억나냐?', '…아니다, 됐다.'] },
  ],
  layers: [
    ...eveningSky(),
    { id: 'street', depth: 5, art: 'backgrounds/shops-2026/street', y: 0, scroll: 1 },
    { id: 'steam', depth: 6, hook: 'steam' },
  ],
  objects: [
    { id: 'to-estate', use: { at: 46, range: 14, label: '산업단지 쪽으로', promptY: 320, do: [{ travel: { scene: 'industrial_district_stop', entry: 'shops' } }] } },
    homeAsk(140),
    { id: 'restaurant', use: { at: 285, range: 26, label: '소담식당', promptY: 320, do: [{ talk: 'shop-restaurant' }] } },
    { id: 'old-stationery', use: { at: 520, range: 22, label: '동네문구', promptY: 320, do: [{ clue: 'now-old-stationery' }, { talk: 'shop-stationery' }] } },
    { id: 'alley-in', use: { at: 615, range: 10, label: '골목 안으로', promptY: 320, do: [{ act: ['alley'] }, { travel: { scene: 'back_alley_lot', entry: 'start' } }] } },
    { id: 'snack', use: { at: 700, range: 18, label: '할매분식', promptY: 320, do: [{ talk: 'shop-snack' }] } },
    { id: 'cart', use: { at: 1050, range: 30, label: '어묵 가게', promptY: 330, do: [{ act: ['cart'] }] } },
    { id: 'shops-sky', use: { at: 960, range: 14, label: '하늘 보기', promptY: 300, do: [{ gaze: true }] } },
    { id: 'pharmacy', use: { at: 1285, range: 24, label: '보람약국', promptY: 320, do: [{ talk: 'shop-pharmacy' }] } },
    { id: 'laundry', use: { at: 1565, range: 24, label: '맑은세탁', promptY: 320, do: [{ talk: 'shop-laundry' }] } },
    { id: 'to-crossing', if: { not: { flag: 'farewell:pending' } }, use: { at: 1752, range: 14, label: '철길 쪽으로', promptY: 320, do: [{ travel: { scene: 'railway_crossing', entry: 'start' } }] } },
  ],
  eras: { 2026: {} },
}

// the wrong way: an alley behind the old stationery, an empty lot, a wall
const ALLEY = {
  id: 'back_alley_lot',
  name: '상점거리 뒷골목',
  width: 900,
  height: 480,
  floorY: EVE_FLOOR,
  outdoor: true,
  camera: { y: 120, top: -230, deadZone: 18, lookAhead: 40 },
  bounds: { min: 40, max: 850 },
  spawn: { stand: 70 },
  entries: { start: { x: 70, facing: 1 } },
  sounds: ['wind-winter'],
  emitters: [{ sound: 'bird', x: 720, range: 500, every: [9, 16] }, { sound: 'voices', x: 0, range: 600, every: [14, 24] }],
  npcs: [],
  barks: [],
  arrive: [{ x: 600, if: { not: { flag: 'alley:lot' } }, do: [{ flag: 'alley:lot' }, { act: ['wrong-road'] }] }],
  layers: [...eveningSky(), { id: 'alley', depth: 5, art: 'backgrounds/shops-2026/alley', y: 0, scroll: 1 }],
  objects: [
    { id: 'to-shops', use: { at: 46, range: 14, label: '상점거리로', promptY: 320, do: [{ travel: { scene: 'evening_shopping_street', entry: 'alley' } }] } },
    { id: 'hardware', use: { at: 350, range: 30, label: '대성철물', promptY: 320, do: [{ talk: 'alley-hardware' }] } },
    { id: 'lot-crate', use: { at: 656, range: 16, label: '나무 상자', promptY: 330, do: [{ talk: 'alley-crate' }] } },
    { id: 'lot-sky', use: { at: 760, range: 20, label: '하늘 보기', promptY: 300, do: [{ gaze: { line: 'alley-sky', flag: 'alley:sky' } }] } },
    { id: 'lot-wall', use: { at: 846, range: 12, label: '막다른 담', promptY: 330, do: [{ talk: 'alley-wall' }] } },
  ],
  eras: { 2026: {} },
}

const CROSSING = {
  id: 'railway_crossing',
  name: '철길 건널목',
  width: 2000,
  height: 480,
  floorY: EVE_FLOOR,
  outdoor: true,
  camera: { y: 120, top: -210, deadZone: 18, lookAhead: 40 },
  bounds: { min: 40, max: 1960 },
  spawn: { stand: 70 },
  entries: { start: { x: 70, facing: 1 }, river: { x: 1930, facing: -1 }, stairs: { x: 950, facing: -1 } },
  sounds: ['wind-winter', 'car'],
  emitters: [{ sound: 'voices', x: 400, range: 500, every: [14, 24] }, { sound: 'bird', x: 1200, range: 600, every: [10, 18] }, { sound: 'footstep', x: 1500, range: 500, every: [5, 9] }],
  npcs: ['crossing-man'],
  // the crossing: where the path goes over the tracks to the stairs (scenes/CrossingScene.js)
  crossing: { from: 880, to: 1000, near: [720, 1120], gateL: 852, gateR: 1006, trackY: 404 },
  barks: [
    { id: 'b-crossing', x: 760, lines: ['여기 아직도 있네.'] },
    { id: 'b-florist', x: 640, if: { item: 'old-photo' }, lines: ['저기 꽃집… 원래 뭐였더라.'] },
  ],
  layers: [
    ...eveningSky({ art: 'backgrounds/crossing-2026/hill', y: 110, scroll: 0.5 }),
    { id: 'road', depth: 5, art: 'backgrounds/crossing-2026/road', y: 0, scroll: 1 },
    { id: 'train', depth: 6, hook: 'train' },
    { id: 'gates', depth: 7, hook: 'gates' },
  ],
  objects: [
    { id: 'to-shops', use: { at: 46, range: 14, label: '상점거리로', promptY: 320, do: [{ travel: { scene: 'evening_shopping_street', entry: 'crossing' } }] } },
    { id: 'board', use: { at: 580, range: 18, label: '동네 안내도', promptY: 330, do: [{ inspect: 'neighbourhood-board' }] } },
    { id: 'florist', use: { at: 720, range: 30, label: '온새 꽃집', promptY: 300, do: [{ inspect: 'florist-sign' }] } },
    { id: 'crossing-sign', use: { at: 862, range: 14, label: '건널목 표지판', promptY: 300, do: [{ clue: 'now-crossing' }, { act: ['seen', 'crossing'] }, { talk: 'crossing-sign' }] } },
    { id: 'crossing', use: { at: 940, range: 26, label: '건널목 건너기', promptY: 320, do: [{ act: ['cross'] }] } },
    { id: 'tree', art: 'backgrounds/crossing-2026/tree', x: 980, y: 132, use: { at: 1030, range: 14, label: '기울어진 나무', promptY: 250, do: [{ clue: 'now-tree' }, { act: ['seen', 'tree'] }, { talk: 'tree-look' }] } },
    { id: 'stairs', use: { at: 1090, range: 18, label: '언덕 계단', promptY: 290, do: [{ clue: 'now-stairs' }, { act: ['seen', 'stairs'] }, { talk: 'stairs-look' }] } },
    { id: 'tank', use: { at: 1180, range: 26, label: '언덕 위 물탱크', promptY: 240, do: [{ inspect: 'grey-tank' }] } },
    { id: 'crossing-sky', use: { at: 1400, range: 20, label: '하늘 보기', promptY: 300, do: [{ gaze: true }] } },
    { id: 'postbox', use: { at: 1605, range: 12, label: '빨간 우체통', promptY: 330, do: [{ clue: 'now-postbox' }, { talk: 'postbox' }] } },
    { id: 'to-river', use: { at: 1955, range: 14, label: '하천길로', promptY: 320, do: [{ act: ['to-river'] }] } },
  ],
  eras: { 2026: {} },
}

const RIVER = {
  id: 'riverside_walk',
  name: '하천 산책로',
  width: 2400,
  height: 480,
  floorY: EVE_FLOOR,
  outdoor: true,
  camera: { y: 120, top: -230, deadZone: 18, lookAhead: 40 },
  bounds: { min: 40, max: 2360 },
  spawn: { stand: 70 },
  entries: { start: { x: 70, facing: 1 }, hill: { x: 2330, facing: -1 } },
  sounds: ['water', 'wind-winter'],
  emitters: [{ sound: 'bird', x: 900, range: 700, every: [9, 16] }, { sound: 'reeds', x: 1400, range: 900, every: [6, 12] }, { sound: 'traffic', x: 2000, range: 1400, every: [12, 22] }],
  npcs: ['river-walker'],
  barks: [
    { id: 'b-water', x: 420, lines: ['물 진짜 맑아졌다.'] },
    { id: 'b-works', x: 760, lines: ['옛날엔 여기 맨날 공사 중이었는데.'] },
    { id: 'b-bridge', x: 1520, lines: ['저 다리 기억나냐?', '…아, 그게 벌써 그렇게 됐나.'] },
  ],
  arrive: [
    { x: 1040, if: [{ flag: 'minseok:with' }, { not: { event: ['event_casual_conversation_2026', 'talked'] } }], do: [{ act: ['casual'] }] },
    { x: 2000, if: [{ flag: 'minseok:with' }, { event: ['event_take_long_way_2026', 'river'] }], do: [{ act: ['long-way'] }] },
  ],
  layers: [
    ...eveningSky({ art: 'backgrounds/river-2026/far', y: 68, scroll: 0.3, tile: true }),
    { id: 'bank', depth: 5, art: 'backgrounds/river-2026/bank', y: 0, scroll: 1 },
    { id: 'water', depth: 6, hook: 'water' },
    { id: 'reeds', depth: 7, hook: 'reeds' },
  ],
  objects: [
    { id: 'to-crossing', use: { at: 46, range: 14, label: '철길 쪽으로', promptY: 320, do: [{ travel: { scene: 'railway_crossing', entry: 'river' } }] } },
    { id: 'water-look', use: { at: 640, range: 24, label: '강물 보기', promptY: 330, do: [{ gaze: { line: 'river-sky', flag: 'river:looked' } }] } },
    { id: 'river-bench', use: { at: 1112, range: 22, label: '벤치', promptY: 330, do: [{ talk: 'river-bench' }] } },
    { id: 'bridge', use: { at: 1610, range: 30, label: '작은 다리', promptY: 300, do: [{ talk: 'river-bridge' }] } },
    { id: 'to-hill', use: { at: 2356, range: 16, label: '언덕으로', promptY: 300, do: [{ act: ['to-hill'] }] } },
  ],
  eras: { 2026: {} },
}

// the sunset hill: 1400 x 720, mostly sky; the scene draws it (scenes/HillScene.js)
const HILL = {
  id: 'sunset_hill',
  name: '노을 언덕',
  width: 1400,
  height: 720,
  floorY: 660,
  outdoor: true,
  camera: { y: 360, top: 0, deadZone: 18, lookAhead: 40 },
  bounds: { min: 40, max: 1360 },
  spawn: { stand: 150 },
  entries: { stairs: { x: 150, facing: 1 }, river: { x: 1330, facing: -1 }, start: { x: 150, facing: 1 } },
  sounds: ['wind-soft'],
  emitters: [{ sound: 'reeds', x: 700, range: 900, every: [7, 13] }, { sound: 'traffic', x: 700, range: 2000, every: [16, 28] }],
  npcs: [],
  barks: [],
  sunset: { rate: 1 / 60, start: 0.35 }, // phases per second (0 afternoon .. 4 night), where it starts
  layers: [],
  objects: [
    { id: 'to-crossing', use: { at: 56, range: 14, label: '계단 내려가기', promptY: 560, do: [{ act: ['leave', 'crossing'] }] } },
    { id: 'hill-view', use: { at: 560, range: 22, label: '하늘 보기', promptY: 560, do: [{ act: ['scenic'] }] } },
    { id: 'hill-bench', use: { at: 722, range: 26, label: '벤치에 앉기', promptY: 600, do: [{ act: ['bench'] }] } },
    { id: 'hill-tank', use: { at: 1062, range: 30, label: '물탱크', promptY: 500, do: [{ talk: 'hill-tank' }] } },
    { id: 'to-river', use: { at: 1352, range: 14, label: '하천 쪽으로', promptY: 560, do: [{ act: ['leave', 'river'] }] } },
  ],
  eras: { 2026: {} },
}


// ---- EPISODE 05: 온결테크 본관 (the lobby, the 3rd floor office, the meeting room, the
// break room, the roof). Indoors like the shop: 360 tall, people stand at 322; what is seen
// through each room's one window is its own small picture behind the room's cut-out.
const OF = 'backgrounds/office-2026/'
const OFFICE_FLOOR = 322
const LOBBY = {
  id: 'company_lobby',
  name: '온결테크 본관 로비',
  width: 1100,
  floorY: OFFICE_FLOOR,
  bounds: { min: 70, max: 1060 },
  window: { x: 40, y: 40, w: 261, h: 211 },
  lights: [{ x: 60, w: 110 }, { x: 180, w: 110 }],
  spawn: { stand: 110 },
  entries: { start: { x: 110, facing: 1 }, door: { x: 110, facing: 1 }, lift: { x: 950, facing: -1 } },
  sounds: ['office-hum'],
  emitters: [{ sound: 'footstep', x: 600, range: 500, every: [5, 9] }, { sound: 'elevator', x: 980, range: 400, every: [24, 40] }],
  layers: [
    { id: 'outside', depth: 1, art: `${OF}lobby-outside`, x: 30, y: 30, scroll: 1, window: true },
    { id: 'room', depth: 5, art: `${OF}lobby`, y: 0, scroll: 1 },
  ],
  npcs: [],
  objects: [
    { id: 'lobby-door', use: { at: 90, range: 22, label: '밖으로 나가기', promptY: 150, do: [{ act: ['lobby-exit'] }] } },
    { id: 'lobby-window', use: { at: 200, range: 40, label: '유리문 밖', promptY: 170, do: [{ talk: 'lobby-window' }] } },
    { id: 'lobby-desk', use: { at: 500, range: 30, label: '안내 데스크', promptY: 170, do: [{ talk: 'lobby-desk' }] } },
    { id: 'lobby-board', use: { at: 675, range: 14, label: '층별 안내', promptY: 100, do: [{ talk: 'lobby-board' }] } },
    { id: 'lobby-gate', use: { at: 790, range: 18, label: '출입 게이트', promptY: 210, do: [{ flag: 'office:gate' }, { talk: 'lobby-gate' }] } },
    { id: 'lobby-lift', use: { at: 950, range: 24, label: '엘리베이터 (3층)', promptY: 150, do: [{ act: ['lift-up'] }] } },
  ],
  eras: { 2026: {} },
}
const OFFICE = {
  id: 'company_office',
  name: '3층 시험평가팀',
  width: 1400,
  floorY: OFFICE_FLOOR,
  bounds: { min: 70, max: 1360 },
  window: { x: 1060, y: 44, w: 281, h: 153 },
  lights: [{ x: 1080, w: 120 }, { x: 1210, w: 120 }],
  spawn: { stand: 100 },
  entries: { start: { x: 100, facing: 1 }, lift: { x: 100, facing: 1 }, stairs: { x: 156, facing: 1 }, break: { x: 400, facing: 1 }, meeting: { x: 1340, facing: -1 } },
  sounds: ['office-hum'],
  emitters: [{ sound: 'keys', x: 760, range: 600, every: [4, 9] }, { sound: 'paper', x: 900, range: 500, every: [14, 26] }, { sound: 'voices', x: 1000, range: 700, every: [18, 30] }],
  layers: [
    { id: 'outside', depth: 1, art: `${OF}office-outside`, x: 1040, y: 20, scroll: 1, window: true },
    { id: 'room', depth: 5, art: `${OF}office`, y: 0, scroll: 1 },
    { id: 'chairs', depth: 9, art: `${OF}office-front`, y: 0, scroll: 1, front: true },
  ],
  npcs: ['jihoon', 'team-lead', 'yuna', 'seojun'],
  objects: [
    { id: 'office-lift', use: { at: 70, range: 18, label: '엘리베이터 (1층)', promptY: 150, do: [{ act: ['lift-down'] }] } },
    { id: 'roof-door', use: { at: 150, range: 16, label: '계단 · 옥상', promptY: 150, do: [{ act: ['roof'] }] } },
    { id: 'office-water', use: { at: 211, range: 10, label: '정수기', promptY: 170, do: [{ talk: 'office-water' }] } },
    { id: 'office-whiteboard', use: { at: 300, range: 30, label: '화이트보드', promptY: 90, do: [{ talk: 'office-whiteboard' }] } },
    { id: 'break-door', use: { at: 400, range: 18, label: '휴게실', promptY: 150, do: [{ sound: 'door' }, { travel: { scene: 'company_break_room', entry: 'door' } }] } },
    { id: 'my-desk', use: { at: 500, range: 22, label: '내 자리 (업무용 PC)', promptY: 178, do: [{ act: ['desk'] }] } },
    { id: 'office-plant', use: { at: 646, range: 8, label: '선인장', promptY: 200, do: [{ talk: 'office-plant' }] } },
    { id: 'office-clock', use: { at: 702, range: 10, label: '벽시계', promptY: 50, do: [{ talk: 'office-clock' }] } },
    { id: 'printer', use: { at: 1010, range: 22, label: '프린터', promptY: 178, do: [{ act: ['printer'] }] } },
    { id: 'office-window', use: { at: 1110, range: 26, label: '창밖', promptY: 120, do: [{ talk: 'office-window' }] } },
    { id: 'meeting-door', use: { at: 1360, range: 16, label: '회의실', promptY: 150, do: [{ sound: 'door' }, { travel: { scene: 'company_meeting_room', entry: 'door' } }] } },
  ],
  eras: { 2026: {} },
}
const MEETING_ROOM = {
  id: 'company_meeting_room',
  name: '3층 회의실',
  width: 800,
  floorY: OFFICE_FLOOR,
  bounds: { min: 70, max: 760 },
  window: { x: 560, y: 50, w: 201, h: 151 },
  lights: [{ x: 580, w: 160 }],
  spawn: { stand: 90 },
  entries: { start: { x: 90, facing: 1 }, door: { x: 90, facing: 1 } },
  sounds: ['office-hum'],
  emitters: [],
  layers: [
    { id: 'outside', depth: 1, art: `${OF}meeting-outside`, x: 540, y: 30, scroll: 1, window: true },
    { id: 'room', depth: 5, art: `${OF}meeting`, y: 0, scroll: 1 },
    { id: 'chairs', depth: 9, art: `${OF}meeting-front`, y: 0, scroll: 1, front: true },
  ],
  npcs: ['team-lead', 'jihoon', 'yuna', 'seojun'],
  // with the papers printed, the meeting starts as one comes in
  arrive: [{ x: 0, if: { all: [{ flag: 'office:printed' }, { event: ['event_office_meeting_2026', 'not_started'] }] }, do: [{ act: ['meeting'] }] }],
  objects: [
    { id: 'meeting-out', use: { at: 82, range: 18, label: '사무실로', promptY: 150, do: [{ sound: 'door' }, { travel: { scene: 'company_office', entry: 'meeting' } }] } },
    { id: 'meeting-screen', use: { at: 210, range: 40, label: '화면', promptY: 80, do: [{ when: [{ if: { event: ['event_office_meeting_2026', 'done'] }, do: [{ talk: 'meeting-over' }] }, { if: { flag: 'office:printed' }, do: [{ talk: 'meeting-room-empty' }] }, { do: [{ talk: 'meeting-not-ready' }] }] }] } },
    { id: 'meeting-window', use: { at: 680, range: 30, label: '창밖', promptY: 120, do: [{ talk: 'office-window' }] } },
  ],
  eras: { 2026: {} },
}
const BREAK_ROOM = {
  id: 'company_break_room',
  name: '3층 휴게실',
  width: 800,
  floorY: OFFICE_FLOOR,
  bounds: { min: 70, max: 760 },
  window: { x: 470, y: 50, w: 181, h: 141 },
  lights: [{ x: 490, w: 140 }],
  spawn: { stand: 90 },
  entries: { start: { x: 90, facing: 1 }, door: { x: 90, facing: 1 } },
  sounds: ['office-hum', 'fridge'],
  emitters: [],
  layers: [
    { id: 'outside', depth: 1, art: `${OF}break-outside`, x: 450, y: 30, scroll: 1, window: true },
    { id: 'room', depth: 5, art: `${OF}break`, y: 0, scroll: 1 },
    { id: 'chairs', depth: 9, art: `${OF}break-front`, y: 0, scroll: 1, front: true },
  ],
  npcs: ['yuna'],
  objects: [
    { id: 'break-out', use: { at: 82, range: 18, label: '사무실로', promptY: 150, do: [{ sound: 'door' }, { travel: { scene: 'company_office', entry: 'break' } }] } },
    { id: 'coffee-machine', use: { at: 175, range: 18, label: '커피 머신', promptY: 140, do: [{ inspect: 'coffee-machine' }] } },
    { id: 'break-board', use: { at: 390, range: 24, label: '게시판', promptY: 76, do: [{ talk: 'break-board' }] } },
    { id: 'break-window', use: { at: 560, range: 30, label: '창밖', promptY: 120, do: [{ talk: 'break-window' }] } },
    { id: 'break-fridge', use: { at: 700, range: 18, label: '공용 냉장고', promptY: 100, do: [{ talk: 'break-fridge' }] } },
    { id: 'break-vending', use: { at: 756, range: 14, label: '자판기', promptY: 90, do: [{ talk: 'break-vending' }] } },
  ],
  eras: { 2026: {} },
}
const ROOF = {
  id: 'company_rooftop',
  name: '본관 옥상',
  width: 1000,
  height: 480,
  floorY: 446,
  outdoor: true,
  camera: { y: 120, top: -230, deadZone: 18, lookAhead: 40 },
  bounds: { min: 60, max: 960 },
  spawn: { stand: 130 },
  entries: { start: { x: 130, facing: 1 }, door: { x: 130, facing: 1 } },
  sounds: ['wind-soft'],
  emitters: [{ sound: 'traffic', x: 500, range: 1600, every: [10, 18] }],
  layers: [
    { id: 'sky', depth: 1, art: `${N.replace('{era}', '2026')}sky`, y: 0, scroll: 0 },
    { id: 'clouds-far', depth: 2, art: `${N.replace('{era}', '2026')}clouds-far`, y: 30, scroll: 0.03, drift: -1.1, tile: true },
    { id: 'clouds-near', depth: 3, art: `${N.replace('{era}', '2026')}clouds-near`, y: -20, scroll: 0.1, drift: -2.6, tile: true },
    { id: 'far', depth: 4, art: `${OF}roof-far`, y: 70, scroll: 0.4, tile: true },
    { id: 'roof', depth: 5, art: `${OF}roof`, y: 0, scroll: 1 },
  ],
  npcs: [],
  objects: [
    { id: 'roof-out', use: { at: 85, range: 20, label: '계단 내려가기', promptY: 330, do: [{ sound: 'door' }, { travel: { scene: 'company_office', entry: 'stairs' } }] } },
    { id: 'roof-unit', use: { at: 362, range: 34, label: '실외기', promptY: 360, do: [{ talk: 'roof-unit' }] } },
    { id: 'roof-rail', use: { at: 480, range: 40, label: '난간', promptY: 330, do: [{ when: [{ if: { event: ['event_office_rooftop_2026', 'visited'] }, do: [{ talk: 'roof-rail-again' }] }, { do: [{ talk: 'roof-rail' }] }] }] } },
    { id: 'roof-chair', use: { at: 578, range: 16, label: '낡은 의자', promptY: 370, do: [{ talk: 'roof-bench' }] } },
    { id: 'roof-pots', use: { at: 724, range: 34, label: '스티로폼 화분', promptY: 380, do: [{ talk: 'roof-pots' }] } },
    { id: 'roof-sky', use: { at: 880, range: 30, label: '하늘 보기', promptY: 330, do: [{ gaze: true }] } },
  ],
  eras: { 2026: {} },
}

export const MAPS = { bedroom: BEDROOM, hallway: HALLWAY, neighborhood: NEIGHBORHOOD, convenience_store: CONVENIENCE_STORE, bus_stop: BUS_STOP, city_bus: CITY_BUS, industrial_district_stop: INDUSTRIAL, evening_shopping_street: SHOPS, back_alley_lot: ALLEY, railway_crossing: CROSSING, riverside_walk: RIVER, sunset_hill: HILL, company_lobby: LOBBY, company_office: OFFICE, company_meeting_room: MEETING_ROOM, company_break_room: BREAK_ROOM, company_rooftop: ROOF }
export const ERAS = ['2026', '2029', '2033', '2037', '2041'] // planned; only 2026 has a map yet

const override = (list, by = {}) =>
  list.filter((x) => by[x.id] !== null).map((x) => (by[x.id] ? { ...x, ...by[x.id] } : x))

const inEra = (x, era) => (x.art?.includes('{era}') ? { ...x, art: x.art.replaceAll('{era}', era) } : x)

// DEV 0.0.8: the time of day a save is in. Night from the way home on (EPISODE 07); never
// while the missed office day is being played again (that is a morning, whatever the hour)
export const timeOf = (p) => (p?.flags?.['ep7:start'] && !p.flags['office:replay'] ? 'night' : 'day')

// a map as it looks in one era (an unknown era looks like the base map), at one time of day
// (DEV 0.0.8: `times.night` changes it the same way an era does; a map without one looks the same)
export function resolveMap(map, era, time = 'day') {
  const e = map.eras?.[era] || {}
  const t = (time !== 'day' && map.times?.[time]) || {}
  return {
    ...map,
    ...(e.map || {}),
    ...(t.map || {}),
    era,
    time: map.times?.[time] ? time : 'day',
    layers: override(override(map.layers, e.layers), t.layers).map((l) => inEra(l, era)),
    objects: [...override(override(map.objects, e.objects), t.objects), ...(e.add || []), ...(t.add || [])].map((o) => inEra(o, era)),
    npcs: t.npcs || e.npcs || map.npcs || [],
    npcAt: t.npcAt || {},
  }
}

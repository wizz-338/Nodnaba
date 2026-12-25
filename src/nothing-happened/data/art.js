// Every picture the game draws, with the size it takes up on the logical
// 640x360 screen. A replacement picture may have any resolution: it is drawn
// into this size. (Files: assets/index.js, how to replace one: README.md)
const s = (w, h) => ({ w, h })
const STREET_OBJECTS = ['objects/bench', 'objects/bicycle', 'objects/pots', 'objects/umbrella', 'objects/car']
const STORE_OBJECTS = ['objects/radio', 'objects/radio-on']
const BUS_OBJECTS = ['objects/bus-17', 'objects/bus-17-open', 'objects/bus-23', 'objects/bus-23-open', 'objects/bus-41', 'objects/bus-41-open', 'objects/car-blue', 'objects/wallet']
const STREET_PEOPLE = ['grandma', 'owner', 'worker', 'walker', 'child', 'guardian'].map((k) => `characters/${k}`)
const char = (...k) => k.map((x) => `characters/${x}`)

export const ART = {
  'backgrounds/title/sky': s(640, 360),
  'backgrounds/title/clouds-far': s(960, 260),
  'backgrounds/title/clouds-near': s(1280, 300),
  'backgrounds/title/city': s(900, 200),
  'backgrounds/title/room': s(640, 360),
  'backgrounds/bedroom-2026/sky': s(640, 360),
  'backgrounds/bedroom-2026/clouds-far': s(960, 260),
  'backgrounds/bedroom-2026/clouds-near': s(1280, 300),
  'backgrounds/bedroom-2026/city': s(900, 200),
  'backgrounds/bedroom-2026/room': s(1200, 360),
  'backgrounds/bedroom-2026/foreground': s(1400, 360),
  'objects/title-curtain-left': s(100, 282),
  'objects/title-curtain-right': s(100, 282),
  'objects/curtain-left': s(92, 250),
  'objects/curtain-right': s(92, 250),
  'objects/bed': s(212, 104),
  'objects/nightstand': s(48, 58),
  'objects/phone': s(20, 16),
  'backgrounds/hallway-2026/room': s(960, 360),
  'objects/box': s(56, 62),
  'objects/box-open': s(56, 62),
  'objects/desk-book': s(30, 10),
  'objects/desk-open': s(158, 84),
  'objects/door-open': s(92, 152),
  'objects/door-neighbour': s(92, 152),
  'objects/desk': s(158, 84),
  'objects/chair': s(50, 80),
  'objects/sketchbook': s(44, 18),
  'objects/clock': s(36, 36),
  'objects/fridge': s(74, 142),
  'objects/door': s(92, 152),
  // 8 columns x 3 rows of 48x96: idle (6), walk (8), sitting (2)
  'characters/protagonist': s(384, 288),
  // DEV 0.0.3: the street, its things and its people
  'backgrounds/neighborhood-2026/sky': s(640, 360),
  'backgrounds/neighborhood-2026/clouds-far': s(1100, 220),
  'backgrounds/neighborhood-2026/clouds-near': s(1400, 320),
  'backgrounds/neighborhood-2026/mountains': s(1000, 200),
  'backgrounds/neighborhood-2026/far': s(1300, 200),
  'backgrounds/neighborhood-2026/villas': s(2000, 300),
  'backgrounds/neighborhood-2026/street': s(2400, 480),
  'backgrounds/neighborhood-2026/foreground': s(2700, 160),
  'objects/bench': s(64, 34),
  'objects/bicycle': s(64, 46),
  'objects/pots': s(70, 40),
  'objects/umbrella': s(20, 46),
  'objects/car': s(150, 62),
  // 8 columns x 5 rows of 48x96: idle (4), walk (8), look (2), talk (2), act (4)
  'characters/grandma': s(384, 480),
  'characters/owner': s(384, 480),
  'characters/worker': s(384, 480),
  'characters/walker': s(384, 480),
  'characters/child': s(384, 480),
  'characters/guardian': s(384, 480),
  // DEV 0.0.4: the corner shop (the street's sky shows through its window)
  'backgrounds/store-2026/room': s(960, 360),
  'backgrounds/store-2026/outside': s(300, 200),
  'backgrounds/store-2026/counter': s(256, 80),
  'objects/radio': s(44, 34),
  'objects/radio-on': s(44, 34),
  // DEV 0.0.5: the bus stop, the 23, the company's stop
  'backgrounds/busstop-2026/apartments': s(1000, 170),
  'backgrounds/busstop-2026/across': s(1420, 230),
  'backgrounds/busstop-2026/road': s(1600, 480),
  'backgrounds/busstop-2026/stop': s(1600, 480),
  'backgrounds/busstop-2026/front': s(1900, 80),
  'backgrounds/citybus-2026/room': s(760, 360),
  'backgrounds/citybus-2026/hills': s(900, 100),
  'backgrounds/citybus-2026/city': s(1300, 140),
  'backgrounds/citybus-2026/shops': s(1700, 120),
  'backgrounds/citybus-2026/poles': s(1150, 160),
  'backgrounds/citybus-2026/near': s(1500, 40),
  'backgrounds/industrial-2026/far': s(1000, 170),
  'backgrounds/industrial-2026/buildings': s(1400, 480),
  'backgrounds/industrial-2026/street': s(1400, 480),
  'objects/bus-17': s(330, 120),
  'objects/bus-17-open': s(330, 120),
  'objects/bus-23': s(330, 120),
  'objects/bus-23-open': s(330, 120),
  'objects/bus-41': s(330, 120),
  'objects/bus-41-open': s(330, 120),
  'objects/car-blue': s(150, 62),
  'objects/wallet': s(16, 9),
  'characters/grandpa': s(384, 480),
  'characters/uni-student': s(384, 480),
  'characters/commuter-woman': s(384, 480),
  'characters/commuter-man': s(384, 480),
  'characters/schoolkid': s(384, 480),
  'characters/driver': s(384, 480),
  'characters/sleeper': s(384, 480),
  'characters/phone-rider': s(384, 480),
  'characters/window-rider': s(384, 480),
  'characters/seat-lady': s(384, 480),
  'characters/seat-lady-sit': s(384, 480),
}

// what each place needs drawn, so only that is loaded before going there
// (the close-ups and photos are pictures in the page, loaded when opened)
const prefix = (...p) => Object.keys(ART).filter((k) => p.some((x) => k.startsWith(x)))
export const ART_FOR = {
  title: prefix('backgrounds/title/', 'objects/title-'),
  bedroom: prefix('backgrounds/bedroom-2026/', 'objects/', 'characters/protagonist').filter((k) => !STREET_OBJECTS.includes(k) && !STORE_OBJECTS.includes(k) && !BUS_OBJECTS.includes(k)),
  hallway: prefix('backgrounds/bedroom-2026/', 'backgrounds/hallway-2026/', 'objects/door', 'characters/protagonist'),
  neighborhood: [...prefix('backgrounds/neighborhood-2026/', 'characters/protagonist'), ...STREET_PEOPLE, ...STREET_OBJECTS],
  convenience_store: [...prefix('backgrounds/store-2026/', 'objects/radio', 'characters/owner', 'characters/protagonist'), 'backgrounds/neighborhood-2026/sky'],
  // DEV 0.0.5 (the street's sky and clouds over all three)
  bus_stop: [...prefix('backgrounds/busstop-2026/', 'objects/bus-', 'characters/protagonist'), 'objects/car', 'objects/car-blue', 'objects/wallet', ...char('grandpa', 'uni-student', 'commuter-woman', 'commuter-man', 'schoolkid'), ...['sky', 'clouds-far', 'clouds-near', 'mountains'].map((k) => `backgrounds/neighborhood-2026/${k}`)],
  city_bus: [...prefix('backgrounds/citybus-2026/', 'characters/protagonist'), ...char('driver', 'sleeper', 'phone-rider', 'window-rider', 'seat-lady', 'seat-lady-sit', 'commuter-woman', 'commuter-man'), ...['sky', 'clouds-far'].map((k) => `backgrounds/neighborhood-2026/${k}`)],
  industrial_district_stop: [...prefix('backgrounds/industrial-2026/', 'objects/bus-23', 'characters/protagonist'), 'objects/car', 'objects/car-blue', ...char('commuter-woman', 'commuter-man', 'worker', 'guardian'), ...['sky', 'clouds-far', 'clouds-near'].map((k) => `backgrounds/neighborhood-2026/${k}`)],
}

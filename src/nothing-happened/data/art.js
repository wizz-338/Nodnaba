// Every picture the game draws, with the size it takes up on the logical
// 640x360 screen. A replacement picture may have any resolution: it is drawn
// into this size. (Files: assets/index.js, how to replace one: README.md)
const s = (w, h) => ({ w, h })
const STREET_OBJECTS = ['objects/bench', 'objects/bicycle', 'objects/pots', 'objects/umbrella', 'objects/car']
const STORE_OBJECTS = ['objects/radio', 'objects/radio-on']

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
}

// what each place needs drawn, so only that is loaded before going there
// (the close-ups and photos are pictures in the page, loaded when opened)
const prefix = (...p) => Object.keys(ART).filter((k) => p.some((x) => k.startsWith(x)))
export const ART_FOR = {
  title: prefix('backgrounds/title/', 'objects/title-'),
  bedroom: prefix('backgrounds/bedroom-2026/', 'objects/', 'characters/protagonist').filter((k) => !STREET_OBJECTS.includes(k) && !STORE_OBJECTS.includes(k)),
  hallway: prefix('backgrounds/bedroom-2026/', 'backgrounds/hallway-2026/', 'objects/door', 'characters/protagonist'),
  neighborhood: [...prefix('backgrounds/neighborhood-2026/', 'characters/'), ...STREET_OBJECTS],
  convenience_store: [...prefix('backgrounds/store-2026/', 'objects/radio', 'characters/owner', 'characters/protagonist'), 'backgrounds/neighborhood-2026/sky'],
}

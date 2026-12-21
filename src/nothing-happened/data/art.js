// Every picture the game draws, with the size it takes up on the logical
// 640x360 screen. A replacement picture may have any resolution: it is drawn
// into this size. (Files: assets/index.js, how to replace one: README.md)
const s = (w, h) => ({ w, h })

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
}

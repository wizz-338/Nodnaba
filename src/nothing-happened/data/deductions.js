// What clues say together. needs: exactly these clues, in any order.
//   puzzle  the puzzle it belongs to; do: effects of making it; if: when it can be made (a condition, see game/Story.js)
export const DEDUCTIONS = [
  { id: 'key-in-box', needs: ['missing-key', 'drawer-note'], text: '집 열쇠도 보관함에 넣어 두었을지 모른다.', puzzle: 'box' },
  { id: 'box-code', needs: ['photo-date', 'box-number'], text: '보관함의 비밀번호는 0905일 가능성이 높다.', puzzle: 'memory-link', do: [{ solve: 'memory-link' }] },
  // DEV 0.0.4 (optional: turning the dial to 98.7 works without it)
  // DEV 0.0.5 (optional: one who knows can just take the 23)
  { id: 'bus-route', needs: ['company-address', 'route-map'], text: '회사가 있는 한빛산업단지를 지나는 버스는 23번이다.', puzzle: 'puzzle_bus_route_2026', do: [{ solve: 'puzzle_bus_route_2026' }, { event: ['event_bus_route_2026', 'solved'] }, { pass: 1 }] },
  { id: 'radio-frequency', needs: ['radio-note', 'broadcast-schedule'], text: '뉴스가 끝나고 노래가 나오는 방송: 98.7 MHz, 아침의 음악.', puzzle: 'puzzle_radio_repair_2026' },
]

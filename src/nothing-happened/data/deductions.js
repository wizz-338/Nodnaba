// What clues say together. needs: exactly these clues, in any order.
//   puzzle  the puzzle it belongs to; do: effects of making it; if: when it can be made (a condition, see game/Story.js)
export const DEDUCTIONS = [
  { id: 'key-in-box', needs: ['missing-key', 'drawer-note'], text: '집 열쇠도 보관함에 넣어 두었을지 모른다.', puzzle: 'box' },
  { id: 'box-code', needs: ['photo-date', 'box-number'], text: '보관함의 비밀번호는 0905일 가능성이 높다.', puzzle: 'memory-link', do: [{ solve: 'memory-link' }] },
  // DEV 0.0.4 (optional: turning the dial to 98.7 works without it)
  // DEV 0.0.5 (optional: one who knows can just take the 23)
  { id: 'bus-route', needs: ['company-address', 'route-map'], text: '회사가 있는 한빛산업단지를 지나는 버스는 23번이다.', puzzle: 'puzzle_bus_route_2026', do: [{ solve: 'puzzle_bus_route_2026' }, { event: ['event_bus_route_2026', 'solved'] }, { pass: 1 }] },
  { id: 'radio-frequency', needs: ['radio-note', 'broadcast-schedule'], text: '뉴스가 끝나고 노래가 나오는 방송: 98.7 MHz, 아침의 음악.', puzzle: 'puzzle_radio_repair_2026' },
  // DEV 0.0.7 (optional): two things in the old photo that are surely the same as today's,
  // one of them the way up. Any such pair will do; colour alone is never a match.
  ...[
    ['match-crossing', 'match-stairs'],
    ['match-tank', 'match-stairs'],
    ['match-tree', 'match-stairs'],
    ['match-shop', 'match-stairs'],
    ['match-crossing', 'match-tank'],
    ['match-crossing', 'match-tree'],
    ['match-shop', 'match-crossing'],
  ].map((needs, i) => ({
    id: `childhood-place-${i + 1}`,
    needs,
    text: '사진을 찍은 곳은 철길 건널목 앞이다. 철길을 건너 저 계단을 오르면 사진 속 언덕이다.',
    puzzle: 'puzzle_childhood_place_2026',
    if: { not: { puzzle: 'puzzle_childhood_place_2026' } },
    do: [{ solve: 'puzzle_childhood_place_2026' }, { event: ['event_childhood_place_2026', 'found'] }, { record: ['event_childhood_place_2026', 'solvedWith', needs] }, { act: ['found'] }],
  })),
  // EPISODE 05 (needed for the meeting): the table against the measurements shows that it is
  // off; that, with why (the history, the compare tool or 서준), says what happened
  { id: 'report-off', needs: ['report-table', 'data-raw'], text: '표 3의 값이 원본과 한 줄씩 어긋나 있다.', puzzle: 'puzzle_office_report_2026', do: [{ clue: 'numbers-off' }, { record: ['event_office_report_2026', 'offFound', true] }] },
  ...[
    ['numbers-off', 'history-blank-row'],
    ['compare-shift', 'history-blank-row'],
    ['numbers-off', 'seojun-said'],
    ['compare-shift', 'seojun-said'],
  ].map((needs, i) => ({
    id: `report-cause-${i + 1}`,
    needs,
    text: '어제 표 3의 빈 줄을 지울 때 C의 줄까지 지워져, 그 아래 값이 한 칸씩 올라갔다. 원본대로 다시 맞추면 된다.',
    puzzle: 'puzzle_office_report_2026',
    if: { not: { puzzle: 'puzzle_office_report_2026' } },
    do: [{ solve: 'puzzle_office_report_2026' }, { event: ['event_office_report_2026', 'found'] }, { record: ['event_office_report_2026', 'solvedWith', needs] }, { memory: 'memory_numbers_off' }],
  })),
]

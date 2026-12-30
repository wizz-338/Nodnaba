// The puzzles of each episode, for the notebook's "solved" page. Any order works:
// nothing here is a gate, only a record.
export const PUZZLES = {
  yesterday: { episode: 1, title: '어제의 기억', text: '책 아래에서 작은 열쇠를 찾았다.' },
  drawer: { episode: 1, title: '오래된 서랍', text: '작은 황동 열쇠는 책상 서랍의 것이었다.' },
  'memory-link': { episode: 1, title: '기억의 연결', text: '사진과 메모가 같은 날을 가리키고 있었다.' },
  box: { episode: 1, title: '오래된 보관함', text: '잊지 않으려고 고른 번호로 열었다.' },
  'going-out': { episode: 1, title: '외출', text: '열쇠를 찾아 집을 나섰다.' },
  // DEV 0.0.3 (optional: the street goes on without it)
  'yellow-umbrella': { episode: 2, title: '노란 우산', text: '할머니의 사진첩에서 비 오는 날 놀이터의 노란 우산을 찾았다.' },
  // DEV 0.0.4 (both optional)
  puzzle_radio_repair_2026: { episode: 3, title: '고장 난 라디오', text: '건전지를 갈고, 접촉부를 닦고, 98.7 MHz를 찾았다. 노래가 다시 나왔다.' },
  puzzle_store_ledger_2026: { episode: 3, title: '맞지 않는 장부', text: '빵 두 개를 2,500원으로 적은 실수였다. 합계는 6,000원.' },
  // DEV 0.0.5 (the route is the way on; the wallet is optional)
  puzzle_bus_route_2026: { episode: 4, title: '몇 번 버스였더라', text: '회사 주소와 노선 안내도를 맞춰 보니 23번이었다.' },
  puzzle_lost_wallet_2026: { episode: 4, title: '누군가의 지갑', text: '갈색 지갑, 흠집, 고양이 사진. 정류장의 아저씨 지갑이었다.' },
  // DEV 0.0.7 (optional: the hill can be reached by just walking there)
  // EPISODE 05 (needed: the meeting waits for it; hints all the way)
  puzzle_office_report_2026: { episode: 5, title: '보고서 오류', text: '빈 줄을 지우다 C의 줄이 같이 지워졌다. 그 아래가 한 칸씩 올라가 C가 불합격으로 보였다. 원본대로 맞췄다.' },
  // DEV 0.0.8 (optional: putting the day in order; any moments, no "right" ones)
  puzzle_day_reflection_2026: { episode: 7, title: '하루의 흔적', text: '오늘 있었던 일 몇 가지를 아침부터 차례로 떠올려 보았다.' },
  puzzle_childhood_place_2026: { episode: 6, title: '사진 속 그곳', text: '물탱크는 회색이 되고 문구점은 꽃집이 됐지만, 건널목과 계단은 그대로였다. 철길을 건너 계단을 오르면 그 언덕이다.' },
}

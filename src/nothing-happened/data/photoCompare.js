// DEV 0.0.7: the old photo (2010) beside what is there now (components/PhotoComparePanel.jsx).
// spots: places in the photo (in its 240x150 frame). A spot matches one thing seen today,
// never by colour alone: each `why` says what is the same, each `no` why something is not.
export const PHOTO_COMPARE = {
  photo: 'inspect/old-photo-2010',
  event: 'event_childhood_place_2026',
  spots: [
    { id: 'tank', label: '언덕 위 빨간 물탱크', x: 126, y: 4, w: 32, h: 44, match: 'now-tank', gives: 'match-tank', why: '색은 바뀌었지만 다리 넷, 오른쪽 사다리, 둥근 뚜껑이 그대로다. 벗겨진 칠 아래로 빨간색도 보인다.' },
    { id: 'crossing', label: '건널목 (X자 표지판, 차단기)', x: 66, y: 70, w: 64, h: 60, match: 'now-crossing', gives: 'match-crossing', why: '경고등과 차단기는 새것이지만, X자 표지판과 철길 앞 기둥 자리가 같다.' },
    { id: 'shop', label: '행운문구', x: 12, y: 62, w: 80, h: 68, match: 'now-shop', gives: 'match-shop', why: '아치 모양 창문과 둥근 간판 걸이가 같다. 꽃집 간판 아래 ‘행운문구’ 자국도 있다.' },
    { id: 'tree', label: '기울어진 어린 나무', x: 134, y: 52, w: 34, h: 70, match: 'now-tree', gives: 'match-tree', why: '훨씬 커졌지만 줄기가 오른쪽으로 기운 모양이 그대로다. 계단 바로 아래에 있는 것도 같다.' },
    { id: 'stairs', label: '언덕으로 오르는 계단', x: 168, y: 50, w: 60, h: 64, match: 'now-stairs', gives: 'match-stairs', why: '철길 너머 언덕으로 오르는 계단. 지금도 같은 자리에 있다.' },
  ],
  // what a wrong pair is told (by spot + seen thing); otherwise `different`
  no: {
    'tank+now-postbox': '빨갛기는 하지만, 우체통에는 다리도 사다리도 없다. 색만 같다.',
    'shop+now-old-stationery': '문구점이긴 하지만 둥근 간판도, 아치 모양 창문도 없다. 다른 가게다.',
    'shop+now-postbox': '빨간 것끼리일 뿐이다.',
    'crossing+now-stairs': '계단은 건널목 너머에 있다. 같은 것은 아니다.',
    'stairs+now-crossing': '건널목은 계단 앞이다. 같은 것은 아니다.',
  },
  different: '모양이 다르다. 같은 것 같지는 않다.',
  // asked for one at a time (never the answer at once)
  hints: [
    '색보다 모양을 보자. 다리가 몇 개인지, 창문이 어떤 모양인지, 어느 쪽으로 기울었는지.',
    '건널목과 계단은 지금도 그 자리에 있다. 철길 건널목 앞에서 하나씩 살펴보자.',
    '사진의 ‘언덕으로 오르는 계단’과 지금의 ‘언덕 아래 계단’을 골라 비교해 보자. 그다음 수첩에서 맞춘 것 두 개를 이어 보자.',
  ],
}

// Small events with the people of a place, and what may follow from them in a
// later era (the butterfly effect). Whatever the person chose is kept in the
// save (progress.events, systems/MemorySystem.js: EventMemory); nothing here
// scores it. There is no right or wrong way to have spent a morning.
//
// `later` is for writing the later eras: none of it is shown in this version,
// and no later era exists yet. It only says what each record should lead to.
export const EVENTS = {
  event_grandmother_photo_2026: {
    title: '잠깐이면 되는데',
    npc: 'grandma',
    era: '2026',
    place: 'neighborhood',
    states: ['not_started', 'declined', 'accepted', 'completed'],
    // declined -> accepted -> completed is a person who said no, then came back
    puzzle: 'yellow-umbrella',
    memory: 'memory_yellow_umbrella', // optional: nothing needs it
    later: {
      2033: {
        place: 'neighborhood',
        note: '편의점 옆 작은 꽃집. 주인은 그 할머니의 손녀다.',
        if_completed: '손녀가 주인공을 어렴풋이 알아본다. "할머니가 예전에, 사진 찾아 준 총각 얘기를 하셨었는데." 노란 우산이 가게 구석에 걸려 있다.',
        if_declined_then_completed: '같다. 다만 손녀는 "그날 바쁘셨다던데, 다시 와 주셨다고" 라고 덧붙인다.',
        if_declined: '손녀는 주인공을 모른다. 가게는 같고, 노란 우산은 없다.',
        if_not_started: '같은 꽃집. 주인공과 손녀 사이에 아무 이야기도 없다.',
      },
      2041: {
        place: 'neighborhood',
        note: '같은 자리의 무인 꽃집. 계산대 대신 화면이 인사한다.',
        if_completed: '주인공의 독백: "여기서 노란 우산을 본 적이 있었는데." 기억 수첩의 ‘노란 우산’이 다시 빛난다.',
        if_declined: '주인공의 독백: "여기가 원래 무슨 가게였더라."',
        if_not_started: '독백 없음. 지나간다.',
      },
    },
  },
  // DEV 0.0.4: the shop. As above: nothing in `later` is shown in this version.
  event_radio_repair_2026: {
    title: '고장 난 라디오',
    npc: 'owner',
    era: '2026',
    place: 'convenience_store',
    states: ['not_started', 'declined', 'accepted', 'repaired'],
    // the record also keeps: the order things were done in (steps), whether the
    // music was listened to together (listened), and the memories found
    puzzle: 'puzzle_radio_repair_2026',
    memory: 'memory_unknown_song',
    later: {
      2029: { note: '사장님은 라디오 대신 자동 재생 스피커를 쓴다.', if_repaired: '라디오는 계산대 옆 선반에 그대로 놓여 있다. "가끔은 이걸로 들어."', if_not_repaired: '라디오는 보이지 않는다.' },
      2033: { note: '편의점의 관리와 정산이 자동화된다. 장부는 더 이상 손으로 쓰지 않는다.', if_ledger: '사장님이 마지막 손글씨 장부를 기념으로 남겨 두었다.' },
      2037: { note: '사장님이 매일 나오지 않아도 가게가 정상적으로 돌아간다.', if_listened: '사장님은 그래도 아침마다 잠깐 들러 음악을 튼다.' },
      2041: { note: '같은 자리에서 같은 노래가 흘러나온다. 사장님도 라디오도 없다.', if_repaired: '주인공의 독백: "이 노래, 그 라디오에서 나오던 거다."', if_not_repaired: '주인공의 독백: "어디서 들어 본 노래인데."' },
    },
  },
  event_store_ledger_2026: {
    title: '맞지 않는 장부',
    npc: 'owner',
    era: '2026',
    place: 'convenience_store',
    states: ['not_started', 'asked', 'completed'],
    puzzle: 'puzzle_store_ledger_2026',
    memory: 'memory_handwritten_ledger',
    later: { 2033: { note: '정산이 자동화된 해. 장부를 고쳐 준 기록은 이 해의 사장님 대사로 이어진다.' } },
  },
}

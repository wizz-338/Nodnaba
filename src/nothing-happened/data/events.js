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
  // DEV 0.0.5: the bus stop and the bus. Nothing in `later` is shown in this version.
  // The record (notes) keeps: clues in the order seen (clueOrder), what was done
  // while waiting (waiting: ['talk', 'bench', 'sky', ...]), the route boarded,
  // whether the song was remembered (song), and the memories found.
  event_bus_route_2026: {
    title: '몇 번 버스였더라',
    npc: null,
    era: '2026',
    place: 'bus_stop',
    states: ['not_started', 'solved', 'boarded', 'arrived'],
    puzzle: 'puzzle_bus_route_2026',
    later: {
      2026: { note: '버스가 늦고 사람들이 기다린다. 그 사이 우연한 대화가 생긴다.' },
      2029: { note: 'AI가 정확한 도착 시간을 알려 준다. 기다리는 시간이 줄어든다.', if_talked: '“예전엔 여기서 한참 기다렸는데.”' },
      2033: { note: '출발 시간이 자동으로 맞춰진다. 정류장에서 다른 사람과 마주치는 시간이 줄어든다.', if_sky: '같은 자리에서 하늘을 올려다보는 사람은 없다.' },
      2037: { note: '개인 맞춤 이동 수단이 배정된다. 정류장을 쓰는 사람이 줄어든다.', if_bench: '벤치만 그대로 남아 있다.' },
      2041: { note: '이동이 완벽하게 최적화된다. 기다릴 이유가 거의 없다.', if_waited: '주인공의 독백: "여기서 버스를 기다리던 아침이 있었는데."', if_song: '창밖을 보며 그 노래를 떠올린다.' },
    },
  },
  event_lost_wallet_2026: {
    title: '누군가의 지갑',
    npc: 'commuter-man',
    era: '2026',
    place: 'bus_stop',
    states: ['not_started', 'left', 'found', 'returned'],
    puzzle: 'puzzle_lost_wallet_2026',
    memory: 'memory_someones_wallet',
    later: { 2033: { note: '잃어버린 물건은 위치 추적으로 곧바로 주인에게 돌아간다.', if_returned: '그 아저씨의 고양이 이야기를 떠올린다.' } },
  },
  event_waiting_together_2026: {
    title: '버스가 참 안 오네',
    npc: 'grandpa',
    era: '2026',
    place: 'bus_stop',
    states: ['not_started', 'declined', 'sat', 'talked'],
    memory: 'memory_waiting_together',
    later: { 2037: { note: '정류장 벤치에 앉아 이야기하는 사람이 없다.', if_talked: '“옛날에는 시간표도 없었어.” 그 말이 떠오른다.' } },
  },
  event_bus_seat_2026: {
    title: '빈자리',
    npc: 'seat-lady',
    era: '2026',
    place: 'city_bus',
    states: ['not_started', 'sat', 'yielded', 'kept', 'moved'],
    memory: 'memory_empty_seat',
    later: { 2037: { note: '좌석은 미리 배정되고, 양보할 일이 생기지 않는다.' } },
  },
}

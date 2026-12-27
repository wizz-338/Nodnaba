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
  // DEV 0.0.7: the evening after work. Stored only: the later eras read these.
  event_minseok_meet_2026: {
    title: '용건 없는 연락',
    npc: 'friend_minseok',
    era: '2026',
    place: 'evening_shopping_street',
    states: ['not_started', 'answered', 'met', 'skipped'],
    memory: 'memory_contact_without_reason',
    later: {
      2026: { note: '특별한 이유 없이 만나고 걷는다.' },
      2029: { note: 'AI가 두 사람의 일정을 맞춰 약속을 잡아 준다.' },
      2033: { note: '연락과 만남이 효율적으로 관리된다. 비어 있는 시간이 남지 않는다.' },
      2037: { note: 'AI가 서로의 근황을 정리해 전해 준다. 물어볼 것이 없다.' },
      2041: { note: '직접 만나지 않아도 서로의 소식을 모두 알고 있다.', if_met: '그때는 그냥 얼굴이나 보자고 했었다.' },
    },
  },
  event_street_food_2026: {
    title: '길거리 음식',
    npc: 'friend_minseok',
    era: '2026',
    place: 'evening_shopping_street',
    states: ['not_started', 'together', 'his-only', 'passed'],
    memory: 'memory_warm_fishcake_soup',
    later: { 2033: { note: '어묵 가게 자리에는 무인 판매대가 있다.' } },
  },
  event_old_photo_2026: {
    title: '오래된 사진',
    npc: 'friend_minseok',
    era: '2026',
    place: 'evening_shopping_street',
    states: ['not_started', 'shown', 'looked'],
    memory: 'memory_old_photo',
    later: { 2037: { note: '사진은 AI가 장소와 날짜를 붙여 정리해 둔다. 찾아갈 필요가 없다.' } },
  },
  event_childhood_place_2026: {
    title: '사진 속 그곳',
    npc: 'friend_minseok',
    era: '2026',
    place: 'railway_crossing',
    states: ['not_started', 'searching', 'found', 'arrived'],
    puzzle: 'puzzle_childhood_place_2026',
    memory: 'memory_different_road',
    later: { 2029: { note: '지도가 사진 속 장소까지 바로 안내한다. 길을 잘못 들 일이 없다.' } },
  },
  event_take_long_way_2026: {
    title: '조금 돌아가자',
    npc: 'friend_minseok',
    era: '2026',
    place: 'railway_crossing',
    states: ['not_started', 'river', 'shortcut', 'walked'],
    memory: 'memory_take_long_way',
    later: { 2033: { note: '산책로는 더 깨끗해지고, 걷기 좋은 시간이 추천된다.' } },
  },
  event_casual_conversation_2026: {
    title: '별것 아닌 이야기',
    npc: 'friend_minseok',
    era: '2026',
    place: null,
    states: ['not_started', 'talked'],
    memory: 'memory_casual_conversation',
  },
  event_just_beautiful_2026: {
    title: '그냥 예뻐서',
    npc: 'friend_minseok',
    era: '2026',
    place: 'sunset_hill',
    states: ['not_started', 'arrived', 'watched', 'left'],
    memory: 'memory_just_beautiful',
    later: {
      2026: { note: '노을 언덕에서 이유 없이 하늘을 본다.' },
      2033: { note: '노을 언덕은 그대로다. 풍경을 보기 좋은 시간이 휴대폰으로 추천된다.' },
      2041: { note: '언덕에는 아무도 없다. 하늘은 그대로다.', if_watched: '“그냥 예뻐서.” 누군가 그렇게 말했던 저녁이 있었다.' },
    },
  },
  event_see_you_again_2026: {
    title: '다음에 또 보자',
    npc: 'friend_minseok',
    era: '2026',
    place: 'evening_shopping_street',
    states: ['not_started', 'said'],
    memory: 'memory_see_you_again',
  },
}

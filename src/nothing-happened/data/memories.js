// Memories: they mean something, and solve nothing. All can be missed.
export const MEMORIES = {
  'small-laughs': { title: '사소한 것에 웃던 시절', text: '네가 어른이 되어서도 지금처럼 사소한 것에 웃을 수 있었으면 좋겠다.', from: '어머니의 오래된 편지', image: 'items/mother-letter' },
  'ordinary-days': { title: '별것 아닌 날들', text: '비 온 날, 구름이 컸던 날, 집에 가던 길. 별것 아닌 날들을 빼곡히 적어 두었다.', from: '작은 수첩', image: 'ui/photo-sky' },
  // DEV 0.0.3: only by helping grandma with her photo (data/events.js). Optional.
  memory_yellow_umbrella: { title: '노란 우산', text: '비가 오던 날에도 집에 가기 싫어했던 아이. 할머니는 그날을 아직 기억하고 있었다.', from: '골목에서 만난 할머니', image: 'album/yellow-umbrella' },
  // DEV 0.0.4: the shop (all four optional). era/place/npc/event go into the
  // save with the memory (progress.memoryInfo), for the later eras.
  memory_unknown_song: { title: '이름 모를 노래', text: '고장 난 줄 알았던 라디오에서 다시 흘러나온 오래된 음악.', from: '모퉁이 편의점', image: 'inspect/radio-front-on', era: '2026', place: 'convenience_store', npc: 'owner', event: 'event_radio_repair_2026' },
  memory_handwritten_ledger: { title: '삐뚤어진 숫자', text: '틀린 숫자 하나 때문에 두 사람이 잠시 머리를 맞댔다.', from: '모퉁이 편의점', image: 'inspect/ledger', era: '2026', place: 'convenience_store', npc: 'owner', event: 'event_store_ledger_2026' },
  memory_fathers_things: { title: '아버지의 물건', text: '라디오도, 금전등록기도, 벽시계도. 사장님의 가게에는 아버지가 쓰던 물건이 그대로 있었다.', from: '모퉁이 편의점', image: 'inspect/store-photo', era: '2026', place: 'convenience_store', npc: 'owner', event: 'event_radio_repair_2026' },
  memory_short_morning: { title: '잠깐의 아침', text: '노래 한 곡이 끝날 때까지, 둘 다 아무 말도 하지 않았다.', from: '모퉁이 편의점', image: 'inspect/radio-front-on', era: '2026', place: 'convenience_store', npc: 'owner', event: 'event_radio_repair_2026' },
  // DEV 0.0.5: the bus stop and the bus (all five optional)
  memory_someones_wallet: { title: '누군가의 지갑', text: '잃어버린 물건 하나 덕분에 모르는 사람의 이야기를 들었다.', from: '꽃잎빌라 앞 정류장', image: 'inspect/wallet', era: '2026', place: 'bus_stop', npc: 'commuter-man', event: 'event_lost_wallet_2026' },
  memory_waiting_together: { title: '같이 기다리던 시간', text: '이름도 모르는 사람과 버스를 기다리며 나눈 이야기.', from: '꽃잎빌라 앞 정류장', image: 'ui/memory-stop-bench', era: '2026', place: 'bus_stop', npc: 'grandpa', event: 'event_waiting_together_2026' },
  memory_winter_sky: { title: '겨울 하늘', text: '버스를 기다리다 잠시 올려다본 하늘.', from: '꽃잎빌라 앞 정류장', image: 'ui/photo-sky', era: '2026', place: 'bus_stop', npc: null, event: 'event_bus_route_2026' },
  memory_empty_seat: { title: '작은 빈자리', text: '버스 안에서 잠시 다른 사람에게 내어 준 자리.', from: '23번 버스', image: 'ui/memory-bus-seat', era: '2026', place: 'city_bus', npc: 'seat-lady', event: 'event_bus_seat_2026' },
  memory_passing_by: { title: '창밖으로 지나가던 것들', text: '버스 창밖으로 가게와 나무와 사람들이 천천히 지나갔다.', from: '23번 버스', image: 'ui/memory-bus-window', era: '2026', place: 'city_bus', npc: null, event: 'event_bus_route_2026' },
}

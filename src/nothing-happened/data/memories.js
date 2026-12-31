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
  // DEV 0.0.7: the evening with Minseok (each only for what was really lived; all can be missed)
  memory_contact_without_reason: { title: '용건 없는 연락', text: '그냥 얼굴이나 보자는 말에, 정말로 얼굴을 보러 갔다.', from: '저녁 상점거리', image: 'ui/memory-shops', era: '2026', place: 'evening_shopping_street', npc: 'friend_minseok', event: 'event_minseok_meet_2026' },
  memory_warm_fishcake_soup: { title: '따뜻한 어묵 국물', text: '종이컵에 담긴 국물이 손을 데웠다. 옛날보다 비싸졌다고 둘이서 투덜거렸다.', from: '저녁 상점거리', image: 'inspect/fishcake-cup', era: '2026', place: 'evening_shopping_street', npc: 'friend_minseok', event: 'event_street_food_2026' },
  memory_old_photo: { title: '오래된 사진', text: '2010년 가을. 빨간 물탱크, 철길 건널목, 기울어진 나무가 있는 사진.', from: '민석의 휴대폰', image: 'inspect/old-photo-2010', era: '2026', place: 'evening_shopping_street', npc: 'friend_minseok', event: 'event_old_photo_2026' },
  memory_different_road: { title: '기억과 다른 길', text: '여기였던 것 같았는데, 아니었다. 그래도 온 김에 조금 걸었다.', from: '상점거리 뒷골목', image: 'ui/memory-alley', era: '2026', place: 'back_alley_lot', npc: null, event: 'event_childhood_place_2026' },
  memory_take_long_way: { title: '조금 돌아가자', text: '금방 가는 길을 두고, 하천을 따라 천천히 걸었다.', from: '하천 산책로', image: 'ui/memory-river', era: '2026', place: 'riverside_walk', npc: 'friend_minseok', event: 'event_take_long_way_2026' },
  memory_casual_conversation: { title: '별것 아닌 이야기', text: '왜 그렇게 재밌었는지 모르겠다고 했다. 그냥 재밌었겠지.', from: '저녁 산책길', image: 'ui/memory-river', era: '2026', place: null, npc: 'friend_minseok', event: 'event_casual_conversation_2026' },
  memory_just_beautiful: { title: '그냥 예뻐서', text: '특별한 이유 없이 함께 바라보았던 저녁 하늘.', from: '노을 언덕', image: 'ui/memory-hill', era: '2026', place: 'sunset_hill', npc: 'friend_minseok', event: 'event_just_beautiful_2026' },
  // EPISODE 05: the office (each only for what was had)
  memory_bad_joke: { title: '재미없는 농담', text: '컴퓨터는 윈도우가 있어서 안 춥다고 했다. 아무도 웃지 않았다.', from: '3층 사무실', image: 'ui/memory-office-desk', era: '2026', place: 'company_office', npc: 'jihoon', event: 'event_office_joke_2026' },
  memory_numbers_off: { title: '어긋난 숫자', text: '한 줄이 지워지자 아래 숫자들이 하나씩 올라가 있었다.', from: '업무용 PC', image: 'ui/memory-office-pc', era: '2026', place: 'company_office', npc: null, event: 'event_office_report_2026' },
  memory_broken_again: { title: '또 고장 났네', text: '이번 주만 세 번째라고 했다. 고치는 건 이제 서준이 제일 잘한다.', from: '사무실 프린터', image: 'ui/memory-office-printer', era: '2026', place: 'company_office', npc: 'seojun', event: 'event_office_printer_2026' },
  memory_two_coffees: { title: '커피 두 잔', text: '두 번째 잔이 더 맛있다고 했다. 정말 조금 더 맛있었다.', from: '휴게실', image: 'ui/memory-office-coffee', era: '2026', place: 'company_break_room', npc: 'yuna', event: 'event_office_coffee_2026' },
  memory_what_to_eat: { title: '오늘 뭐 먹지?', text: '매일 하는 고민. 오늘도 금방 정했다.', from: '점심시간', image: 'ui/memory-office-lunch', era: '2026', place: 'company_office', npc: 'jihoon', event: 'event_office_lunch_2026' },
  memory_rooftop_break: { title: '잠깐의 옥상', text: '공장 지붕 위로 구름이 지나갔다. 잠깐, 아무 생각도 안 했다.', from: '회사 옥상', image: 'ui/memory-office-roof', era: '2026', place: 'company_rooftop', npc: null, event: 'event_office_rooftop_2026' },
  memory_good_work: { title: '수고했어', text: '매일 듣는 말인데, 오늘은 조금 다르게 들렸다.', from: '3층 사무실', image: 'ui/memory-office-evening', era: '2026', place: 'company_office', npc: 'team-lead', event: 'event_office_day_2026' },
  // DEV 0.0.8: EPISODE 07, the night (each only for what was really done; all but the last can be missed)
  memory_road_back_home: { title: '돌아오는 길', text: '아침에 나섰던 골목으로, 불 켜진 창들 사이를 지나 돌아왔다.', from: '밤의 골목', image: 'ui/memory-night-street', era: '2026', place: 'neighborhood', npc: null, event: 'event_evening_routine_2026' },
  memory_store_before_closing: { title: '문 닫기 전의 편의점', text: '오늘도 수고했다는 말을 들었다. 사장님도 오늘 하루를 마치는 중이었다.', from: '모퉁이 편의점', image: 'ui/memory-night-store', era: '2026', place: 'convenience_store', npc: 'owner', event: 'event_night_store_2026' },
  memory_mothers_voice: { title: '엄마의 목소리', text: '밥은 먹었냐고, 별일 없었냐고 물었다. 별일 없었다고 했다.', from: '밤의 전화', image: 'ui/memory-night-call', era: '2026', place: 'bedroom', npc: 'mother', event: 'event_mother_call_night_2026' },
  memory_fragments_of_today: { title: '오늘의 조각들', text: '아침부터 저녁까지, 오늘 있었던 일을 차례로 떠올려 보았다.', from: '스케치북', image: 'ui/memory-night-fragments', era: '2026', place: 'bedroom', npc: null, event: 'event_day_reflection_2026' },
  memory_night_outside_window: { title: '창밖의 밤', text: '불 켜진 창이 몇 개 남아 있었다. 그 너머로 구름이 천천히 지나갔다.', from: '내 방 창가', image: 'ui/memory-night-window', era: '2026', place: 'bedroom', npc: null, event: 'event_bedroom_night_view_2026' },
  memory_ordinary_day: { title: '별다를 것 없는 하루', text: '오늘도 별다를 것 없는 하루였다.', from: '2026년 12월 18일', image: 'ui/memory-night-room', era: '2026', place: 'bedroom', npc: null, event: 'event_chapter01_ending' },
  memory_see_you_again: { title: '다음에 또 보자', text: '날짜도 정하지 않고, 다음에 또 보자고 했다.', from: '저녁 상점거리', image: 'ui/memory-shops', era: '2026', place: 'evening_shopping_street', npc: 'friend_minseok', event: 'event_see_you_again_2026' },
}

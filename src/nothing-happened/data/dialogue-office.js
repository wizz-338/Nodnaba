// EPISODE 05 "오늘도 출근": a day at the office (온결테크 본관, 3층 시험평가팀), added
// after DEV 0.0.7 (the episode the evening was waiting for). The same script language as
// data/dialogue.js (it spreads this into DIALOGUE). An ordinary day: a joke nobody laughs
// at, a table one row off, the printer again, lunch, coffee, the roof, "수고했어".
const me = (text, extra) => ({ kind: 'thought', text, ...extra })
const I = (text, extra) => ({ kind: 'speech', speaker: '나', text, ...extra })
const say =
  (npc, speaker) =>
  (...lines) =>
    lines.map((l) => (typeof l === 'string' ? { kind: 'speech', npc, speaker, text: l, act: 'talk' } : { kind: 'speech', npc, speaker, act: 'talk', ...l }))
const jh = say('jihoon', '지훈')
const tl = say('team-lead', '팀장님')
const yn = say('yuna', '유나')
const sj = say('seojun', '서준')

const REPORT = 'event_office_report_2026'
const JOKE = 'event_office_joke_2026'
const PRINT = 'event_office_printer_2026'
const MEETING = 'event_office_meeting_2026'
const LUNCH = 'event_office_lunch_2026'
const COFFEE = 'event_office_coffee_2026'
const ROOF = 'event_office_rooftop_2026'
const DAY = 'event_office_day_2026'
const lunch = (what, together) => [{ event: [LUNCH, together ? 'together' : 'alone'] }, { record: [LUNCH, 'menu', what] }, { act: ['lunch', what] }]

export const OFFICE = {
  // ---- the lobby
  'lobby-first': [me('온결테크 본관.'), me('로비에 히터 바람이 따뜻하게 돌고 있다.')],
  'lobby-desk': [me('안내 데스크. 아직 아무도 없다.'), me('방문객 명부 옆에 사탕 바구니가 있다.')],
  'lobby-board': [me('층별 안내.'), me('3층 시험평가팀 · 회의실 · 휴게실. 옥상은 계단으로.')],
  'lobby-plant': [me('큰 화분. 잎 끝이 조금 말랐다.')],
  'lobby-window': [me('유리문 너머로 산업단지 길이 보인다.'), me('아까 버스에서 내린 사람들이 아직 걷고 있다.')],
  'lobby-gate': [me('사원증을 대자 짧게 삑 소리가 났다.', { do: [{ sound: 'card-beep' }] })],
  'lobby-not-yet': [me('출근한 지 얼마 안 됐다.'), me('일단 올라가자.')],
  'lobby-work-left': [me('아직 할 일이 남아 있다.')],
  'lobby-leave': [me('오늘 하루도 끝.'), me('밖으로 나가자.')],
  elevator: [me('엘리베이터. 3층.', { do: [{ sound: 'elevator' }] })],

  // ---- the office (3층 시험평가팀)
  'office-first': [me('3층 시험평가팀.'), me('아직 자리가 반쯤 비어 있다.')],
  'office-window': [me('창밖으로 공장 지붕들이 이어져 있다.'), me('굴뚝 연기가 옆으로 눕는다. 바람이 부나 보다.')],
  'office-clock': [me('벽시계가 2분쯤 빠르다.'), me('다들 알고 있지만 아무도 고치지 않는다.')],
  'office-whiteboard': [me('화이트보드. 지난주 회의 때 그린 표가 반쯤 지워져 있다.'), me('구석에 누가 고양이를 그려 놓았다.')],
  'office-plant': [me('지훈의 책상 옆 작은 선인장.'), me('이름표에 ‘선인장 2호’라고 적혀 있다. 1호는 어떻게 됐을까.')],
  'office-water': [me('정수기. 종이컵이 몇 개 남지 않았다.')],
  'desk-first': [me('내 자리.'), me('모니터 옆 포스트잇이 하나 떨어져 있다.'), me('일단 컴퓨터부터 켜자.')],

  // ---- 지훈: the desk next to mine. Bad jokes, and he knows where things are
  'jihoon-morning': [
    ...jh('왔어? 오늘 좀 늦었네.', '아 맞다. 너 그거 알아?'),
    {
      ...jh('컴퓨터가 왜 추위를 안 타는지.')[0],
      choices: [
        { id: 'why', text: '왜?', do: [{ record: [JOKE, 'answer', 'why'] }, { talk: 'jihoon-joke-why' }] },
        { id: 'no', text: '…모르고 싶어.', do: [{ record: [JOKE, 'answer', 'no'] }, { talk: 'jihoon-joke-no' }] },
        { id: 'later', text: '나중에 들을게.', do: [{ record: [JOKE, 'answer', 'later'] }, { event: [JOKE, 'avoided'] }, { talk: 'jihoon-joke-later' }] },
      ],
    },
  ],
  'jihoon-joke-why': [...jh('윈도우가 있어서.'), me('……', { do: [{ event: [JOKE, 'heard'] }, { memory: 'memory_bad_joke' }] }), ...jh('아 왜. 재밌잖아.', '팀장님이 메일 보냈더라. 3번 표 어쩌고.')],
  'jihoon-joke-no': [...jh('윈도우가 있어서.'), me('결국 들었다.', { do: [{ event: [JOKE, 'heard'] }, { memory: 'memory_bad_joke' }] }), ...jh('표정 봐. 웃음 참는 거 다 보여.', '아, 팀장님이 메일 보냈더라. 3번 표 어쩌고.')],
  'jihoon-joke-later': [...jh('이건 아침에 들어야 되는 건데.', '아무튼 팀장님 메일 왔어. 3번 표 어쩌고.')],
  'jihoon-history': [...jh('그 파일? 수정 이력 봐 봐.', '파일 정보 누르면 누가 언제 고쳤는지 다 나와.')],
  'jihoon-found': [...jh('찾았어? 역시.', '나는 그 표 세 번 봤는데 몰랐어.')],
  'jihoon-printer': [...jh('프린터? 앞 덮개 열어 봐. 보통 거기 걸려 있어.')],
  'jihoon-idle': [...jh('오늘 점심 뭐 먹을지 벌써 고민 중이야.')],
  'jihoon-idle-2': [...jh('선인장 2호는 잘 크고 있어. 1호 얘기는 하지 마.')],
  'jihoon-afternoon': [...jh('오후 되니까 졸리다.', '커피 한 잔 더 마실까.')],
  'jihoon-evening': [...jh('나도 이것만 보내고 간다.')],

  // ---- 팀장님
  'lead-morning': [...tl('좋은 아침.', '메일 봤지? 회의 전에 3번 표 한 번만 봐 줘.', '숫자가 좀 이상한 것 같은데, 내가 볼 시간이 없어서.')],
  'lead-waiting': [...tl('천천히 봐. 회의는 열 시야.')],
  'lead-fixed': [...tl('고마워. 회의 때 얘기하자.')],
  'lead-afternoon': [...tl('오후엔 크게 급한 거 없어. 메일만 정리해 줘.')],
  'lead-done': [...tl('응, 오늘은 그 정도면 됐어.')],
  'lead-bye': [...tl({ text: '오늘 수고했어. 들어가.', do: [{ event: [DAY, 'done'] }, { memory: 'memory_good_work' }] }), I('네, 들어가세요.')],

  // ---- 유나: the test data is hers
  'yuna-morning': [...yn('아, 안녕하세요.', '오늘 춥죠. 저는 버스 놓칠 뻔했어요.')],
  'yuna-data': [
    ...yn('3번 표요? 측정값은 제가 어제 넣었는데…', '원본 데이터 공유 폴더에 올려 드릴게요.'),
    me('…메신저에 ‘올렸어요’가 떴다.', { do: [{ flag: 'office:data-shared' }, { record: [REPORT, 'askedYuna', true] }, { sound: 'tap' }] }),
  ],
  'yuna-idle': [...yn('원본은 그 폴더에 있어요. 파일 이름에 날짜 붙어 있는 거요.')],
  'yuna-after': [...yn('D만 다시 재면 되겠네요. 다음 주에 할게요.')],
  'yuna-coffee': [
    {
      ...yn('커피 드실래요? 두 잔 내리려고 했는데, 한 잔이 남을 것 같아서요.')[0],
      choices: [
        { id: 'yes', text: '좋아요. 고마워요.', do: [{ event: [COFFEE, 'shared'] }, { record: [COFFEE, 'took', 'yes'] }, { act: ['coffee', 'shared'] }, { talk: 'yuna-coffee-yes' }] },
        { id: 'make', text: '제가 내릴게요. 두 잔.', do: [{ event: [COFFEE, 'shared'] }, { record: [COFFEE, 'took', 'made'] }, { act: ['coffee', 'made'] }, { talk: 'yuna-coffee-make' }] },
        { id: 'no', text: '괜찮아요, 방금 마셨어요.', do: [{ event: [COFFEE, 'declined'] }, { record: [COFFEE, 'took', 'no'] }, { talk: 'yuna-coffee-no' }] },
      ],
    },
  ],
  'yuna-coffee-yes': [me('종이컵 두 개에서 김이 올라간다.'), ...yn('이 기계, 두 번째 잔이 더 맛있어요. 이유는 모르겠어요.'), me('정말 조금 더 맛있는 것 같다.', { do: [{ memory: 'memory_two_coffees' }] })],
  'yuna-coffee-make': [me('버튼을 두 번 눌렀다. 기계가 한참 웅웅거린다.'), ...yn('어, 감사해요.', '두 번째 잔이 더 맛있대요. 저만 그렇게 생각하는 것 같지만.'), me('김이 나는 종이컵 두 개.', { do: [{ memory: 'memory_two_coffees' }] })],
  'yuna-coffee-no': [...yn('아 그럼 제가 두 잔 다 마셔야겠다.')],
  'yuna-coffee-after': [...yn('오후엔 졸려서 큰일이에요.')],

  // ---- 서준: the newest in the team
  'seojun-morning': [...sj('안녕하세요!', '저 오늘 프린터 옆자리로 옮겼어요. 소리가 좀 커요.')],
  'seojun-history': [
    ...sj('아, 그 파일이요?', '어제 제가 3번 표에 빈 줄이 하나 있길래 지웠는데요…'),
    {
      ...sj('…혹시 그것 때문이에요?')[0],
      choices: [
        { id: 'okay', text: '괜찮아요. 같이 보면 돼요.', do: [{ clue: 'seojun-said' }, { record: [REPORT, 'seojun', 'okay'] }, { talk: 'seojun-okay' }] },
        { id: 'plain', text: '응, 그것 때문인 것 같아.', do: [{ clue: 'seojun-said' }, { record: [REPORT, 'seojun', 'plain'] }, { talk: 'seojun-plain' }] },
      ],
    },
  ],
  'seojun-okay': [...sj('다행이다…', '다음엔 지우기 전에 물어볼게요.')],
  'seojun-plain': [...sj('아, 죄송해요.', '빈 줄인 줄 알았어요. 다음엔 꼭 확인할게요.')],
  'seojun-idle': [...sj('프린터가 오늘은 조용하네요. 불안해요.')],
  'seojun-printer': [...sj('또 멈췄어요?', '앞 덮개 열면 보통 종이가 끼어 있어요.')],
  'seojun-after': [...sj({ text: '또 고장 났네요. 이번 주만 세 번째예요.', do: [{ memory: 'memory_broken_again' }] }), ...sj('그래도 이제 고치는 건 제가 제일 잘해요.')],
  'seojun-afternoon': [...sj('회의 때 말씀해 주셔서 감사해요.')],

  // ---- the report (work PC)
  'pc-off': [me('컴퓨터를 켰다.', { do: [{ sound: 'pc-on' }] })],
  'report-need-data': [me('원본 측정값이 있어야 비교할 수 있겠다.'), me('측정은 유나 씨가 했었지.')],
  'report-fix-first': [me('아직 어디가 틀렸는지 모른다.'), me('표와 원본을 나란히 놓고 보자.')],
  'report-fixed': [me('표 3을 원본 측정값대로 다시 맞췄다.'), me('A부터 F까지, 이번엔 한 줄도 밀리지 않았다.')],
  'report-print': [me('인쇄를 눌렀다.'), me('…프린터 쪽에서 삐 소리가 났다.', { do: [{ sound: 'printer-jam' }, { event: [PRINT, 'jammed'] }] })],
  'report-print-again': [me('인쇄를 다시 눌렀다.')],
  'printer-fixed': [me('위잉. 종이가 한 장씩 나온다.', { do: [{ sound: 'printer' }, { event: [PRINT, 'fixed'] }, { flag: 'office:printed' }] }), me('회의 자료 네 부.')],
  'printer-idle': [me('프린터. 오늘도 일단은 돌아간다.')],
  'printer-nothing': [me('프린터. 출력할 것이 없다.')],

  // ---- the meeting (회의실)
  'meeting-room-empty': [me('회의실. 아직 아무도 없다.'), me('의자가 하나 거꾸로 돌아가 있다.')],
  'meeting-not-ready': [me('회의 자료가 아직 없다.'), me('보고서부터 마무리하자.')],
  meeting: [
    ...tl('자, 시작할까.'),
    {
      ...tl('먼저 시험 보고서. 3번 표 봐 준다고 했지?')[0],
      choices: [
        { id: 'shift', text: '표 3이 C부터 한 칸씩 밀려 있었어요.', do: [{ record: [MEETING, 'said', 'shift'] }, { talk: 'meeting-shift', then: [{ talk: 'meeting-rest' }] }] },
        { id: 'row', text: '빈 줄을 지우면서 C 값이 같이 지워졌어요.', do: [{ record: [MEETING, 'said', 'row'] }, { talk: 'meeting-row', then: [{ talk: 'meeting-rest' }] }] },
      ],
    },
  ],
  'meeting-shift': [...tl('밀려 있었다고?'), I('네. 그래서 D 값이 C 자리에 들어가 있었어요. 원본이랑 다시 맞춰 놨어요.')],
  'meeting-row': [...tl('빈 줄?'), I('네. 그 아래 값들이 한 줄씩 올라가서, D 값이 C 자리에 있었어요. 원본대로 고쳤어요.')],
  'meeting-rest': [
    ...sj('그거 제가 어제…'),
    ...tl('그럴 수 있지. 원본이랑 맞췄으면 됐어.'),
    ...yn('측정값은 원본이랑 다 맞아요.'),
    ...tl('그럼 D만 다시 재고, 나머지는 그대로 가자.', '다음 주 일정은 메일로 줄게. 오늘 회의 끝.'),
    me('회의는 생각보다 금방 끝났다.', { do: [{ event: [MEETING, 'done'] }, { record: [REPORT, 'presented', true] }, { act: ['meeting-done'] }] }),
  ],
  'meeting-over': [me('회의실. 화이트보드에 ‘D 재시험’이라고 적혀 있다.')],
  // lunch, right after the meeting
  lunch: [
    ...jh('회의 끝났다. 배고프다.'),
    {
      ...jh('오늘 뭐 먹지?')[0],
      choices: [
        { id: 'stew', text: '김치찌개 먹으러 가요.', do: lunch('stew', true) },
        { id: 'cafeteria', text: '구내식당 가요.', do: lunch('cafeteria', true) },
        { id: 'desk', text: '저는 자리에서 간단히 먹을게요.', do: lunch('desk', false) },
      ],
    },
  ],
  'lunch-stew': [...jh('역시. 추운 날엔 찌개지.'), me('점심은 늘 그렇듯 금방 지나갔다.'), ...sj({ text: '저 다음엔 된장찌개요.', do: [{ memory: 'memory_what_to_eat' }] }), me('오후 한 시.')],
  'lunch-cafeteria': [...jh('오늘 구내식당 돈가스래.'), me('점심은 늘 그렇듯 금방 지나갔다.'), ...sj({ text: '돈가스 날은 줄이 길어요.', do: [{ memory: 'memory_what_to_eat' }] }), me('오후 한 시.')],
  'lunch-desk': [...jh('그래, 그럼 이따 봐.'), me('편의점 샌드위치를 모니터 앞에서 먹었다.'), me('오후 한 시.')],

  // ---- the break room
  'break-first': [me('휴게실. 커피 냄새가 난다.')],
  'coffee-machine': [me('커피 머신. 버튼에 ‘진하게’ 스티커가 붙어 있다.')],
  'coffee-alone': [me('한 잔 내렸다.', { do: [{ sound: 'coffee' }, { record: [COFFEE, 'alone', true] }] }), me('뜨겁다.')],
  'coffee-done': [me('오늘 커피는 이미 충분하다.')],
  'break-fridge': [me('공용 냉장고. ‘이름 안 쓴 음식은 금요일에 버립니다’.'), me('오늘은 목요일이다.')],
  'break-vending': [me('자판기. 옥수수차가 품절이다.')],
  'break-window': [me('휴게실 창으로 옥상 난간이 조금 보인다.')],
  'break-board': [me('게시판. 사내 탁구 대회 공지. 참가자 두 명.')],

  // ---- the roof
  'roof-locked': [me('옥상 문. 점심시간부터 열려 있다고 적혀 있다.')],
  'roof-first': [me('옥상.'), me('바람이 차다. 그래도 하늘이 넓다.')],
  'roof-rail': [me('난간에 기대 섰다.'), me('공장 지붕 위로 구름이 천천히 지나간다.', { do: [{ event: [ROOF, 'visited'] }, { memory: 'memory_rooftop_break' }] }), me('잠깐이지만, 아무 생각도 안 했다.')],
  'roof-rail-again': [me('구름이 아까보다 조금 오른쪽에 있다.')],
  'roof-unit': [me('실외기가 웅웅 돈다. 따뜻한 바람이 나온다.')],
  'roof-bench': [me('누가 갖다 놓은 낡은 의자. 앉으면 삐걱거릴 것 같다.')],
  'roof-pots': [me('스티로폼 상자에 파가 자라고 있다.'), me('누구 건지 모르지만 잘 크고 있다.')],

  // ---- the afternoon (work PC)
  'afternoon-start': [me('오후 업무. 메일 몇 개, 파일 정리, 다음 주 일정.')],
  'afternoon-done': [me('마지막 메일을 보냈다.'), me('…어느새 창밖이 주황색이다.', { do: [{ act: ['afternoon-done'] }] })],
  'day-over': [me('오늘 일은 끝났다.')],

  // ---- going home
  'office-leave-not-yet': [me('아직 퇴근할 시간이 아니다.')],
  'office-going': [me('가방을 챙겼다.'), ...jh('들어가. 내일 봐.'), me('엘리베이터를 타고 내려가자.')],
  // the day not had, from a save made before the office was there (DEV 0.0.7): optional
  'office-replay-ask': [
    {
      ...me('오늘 회사에서의 하루가 잘 기억나지 않는다.'),
      choices: [
        { id: 'go', text: '오늘 하루를 떠올려 본다. (EPISODE 05)', do: [{ act: ['office-replay'] }] },
        { id: 'stay', text: '그냥 둔다.' },
      ],
    },
  ],
  'office-replay-busy': [me('민석이 기다리고 있다. 지금은 아니다.')],
  'office-replay-done': [me('그래, 오늘 그런 하루였다.')],
}

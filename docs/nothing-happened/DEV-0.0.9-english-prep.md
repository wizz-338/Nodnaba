# NOTHING HAPPENED — 영어판 준비 조사 (DEV 0.0.9)

**영어를 지원한다는 뜻이 아니다.** 이번 버전에서 번역은 하지 않았다. 나중에 영어판을 만들 때 무엇을 옮겨야 하는지 조사한 기록이다.

조사 도구: `node scripts/nothing-happened-strings.mjs [out.json]` — 게임 폴더(`src/nothing-happened/`, 그림 폴더 제외)의 JS·JSX에서 한글이 든 문자열을 센다. 주석은 뺀다.

## 1. 문자열이 어디에 있나

| 구분 | 문자열 | 글자 수 | 뜻 |
| --- | ---: | ---: | --- |
| `data/` 파일 | 2,073 | 33,549 | 이미 코드와 떨어져 있다. 파일 단위로 번역본을 두면 된다 |
| 코드·화면 부품 | 361 | 3,717 | 코드 안에 직접 쓰여 있다. 번역 전에 `data/`로 옮겨야 한다 |

데이터 파일별 (많은 순): inspections 401, dialogue 324, maps 201, dialogue-office 189, dialogue-evening 175, dialogue-night 152, events 110, memories 99, hints 90, clues 82, npcs 51, phone 50, items 34, gameConfig 27, puzzles 26, albums 20, photoCompare 19, locks 11, deductions 7, sunsetPalettes 5.

## 2. 코드 안에 직접 쓰인 문자열 (옮겨야 할 것)

많은 순: RadioPanel.jsx 53, DayReflectionSystem.js 43, RadioSystem.js 37, Night.jsx 34, TouchControls.jsx 17, PhotoComparePanel.jsx 16, BusSystem.js 15, notebook.js 15, Inventory.jsx 14, MainMenu.jsx 13, PauseMenu.jsx 13, Notice.jsx 11, Smartphone.jsx 9, BedroomScene.js 7, EndingPanel.jsx 6, HintPanel.jsx 6, Hud.jsx 6, GameSettings.jsx 5, LockPanel.jsx 5, 그 밖의 파일 20곳 (1~4개씩).

주로 버튼 이름(새로운 이야기·이어하기·설정·돌아가기), 라디오 화면의 안내, 하루 회고의 문장 조립, 버스 안내 방송, 터치 버튼 이름(폰·가방·수첩), 엔딩 화면 문구다.

## 3. 번역할 때 걸리는 점

- **문장 조립:** `DayReflectionSystem.js`와 `notebook.js`는 조각을 이어 문장을 만든다. 영어는 어순과 관사가 달라 조각 단위 번역이 안 된다. 문장 전체를 키로 두는 방식이 필요하다.
- **조사:** 이름 뒤에 붙는 은/는, 이/가처럼 받침에 따라 바뀌는 곳은 대부분 문장째 쓰여 있다. 영어판에서는 문제가 아니지만, 이름을 바꿀 수 있게 하면 한국어 쪽에서 다시 손봐야 한다.
- **그림 속 글자:** 간판(행복세탁, 모퉁이 편의점 등), 버스 노선도, 사무실 화면은 그림 생성 스크립트(`scripts/nothing-happened-*.py`)가 그림 안에 그린다. 영어판은 스크립트의 글자를 바꿔 그림을 다시 만들어야 한다. 한국 동네라는 배경상 간판은 한국어로 두는 선택도 있다.
- **글자 폭:** 대화창·메뉴는 한국어 폭에 맞춰져 있다. 영어는 같은 뜻이 대체로 길다. 이번에 넣은 글자 크기 설정과 `--nh-text-*` 토큰이 있어 조정은 한곳에서 할 수 있다.
- **말투:** 민석의 반말, 할머니의 말씨, 엄마의 전화처럼 관계가 말투에 담긴 부분은 직역이 어렵다. 사람이 다듬어야 한다.
- **저장:** 저장에는 문장이 아니라 ID만 들어 있다(기억·선택·사건 ID). 언어를 바꿔도 저장은 그대로 쓸 수 있다.

## 4. 글꼴 라이선스

| 글꼴 | 쓰는 곳 | 라이선스 | 라틴 글자 |
| --- | --- | --- | --- |
| Galmuri11 (Lee Minseo) | 게임 전체 글자 | SIL Open Font License 1.1 (`src/visitor/fonts/OFL-Galmuri.md`) | 있음 |
| NanumPen (NHN, `hand.woff2`) | 손글씨: 스케치북·엔딩·하루 기록 | SIL Open Font License 1.1 (`src/nothing-happened/assets/fonts/OFL-NanumPen.txt`) | 있음 |

둘 다 OFL이라 게임에 넣어 배포하고 판매하는 것이 허용된다(글꼴만 따로 파는 것은 안 됨, 이름을 바꾼 수정본은 예약 이름을 쓰지 않아야 함). 영어판에 그대로 쓸 수 있다. 판매 전에는 라이선스 파일을 배포물에 함께 넣는지 다시 확인한다.

## 5. 다음에 할 일 (영어판을 정할 때)

1. 코드 안 문자열 361개를 `data/strings.js` 같은 곳으로 옮긴다 (화면은 그대로).
2. 데이터 파일을 언어별로 나누는 구조를 정한다 (예: `data/ko/`, `data/en/`).
3. 문장 조립 부분을 문장 단위로 바꾼다.
4. 그림 속 글자를 어떻게 할지 정한다.
5. 영어 문장의 길이로 대화창·메뉴를 확인하는 테스트를 더한다.

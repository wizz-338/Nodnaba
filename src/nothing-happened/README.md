# 아무 일도 없었다 — NOTHING HAPPENED (DEV 0.0.2)

## 게임 소개

AI의 발전으로 점점 편리해지는 세상에서 평범한 한 인간의 삶을 경험하는 몽환적 심리 어드벤처 게임입니다. 배경은 2026년부터 2041년까지의 대한민국입니다.

AI는 악당이 아닙니다. 편리함은 언제나 플레이어가 직접 고르고, 세상은 점점 아름다워지며, 인간적인 흔적은 아주 조금씩 줄어듭니다.

## 개발 목표

DEV 0.0.2의 목표는 첫 에피소드 **EPISODE 01 평범한 아침 — 어디에 두었더라**를 처음부터 끝까지 풀 수 있게 하고, 같은 시스템으로 다른 장소의 이야기를 데이터만으로 더할 수 있게 하는 것입니다. 퍼즐은 길을 막는 장치가 아니라 직접 생각하고 발견하는 즐거움을 위한 것입니다.

## 현재 구현 기능

**DEV 0.0.2에서 새로 생긴 것**

- 사물 확대 조사: 앞뒤 뒤집기, 책장 넘기기, 특정 부분 클릭, 숨은 물건과 메모
- 소지품: 자세히 보기, 손에 들기, 여기에 사용하기, 물건끼리 맞춰 보기
- 기억 수첩: 단서 · 기억 · 추론 · 해결한 사건, 단서 이어 보기
- 숫자 자물쇠, 단계별 힌트(요청할 때만)
- 현관문 밖 건물 복도와 장소 이동, 에피소드 마무리
- 저장 형식 2와 DEV 0.0.1 저장 데이터 변환

**DEV 0.0.1부터 있던 것**

- 타이틀, 오프닝, 알람, 이동과 카메라, 레이어와 패럴랙스, 조명과 먼지, 스마트폰, 일시정지, 음량 4종, 자동 저장과 이어하기

## 조작법

| 키 | 동작 |
| --- | --- |
| A / D, ← / → | 이동. 창이 열려 있을 때는 ← → ↑ ↓로 선택 |
| E | 살펴보기, 알람 끄기 |
| Space | 대화와 독백 진행, 오프닝 건너뛰기 |
| Tab / I / N / H | 스마트폰 / 소지품 / 기억 수첩 / 힌트 |
| 0~9, Backspace, Delete, Enter | 자물쇠: 입력, 지우기, 초기화, 열어 보기 |
| Esc | 맨 위에 열린 창 닫기, 없으면 일시정지 |

모두 마우스로도 할 수 있습니다(이동 제외). 한글 입력 상태에서도 그대로 동작합니다. 터치 이동은 아직 없습니다.

## 실행 방법

```bash
npm install
npm run dev     # http://localhost:5173/#/game/nothing-happened
npm run build   # dist/
```

홈페이지에서는 **ARTIST → Tizzzz → PLAY**로 들어갑니다.

## 테스트 방법

```bash
npm run test:nothing        # 규칙·퍼즐·저장·장면 (브라우저 필요 없음)

# 실제 브라우저에서 홈페이지부터 게임까지 (Playwright는 저장소 패키지에 넣지 않았습니다)
npm i --no-save playwright && npx playwright install chromium
npm run build && npm run test:nothing:e2e
npm run test:nothing:e2e -- ./shots   # 화면 캡처도 저장
```

테스트에는 정해진 순서와 반대로 풀기, 단계마다 새로고침하기, 0.0.1 저장으로 이어하기, 아무 행동이나 하는 플레이어 200명이 모두 끝까지 갈 수 있는지(진행 불가 검사)가 들어 있습니다. `test:nothing`은 데이터에 적힌 이름(물건, 단서, 그림, 화면)이 실제로 있는지도 검사하므로, 퍼즐을 더한 뒤에는 꼭 실행하세요.

## 퍼즐 시스템 구조

퍼즐은 모두 `data/`에 있고, 엔진은 퍼즐 내용을 모릅니다.

| 데이터 | 내용 | 시스템 |
| --- | --- | --- |
| `items.js` | 물건, 조합(`RECIPES`) | `InventorySystem` |
| `inspections.js` | 확대 화면: 면, 글, 누를 수 있는 곳 | `InspectionSystem` |
| `clues.js`, `memories.js` | 단서, 기억 | `ClueSystem`, `MemorySystem` |
| `deductions.js` | 함께 놓으면 이어지는 단서 | `DeductionSystem` |
| `puzzles.js`, `locks.js` | 해결 기록, 자물쇠 | `PuzzleSystem` |
| `hints.js` | 3단계 힌트 | `HintSystem` |
| `maps.js` | 장소, 사물, E를 눌렀을 때 일어나는 일 | `scenes/RoomScene.js` |

`game/Story.js`가 이것들을 묶고, 데이터에 쓰는 두 가지 말을 해석합니다. 전체 목록은 그 파일 위쪽에 있습니다.

- **조건**(`if`, `done`): `{ item: 'door-key' }`, `{ clue }`, `{ is: ['box', 'state', 'open'] }`, `{ not }`, `{ any: [] }` …
- **효과**(`do`, `then`, `enter`): `{ give: 'brass-key' }`, `{ clue }`, `{ memory }`, `{ set: [...] }`, `{ lock }`, `{ talk }`, `{ travel }` …

지키는 원칙: 핵심 물건은 버릴 수 없고 사용해도 사라지지 않습니다. 정답을 알면 단서 없이 풀 수 있습니다. 기억은 어떤 조건에도 쓰지 않습니다(테스트가 검사).

기억 수첩은 내용(`systems/notebook.js`)과 겉모습(`components/MemoryNotebook.jsx`의 `skin`)이 나뉘어 있어, 나중에 디지털 기록으로 바꿀 수 있습니다. 힌트도 같은 모양의 목록을 주면 바뀌므로 AI ON이 이어받을 수 있습니다.

## 신규 퍼즐 추가 방법

예: 서랍의 건전지로 멈춘 시계를 움직이기

1. `items.js`에 `battery`를 더합니다(`usable: true`). 그림은 `assets/items/battery.png`.
2. `inspections.js`의 서랍 화면에 `{ id: 'battery', …, do: [{ give: 'battery' }] }`를 더합니다.
3. 시계 화면의 `spots`에 `use: { item: 'battery', do: [{ used: 'battery' }, { set: ['clock', 'state', 'on'] }, { solve: 'clock' }], no: '멈춰 있다.' }`를 적습니다.
4. `puzzles.js`에 `clock`을, `hints.js`에 `done: { puzzle: 'clock' }`인 힌트 3단계를 더합니다.
5. `npm run test:nothing`

물건 조합은 `RECIPES`에 `{ needs: ['a', 'b'], gives: 'c', keep: ['a'] }`를 적고 두 물건을 `combinable: true`로 둡니다. 이번 에피소드에는 필요한 조합이 없어 목록이 비어 있습니다.

새 장소는 `maps.js`에 지도를 더하고 `class X extends RoomScene { static map = 'x' }`를 `game/GameEngine.js`의 `SCENES`에 등록합니다.

## 저장 데이터 호환 방식

- `localStorage`의 `nodnaba:nothing-happened:save:v1` 하나만 씁니다. 키 이름은 0.0.1과 같고, 안의 `version`이 1에서 2로 바뀌었습니다.
- 0.0.1 저장은 읽을 때 `MIGRATIONS[1]`(`game/SaveManager.js`)이 바꿉니다. 위치, 답장, 음량은 그대로이고 새 항목은 빈 값으로 시작합니다. 민석이 새 메시지를 보냈으므로 그 대화만 다시 ‘읽지 않음’이 됩니다.
- 0.0.2로 저장한 뒤 0.0.1로 되돌리면, 0.0.1은 새 저장을 건드리지 않지만 이어 할 수도 없습니다. 다시 0.0.2가 되면 이어집니다.
- **새로운 이야기**는 이 게임의 진행만 지웁니다. 음량과 다른 게임의 저장은 그대로입니다.

## 알려진 문제

- 이동은 키보드로만 됩니다. 휴대폰에서는 방 안을 걸을 수 없습니다.
- `car`, `curtain` 소리가 아직 없어 들리지 않습니다.
- 휴대폰 세로 화면에서는 게임 화면이 작아 글자를 읽기 어렵습니다.

## 에셋 교체 방법

- **임시 리소스**: `assets/temp/` (전부 `scripts/nothing-happened-assets.py`가 그린 자체 제작 그림)
- **정식 리소스**: `assets/backgrounds/`, `assets/characters/`, `assets/objects/`, `assets/items/`, `assets/inspect/`, `assets/ui/`, `assets/audio/`

**같은 경로와 이름으로 정식 폴더에 넣으면 코드 수정 없이 그 파일이 쓰입니다.** 임시 파일은 지우지 않아도 됩니다. 다시 빌드하거나 개발 서버를 다시 켜면 반영됩니다.

| 바꿀 것 | 넣을 파일 |
| --- | --- |
| 방의 하늘 | `assets/backgrounds/bedroom-2026/sky.png` |
| 침대 | `assets/objects/bed.webp` |
| 주인공 | `assets/characters/protagonist.png` |
| 카드 대표 이미지 | `assets/ui/cover.webp` |
| 소지품 그림 | `assets/items/brass-key.png` (정사각형) |
| 확대 화면 | `assets/inspect/desk.png` (240×150 비율) |
| 알람 소리 | `assets/audio/alarm.mp3` |

- 그림은 `png`, `webp`. 해상도는 자유이고 `data/art.js`에 적힌 크기(640×360 기준)에 맞춰 그려집니다. 비율만 지키면 됩니다. 1920×1080에 또렷하게 맞추려면 적힌 크기의 3배로 그리세요.
- 방 그림(`room`)의 창문 부분은 투명해야 합니다. 구름과 도시 그림은 좌우가 이어져야 합니다.
- 주인공은 8칸 × 3줄: 대기 6(6번째는 눈 깜빡임), 걷기 8, 앉기 2. 오른쪽을 보게 그립니다.
- 확대 화면의 글씨는 그림이 아니라 `data/inspections.js`의 `texts`입니다. 손글씨 글꼴은 나눔펜(OFL, `assets/fonts/`)에서 자주 쓰는 글자만 추린 것입니다.
- 소리는 `ogg`, `mp3`, `m4a`, `wav`. 이름은 `data/sounds.js`에 있습니다. 파일이 없으면 코드로 만든 임시음이 나고, 임시음도 없는 `car`, `curtain`은 조용히 넘어갑니다.

## 구조

| 위치 | 역할 |
| --- | --- |
| `NothingHappened.jsx`, `components/` | React: 메뉴, 대화 상자, 스마트폰, 조사 화면, 소지품, 수첩, 자물쇠. 게임 규칙은 없습니다. |
| `game/GameEngine.js` | 게임 전체(React 없이 동작). 루프, 일시정지, 저장 시점, 정리 |
| `game/`, `systems/`, `scenes/` | 캐릭터·카메라·입력·소리·저장·이야기 / 상호작용·퍼즐·대화·시간·조명 / 장면 |
| `data/` | 장소, 시대, 대사, 메시지, 숫자 |

홈페이지와 닿는 곳은 `src/route.js`(주소), `src/App.jsx`(화면), `src/artist/ArtistPage.jsx`(카드), 그리고 함께 쓰는 글꼴 `src/visitor/fonts/Galmuri11.woff2`입니다.

**확장하기**

- 시대별 모습: `data/maps.js`의 `eras`에 `2041: { layers, objects, add }`를 적으면 같은 방에 다른 배경과 사물이 놓입니다.
- 대사와 선택지: `data/dialogue.js`. 줄 끝에 `choices`를 두면 선택지가 됩니다.
- AI ON, 자산 관리, 기억 기록: `data/phone.js`에 자리가 있고 `FEATURES`가 꺼져 있어 보이지 않습니다.

## 향후 개발 계획

다음 에피소드는 계단 아래 동네 골목에서 이어집니다. 그 밖에 아직 없는 것: 회사, 슈퍼마켓, 노을 언덕, 어머니의 집, 기차역과 철길 건널목, AI ON과 AI의 퍼즐 지원, 기억 복원, 시대별 배경, 다중 엔딩, 모바일 터치 조작, Electron.

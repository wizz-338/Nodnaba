# 아무 일도 없었다 — NOTHING HAPPENED (DEV 0.0.1)

## 게임 소개

AI의 발전으로 점점 편리해지는 세상에서 평범한 한 인간의 삶을 경험하는 몽환적 심리 어드벤처 게임입니다. 배경은 2026년부터 2041년까지의 대한민국입니다.

AI는 악당이 아닙니다. 편리함은 언제나 플레이어가 직접 고르고, 세상은 점점 아름다워지며, 인간적인 흔적은 아주 조금씩 줄어듭니다.

## 개발 목표

DEV 0.0.1의 목표는 첫 장면(2026년 12월 18일 금요일 오전 7시 10분, 주인공의 방)을 처음부터 끝까지 플레이할 수 있게 하고, 이후의 장소·시대·이야기를 데이터로 더할 수 있는 뼈대를 만드는 것입니다.

## 현재 구현 기능

- 타이틀: 새로운 이야기, 이어하기, 설정, 홈페이지로 돌아가기
- 오프닝 문장 → 밝아지는 방 → 알람 → 자유 탐색
- 가속·감속이 있는 이동, 대기·걷기·앉기 애니메이션, 벽 충돌, 캐릭터를 따라가는 카메라
- 8개 레이어와 패럴랙스, 흐르는 구름, 흔들리는 커튼, 햇살과 먼지, 시간에 따른 조명
- 상호작용: 창문, 시계, 스케치북, 냉장고 메모, 현관문, 스마트폰
- 스마트폰: 메시지(엄마에게 답장), 사진첩, 일정, 설정
- 일시정지, 음량 4종, 자동 저장과 이어하기

## 조작법

| 키 | 동작 |
| --- | --- |
| A / D, ← / → | 이동 |
| E | 상호작용, 알람 끄기 |
| Space | 대화 진행, 오프닝 건너뛰기 |
| Tab | 스마트폰 열기 / 닫기 |
| Esc | 일시정지, 한 단계 뒤로 |
| ↑ / ↓, Enter | 메뉴와 스마트폰 안에서 선택 |

한글 입력 상태에서도 그대로 동작합니다. 안내 표시, 대화 상자, 메뉴는 마우스로도 누를 수 있습니다. 터치 이동은 아직 없습니다.

## 실행 방법

```bash
npm install
npm run dev     # http://localhost:5173/#/game/nothing-happened
npm run build   # dist/
```

홈페이지에서는 **ARTIST → Tizzzz → PLAY**로 들어갑니다.

## 테스트 방법

```bash
npm run test:nothing        # 규칙·저장·대화·장면 (브라우저 필요 없음)

# 실제 브라우저에서 홈페이지부터 게임까지 (Playwright는 저장소 패키지에 넣지 않았습니다)
npm i --no-save playwright && npx playwright install chromium
npm run build && npm run test:nothing:e2e
npm run test:nothing:e2e -- ./shots   # 화면 캡처도 저장
```

## 에셋 교체 방법

- **임시 리소스**: `assets/temp/` (전부 `scripts/nothing-happened-assets.py`가 그린 자체 제작 그림)
- **정식 리소스**: `assets/backgrounds/`, `assets/characters/`, `assets/objects/`, `assets/ui/`, `assets/audio/`

**같은 경로와 이름으로 정식 폴더에 넣으면 코드 수정 없이 그 파일이 쓰입니다.** 임시 파일은 지우지 않아도 됩니다. 다시 빌드하거나 개발 서버를 다시 켜면 반영됩니다.

| 바꿀 것 | 넣을 파일 |
| --- | --- |
| 방의 하늘 | `assets/backgrounds/bedroom-2026/sky.png` |
| 침대 | `assets/objects/bed.webp` |
| 주인공 | `assets/characters/protagonist.png` |
| 카드 대표 이미지 | `assets/ui/cover.webp` |
| 알람 소리 | `assets/audio/alarm.mp3` |

- 그림은 `png`, `webp`. 해상도는 자유이고 `data/art.js`에 적힌 크기(640×360 기준)에 맞춰 그려집니다. 비율만 지키면 됩니다. 1920×1080에 또렷하게 맞추려면 적힌 크기의 3배로 그리세요.
- 방 그림(`room`)의 창문 부분은 투명해야 합니다. 구름과 도시 그림은 좌우가 이어져야 합니다.
- 주인공은 8칸 × 3줄: 대기 6(6번째는 눈 깜빡임), 걷기 8, 앉기 2. 오른쪽을 보게 그립니다.
- 소리는 `ogg`, `mp3`, `m4a`, `wav`. 이름은 `data/sounds.js`에 있습니다. 파일이 없으면 코드로 만든 임시음이 나고, 임시음도 없는 `car`, `curtain`은 조용히 넘어갑니다.

## 구조

| 위치 | 역할 |
| --- | --- |
| `NothingHappened.jsx`, `components/` | React: 메뉴, 대화 상자, 스마트폰. 게임 규칙은 없습니다. |
| `game/GameEngine.js` | 게임 전체(React 없이 동작). 루프, 일시정지, 저장 시점, 정리 |
| `game/`, `systems/`, `scenes/` | 캐릭터·카메라·입력·소리·저장 / 상호작용·대화·시간·조명 / 장면 |
| `data/` | 장소, 시대, 대사, 메시지, 숫자 |

홈페이지와 닿는 곳은 `src/route.js`(주소), `src/App.jsx`(화면), `src/artist/ArtistPage.jsx`(카드), 그리고 함께 쓰는 글꼴 `src/visitor/fonts/Galmuri11.woff2`입니다.

저장은 `localStorage`의 `nodnaba:nothing-happened:save:v1` 하나만 씁니다. 형식이 바뀌면 `game/SaveManager.js`의 `MIGRATIONS`에 변환을 더합니다.

**확장하기**

- 시대별 모습: `data/maps.js`의 `eras`에 `2041: { layers, objects, add }`를 적으면 같은 방에 다른 배경과 사물이 놓입니다.
- 새 장소: `data/maps.js`에 지도를 더하고, 장면 클래스를 `game/GameEngine.js`의 `SCENES`에 등록합니다.
- 대사와 선택지: `data/dialogue.js`. 줄 끝에 `choices`를 두면 선택지가 됩니다.
- AI ON, 자산 관리, 기억 기록: `data/phone.js`에 자리가 있고 `FEATURES`가 꺼져 있어 보이지 않습니다.

## 향후 개발 계획

아직 없는 것: 동네 골목, 회사, 슈퍼마켓, 노을 언덕, 어머니의 집, 철길 건널목, AI 자동화, 기억 복원, 시대별 배경, 다중 엔딩, 현관문 밖 이동, 모바일 터치 조작, Electron.

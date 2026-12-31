// NOTHING HAPPENED: the numbers and names everything else reads.
export const VERSION = 'DEV 0.0.9'
export const TITLE_KO = '아무 일도 없었다'
export const TITLE_EN = 'NOTHING HAPPENED'
export const DESCRIPTION = [
  'AI의 발전으로 점점 편리해지는 세상에서 평범한 한 인간의 삶을 경험하는 몽환적 심리 어드벤처 게임.',
  '플레이어는 일상을 최적화하며 더 아름답고 완벽한 세상을 만들어가지만, 그 과정에서 인간다움의 작은 흔적들이 소리 없이 사라진다.',
  '모든 것이 좋아졌음에도 설명할 수 없는 공허함을 느끼며, 우리가 무엇을 얻었고 무엇을 잃어가고 있는지 돌아보게 한다.',
]

// This game's own key. No other game on the site reads or writes it.
export const SAVE_KEY = 'nodnaba:nothing-happened:save:v1'
export const SAVE_VERSION = 3 // 1: DEV 0.0.1, 2: DEV 0.0.2 (game/SaveManager.js brings both up to 3)
export const AUTOSAVE_SECONDS = 5

// The logical screen. The canvas is a whole multiple of it (x3 = 1920x1080).
export const VIEW = { w: 640, h: 360, maxScale: 3 }

export const PLAYER = { speed: 92, accel: 420, brake: 560, frameW: 48, frameH: 96, feetY: 319, stridePerFrame: 7.7 }
// a map may change any of these in its own `camera` (data/maps.js).
//   lookAhead: how far ahead of the person one sees while walking; it holds when they stop
//   deadZone: how far the person may move before the camera moves at all
//   follow: how quickly it catches up; y: the top of what is seen, in a map taller than the screen
//   top: how far above the map it may look (negative; only the sky is up there)
export const CAMERA = { lookAhead: 34, follow: 2.6, deadZone: 16, aheadRate: 1.4, y: 0, top: 0 }

export const AUDIO_DEFAULTS = { master: 0.8, bgm: 0.6, sfx: 0.8, ambient: 0.7 }
export const AUDIO_LABELS = [
  ['master', '전체 음량'],
  ['bgm', '배경음악'],
  ['sfx', '효과음'],
  ['ambient', '환경음'],
]

// The day the story opens on. The wall clock stands at 7:10 in this version
// (clockRate 0); only the light moves on, slowly, up to lightMax minutes.
export const START = {
  scene: 'bedroom',
  era: '2026',
  date: { year: 2026, month: 12, day: 18, weekday: '금요일' },
  minutes: 7 * 60 + 10,
  clockRate: 0,
  lightRate: 1 / 12, // light minutes per real second
  lightMax: 50,
}

export const EPISODE = { no: 'EPISODE 01', title: '평범한 아침', subtitle: '어디에 두었더라.' }
export const EPISODE_2 = { no: 'EPISODE 02', title: '잠깐이면 되는데', subtitle: '골목은 벌써 깨어 있었다.' }
export const EPISODE_3 = { no: 'EPISODE 03', title: '고장 난 라디오', subtitle: 'THE BROKEN RADIO' }
export const EPISODE_4 = { no: 'EPISODE 04', title: '기다리는 사람들', subtitle: 'THE PEOPLE WHO WAIT' }
// the next one: only its name, on the makers' note at the company door
export const EPISODE_5 = { no: 'EPISODE 05', title: '오늘도 출근' }
// DEV 0.0.7: the evening after work (DEV 0.0.6, the company's inside, is still to come)
export const EPISODE_6 = { no: 'EPISODE 06', title: '그냥 예뻐서', subtitle: "JUST BECAUSE IT'S BEAUTIFUL" }
export const EPISODE_7 = { no: 'EPISODE 07', title: '별다를 것 없는 하루' }
// DEV 0.0.5: the fictional company and bus routes (no real company, address or line)
export const COMPANY = { name: '온결테크', address: '한빛산업단지 3로 12, 온결테크 본관' }

// Systems that later versions switch on. Nothing is behind them yet
// except that a phone app naming one stays hidden while it is false.
export const FEATURES = { aiOn: false, assets: false, memories: false, memoryRestore: false }

// DEV 0.0.9: reading settings. Speed: times the words' usual pace (instant: the whole line at
// once). Size: times the text's usual size, in the talk and the panels.
export const TEXT_SPEEDS = { slow: 0.6, normal: 1, fast: 1.8, instant: Infinity }
export const TEXT_SPEED_LABELS = { slow: '느리게', normal: '보통', fast: '빠르게', instant: '바로' }
export const TEXT_SIZES = { normal: 1, large: 1.12, larger: 1.25 }
export const TEXT_SIZE_LABELS = { normal: '보통', large: '크게', larger: '더 크게' }

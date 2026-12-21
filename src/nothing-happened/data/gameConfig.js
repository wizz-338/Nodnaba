// NOTHING HAPPENED: the numbers and names everything else reads.
export const VERSION = 'DEV 0.0.2'
export const TITLE_KO = '아무 일도 없었다'
export const TITLE_EN = 'NOTHING HAPPENED'
export const DESCRIPTION = [
  'AI의 발전으로 점점 편리해지는 세상에서 평범한 한 인간의 삶을 경험하는 몽환적 심리 어드벤처 게임.',
  '플레이어는 일상을 최적화하며 더 아름답고 완벽한 세상을 만들어가지만, 그 과정에서 인간다움의 작은 흔적들이 소리 없이 사라진다.',
  '모든 것이 좋아졌음에도 설명할 수 없는 공허함을 느끼며, 우리가 무엇을 얻었고 무엇을 잃어가고 있는지 돌아보게 한다.',
]

// This game's own key. No other game on the site reads or writes it.
export const SAVE_KEY = 'nodnaba:nothing-happened:save:v1'
export const SAVE_VERSION = 2 // 1: DEV 0.0.1 (game/SaveManager.js turns it into 2)
export const AUTOSAVE_SECONDS = 5

// The logical screen. The canvas is a whole multiple of it (x3 = 1920x1080).
export const VIEW = { w: 640, h: 360, maxScale: 3 }

export const PLAYER = { speed: 92, accel: 420, brake: 560, frameW: 48, frameH: 96, feetY: 319, stridePerFrame: 7.7 }
export const CAMERA = { lookAhead: 34, follow: 2.6, sway: 1.6, swaySpeed: 0.22 }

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

// Systems that later versions switch on. Nothing is behind them yet
// except that a phone app naming one stays hidden while it is false.
export const FEATURES = { aiOn: false, assets: false, memories: false, memoryRestore: false }

// The game's sounds by name. A file assets/audio/<name>.(ogg|mp3|m4a|wav) is
// used when there is one; else the temporary one made in game/tempSounds.js;
// else the sound is simply not heard.
export const SOUNDS = {
  'bgm-title': { bus: 'bgm', loop: true, gain: 0.55 },
  'bgm-bedroom': { bus: 'bgm', loop: true, gain: 0.45 },
  wind: { bus: 'ambient', loop: true, gain: 0.35 },
  birds: { bus: 'ambient', loop: true, gain: 0.3 },
  clock: { bus: 'ambient', loop: true, gain: 0.22 },
  car: { bus: 'ambient', loop: true, gain: 0.3 }, // far traffic (a sound since DEV 0.0.3)
  curtain: { bus: 'ambient', loop: true, gain: 0.3 }, // no sound yet
  alarm: { bus: 'sfx', loop: true, gain: 0.45 },
  footstep: { bus: 'sfx', gain: 0.35 },
  tap: { bus: 'sfx', gain: 0.3 },
  life: { bus: 'ambient', loop: true, gain: 0.3 }, // a building waking up, far away
  paper: { bus: 'sfx', gain: 0.35 },
  pickup: { bus: 'sfx', gain: 0.35 },
  drawer: { bus: 'sfx', gain: 0.4 },
  unlock: { bus: 'sfx', gain: 0.4 },
  wrong: { bus: 'sfx', gain: 0.3 }, // low and short: never a shock
  link: { bus: 'sfx', gain: 0.35 },
  door: { bus: 'sfx', gain: 0.45 },
  piano: { bus: 'sfx', gain: 0.5 }, // only for memories
  // DEV 0.0.3: the street. Positioned ones are placed by the map (data/maps.js: emitters)
  'bgm-street': { bus: 'bgm', loop: true, gain: 0.42 },
  'wind-winter': { bus: 'ambient', loop: true, gain: 0.3 },
  traffic: { bus: 'ambient', gain: 0.35 },
  chime: { bus: 'ambient', gain: 0.3 },
  bag: { bus: 'ambient', gain: 0.4 },
  voices: { bus: 'ambient', gain: 0.5 },
  playground: { bus: 'ambient', gain: 0.45 },
  bird: { bus: 'ambient', gain: 0.35 },
  // DEV 0.0.4: the corner shop
  fridge: { bus: 'ambient', loop: true, gain: 0.22 },
  heater: { bus: 'ambient', loop: true, gain: 0.16 },
  'clock-store': { bus: 'ambient', loop: true, gain: 0.2 },
  goods: { bus: 'ambient', gain: 0.4 },
  // the radio: one channel only, played by AudioManager.radio(), never by play()
  'radio-static': { bus: 'ambient', loop: true, gain: 0.5, radio: true },
  'radio-talk': { bus: 'bgm', loop: true, gain: 0.5, radio: true },
  // 이름 모를 노래 / A Song Without a Name: an original piece made for this game
  // (scripts/nothing-happened-music.py renders it, assets/temp/audio/). The radio's
  // sound (narrow band, static) is made live, so the clean recording stays apart.
  theme_unknown_song: { bus: 'bgm', loop: true, gain: 0.8, radio: true },
  // DEV 0.0.5: the bus stop and the bus
  'bus-approach': { bus: 'ambient', gain: 0.55 },
  'bus-brake': { bus: 'sfx', gain: 0.4 },
  'bus-door': { bus: 'sfx', gain: 0.45 },
  'card-beep': { bus: 'sfx', gain: 0.4 },
  'bus-bell': { bus: 'sfx', gain: 0.45 },
  indicator: { bus: 'ambient', gain: 0.3 },
  'bus-engine': { bus: 'ambient', loop: true, gain: 0.3 },
  'bus-road': { bus: 'ambient', loop: true, gain: 0.26 },
  // the song's opening phrase alone, on a soft piano (scripts/nothing-happened-music.py)
  theme_unknown_song_motif: { bus: 'bgm', gain: 0.55 },
  // DEV 0.0.7: the evening
  'street-evening': { bus: 'ambient', loop: true, gain: 0.32 },
  sizzle: { bus: 'ambient', gain: 0.3 },
  water: { bus: 'ambient', loop: true, gain: 0.3 },
  reeds: { bus: 'ambient', gain: 0.35 },
  'wind-soft': { bus: 'ambient', loop: true, gain: 0.3 },
  'crossing-bell': { bus: 'sfx', gain: 0.32 },
  train: { bus: 'ambient', gain: 0.6 },
  shutter: { bus: 'sfx', gain: 0.4 },
  // the song arranged for the sunset hill (scripts/nothing-happened-music.py --sunset): piano, then strings
  theme_unknown_song_sunset: { bus: 'bgm', loop: true, gain: 0.7 },
  // EPISODE 05: the office
  'office-hum': { bus: 'ambient', loop: true, gain: 0.28 },
  keys: { bus: 'ambient', gain: 0.32 },
  'pc-on': { bus: 'sfx', gain: 0.3 },
  printer: { bus: 'sfx', gain: 0.4 },
  'printer-jam': { bus: 'sfx', gain: 0.32 },
  coffee: { bus: 'sfx', gain: 0.38 },
  elevator: { bus: 'sfx', gain: 0.3 },
  // DEV 0.0.8: the night. The song at night (scripts/nothing-happened-music.py --night): piano alone
  theme_unknown_song_night: { bus: 'bgm', loop: true, gain: 0.62 },
  'wind-night': { bus: 'ambient', loop: true, gain: 0.26 },
  'city-far': { bus: 'ambient', loop: true, gain: 0.24 },
  'room-night': { bus: 'ambient', loop: true, gain: 0.18 },
  'steps-far': { bus: 'ambient', gain: 0.3 },
  'door-far': { bus: 'ambient', gain: 0.28 },
  switch: { bus: 'sfx', gain: 0.3 },
  'curtain-pull': { bus: 'sfx', gain: 0.32 },
  'bag-down': { bus: 'sfx', gain: 0.34 },
  'coat-hang': { bus: 'sfx', gain: 0.3 },
  'bed-sit': { bus: 'sfx', gain: 0.3 },
  drink: { bus: 'sfx', gain: 0.34 },
  vibrate: { bus: 'sfx', loop: true, gain: 0.3 },
  ring: { bus: 'sfx', loop: true, gain: 0.26 },
  'call-end': { bus: 'sfx', gain: 0.3 },
}

// Every sound used now is TEMPORARY: made in game/tempSounds.js, or (the song)
// rendered by the game's own script into assets/temp/audio/; nothing recorded,
// nothing from outside, so no licence to record. An outside file added to assets/audio/ must have its
// source and licence written in assets/audio/LICENSES.md.

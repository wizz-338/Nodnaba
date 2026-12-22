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
}

// Every sound used now is TEMPORARY: made in game/tempSounds.js, no files, no
// licence to record. An outside file added to assets/audio/ must have its
// source and licence written in assets/audio/LICENSES.md.

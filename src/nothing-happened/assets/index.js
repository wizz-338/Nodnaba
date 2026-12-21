// Where a picture or a sound comes from. Final files live in assets/<kind>/,
// temporary ones in assets/temp/<kind>/ under the same name; a final file wins.
// So: to replace assets/temp/objects/bed.png, add assets/objects/bed.png.
const temp = import.meta.glob('./temp/**/*.png', { eager: true, query: '?url', import: 'default' })
const final = import.meta.glob(['./backgrounds/**/*.{png,webp}', './characters/**/*.{png,webp}', './objects/**/*.{png,webp}', './ui/**/*.{png,webp}'], {
  eager: true,
  query: '?url',
  import: 'default',
})
const audio = import.meta.glob('./audio/*.{ogg,mp3,m4a,wav}', { eager: true, query: '?url', import: 'default' })

const byKey = (files, cut) => Object.fromEntries(Object.entries(files).map(([path, url]) => [path.slice(cut).replace(/\.\w+$/, ''), url]))

const TEMP = byKey(temp, './temp/'.length)
const FINAL = byKey(final, './'.length)

export const artUrl = (key) => FINAL[key] || TEMP[key] || null
export const isTemporary = (key) => !FINAL[key]
export const AUDIO_URLS = byKey(audio, './audio/'.length)

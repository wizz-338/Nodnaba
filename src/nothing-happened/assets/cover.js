// The card's picture on its own, so the ARTIST page does not load the game's pictures.
const temp = import.meta.glob('./temp/ui/cover.png', { eager: true, query: '?url', import: 'default' })
const final = import.meta.glob('./ui/cover.{png,webp}', { eager: true, query: '?url', import: 'default' })
export const COVER_URL = [...Object.values(final), ...Object.values(temp)][0]

import bgUrl from '../art/s01/corridor.png?url'
export interface Art {
  bg: HTMLImageElement
}
export async function loadArt(): Promise<Art> {
  const bg = new Image()
  bg.src = bgUrl
  await bg.decode()
  return { bg }
}

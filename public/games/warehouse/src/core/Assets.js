// every picture and table once; the page's version is carried on each address
const V = new URL(import.meta.url).search
const at = (p) => new URL('../../' + p, import.meta.url).href.split('?')[0] + V
const PICS = {
  jina: 'assets/characters/jina.webp', parcels: 'assets/items/parcels.webp',
  bay: 'assets/environment/bay.webp', daylight: 'assets/environment/daylight.webp', ground: 'assets/environment/ground.webp',
  grain: 'assets/environment/grain.webp', marks: 'assets/environment/marks.webp', wall: 'assets/environment/wall.webp', truss: 'assets/environment/truss.webp',
  pillar1: 'assets/environment/pillar1.webp', pillar2: 'assets/environment/pillar2.webp', shelf2: 'assets/environment/shelf2.webp',
}
const TABLES = { jinaMap: 'assets/characters/jina.json', parcelMap: 'assets/items/parcels.json', hall: 'assets/environment/hall.json', items: 'data/items.json' }

export async function loadAssets() {
  const A = {}
  await Promise.all([
    ...Object.entries(PICS).map(async ([k, p]) => { const i = new Image(); i.src = at(p); await i.decode(); A[k] = i }),
    ...Object.entries(TABLES).map(async ([k, p]) => { const r = await fetch(at(p)); if (!r.ok) throw new Error(p + ' ' + r.status); A[k] = await r.json() }),
  ])
  return A
}

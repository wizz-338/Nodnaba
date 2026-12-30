// The notebook's contents, without its looks: components/MemoryNotebook.jsx
// shows this as paper; a later year can show the same as a screen.
import { SUNSET_PHASES } from '../data/sunsetPalettes.js'
import { memoriesByPart } from './DayReflectionSystem.js'

const PHASES = SUNSET_PHASES.map((p) => p.name)
const PLACES = { sunset_hill: '노을 언덕' }

// photos (DEV 0.0.7): the photos taken in the game, if any (systems/PhotoMemorySystem.js);
// the page is there only once there is one
export function notebookPages(story, photos = []) {
  const shots = photos.map((r) => ({ id: r.id, title: `${PLACES[r.place] || '저녁'} · ${PHASES[r.phase] ?? ''}`, text: r.companion ? '민석과 함께 본 하늘.' : '혼자 본 하늘.', photo: r.id, image: null }))
  return [
    { id: 'clues', title: '발견한 단서', empty: '아직 적어 둔 단서가 없다.', entries: story.clues.list },
    { id: 'memories', title: '수집한 기억', empty: '아직 떠오른 기억이 없다.', entries: story.memories.list },
    {
      id: 'deductions',
      title: '연결된 추론',
      empty: '이어 본 단서가 없다. ‘발견한 단서’에서 두 개 이상 골라 이어 볼 수 있다.',
      entries: story.deductions.list.filter((d) => d.solved).map((d) => ({ id: d.id, title: d.needs.map((c) => story.data.CLUES[c].title).join(' + '), text: d.text })),
    },
    { id: 'puzzles', title: '해결한 사건', empty: '아직 풀린 일이 없다.', entries: story.puzzles.list },
    ...(shots.length ? [{ id: 'photos', title: '사진', empty: '', entries: shots.reverse() }] : []),
    // DEV 0.0.8: at night, the day's memories by part of the day (systems/DayReflectionSystem.js)
    ...(story.progress.flags?.['ep7:start'] ? [{ id: 'today', title: '오늘 하루', empty: '아직 떠오른 기억이 없다.', entries: memoriesByPart(story) }] : []),
  ]
}

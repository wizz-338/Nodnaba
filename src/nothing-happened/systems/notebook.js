// The notebook's contents, without its looks: components/MemoryNotebook.jsx
// shows this as paper; a later year can show the same as a screen.
export function notebookPages(story) {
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
  ]
}

// What is said and thought, by id. A script is a list of lines:
//   { text, kind: 'thought' | 'note' | 'narration', speaker? }
// The last line may end in choices: [{ id, text, next?: script id }].
export const INTRO = ['2026년 12월 18일.', '별다를 것 없는 금요일이었다.']

export const DIALOGUE = {
  window: [{ kind: 'thought', text: '오늘은 하늘이 맑다.' }],
  sketchbook: [{ kind: 'thought', text: '언젠가 다시 그림을 그려야겠다.' }],
  fridge: [
    { kind: 'note', text: '밥 꼭 챙겨 먹기!' },
    { kind: 'narration', text: '어머니가 남겨둔 손글씨 메모.' },
  ],
  clock: [{ kind: 'thought', text: '오전 7시 10분.' }],
  door: [{ kind: 'thought', text: '아직 나갈 준비가 되지 않았다.' }],
}

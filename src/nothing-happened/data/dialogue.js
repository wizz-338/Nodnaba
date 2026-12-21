// What is said and thought, by id. A script is a list of lines:
//   { text, kind: 'thought' | 'note' | 'narration', speaker? }
// The last line may end in choices: [{ id, text, next?: script id }].
export const INTRO = ['2026년 12월 18일.', '별다를 것 없는 금요일이었다.']

const thought = (...lines) => lines.map((text) => ({ kind: 'thought', text }))

export const DIALOGUE = {
  window: thought('오늘은 하늘이 맑다.'),
  bed: thought('이불이 아직 따뜻하다.'),
  door: thought('아직 나갈 준비가 되지 않았다.', '집 열쇠가 보이지 않는다. 문을 잠그지 않고 나갈 수는 없다.', '어제 어디에 뒀더라...'),
  'door-again': thought('집 열쇠부터 찾자. 문을 잠그고 나가야 한다.'),
  'door-found': thought('아, 여기 있었구나.'),
  'wrong-item': thought('이건 여기에 쓰는 게 아닌 것 같다.'),
  neighbour: thought('옆집은 벌써 나간 모양이다.'),
  'hall-window': thought('구름이 아까보다 조금 더 멀리 갔다.'),
  stairs: thought('오늘도 별다를 것 없는 하루가 시작된다.'),
}

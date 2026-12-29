import { VERSION } from '../data/gameConfig.js'
import MenuList from './MenuList.jsx'

// A word from the people making the game, never from the story: it looks and
// reads like a note on the work, apart from everything the person thinks or hears.
const NOTICES = {
  // DEV 0.0.5: the company's door, as far as this version goes
  'ep5-dev': {
    title: 'EPISODE 05 — 오늘도 출근',
    text: ['개발 중입니다. 회사 안은 다음 버전에서 이어집니다.', '회사 앞은 그대로 열려 있으니, 더 둘러보셔도 좋습니다.'],
    stay: '회사 앞 둘러보기',
  },
  // DEV 0.0.7: home at the end of the evening, as far as this version goes
  'ep7-dev': {
    title: 'EPISODE 07 — 별다를 것 없는 하루',
    text: ['개발 중입니다. 다음 이야기는 다음 버전에서 이어집니다.', '저녁 거리는 그대로 열려 있으니, 더 걸어 봐도 좋습니다.'],
    stay: '조금 더 걷기',
  },
  // (no longer shown: the street goes on to the bus stop since DEV 0.0.5)
  'dev-end': {
    title: '여기까지가 DEV 0.0.3입니다',
    text: ['버스와 회사, 편의점 안은 다음 버전에서 이어집니다.', '골목은 그대로 열려 있으니, 더 둘러보셔도 좋습니다.'],
  },
}

export default function Notice({ engine, panel }) {
  const n = NOTICES[panel.id]
  return (
    <div className="nh-notice" role="dialog" aria-label="개발 안내" data-notice={panel.id}>
      <p className="nh-notice__tag">개발 안내 · {VERSION}</p>
      <h2>{n.title}</h2>
      {n.text.map((t) => (
        <p key={t}>{t}</p>
      ))}
      <MenuList
        label="개발 안내"
        items={[
          { text: n.stay || '골목 더 둘러보기', onClick: () => engine.pop() },
          { text: '타이틀로 돌아가기', onClick: () => engine.toTitle() },
        ]}
      />
    </div>
  )
}

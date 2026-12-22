import { VERSION } from '../data/gameConfig.js'
import MenuList from './MenuList.jsx'

// A word from the people making the game, never from the story: it looks and
// reads like a note on the work, apart from everything the person thinks or hears.
const NOTICES = {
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
          { text: '골목 더 둘러보기', onClick: () => engine.pop() },
          { text: '타이틀로 돌아가기', onClick: () => engine.toTitle() },
        ]}
      />
    </div>
  )
}

import { EPISODE } from '../data/gameConfig.js'
import MenuList from './MenuList.jsx'

export default function EndingPanel({ engine }) {
  return (
    <div className="nh-ending" role="dialog" aria-label="에피소드 끝">
      <p>{EPISODE.no}</p>
      <h2>{EPISODE.title}</h2>
      <p>계단 아래의 이야기는 아직 쓰고 있습니다.<br />다음 에피소드에서 이어집니다.</p>
      <MenuList
        label="에피소드 끝"
        items={[
          { text: '조금 더 둘러보기', onClick: () => engine.pop() },
          { text: '타이틀로 돌아가기', onClick: () => engine.toTitle() },
        ]}
      />
    </div>
  )
}

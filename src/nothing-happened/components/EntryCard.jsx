import { artUrl } from '../assets/index.js'
import { DESCRIPTION, TITLE_EN, TITLE_KO, VERSION } from '../data/gameConfig.js'
import '../styles/entry-card.css'

// The way in from ARTIST -> Tizzzz (its large view).
export default function NothingHappenedCard({ href }) {
  return (
    <article className="nh-card" data-testid="nh-entry-card">
      <img className="nh-card__img" src={artUrl('ui/cover')} alt="노을 지는 창가에 서 있는 사람" width="450" height="300" decoding="async" />
      <div className="nh-card__body">
        <p className="nh-card__tags mono">
          <span className="nh-card__badge">DEVELOPMENT</span>
          <span>{VERSION}</span>
        </p>
        <h3 className="nh-card__title">
          {TITLE_KO}
          <span>{TITLE_EN}</span>
        </h3>
        {DESCRIPTION.map((p) => (
          <p key={p} className="nh-card__text">{p}</p>
        ))}
        <p className="nh-card__foot">
          <a className="nh-card__play" href={href}>PLAY</a>
          <small>PC 키보드 권장</small>
        </p>
      </div>
    </article>
  )
}

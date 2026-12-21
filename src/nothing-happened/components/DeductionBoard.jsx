import { useState } from 'react'
import { artUrl } from '../assets/index.js'

// The clues' page: pick two or more and connect them. Which ones fit is data.
export default function DeductionBoard({ engine, clues }) {
  const [picked, setPicked] = useState([])
  const [say, setSay] = useState(null)
  const toggle = (id) => {
    setSay(null)
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]))
  }
  const connect = () => {
    setSay(engine.story.connect(picked))
    setPicked([])
  }
  return (
    <>
      <ul className="nh-notes">
        {clues.map((c) => (
          <li key={c.id}>
            <button type="button" className="nh-note" aria-pressed={picked.includes(c.id)} onClick={() => toggle(c.id)} data-clue={c.id}>
              {c.image && <img src={artUrl(c.image)} alt="" />}
              <strong>{c.title}</strong>
              <span>{c.text}</span>
            </button>
          </li>
        ))}
      </ul>
      <p className="nh-board">
        <button type="button" className="nh-btn" disabled={picked.length < 2} onClick={connect} data-do="connect">이어 보기</button>
        <span aria-live="polite" className={say?.ok ? 'is-ok' : ''}>{say ? say.say : picked.length ? `${picked.length}개 고름` : '두 개 이상 골라 이어 볼 수 있다.'}</span>
      </p>
    </>
  )
}

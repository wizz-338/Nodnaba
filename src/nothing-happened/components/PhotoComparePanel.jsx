import { useEffect, useRef, useState } from 'react'
import { artUrl } from '../assets/index.js'
import { PHOTO_COMPARE } from '../data/photoCompare.js'
import { moveFocus } from './MenuList.jsx'

const W = 240
const H = 150
const place = ({ x, y, w, h }) => ({ left: `${(x / W) * 100}%`, top: `${(y / H) * 100}%`, width: `${(w / W) * 100}%`, height: `${(h / H) * 100}%` })

// DEV 0.0.7: the old photo (2010) beside what is there now. Pick a place in the photo,
// then something seen today: the same thing (by its shape, not its colour) is noted in
// the notebook; anything else is only told why not. Hints, one at a time, when asked.
export default function PhotoComparePanel({ engine, panel }) {
  const box = useRef(null)
  const [spot, setSpot] = useState(null)
  const [say, setSay] = useState(['사진 속에서 하나를 고른 다음, 지금 본 것 중에서 같은 것을 골라 보자.'])
  const [zoom, setZoom] = useState(1)
  const [tab, setTab] = useState('photo')
  const [hint, setHint] = useState(0)
  const { CLUES } = engine.storyData
  const clues = engine.story.clues
  const now = Object.entries(CLUES).filter(([id, c]) => c.now && clues.has(id))
  useEffect(() => box.current?.focus({ preventScroll: true }), [])

  const pick = (id) => {
    const s = PHOTO_COMPARE.spots.find((x) => x.id === id)
    setSpot(id)
    setTab('now')
    setSay([`사진: ${s.label}.`, now.length ? '지금 본 것 중에서 같은 것은?' : '아직 지금의 풍경에서 본 것이 없다. 철길 쪽을 걸어 보자.'])
  }
  const compare = (nowId) => {
    if (!spot) return setSay(['먼저 사진 속에서 하나를 고르자.'])
    const r = engine.comparePhoto(spot, nowId)
    if (!r) return
    setSay([r.ok ? '같은 것이다.' : '아닌 것 같다.', r.text])
    setTab('photo')
    if (r.ok) setSpot(null)
  }
  const matched = (s) => clues.has(s.gives)
  const askHint = () => {
    const n = Math.min(PHOTO_COMPARE.hints.length, hint + 1)
    setHint(n)
    setSay([PHOTO_COMPARE.hints[n - 1]])
    engine.story.run([{ record: [PHOTO_COMPARE.event, 'compareHints', n] }])
  }

  return (
    <div className="nh-close nh-compare" role="dialog" aria-label="사진과 지금 비교" ref={box} tabIndex={-1} data-compare={spot || ''} data-tab={tab} onKeyDown={(e) => moveFocus(e, box.current, true)}>
      <header>
        <h2>사진과 지금 비교</h2>
        <button type="button" className="nh-x" onClick={() => engine.pop()}>
          <kbd>Esc</kbd> 닫기
        </button>
      </header>
      <div className="nh-compare__tabs" role="tablist">
        <button type="button" role="tab" aria-selected={tab === 'photo'} data-tab-btn="photo" onClick={() => setTab('photo')}>2010년 사진</button>
        <button type="button" role="tab" aria-selected={tab === 'now'} data-tab-btn="now" onClick={() => setTab('now')}>지금 본 것 ({now.length})</button>
      </div>
      <div className="nh-compare__body">
        <div className="nh-compare__photo" data-zoom={zoom}>
          <div className="nh-close__frame" style={{ width: `${zoom * 100}%` }} data-frame>
            <img className="nh-close__bg" src={artUrl(PHOTO_COMPARE.photo)} alt="2010년 가을, 언덕 아래 철길 건널목 앞에서 찍은 사진" draggable="false" />
            {PHOTO_COMPARE.spots.map((s) => (
              <button key={s.id} type="button" className={`nh-spot ${spot === s.id ? 'is-on' : ''} ${matched(s) ? 'is-done' : ''}`} style={place(s)} aria-label={s.label} aria-pressed={spot === s.id} data-photo-spot={s.id} onClick={() => pick(s.id)}>
                <span>{s.label}</span>
              </button>
            ))}
          </div>
          <button type="button" className="nh-btn nh-compare__zoom" data-zoom-btn onClick={() => setZoom(zoom === 1 ? 2 : 1)}>
            {zoom === 1 ? '크게 보기' : '작게 보기'}
          </button>
        </div>
        <ul className="nh-compare__now" aria-label="지금 본 것">
          {now.length === 0 && <li className="nh-compare__empty">아직 없다.</li>}
          {now.map(([id, c]) => (
            <li key={id}>
              <button type="button" className="nh-compare__item" data-now={id} onClick={() => compare(id)}>
                <b>{c.title.replace('지금: ', '')}</b>
                <small>{c.text}</small>
              </button>
            </li>
          ))}
        </ul>
      </div>
      <footer>
        <p className="nh-close__say" aria-live="polite">
          {say.join(' ')}
        </p>
        <div>
          <button type="button" className="nh-btn" data-compare-hint onClick={askHint} disabled={hint >= PHOTO_COMPARE.hints.length}>
            힌트{hint ? ` ${hint}/${PHOTO_COMPARE.hints.length}` : ''}
          </button>
          <button type="button" className="nh-btn" data-compare-notebook onClick={() => engine.toggle('notebook')}>
            수첩
          </button>
        </div>
      </footer>
    </div>
  )
}

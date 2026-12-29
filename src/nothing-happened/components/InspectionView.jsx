import { useEffect, useRef } from 'react'
import { artUrl } from '../assets/index.js'
import { moveFocus } from './MenuList.jsx'

const W = 240
const H = 150
const place = ({ x, y, w, h }) => ({ left: `${(x / W) * 100}%`, top: `${(y / H) * 100}%`, width: `${(w / W) * 100}%`, height: h && `${(h / H) * 100}%` })

// One thing seen close up (data/inspections.js, systems/InspectionSystem.js).
export default function InspectionView({ engine, panel }) {
  const box = useRef(null)
  const { inspection } = engine.story
  const { title } = engine.storyData.INSPECTIONS[panel.id]
  const { art, layers, texts, spots, turn } = inspection.shown(panel)
  const offer = panel.offer && engine.storyData.ITEMS[spots.find((s) => s.id === panel.offer)?.use?.item]
  const more = panel.i < panel.say.length - 1

  // the frame takes the focus, not a spot: that would point at the answer
  useEffect(() => box.current.focus({ preventScroll: true }), [panel.id, panel.view])

  return (
    <div className="nh-close" role="dialog" aria-label={title} ref={box} tabIndex={-1} data-inspect={panel.id} data-view={panel.view} onKeyDown={(e) => moveFocus(e, box.current, true)}>
      <header>
        <h2>{title}</h2>
        <button type="button" className="nh-x" onClick={() => engine.pop()}>
          <kbd>Esc</kbd> 닫기
        </button>
      </header>
      <div className="nh-close__frame" key={panel.view}>
        <img className="nh-close__bg" src={artUrl(art)} alt="" draggable="false" />
        {layers.map((l, i) => (
          <img key={`${l.art}${i}`} src={artUrl(l.art)} alt="" draggable="false" style={place(l)} />
        ))}
        {texts.map((t) => (
          <p key={t.text} className={t.screen ? 'nh-screen' : 'nh-hand'} style={{ ...place(t), fontSize: `calc(var(--u) * ${t.size})`, transform: t.tilt && `rotate(${t.tilt}deg)` }}>
            {t.text}
          </p>
        ))}
        {spots.map((s) => (
          <button key={s.id} type="button" className="nh-spot" style={place(s)} aria-label={s.label} data-spot={s.id} onClick={() => inspection.click(s.id)}>
            <span>{s.label}</span>
          </button>
        ))}
      </div>
      <footer>
        <p className="nh-close__say" aria-live="polite" onClick={() => inspection.next()}>
          {panel.say[panel.i]}
          {more && <kbd>Space</kbd>}
        </p>
        <div>
          {offer && (
            <button type="button" className="nh-btn" data-use={offer.id} onClick={() => inspection.takeOffer()}>
              {offer.name} 사용하기
            </button>
          )}
          {turn.map((t) => (
            <button key={t.to} type="button" className="nh-btn" data-turn={t.to} onClick={() => inspection.turn(t.to)}>
              {t.label}
            </button>
          ))}
        </div>
      </footer>
    </div>
  )
}

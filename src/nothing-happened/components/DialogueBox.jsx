import { useEffect, useRef } from 'react'
import { moveFocus } from './MenuList.jsx'
import { noGhost } from './TouchControls.jsx'

export default function DialogueBox({ view, onAdvance, onChoose }) {
  const box = useRef(null)
  const shown = useRef(0)
  useEffect(() => {
    shown.current = performance.now()
    if (view.choices) box.current.querySelector('button')?.focus({ preventScroll: true })
  }, [view.choices])
  // a key or a tap that was meant to read on must not pick an answer:
  // nothing is taken in the first moment the answers are there (and a finger's tap
  // also loses its own trailing click: noGhost, which the timer alone missed on a slow phone)
  const pick = (e, id) => {
    if (performance.now() - shown.current < 450) return
    onChoose(id)
  }
  return (
    <div className={`nh-talk nh-talk--${view.kind}${view.phone ? ' nh-talk--phone' : ''}`} role="dialog" aria-label="대화" ref={box} onPointerDown={view.choices ? undefined : (e) => (noGhost(e), onAdvance(e))}>
      {view.speaker && <p className="nh-talk__who">{view.speaker}</p>}
      {/* the whole line is laid out from the start, so words never jump to the next row */}
      <p className="nh-talk__text">
        <span className="nh-sr">{view.text}</span>
        <span aria-hidden="true">
          {view.text.slice(0, view.shown)}
          <i>{view.text.slice(view.shown)}</i>
        </span>
      </p>
      {view.choices ? (
        <div className="nh-talk__choices" onKeyDown={(e) => moveFocus(e, box.current)}>
          {view.choices.map((c) => (
            <button key={c.id} type="button" data-choice={c.id} onClick={(e) => pick(e, c.id)}>
              {c.text}
            </button>
          ))}
        </div>
      ) : (
        <p className={`nh-talk__next ${view.complete ? 'is-on' : ''}`} aria-hidden="true">
          <kbd>Space</kbd>
        </p>
      )}
    </div>
  )
}

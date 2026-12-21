import { useEffect, useRef } from 'react'
import { moveFocus } from './MenuList.jsx'

export default function DialogueBox({ view, onAdvance, onChoose }) {
  const box = useRef(null)
  useEffect(() => {
    if (view.choices) box.current.querySelector('button')?.focus({ preventScroll: true })
  }, [view.choices])
  return (
    <div className={`nh-talk nh-talk--${view.kind}`} role="dialog" aria-label="대화" ref={box} onPointerDown={view.choices ? undefined : onAdvance}>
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
            <button key={c.id} type="button" onClick={() => onChoose(c.id)}>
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

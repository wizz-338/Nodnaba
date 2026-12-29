import { useEffect, useRef, useState } from 'react'

const TOUCH = '(hover: none) and (pointer: coarse)'

// On a touch screen only: hold an arrow to walk, tap the rest. A finger that
// slides off, a call coming in, the phone turned: the walk always stops.
export function useTouch() {
  const [touch, setTouch] = useState(() => typeof matchMedia === 'function' && matchMedia(TOUCH).matches)
  useEffect(() => {
    if (typeof matchMedia !== 'function') return
    const m = matchMedia(TOUCH)
    const on = () => setTouch(m.matches)
    m.addEventListener('change', on)
    return () => m.removeEventListener('change', on)
  }, [])
  return touch
}

// A finger's tap ends in a click on whatever is under it by then. These buttons act on
// pointerdown, so a panel they open (the notebook, the bag) would take that click: on a
// phone, tapping 수첩 picked the note lying under the finger. The button itself may be
// gone by the time the finger lifts, so the click is caught at the window: the one click
// that follows this touch, within a moment, goes nowhere. (Also used by the talk box: a
// tap that reads on must not pick the answer that appears under the finger.)
export function noGhost(e) {
  if (e.pointerType !== 'touch' || typeof window === 'undefined') return
  const eat = (c) => {
    if (c.target?.closest?.('.nh-touch')) return // a tap on a touch button itself is fine
    c.preventDefault()
    c.stopPropagation()
  }
  window.addEventListener('click', eat, { capture: true, once: true })
  setTimeout(() => window.removeEventListener('click', eat, { capture: true }), 700)
}

function Hold({ engine, action, label, children }) {
  const held = useRef(false)
  const down = (e) => {
    e.preventDefault()
    try {
      e.currentTarget.setPointerCapture?.(e.pointerId) // keeps the finger's "up" even if it slides off
    } catch {
      /* no such pointer (some browsers, or a synthetic event): pointerleave still lets go */
    }
    held.current = true
    noGhost(e)
    engine.audio.unlock()
    engine.input.press(action)
  }
  const up = () => {
    if (!held.current) return
    held.current = false
    engine.input.release(action)
  }
  // let go if this button disappears while held
  useEffect(() => () => held.current && engine.input.release(action), [engine, action])
  return (
    <button type="button" tabIndex={-1} aria-label={label} data-touch={action} onPointerDown={down} onPointerUp={up} onPointerCancel={up} onPointerLeave={up} onLostPointerCapture={up} onContextMenu={(e) => e.preventDefault()}>
      {children}
    </button>
  )
}

function Tap({ engine, action, label, children }) {
  return (
    <button
      type="button"
      tabIndex={-1}
      aria-label={label}
      data-touch={action}
      onPointerDown={(e) => {
        e.preventDefault()
        noGhost(e)
        engine.press(action)
      }}
     
      onContextMenu={(e) => e.preventDefault()}
    >
      {children}
    </button>
  )
}

export default function TouchControls({ engine, ui }) {
  const talking = ui.mode === 'dialogue'
  return (
    <div className="nh-touch" data-mode={ui.mode}>
      <div className="nh-touch__walk">
        <Hold engine={engine} action="left" label="왼쪽으로 걷기">◀</Hold>
        <Hold engine={engine} action="right" label="오른쪽으로 걷기">▶</Hold>
      </div>
      <div className="nh-touch__acts">
        <Tap engine={engine} action="phone" label="스마트폰">폰</Tap>
        <Tap engine={engine} action="inventory" label="소지품">가방</Tap>
        <Tap engine={engine} action="notebook" label="수첩">수첩</Tap>
        <Tap engine={engine} action="hint" label="힌트">힌트</Tap>
        <Tap engine={engine} action="pause" label="메뉴">메뉴</Tap>
        {!talking && ui.prompt?.more && (
          <Tap engine={engine} action="next" label="다른 대상">Q</Tap>
        )}
        <Tap engine={engine} action={talking ? 'advance' : 'interact'} label={talking ? '다음' : '상호작용'}>
          {talking ? '다음' : 'E'}
        </Tap>
      </div>
    </div>
  )
}

// Held the wrong way up, the game is small: say so, once, and let it be.
export function TurnNotice() {
  const [shut, setShut] = useState(false)
  if (shut) return null
  return (
    <div className="nh-turn" role="note">
      <p>화면을 가로로 돌리면 더 크게 볼 수 있어요.</p>
      <button type="button" onClick={() => setShut(true)}>
        알겠어요
      </button>
    </div>
  )
}

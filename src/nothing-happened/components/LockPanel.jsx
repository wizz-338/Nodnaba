import { useEffect } from 'react'

const CODES = { Backspace: 'back', Delete: 'clear', Enter: 'enter', NumpadEnter: 'enter' }

// Any number lock of data/locks.js. What is typed is kept by the engine, so it
// is still there after a look in the notebook.
export default function LockPanel({ engine, panel }) {
  const lock = engine.storyData.LOCKS[panel.id]
  useEffect(() => {
    const key = (e) => {
      if (e.repeat || engine.ui.menu) return
      const k = CODES[e.code] || /^(?:Digit|Numpad)(\d)$/.exec(e.code)?.[1]
      if (!k) return
      e.preventDefault()
      engine.lockKey(k)
    }
    addEventListener('keydown', key)
    return () => removeEventListener('keydown', key)
  }, [engine])
  // clicking a key must not take the focus: Enter would then press it again
  const press = (k) => ({ type: 'button', tabIndex: -1, onMouseDown: (e) => e.preventDefault(), onClick: () => engine.lockKey(k), 'data-key': k })
  return (
    <div className="nh-lock" role="dialog" aria-label={lock.aria || `${lock.title} 자물쇠`} data-state={panel.state}>
      <header>
        <h2>{lock.title}</h2>
        <button type="button" className="nh-x" onClick={() => engine.pop()}>
          <kbd>Esc</kbd> 닫기
        </button>
      </header>
      <p className="nh-lock__dials" aria-label={`입력한 ${lock.unit ? '금액' : '번호'} ${panel.digits || '없음'}${panel.digits && lock.unit ? lock.unit : ''}`} data-unit={lock.unit || ''}>
        {Array.from({ length: lock.length }, (_, i) => (
          <span key={i} className={i === panel.digits.length ? 'is-next' : ''}>{panel.digits[i] || ''}</span>
        ))}
        {lock.unit && <em>{lock.unit}</em>}
      </p>
      <p className="nh-lock__say" aria-live="polite">{panel.say}</p>
      <div className="nh-lock__keys">
        {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => <button key={n} {...press(String(n))}>{n}</button>)}
        <button {...press('clear')}>초기화</button>
        <button {...press('0')}>0</button>
        <button {...press('back')}>지우기</button>
      </div>
      <button className="nh-btn nh-btn--main" {...press('enter')}>{lock.button || '열어 보기'}</button>
    </div>
  )
}

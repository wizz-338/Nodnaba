import { useEffect, useRef } from 'react'

export default function HintPanel({ engine }) {
  const box = useRef(null)
  const { hints } = engine.story
  const v = hints.view
  useEffect(() => (box.current.querySelector('.nh-btn') || box.current.querySelector('button')).focus({ preventScroll: true }), [])
  const ask = () => {
    hints.ask()
    engine.sound('tap')
    engine.changed()
  }
  return (
    <div className="nh-hints" role="dialog" aria-label="힌트" ref={box}>
      <header>
        <h2>잠깐, 떠올려 보자</h2>
        <button type="button" className="nh-x" onClick={() => engine.pop()}>
          <kbd>H</kbd> 닫기
        </button>
      </header>
      {!v ? (
        <p>지금은 더 떠오르는 게 없다.</p>
      ) : (
        <>
          <ol aria-live="polite">
            {v.shown.map((t) => <li key={t}>{t}</li>)}
          </ol>
          {v.shown.length === 0 && <p>막히면 하나씩 떠올려 볼 수 있다.</p>}
          {v.more && <button type="button" className="nh-btn" onClick={ask} data-do="ask">{v.shown.length ? '조금 더 떠올리기' : '떠올려 보기'}</button>}
        </>
      )}
    </div>
  )
}

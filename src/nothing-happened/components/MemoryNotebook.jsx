import { useEffect, useRef, useState } from 'react'
import { artUrl } from '../assets/index.js'
import { notebookPages } from '../systems/notebook.js'
import DeductionBoard from './DeductionBoard.jsx'
import { moveFocus } from './MenuList.jsx'

// `skin` is only looks (styles/panels.css): 'paper' in 2026.
export default function MemoryNotebook({ engine, skin = 'paper' }) {
  const box = useRef(null)
  const pages = notebookPages(engine.story, engine.photos?.list || [])
  const pictures = engine.photos?.pictures() || {}
  const [at, setAt] = useState('clues')
  const page = pages.find((p) => p.id === at)
  useEffect(() => box.current.querySelector('[aria-selected="true"]').focus({ preventScroll: true }), [])
  return (
    <div className={`nh-book nh-book--${skin}`} role="dialog" aria-label="기억 수첩" ref={box} onKeyDown={(e) => moveFocus(e, box.current, true)}>
      <header>
        <h2>기억 수첩</h2>
        <button type="button" className="nh-x" onClick={() => engine.pop()}>
          <kbd>N</kbd> 닫기
        </button>
      </header>
      <div className="nh-book__tabs" role="tablist">
        {pages.map((p) => (
          <button key={p.id} type="button" role="tab" aria-selected={p.id === at} onClick={() => setAt(p.id)} data-page={p.id}>
            {p.title}
          </button>
        ))}
      </div>
      <div className="nh-book__page" key={at} role="tabpanel">
        {page.entries.length === 0 ? (
          <p className="nh-book__none">{page.empty}</p>
        ) : at === 'clues' ? (
          <DeductionBoard engine={engine} clues={page.entries} />
        ) : (
          <ul className={`nh-notes nh-notes--${at}`}>
            {page.entries.map((e) => (
              <li key={e.id} className="nh-note" data-entry={e.id}>
                {e.image && <img src={artUrl(e.image)} alt="" />}
                {e.photo && (pictures[e.photo] ? <img className="nh-note__photo" src={pictures[e.photo]} alt={e.title} /> : <span className="nh-note__nophoto">사진은 저장 공간이 부족해 남지 않았다.</span>)}
                <strong>{e.title}</strong>
                <span>{e.text}</span>
                {e.from && <small>{e.from}</small>}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}

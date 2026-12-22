import { useEffect, useRef, useState } from 'react'
import { artUrl } from '../assets/index.js'
import { moveFocus } from './MenuList.jsx'

export default function Inventory({ engine }) {
  const box = useRef(null)
  const { bag } = engine.story
  const items = bag.list
  const [picked, setPicked] = useState(bag.hand || items[items.length - 1]?.id || null)
  const [mix, setMix] = useState(null) // the ids being tried together, or null
  const [say, setSay] = useState('')
  const item = items.find((i) => i.id === picked)

  useEffect(() => (box.current.querySelector('[aria-pressed="true"]') || box.current).focus({ preventScroll: true }), [])

  const pick = (id) => {
    setSay('')
    if (mix) setMix(mix.includes(id) ? mix.filter((m) => m !== id) : [...mix, id])
    else setPicked(id === picked ? null : id)
  }
  const tryMix = () => {
    const r = engine.combine(mix)
    setSay(r.say)
    setMix(null)
    if (r.ok) setPicked(r.gives)
  }

  return (
    <div className="nh-bag" role="dialog" aria-label="소지품" ref={box} tabIndex={-1} onKeyDown={(e) => moveFocus(e, box.current, true)}>
      <header>
        <h2>소지품</h2>
        <button type="button" className="nh-x" onClick={() => engine.pop()}>
          <kbd>I</kbd> 닫기
        </button>
      </header>
      {items.length === 0 ? (
        <p className="nh-bag__none">아직 챙긴 물건이 없다.</p>
      ) : (
        <div className="nh-bag__body">
          <ul>
            {items.map((i) => (
              <li key={i.id}>
                <button type="button" data-item={i.id} aria-pressed={mix ? mix.includes(i.id) : i.id === picked} className={i.used ? 'is-used' : ''} onClick={() => pick(i.id)}>
                  <img src={artUrl(i.image)} alt="" draggable="false" />
                  {i.name}
                  {bag.hand === i.id && <small>손에 듦</small>}
                </button>
              </li>
            ))}
          </ul>
          <section aria-live="polite">
            {mix ? (
              <>
                <p>함께 맞춰 볼 물건을 골라 보자.</p>
                <div className="nh-bag__do">
                  <button type="button" className="nh-btn" disabled={mix.length < 2} onClick={tryMix} data-do="mix">맞춰 보기</button>
                  <button type="button" className="nh-btn" onClick={() => setMix(null)}>그만두기</button>
                </div>
              </>
            ) : item ? (
              <>
                <h3>{item.name}</h3>
                <p>{item.desc}</p>
                <p className="nh-bag__from">
                  {item.at}에서 챙김 · {item.when.replace(/^\d+년 /, '')}
                  {item.used && <><br />이미 제 몫을 다했다.</>}
                </p>
                <div className="nh-bag__do">
                  {item.inspect && <button type="button" className="nh-btn" onClick={() => engine.story.run([{ inspect: item.inspect }])} data-do="look">자세히 보기</button>}
                  {engine.canUseHere(item.id) && <button type="button" className="nh-btn nh-btn--main" onClick={() => engine.useHere(item.id)} data-do="use">여기에 사용하기</button>}
                  {item.canUse && <button type="button" className="nh-btn" onClick={() => engine.hold(item.id)} data-do="hold">{bag.hand === item.id ? '내려놓기' : '손에 들기'}</button>}
                  {items.length > 1 && <button type="button" className="nh-btn" onClick={() => (setSay(''), setMix([item.id]))} data-do="pick-mix">다른 물건과 맞춰 보기</button>}
                </div>
              </>
            ) : (
              <p>물건을 고르면 살펴볼 수 있다.</p>
            )}
            {say && <p className="nh-bag__say">{say}</p>}
          </section>
        </div>
      )}
    </div>
  )
}

import { artUrl } from '../assets/index.js'

const TOOLS = [
  ['inventory', 'I', '소지품'],
  ['notebook', 'N', '수첩'],
  ['hint', 'H', '힌트'],
]
const KINDS = { item: '소지품', clue: '단서' }

// The few things on screen while one walks about.
export function Tools({ engine }) {
  const { bag } = engine.story
  const held = bag.hand && bag.items[bag.hand]
  return (
    <p className="nh-tools">
      {held && (
        <button type="button" tabIndex={-1} className="nh-held" onClick={() => engine.hold(held.id)} aria-label={`${held.name} 내려놓기`}>
          <img src={artUrl(held.image)} alt="" /> {held.name} ✕
        </button>
      )}
      {TOOLS.map(([type, key, name]) => (
        <button key={type} type="button" tabIndex={-1} onClick={() => engine.press(type)} data-tool={type}>
          <kbd>{key}</kbd> {name}
        </button>
      ))}
    </p>
  )
}

export function Notes({ ui }) {
  return (
    <>
      {ui.caption && (
        <div className="nh-caption" key={ui.caption.until}>
          <p>{ui.caption.no}</p>
          <h2>{ui.caption.title}</h2>
          <p>{ui.caption.subtitle}</p>
        </div>
      )}
      {ui.glow && (
        <div className="nh-glow" key={ui.glow.id} role="status">
          <p>기억 — {ui.glow.text}</p>
        </div>
      )}
      <ul className="nh-toasts" aria-live="polite">
        {ui.toasts.map((t) => (
          <li key={t.id} data-toast={t.kind}>
            <small>{KINDS[t.kind]}</small> {t.text}
          </li>
        ))}
      </ul>
    </>
  )
}

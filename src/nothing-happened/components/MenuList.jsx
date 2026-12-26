import { useEffect, useRef } from 'react'

// Buttons one under another. Tab works as everywhere; up / down move too.
// (`both`: left / right as well, for things laid out side by side.)
export function moveFocus(e, box, both = false) {
  const step = { ArrowDown: 1, ArrowUp: -1, ...(both && { ArrowRight: 1, ArrowLeft: -1 }) }[e.code]
  if (!step || e.target.type === 'range') return
  const all = [...box.querySelectorAll('button:not(:disabled)')]
  if (!all.length) return
  e.preventDefault()
  const i = all.indexOf(document.activeElement)
  all[i < 0 ? (step > 0 ? 0 : all.length - 1) : (i + step + all.length) % all.length].focus()
}

export default function MenuList({ items, label }) {
  const box = useRef(null)
  useEffect(() => {
    box.current.querySelector('button:not(:disabled)')?.focus({ preventScroll: true })
  }, [])
  return (
    <nav className="nh-menu" ref={box} aria-label={label} onKeyDown={(e) => moveFocus(e, box.current)}>
      {items.map(({ text, onClick, disabled, data }) => (
        <button key={data || text} type="button" disabled={disabled} onClick={onClick} data-menu={data}>
          {text}
        </button>
      ))}
    </nav>
  )
}

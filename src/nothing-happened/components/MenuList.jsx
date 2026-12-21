import { useEffect, useRef } from 'react'

// Buttons one under another. Tab works as everywhere; up / down move too.
export function moveFocus(e, box) {
  const step = { ArrowDown: 1, ArrowUp: -1 }[e.code]
  if (!step || e.target.type === 'range') return
  const all = [...box.querySelectorAll('button:not(:disabled)')]
  if (!all.length) return
  e.preventDefault()
  const i = all.indexOf(document.activeElement)
  all[(i + step + all.length) % all.length].focus()
}

export default function MenuList({ items, label }) {
  const box = useRef(null)
  useEffect(() => {
    box.current.querySelector('button:not(:disabled)')?.focus({ preventScroll: true })
  }, [])
  return (
    <nav className="nh-menu" ref={box} aria-label={label} onKeyDown={(e) => moveFocus(e, box.current)}>
      {items.map(({ text, onClick, disabled }) => (
        <button key={text} type="button" disabled={disabled} onClick={onClick}>
          {text}
        </button>
      ))}
    </nav>
  )
}

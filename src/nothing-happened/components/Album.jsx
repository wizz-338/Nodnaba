import { useEffect, useRef } from 'react'
import { artUrl } from '../assets/index.js'
import { ALBUMS } from '../data/albums.js'
import { moveFocus } from './MenuList.jsx'

// Someone else's photos on their own phone (data/albums.js). Each photo says
// in words what is in it, so the colours are never the only way to tell.
export default function Album({ engine, panel }) {
  const box = useRef(null)
  const album = ALBUMS[panel.id]
  const open = panel.open && album.photos.find((p) => p.id === panel.open)

  useEffect(() => {
    box.current?.querySelector(open ? '[data-pick]' : '[data-photo]')?.focus({ preventScroll: true })
  }, [open])

  return (
    <div className="nh-album" role="dialog" aria-label={album.title} ref={box} data-album={panel.id} onKeyDown={(e) => moveFocus(e, box.current, true)}>
      <div className="nh-album__phone">
        <header>
          {open ? (
            <button type="button" onClick={() => engine.albumBack()} aria-label="목록으로">←</button>
          ) : (
            <span aria-hidden="true" />
          )}
          <h2>{open ? open.date : '사진'}</h2>
          <button type="button" className="nh-x" onClick={() => engine.pop()}>
            <kbd>Esc</kbd> 닫기
          </button>
        </header>
        {open ? (
          <figure className="nh-album__big" key={open.id}>
            <img src={artUrl(open.art)} alt={open.alt} draggable="false" />
            <figcaption>{open.alt}</figcaption>
          </figure>
        ) : (
          <ul className="nh-album__grid">
            {album.photos.map((p) => (
              <li key={p.id}>
                <button type="button" data-photo={p.id} onClick={() => engine.albumOpen(p.id)} aria-label={`${p.date}. ${p.alt}`}>
                  <img src={artUrl(p.art)} alt="" draggable="false" />
                </button>
              </li>
            ))}
          </ul>
        )}
        {open && (
          <div className="nh-album__acts">
            <button type="button" className="nh-btn nh-btn--main" data-pick={open.id} onClick={() => engine.albumPick(open.id)}>
              이 사진인가요?
            </button>
            <button type="button" className="nh-btn" onClick={() => engine.albumBack()}>
              다른 사진 보기
            </button>
          </div>
        )}
      </div>
      <p className="nh-album__say" aria-live="polite">
        <small>{album.owner}</small>
        {panel.say ? panel.say.join(' ') : open ? '...' : '천천히 봐요. 나는 안 바빠.'}
      </p>
    </div>
  )
}

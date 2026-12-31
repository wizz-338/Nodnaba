import { Fragment, useEffect, useRef, useState } from 'react'
import { artUrl } from '../assets/index.js'
import { START } from '../data/gameConfig.js'
import { EVENTS, PHOTOS, THREADS, replyChain, shownThreads, unreadCount, visibleApps } from '../data/phone.js'
import { clockLabel } from '../systems/TimeSystem.js'
import { moveFocus } from './MenuList.jsx'
import { Lightbox } from './Night.jsx'
import VolumeSettings from './VolumeSettings.jsx'

const ICONS = {
  message: 'M3 4h14v10H9l-4 3v-3H3z',
  photo: 'M3 4h14v12H3zM5 14l4-5 3 3 2-2 2 4zM12 6h2v2h-2z',
  calendar: 'M3 5h14v12H3zM3 8h14M6 3v3M14 3v3M6 11h2M9 11h2M12 11h2M6 14h2',
  settings: 'M3 6h9M15 6h2M12 4h3v4h-3zM3 13h2M8 13h9M5 11h3v4H5z',
}
const { year, month, day, weekday } = START.date

function Home({ progress, open }) {
  const unread = unreadCount(progress)
  return (
    <div className="nh-home">
      <p className="nh-home__time">{clockLabel(progress.time.minutes).replace(/^\S+ (\d+)시 (\d+)분$/, (_, h, m) => `${h}:${m.padStart(2, '0')}`)}</p>
      <p className="nh-home__date">
        {month}월 {day}일 {weekday}
      </p>
      <ul className="nh-apps">
        {visibleApps().map((a) => (
          <li key={a.id}>
            <button type="button" onClick={() => open(a.id)} data-app={a.id}>
              <span className={`nh-app nh-app--${a.id}`}>
                <svg viewBox="0 0 20 20" aria-hidden="true">
                  <path d={ICONS[a.icon] || ''} />
                </svg>
                {a.id === 'messages' && unread > 0 && <b aria-label={`읽지 않은 메시지 ${unread}개`}>{unread}</b>}
              </span>
              {a.name}
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}

function Messages({ progress, open }) {
  return (
    <ul className="nh-threads">
      {shownThreads(progress).map((t) => (
        <li key={t.id}>
          <button type="button" onClick={() => open(t.id)} data-thread={t.id}>
            <span className={`nh-face nh-face--${t.id}`} aria-hidden="true">{t.name.replace('친구 ', '').charAt(0)}</span>
            <span>
              <strong>{t.name}</strong>
              <small>{t.messages[t.messages.length - 1]}</small>
            </span>
            {!progress.messages.read[t.id] && <b aria-label="읽지 않음" />}
          </button>
        </li>
      ))}
    </ul>
  )
}

function Thread({ thread, progress, engine }) {
  // "later" closes the choices for now; opening the messages again offers them again
  const [put, setPut] = useState(false)
  useEffect(() => engine.readThread(thread.id), [engine, thread.id])
  // the answers sent so far (each may have an answer back), then the reply still to make
  const chain = thread.reply ? replyChain(progress, thread) : []
  const open = chain.find((x) => !x.option)
  useEffect(() => setPut(false), [open?.reply.id])
  return (
    <div className="nh-thread">
      <div className="nh-thread__list">
        {thread.messages.map((m) => (
          <p key={m} className="nh-bubble">{m}</p>
        ))}
        {chain.filter((x) => x.option).map(({ option }) => (
          <Fragment key={option.id}>
            <p className="nh-bubble nh-bubble--me">{option.sends}</p>
            {(option.says || []).map((m) => (
              <p key={m} className="nh-bubble">{m}</p>
            ))}
          </Fragment>
        ))}
      </div>
      {open && !put && (
        <div className="nh-replies" aria-label="답장 선택">
          {open.reply.options.map((o) => (
            <button
              key={o.id}
              type="button"
              data-reply={o.id}
              onClick={() => {
                engine.reply(thread.id, o.id, open.reply.id)
                if (!o.sends) setPut(true)
              }}
            >
              {o.text}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

function Calendar() {
  const first = new Date(year, month - 1, 1).getDay()
  const days = new Date(year, month, 0).getDate()
  return (
    <div className="nh-cal">
      <p>{year}년 {month}월</p>
      <div className="nh-cal__grid">
        {[...'일월화수목금토'].map((d) => <small key={d}>{d}</small>)}
        {Array.from({ length: first }, (_, i) => <span key={`b${i}`} />)}
        {Array.from({ length: days }, (_, i) => (
          <span key={i} className={i + 1 === day ? 'is-today' : ''}>{i + 1}</span>
        ))}
      </div>
      <ul>
        {EVENTS.filter((e) => e.day === day).map((e) => (
          <li key={e.text}>
            <small>{e.time}</small> {e.text}
          </li>
        ))}
      </ul>
    </div>
  )
}

// DEV 0.0.8: the photos taken in the game come first (systems/PhotoMemorySystem.js: only
// the ones really kept; a lost picture is simply not there), each can be opened big
function Photos({ engine }) {
  const [big, setBig] = useState(null)
  const pictures = engine?.photos?.pictures() || {}
  const taken = (engine?.photos?.list || []).filter((r) => pictures[r.id]).reverse()
  return (
    <>
      <ul className="nh-photos">
        {taken.map((r) => (
          <li key={r.id}>
            <button type="button" className="nh-photos__open" onClick={() => setBig(r.id)} data-photo-open={r.id}>
              <img src={pictures[r.id]} alt="오늘 찍은 사진" />
            </button>
          </li>
        ))}
        {PHOTOS.map((p) => (
          <li key={p.id}>
            <img src={artUrl(p.art)} alt={p.alt} />
          </li>
        ))}
      </ul>
      {big && <Lightbox src={pictures[big]} alt="오늘 찍은 사진" onClose={() => setBig(null)} />}
    </>
  )
}

export default function Smartphone({ engine, progress, volumes }) {
  const [app, setApp] = useState(null)
  const [threadId, setThread] = useState(null)
  const box = useRef(null)
  const thread = THREADS.find((t) => t.id === threadId)
  const title = thread ? thread.name : visibleApps().find((a) => a.id === app)?.name
  const back = () => (thread ? setThread(null) : setApp(null))

  // each screen starts with its first button (not the back arrow) in focus
  useEffect(() => {
    ;(box.current.querySelector('.nh-phone__screen button') || box.current.querySelector('button'))?.focus({ preventScroll: true })
  }, [app, threadId])

  return (
    <div className="nh-phone" role="dialog" aria-label="스마트폰" ref={box} onKeyDown={(e) => moveFocus(e, box.current)}>
      <div className="nh-phone__body">
        {title && (
          <header>
            <button type="button" onClick={back} aria-label="뒤로">←</button>
            <h2>{title}</h2>
          </header>
        )}
        <div className="nh-phone__screen" key={threadId || app || 'home'}>
          {thread ? (
            <Thread thread={thread} progress={progress} engine={engine} />
          ) : app === 'messages' ? (
            <Messages progress={progress} open={setThread} />
          ) : app === 'photos' ? (
            <Photos engine={engine} />
          ) : app === 'calendar' ? (
            <Calendar />
          ) : app === 'settings' ? (
            <VolumeSettings volumes={volumes} onChange={(k, v) => engine.setVolume(k, v)} />
          ) : (
            <Home progress={progress} open={setApp} />
          )}
        </div>
        <button type="button" className="nh-phone__close" onClick={() => engine.closePhone()}>
          <kbd>Tab</kbd> 닫기
        </button>
      </div>
    </div>
  )
}

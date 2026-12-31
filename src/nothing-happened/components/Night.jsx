// DEV 0.0.8: what is on screen at night (EPISODE 07) and at the chapter's end.
// None of it counts anything: no score, no "found so far", no empty slots for what was missed.
import { useEffect, useMemo, useRef, useState } from 'react'
import { artUrl } from '../assets/index.js'
import { memoriesByPart, moments, pickRange } from '../systems/DayReflectionSystem.js'
import MenuList, { moveFocus } from './MenuList.jsx'

// the ride home: two lines on the dark screen (scenes/NeighborhoodScene.js)
export function Passage({ engine, passage }) {
  return (
    <div className="nh-intro nh-passage" aria-live="polite" onPointerDown={() => engine.press('advance')} data-passage="home">
      {passage.lines.map((line, i) => (
        <p key={line} className={i < passage.count ? 'is-on' : ''} aria-hidden={i >= passage.count}>
          {line}
        </p>
      ))}
    </div>
  )
}

// a call: ringing (answer, later, not tonight), or a small note while talking
export function CallCard({ engine, call }) {
  const box = useRef(null)
  useEffect(() => {
    if (call.state === 'ringing') box.current?.querySelector('button')?.focus({ preventScroll: true })
  }, [call.state])
  const scene = () => engine.scenes.current
  if (call.state !== 'ringing')
    return (
      <p className="nh-call nh-call--talking" data-call-state="talking">
        통화 중 · {call.who}
      </p>
    )
  return (
    <div className="nh-call" role="alertdialog" aria-label={`${call.who}에게서 전화`} data-call-state="ringing" ref={box} onKeyDown={(e) => moveFocus(e, box.current)}>
      <p className="nh-call__ring" aria-hidden="true">
        ((( 진동 )))
      </p>
      <strong>{call.who}</strong>
      <p>전화가 왔습니다.</p>
      <div className="nh-call__do">
        <button type="button" data-call="answer" onClick={() => scene()?.callAnswer?.()}>
          받기
        </button>
        <button type="button" data-call="later" onClick={() => scene()?.callLater?.(false)}>
          잠시 후 다시 전화하기
        </button>
        <button type="button" data-call="decline" onClick={() => scene()?.callLater?.(true)}>
          오늘은 받지 않기
        </button>
      </div>
    </div>
  )
}

// before sleeping: one short, plain line; nothing about what was not done
export function SleepPanel({ engine }) {
  const scene = engine.scenes.current
  return (
    <div className="nh-sleep" role="dialog" aria-label="잠들기">
      <p>잠들면 오늘 하루가 마무리됩니다.</p>
      <MenuList
        label="잠들기"
        items={[
          { text: '이제 잠든다', onClick: () => scene?.sleep?.() },
          { text: '조금 더 있다가 잔다', onClick: () => scene?.sleepCancel?.() },
        ]}
      />
    </div>
  )
}

// the day put in order: some of today's moments, in the order they happened (any of them)
export function DayTrace({ engine }) {
  const list = useMemo(() => moments(engine.story), [engine])
  // shown in a fixed shuffled order (the same every time), so the order is the player's own
  const shown = useMemo(() => [...list].sort((a, b) => hash(a.id) - hash(b.id)), [list])
  const { min, max } = pickRange(list)
  const [picked, setPicked] = useState([])
  const [say, setSay] = useState(null)
  const solved = engine.story.puzzles.solved('puzzle_day_reflection_2026')
  const box = useRef(null)
  const toggle = (id) => {
    setSay(null)
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : p.length >= max ? p : [...p, id]))
    engine.audio.play('tap')
  }
  const tie = () => {
    const r = engine.scenes.current?.dayTrace?.(picked)
    if (!r) return
    setSay(r)
    if (r.ok) setPicked([])
    engine.setUI({})
  }
  return (
    <div className="nh-book nh-book--paper nh-trace" role="dialog" aria-label="하루의 흔적" ref={box} onKeyDown={(e) => moveFocus(e, box.current, true)}>
      <header>
        <h2>하루의 흔적</h2>
        <button type="button" className="nh-x" onClick={() => engine.pop()}>
          닫기
        </button>
      </header>
      <p className="nh-trace__how">
        오늘 있었던 일 중 {min === max ? `${min}가지` : `${min}~${max}가지`}를 골라, 아침부터 차례로 이어 본다.
      </p>
      <ul className="nh-trace__cards">
        {shown.map((m) => {
          const at = picked.indexOf(m.id)
          return (
            <li key={m.id}>
              <button type="button" data-moment={m.id} aria-pressed={at >= 0} onClick={() => toggle(m.id)}>
                {at >= 0 && <b className="nh-trace__no">{at + 1}</b>}
                {m.image && artUrl(m.image) && <img src={artUrl(m.image)} alt="" />}
                <span>{m.title}</span>
              </button>
            </li>
          )
        })}
      </ul>
      <div className="nh-trace__bar">
        <button type="button" data-do="trace" disabled={picked.length < min} onClick={tie}>
          차례로 떠올려 보기
        </button>
        <button type="button" data-do="trace-clear" disabled={!picked.length} onClick={() => setPicked([])}>
          다시 고르기
        </button>
      </div>
      {(say || solved) && (
        <p className={`nh-trace__say ${say?.ok || (!say && solved) ? 'is-ok' : ''}`} aria-live="polite">
          {say ? say.text : '오늘 하루를 차례로 떠올려 보았다. 다른 순간들로 다시 이어 봐도 된다.'}
        </p>
      )}
    </div>
  )
}

const hash = (s) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 9973, 7)

// the page written tonight in the sketchbook (only what was really seen and met)
export function SketchPage({ engine }) {
  const page = engine.save.progress.objects.sketchbook?.page
  if (!page) return null
  return (
    <div className="nh-book nh-book--paper nh-sketch" role="dialog" aria-label="스케치북">
      <header>
        <h2>12월 18일</h2>
        <button type="button" className="nh-x" onClick={() => engine.pop()}>
          닫기
        </button>
      </header>
      <figure>
        {artUrl(page.image) && <img src={artUrl(page.image)} alt="" />}
        <figcaption>
          <strong>{page.title}</strong>
          {page.kind === 'people' && <span>{page.people.join(', ')}.</span>}
          {page.kind === 'nothing' && <span>오늘은 특별한 일이 없었다.</span>}
        </figcaption>
      </figure>
    </div>
  )
}

// a photo, big (the notebook's, the phone's): tap or Esc to close
export function Lightbox({ src, alt, onClose }) {
  const ref = useRef(null)
  useEffect(() => ref.current?.focus({ preventScroll: true }), [])
  return (
    <button type="button" className="nh-lightbox" ref={ref} onClick={onClose} onKeyDown={(e) => e.key === 'Escape' && (e.stopPropagation(), onClose())} aria-label="사진 닫기" data-lightbox="open">
      <img src={src} alt={alt} />
      <small>눌러서 닫기</small>
    </button>
  )
}

// the day's record (from the chapter's screen): what was had, by part of the day; the photos
export function DayRecord({ engine }) {
  const story = engine.story
  const parts = memoriesByPart(story)
  const pictures = engine.photos?.pictures() || {}
  const photos = (engine.photos?.list || []).filter((r) => pictures[r.id])
  const page = engine.save.progress.objects.sketchbook?.page
  const [big, setBig] = useState(null)
  const box = useRef(null)
  return (
    <div className="nh-book nh-book--paper nh-record" role="dialog" aria-label="오늘의 기록" ref={box} onKeyDown={(e) => moveFocus(e, box.current, true)}>
      <header>
        <h2>오늘의 기록</h2>
        <button type="button" className="nh-x" onClick={() => engine.pop()}>
          닫기
        </button>
      </header>
      <div className="nh-book__page">
        <p className="nh-record__date">2026년 12월 18일</p>
        {parts.map((p) => (
          <section key={p.id} data-part={p.id}>
            <h3>{p.title}</h3>
            <ul>
              {p.entries.map((m) => (
                <li key={m.id} data-entry={m.id}>
                  {m.title}
                </li>
              ))}
            </ul>
          </section>
        ))}
        {page && (
          <section data-part="sketch">
            <h3>스케치북</h3>
            <p>{page.title}</p>
          </section>
        )}
        {photos.length > 0 && (
          <section data-part="photos">
            <h3>사진</h3>
            <ul className="nh-record__photos">
              {photos.map((r) => (
                <li key={r.id}>
                  <button type="button" onClick={() => setBig(r.id)} data-photo-open={r.id}>
                    <img src={pictures[r.id]} alt="그날 찍은 사진" />
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
      {big && <Lightbox src={pictures[big]} alt="그날 찍은 사진" onClose={() => setBig(null)} />}
    </div>
  )
}

// the chapter's end, as words over the picture (scenes/BedroomScene.js: ENDING_AT)
export function EndingText({ step }) {
  return (
    <div className={`nh-end nh-end--${step}`} data-ending={step} aria-live="polite">
      {(step === 'date' || step === 'line') && <p className="nh-end__date">2026. 12. 18.</p>}
      {step === 'line' && <p className="nh-end__line">오늘도 별다를 것 없는 하루였다.</p>}
      {step === 'end' && (
        <div className="nh-end__title">
          <h2>NOTHING HAPPENED</h2>
          <p>CHAPTER 01 — END</p>
        </div>
      )}
      {step === 'next' && (
        <div className="nh-end__next">
          <p>NEXT CHAPTER</p>
          <h2>2029</h2>
          <p className="nh-end__name">당신을 위한 기술</p>
          <p>CHAPTER 02</p>
          <p className="nh-end__soon">COMING SOON</p>
        </div>
      )}
    </div>
  )
}

// CHAPTER 01, done (mode 'chapter'): no score, no count, no grade
export function ChapterComplete({ engine, onExit }) {
  const scene = engine.scenes.current
  return (
    <div className="nh-chapter" role="dialog" aria-label="CHAPTER 01 완료">
      <p className="nh-chapter__no">CHAPTER 01</p>
      <h2>별다를 것 없는 하루</h2>
      <p className="nh-chapter__year">2026</p>
      <p className="nh-chapter__done">완료</p>
      <MenuList
        label="CHAPTER 01"
        items={[
          { text: '오늘의 기록 보기', onClick: () => engine.push({ type: 'day-record' }) },
          { text: '엔딩 다시 보기', onClick: () => scene?.act?.('replay-ending') },
          { text: '2029 · 준비 중', onClick: () => {}, disabled: true },
          { text: '타이틀로 돌아가기', onClick: () => engine.toTitle() },
          { text: '홈페이지로 돌아가기', onClick: onExit },
        ]}
      />
    </div>
  )
}

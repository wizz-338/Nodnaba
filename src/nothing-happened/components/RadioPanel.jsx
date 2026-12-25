import { useEffect, useRef } from 'react'
import { artUrl } from '../assets/index.js'
import { RADIO, mhz } from '../systems/RadioSystem.js'
import { moveFocus } from './MenuList.jsx'

const MODES = [
  ['front', '앞면 조작'],
  ['bay', '건전지 칸'],
  ['antenna', '안테나'],
]
const SIDE = { L: '왼쪽', R: '오른쪽' }

// The shop's radio up close, its controls as buttons (systems/RadioSystem.js).
// Everything the sound tells is also written: a muted player can tune it.
// Keys: ← → 0.1 MHz, Shift + ← → 1 MHz, ↑ ↓ volume, P power.
export default function RadioPanel({ engine, panel }) {
  const box = useRef(null)
  const { radio } = engine.story
  const s = radio.s
  const r = radio.reception
  const act = (a, arg) => () => engine.radioDo(a, arg)
  const mode = panel.mode || 'front'

  useEffect(() => box.current?.focus({ preventScroll: true }), [mode])
  useEffect(() => {
    const key = (e) => {
      // the dial itself moves with its own arrow keys (its onChange); not twice
      if (engine.ui.menu || engine.top?.type !== 'radio' || e.ctrlKey || e.metaKey || e.altKey || e.target?.dataset?.dial !== undefined) return
      const k = e.code
      if (mode === 'front' && (k === 'ArrowLeft' || k === 'ArrowRight')) {
        e.preventDefault()
        engine.radioDo('tune', (k === 'ArrowLeft' ? -1 : 1) * (e.shiftKey ? 10 : 1))
      } else if (mode === 'front' && (k === 'ArrowUp' || k === 'ArrowDown')) {
        e.preventDefault()
        engine.radioDo('volume', k === 'ArrowUp' ? 1 : -1)
      } else if (k === 'KeyP' && !e.repeat) engine.radioDo('power')
    }
    addEventListener('keydown', key)
    return () => removeEventListener('keydown', key)
  }, [engine, mode])

  const clarityWord = !s.power || !radio.works ? '꺼져 있음' : r.near === 0 ? '잡음뿐' : r.clarity > 0.85 ? '선명하다' : r.clarity > 0.5 ? '조금 들린다' : '희미하다'
  const station = r.station && r.near >= 0.99 ? RADIO.stations[r.station] : null
  const hiss = !s.power || !radio.works ? 0 : Math.max(0.05, 1 - r.clarity)

  return (
    <div className="nh-radio" role="dialog" aria-label="오래된 라디오" ref={box} tabIndex={-1} data-radio={mode} data-power={s.power ? 'on' : 'off'} data-playing={radio.playing ? 'yes' : 'no'} onKeyDown={(e) => mode !== 'front' && moveFocus(e, box.current, true)}>
      <header>
        <h2>오래된 라디오</h2>
        <button type="button" className="nh-x" onClick={() => engine.pop()}>
          <kbd>Esc</kbd> 닫기
        </button>
      </header>
      <nav className="nh-radio__modes" aria-label="보는 곳">
        {MODES.map(([m, label]) => (
          <button key={m} type="button" className="nh-btn" aria-pressed={mode === m} data-mode={m} onClick={() => engine.openRadio(m)}>
            {label}
          </button>
        ))}
      </nav>

      {mode === 'front' && (
        <div className="nh-radio__body">
          <div className="nh-radio__pic">
            <img src={artUrl(radio.playing ? 'inspect/radio-front-on' : 'inspect/radio-front')} alt="" draggable="false" />
            <p className="nh-radio__display" aria-hidden="true">{s.power && radio.works ? `${mhz(s.freq)}` : ''}</p>
            <span className="nh-radio__static" style={{ opacity: hiss * 0.55 }} aria-hidden="true" />
          </div>
          <div className="nh-radio__controls">
            <button type="button" className="nh-btn nh-btn--main" aria-pressed={s.power} data-do="power" onClick={act('power')}>
              <kbd>P</kbd> 전원 {s.power ? '끄기' : '켜기'}
            </button>
            <p className="nh-radio__freq" aria-live="polite" data-freq={s.freq}>
              <b>{mhz(s.freq)}</b> MHz
              <small>{station || (s.power && radio.works ? (r.near > 0 ? '무언가 들린다' : '방송 없음') : '—')}</small>
            </p>
            <div className="nh-radio__tune">
              <button type="button" className="nh-btn" data-tune="-10" onClick={act('tune', -10)} aria-label="주파수 1.0 내리기">«</button>
              <button type="button" className="nh-btn" data-tune="-1" onClick={act('tune', -1)} aria-label="주파수 0.1 내리기">‹</button>
              <input
                type="range"
                min={RADIO.min}
                max={RADIO.max}
                step={1}
                value={s.freq}
                aria-label="주파수 다이얼"
                aria-valuetext={`${mhz(s.freq)} MHz`}
                data-dial
                onChange={(e) => engine.radioDo('setFreq', Number(e.target.value))}
              />
              <button type="button" className="nh-btn" data-tune="1" onClick={act('tune', 1)} aria-label="주파수 0.1 올리기">›</button>
              <button type="button" className="nh-btn" data-tune="10" onClick={act('tune', 10)} aria-label="주파수 1.0 올리기">»</button>
            </div>
            <p className="nh-radio__meter" data-bars={r.bars}>
              <span>수신</span>
              <span className="nh-radio__bars" aria-hidden="true">
                {[0, 1, 2, 3].map((i) => <i key={i} className={i < r.bars ? 'is-on' : ''} />)}
              </span>
              <span data-clarity>{clarityWord}</span>
            </p>
            <div className="nh-radio__vol">
              <span>볼륨 {s.volume}</span>
              <button type="button" className="nh-btn" data-volume="-1" onClick={act('volume', -1)} aria-label="볼륨 줄이기">−</button>
              <button type="button" className="nh-btn" data-volume="1" onClick={act('volume', 1)} aria-label="볼륨 키우기">+</button>
            </div>
          </div>
        </div>
      )}

      {mode === 'bay' && (
        <div className="nh-radio__body">
          <div className="nh-radio__pic nh-radio__pic--bay">
            <img src={artUrl(s.cover === 'open' ? 'inspect/radio-bay-open' : 'inspect/radio-bay-closed')} alt="" draggable="false" />
            {s.cover === 'open' && s.old === 'in' && <img className="nh-radio__old" src={artUrl('inspect/radio-old-batteries')} alt="" draggable="false" />}
            {s.cover === 'open' && s.contacts === 'dirty' && <span className="nh-radio__dust" aria-hidden="true" />}
            {s.cover === 'open' &&
              ['slot1', 'slot2'].map((slot) =>
                s[slot] ? (
                  <img key={slot} className={`nh-radio__cell nh-radio__cell--${slot}`} src={artUrl('inspect/battery')} alt="" draggable="false" style={{ transform: s[slot] === 'L' ? 'scaleX(-1)' : undefined }} />
                ) : null,
              )}
          </div>
          <div className="nh-radio__controls">
            {s.cover === 'closed' ? (
              <button type="button" className="nh-btn nh-btn--main" data-do="openCover" onClick={act('openCover')}>뚜껑 나사 풀기</button>
            ) : (
              <>
                <p className="nh-radio__state">
                  <span data-contacts={s.contacts}>접촉부: {s.contacts === 'clean' ? '깨끗함' : '먼지가 끼어 있음'}</span>
                  <span>표시: 위 칸 + 는 오른쪽, 아래 칸 + 는 왼쪽</span>
                </p>
                {s.old === 'in' && (
                  <button type="button" className="nh-btn" data-do="removeOld" onClick={act('removeOld')}>다 쓴 건전지 꺼내기</button>
                )}
                {s.old === 'out' && s.contacts === 'dirty' && (
                  <button type="button" className="nh-btn" data-do="clean" onClick={act('clean')}>접촉부 닦기</button>
                )}
                {['slot1', 'slot2'].map((slot, i) => (
                  <div key={slot} className="nh-radio__slot" data-slot={slot} data-dir={s[slot] || ''}>
                    <span>{i ? '아래 칸' : '위 칸'}: {s[slot] ? `+ 가 ${SIDE[s[slot]]}` : '비어 있음'}</span>
                    {!s[slot] ? (
                      <button type="button" className="nh-btn" data-do="insert" onClick={act('insert', slot)}>건전지 넣기</button>
                    ) : (
                      <>
                        <button type="button" className="nh-btn" data-do="flip" onClick={act('flip', slot)}>방향 돌리기</button>
                        <button type="button" className="nh-btn" data-do="take" onClick={act('take', slot)}>빼기</button>
                      </>
                    )}
                  </div>
                ))}
                <button type="button" className="nh-btn nh-btn--main" data-do="closeCover" onClick={act('closeCover')}>뚜껑 닫기</button>
              </>
            )}
          </div>
        </div>
      )}

      {mode === 'antenna' && (
        <div className="nh-radio__body">
          <div className="nh-radio__pic">
            <img src={artUrl('inspect/radio-top')} alt="" draggable="false" />
            {s.antenna === 'up' && (
              <img className="nh-radio__aerial" src={artUrl('inspect/radio-antenna-up')} alt="" draggable="false" style={{ transform: `rotate(${s.angle * 9}deg) scaleY(${0.55 + s.length * 0.15})` }} />
            )}
          </div>
          <div className="nh-radio__controls">
            <button type="button" className="nh-btn nh-btn--main" aria-pressed={s.antenna === 'up'} data-do="antenna" onClick={act('antenna', 'toggle')}>
              안테나 {s.antenna === 'up' ? '접기' : '펴기'}
            </button>
            <div className="nh-radio__vol">
              <span>길이 {s.antenna === 'up' ? `${s.length}/3` : '접힘'}</span>
              <button type="button" className="nh-btn" data-aerial="shorter" disabled={s.antenna !== 'up'} onClick={act('antenna', 'shorter')} aria-label="안테나 줄이기">−</button>
              <button type="button" className="nh-btn" data-aerial="longer" disabled={s.antenna !== 'up'} onClick={act('antenna', 'longer')} aria-label="안테나 늘리기">+</button>
            </div>
            <div className="nh-radio__vol">
              <span>방향 {s.angle === 0 ? '똑바로' : s.angle < 0 ? '왼쪽으로' : '오른쪽으로'}</span>
              <button type="button" className="nh-btn" data-aerial="left" disabled={s.antenna !== 'up'} onClick={act('antenna', 'left')} aria-label="안테나 왼쪽으로">◀</button>
              <button type="button" className="nh-btn" data-aerial="right" disabled={s.antenna !== 'up'} onClick={act('antenna', 'right')} aria-label="안테나 오른쪽으로">▶</button>
            </div>
            <p className="nh-radio__meter" data-bars={r.bars}>
              <span>수신</span>
              <span className="nh-radio__bars" aria-hidden="true">
                {[0, 1, 2, 3].map((i) => <i key={i} className={i < r.bars ? 'is-on' : ''} />)}
              </span>
              <span data-clarity>{clarityWord}</span>
            </p>
          </div>
        </div>
      )}

      <p className="nh-radio__say" aria-live="polite">
        {panel.say?.length ? panel.say.join(' ') : mode === 'front' ? '← → 주파수, ↑ ↓ 볼륨, P 전원' : mode === 'bay' ? '뒤쪽 건전지 칸. 버튼으로 하나씩 해 보자.' : '안테나를 펴면 더 잘 잡힐 것 같다.'}
      </p>
    </div>
  )
}

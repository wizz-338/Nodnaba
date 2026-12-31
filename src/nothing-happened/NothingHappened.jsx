import { useCallback, useEffect, useRef, useState } from 'react'
import { AUDIO_URLS, artUrl } from './assets/index.js'
import Album from './components/Album.jsx'
import { Notes, Tools } from './components/Hud.jsx'
import DialogueBox from './components/DialogueBox.jsx'
import EndingPanel from './components/EndingPanel.jsx'
import HintPanel from './components/HintPanel.jsx'
import InspectionView from './components/InspectionView.jsx'
import Inventory from './components/Inventory.jsx'
import LockPanel from './components/LockPanel.jsx'
import MainMenu from './components/MainMenu.jsx'
import MemoryNotebook from './components/MemoryNotebook.jsx'
import { CallCard, ChapterComplete, DayRecord, DayTrace, EndingText, Passage, SketchPage, SleepPanel } from './components/Night.jsx'
import Notice from './components/Notice.jsx'
import PhotoComparePanel from './components/PhotoComparePanel.jsx'
import PauseMenu from './components/PauseMenu.jsx'
import RadioPanel from './components/RadioPanel.jsx'
import Smartphone from './components/Smartphone.jsx'
import TouchControls, { TurnNotice, useTouch } from './components/TouchControls.jsx'
import { TITLE_KO } from './data/gameConfig.js'
import ArtStore from './game/ArtStore.js'
import GameEngine from './game/GameEngine.js'
import { browserStorage } from './game/SaveManager.js'
import './styles/tokens.css'
import './styles/game.css'
import './styles/panels.css'
import './styles/night.css'

// the panel on top of the engine's stack; the ones under it wait, unseen
const PANELS = { inventory: Inventory, notebook: MemoryNotebook, hint: HintPanel, inspect: InspectionView, lock: LockPanel, ending: EndingPanel, album: Album, notice: Notice, radio: RadioPanel, 'photo-compare': PhotoComparePanel, sleep: SleepPanel, 'day-trace': DayTrace, 'sketch-page': SketchPage, 'day-record': DayRecord }
const STORY_MODES = ['play', 'dialogue', 'gaze', 'cut']

export default function NothingHappened({ exitHref = '#/' }) {
  const stage = useRef(null)
  const canvas = useRef(null)
  const cover = useRef(null)
  const prompt = useRef(null)
  const bark = useRef(null)
  const [engine, setEngine] = useState(null)
  const [ui, setUI] = useState({ mode: 'loading' })
  const touch = useTouch()

  useEffect(() => {
    const game = new GameEngine({
      canvas: canvas.current,
      art: new ArtStore(artUrl),
      storage: browserStorage(),
      audioUrls: AUDIO_URLS,
      onUI: setUI,
      // every frame, so written straight to the page, not through React
      onFade: (a) => cover.current && (cover.current.style.opacity = a),
      onPrompt: (x, y) => {
        if (!prompt.current) return
        prompt.current.style.left = `${x * 100}%`
        prompt.current.style.top = `${y * 100}%`
      },
      onBark: (x, y) => {
        if (!bark.current) return
        bark.current.style.left = `${x * 100}%`
        bark.current.style.top = `${y * 100}%`
      },
      reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches,
    })
    const fit = () => canvas.current && game.resize(canvas.current.clientWidth, devicePixelRatio)
    const ro = new ResizeObserver(fit)
    ro.observe(canvas.current)
    fit()
    game.start()
    setEngine(game)

    // the page itself must not scroll behind the game
    const root = document.documentElement
    const was = [root.style.overflow, document.body.style.overflow]
    root.style.overflow = document.body.style.overflow = 'hidden'
    return () => {
      ro.disconnect()
      game.destroy()
      ;[root.style.overflow, document.body.style.overflow] = was
    }
  }, [])

  const exit = useCallback(() => {
    engine?.commit()
    location.hash = exitHref
  }, [engine, exitHref])

  const { mode, menu, phone, dialogue, intro, hint, light } = ui
  const top = ui.stack?.[ui.stack.length - 1]
  const Panel = top && PANELS[top.type]
  const story = engine?.story
  return (
    <div className={`nh nh--text-${engine?.save?.textSize || 'normal'}`} aria-label={TITLE_KO}>
      <div className="nh-stage" ref={stage} data-mode={mode} data-menu={menu || ''} data-phone={phone ? 'open' : ''} data-panel={top?.type || ''} data-touch={touch ? 'on' : ''}>
        <canvas className="nh-canvas" ref={canvas} aria-hidden="true" />

        {ui.prompt && !menu && !top && (
          <button type="button" className={`nh-prompt nh-prompt--${ui.prompt.kind || 'thing'}`} ref={prompt} tabIndex={-1} onClick={() => engine.press('interact')} data-target={ui.prompt.id}>
            {ui.prompt.name && <small>{ui.prompt.name}</small>}
            <kbd>E</kbd> {ui.prompt.label}
            {ui.prompt.more && <em className="nh-prompt__more"><kbd>Q</kbd> 다른 대상</em>}
          </button>
        )}
        {hint && !top && !dialogue && (
          <p className="nh-hint">
            <span><kbd>A</kbd> <kbd>D</kbd> 이동</span>
            <button type="button" tabIndex={-1} onClick={() => engine.press('phone')}>
              <kbd>Tab</kbd> 스마트폰{hint.unread > 0 && <b> 새 메시지 {hint.unread}</b>}
            </button>
          </p>
        )}
        {dialogue && <DialogueBox view={dialogue} onAdvance={() => engine.press('advance')} onChoose={(id) => engine.scenes.current.choose(id)} />}
        {phone && <Smartphone engine={engine} progress={engine.save.progress} volumes={engine.save.audio} />}

        {story && mode === 'play' && !top && !menu && <Tools engine={engine} />}
        {Panel && story && (
          <div className="nh-panel">
            <Panel key={top.id || top.type} engine={engine} panel={top} />
          </div>
        )}
        {ui.toasts && <Notes ui={ui} />}
        {mode === 'gaze' && (
          <>
            {ui.gazeLine && (
              <p className="nh-gaze-line" aria-live="polite">
                {ui.gazeLine}
              </p>
            )}
            <p className="nh-quiet" aria-live="polite">
              <kbd>E</kbd> 돌아가기
            </p>
          </>
        )}
        {ui.bark && mode === 'play' && !top && !menu && (
          <p className="nh-bark" ref={bark} key={ui.bark.id} aria-live="polite" data-bark="friend_minseok">
            {ui.bark.text}
          </p>
        )}
        {mode === 'scenic' && (
          <div className="nh-scenic" data-phase={ui.scenic?.phase || ''} data-ready={ui.scenic?.ready ? 'yes' : 'no'}>
            {ui.gazeLine && (
              <p className="nh-gaze-line" aria-live="polite">
                {ui.gazeLine}
              </p>
            )}
            {!menu && (
              <div className="nh-scenic__bar">
                {ui.scenic?.photo !== false && (
                  <button type="button" className="nh-scenic__btn" tabIndex={-1} data-scenic="photo" aria-label="사진 찍기" disabled={!ui.scenic?.ready} onClick={() => engine.takePhoto()}>
                    사진
                  </button>
                )}
                <button type="button" className="nh-scenic__btn" tabIndex={-1} data-scenic="exit" aria-label="돌아가기" disabled={!ui.scenic?.ready} onClick={() => engine.endScenic()}>
                  <kbd>E</kbd> 돌아가기
                </button>
              </div>
            )}
          </div>
        )}
        {ui.call && story && !menu && <CallCard engine={engine} call={ui.call} />}
        {mode === 'ending' && ui.ending && <EndingText step={ui.ending.step} />}
        {mode === 'chapter' && story && !top && !menu && <ChapterComplete engine={engine} onExit={exit} />}
        {ui.skip && mode !== 'dialogue' && (
          <button type="button" className="nh-skip" tabIndex={-1} onClick={() => engine.press('interact')}>
            <kbd>E</kbd> 건너뛰기
          </button>
        )}
        {touch && engine && story && STORY_MODES.includes(mode) && !menu && !phone && !top && <TouchControls engine={engine} ui={ui} />}
        {touch && <TurnNotice />}

        <div className={`nh-cover ${light ? 'nh-cover--light' : ''}`} ref={cover} aria-hidden="true" />
        {ui.passage && <Passage engine={engine} passage={ui.passage} />}
        {intro && (
          <div className="nh-intro" aria-live="polite" onPointerDown={() => engine.press('advance')}>
            {intro.lines.map((line, i) => (
              <p key={line} className={i < intro.count ? 'is-on' : ''} aria-hidden={i >= intro.count}>
                {line}
              </p>
            ))}
          </div>
        )}

        {mode === 'title' && <MainMenu engine={engine} menu={menu} canContinue={engine.save.hasProgress} volumes={engine.save.audio} onExit={exit} />}
        {(menu === 'pause' || menu === 'pause-settings') && <PauseMenu engine={engine} menu={menu} volumes={engine.save.audio} onExit={exit} />}
        {mode === 'loading' && <p className="nh-loading">…</p>}
      </div>
    </div>
  )
}

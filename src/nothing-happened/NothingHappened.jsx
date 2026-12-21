import { useCallback, useEffect, useRef, useState } from 'react'
import { AUDIO_URLS, artUrl } from './assets/index.js'
import DialogueBox from './components/DialogueBox.jsx'
import MainMenu from './components/MainMenu.jsx'
import PauseMenu from './components/PauseMenu.jsx'
import Smartphone from './components/Smartphone.jsx'
import { TITLE_KO } from './data/gameConfig.js'
import ArtStore from './game/ArtStore.js'
import GameEngine from './game/GameEngine.js'
import { browserStorage } from './game/SaveManager.js'
import './styles/game.css'

export default function NothingHappened({ exitHref = '#/' }) {
  const stage = useRef(null)
  const canvas = useRef(null)
  const cover = useRef(null)
  const prompt = useRef(null)
  const [engine, setEngine] = useState(null)
  const [ui, setUI] = useState({ mode: 'loading' })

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

  const { mode, menu, phone, dialogue, intro, hint } = ui
  return (
    <div className="nh" aria-label={TITLE_KO}>
      <div className="nh-stage" ref={stage} data-mode={mode} data-menu={menu || ''} data-phone={phone ? 'open' : ''}>
        <canvas className="nh-canvas" ref={canvas} aria-hidden="true" />

        {ui.prompt && !menu && !phone && (
          <button type="button" className="nh-prompt" ref={prompt} tabIndex={-1} onClick={() => engine.press('interact')} data-target={ui.prompt.id}>
            <kbd>E</kbd> {ui.prompt.label}
          </button>
        )}
        {hint && !phone && !dialogue && (
          <p className="nh-hint">
            <span><kbd>A</kbd> <kbd>D</kbd> 이동</span>
            <button type="button" tabIndex={-1} onClick={() => engine.press('phone')}>
              <kbd>Tab</kbd> 스마트폰{hint.unread > 0 && <b> 새 메시지 {hint.unread}</b>}
            </button>
          </p>
        )}
        {dialogue && <DialogueBox view={dialogue} onAdvance={() => engine.press('advance')} onChoose={(id) => engine.scenes.current.choose(id)} />}
        {phone && <Smartphone engine={engine} progress={engine.save.progress} volumes={engine.save.audio} />}

        <div className="nh-cover" ref={cover} aria-hidden="true" />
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

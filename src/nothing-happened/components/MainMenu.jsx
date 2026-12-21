import { TITLE_EN, TITLE_KO, VERSION } from '../data/gameConfig.js'
import MenuList from './MenuList.jsx'
import VolumeSettings from './VolumeSettings.jsx'

export default function MainMenu({ engine, menu, canContinue, volumes, onExit }) {
  const start = () => (canContinue ? engine.openMenu('confirm-new') : engine.newGame())
  return (
    <div className="nh-title">
      <header>
        <h1>{TITLE_KO}</h1>
        <p>{TITLE_EN}.</p>
      </header>
      {menu === 'settings' ? (
        <section className="nh-pane" key="settings" aria-label="설정">
          <VolumeSettings volumes={volumes} onChange={(k, v) => engine.setVolume(k, v)} />
          <MenuList label="설정" items={[{ text: '돌아가기', onClick: () => engine.back() }]} />
        </section>
      ) : menu === 'confirm-new' ? (
        <section className="nh-pane" key="confirm" aria-label="새로운 이야기">
          <p className="nh-ask">지금까지의 이야기가 지워집니다. 처음부터 다시 시작할까요?</p>
          <MenuList
            label="확인"
            items={[
              { text: '돌아가기', onClick: () => engine.back() },
              { text: '새로 시작하기', onClick: () => engine.newGame() },
            ]}
          />
        </section>
      ) : (
        <section className="nh-pane" key="main">
          <MenuList
            label="메뉴"
            items={[
              { text: '새로운 이야기', onClick: start },
              { text: '이어하기', onClick: () => engine.continueGame(), disabled: !canContinue },
              { text: '설정', onClick: () => engine.openMenu('settings') },
              { text: '홈페이지로 돌아가기', onClick: onExit },
            ]}
          />
        </section>
      )}
      <footer>{VERSION}</footer>
    </div>
  )
}

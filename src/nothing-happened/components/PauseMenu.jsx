import MenuList from './MenuList.jsx'
import VolumeSettings from './VolumeSettings.jsx'

export default function PauseMenu({ engine, menu, volumes, onExit }) {
  return (
    <div className="nh-pause" role="dialog" aria-modal="true" aria-label="일시정지">
      {menu === 'pause' ? (
        <section className="nh-pane" key="pause">
          <h2>일시정지</h2>
          <MenuList
            label="일시정지"
            items={[
              { text: '계속하기', onClick: () => engine.resume() },
              { text: '설정', onClick: () => engine.openMenu('pause-settings') },
              { text: '타이틀로 돌아가기', onClick: () => engine.toTitle() },
              { text: '홈페이지로 돌아가기', onClick: onExit },
            ]}
          />
          <p className="nh-keys">
            <kbd>E</kbd> 살펴보기 <kbd>Q</kbd> 다른 대상 <kbd>Tab</kbd> 스마트폰 <kbd>I</kbd> 소지품 <kbd>N</kbd> 수첩 <kbd>H</kbd> 힌트
          </p>
        </section>
      ) : (
        <section className="nh-pane" key="settings">
          <h2>설정</h2>
          <VolumeSettings volumes={volumes} onChange={(k, v) => engine.setVolume(k, v)} />
          <MenuList
            label="설정"
            items={[
              // DEV 0.0.5: for anyone the bus's sway bothers
              { text: `버스 흔들림: ${engine.save.motion === 'calm' ? '끔' : '켬'}`, onClick: () => engine.setMotion(engine.save.motion === 'calm' ? 'normal' : 'calm'), data: 'motion' },
              { text: '돌아가기', onClick: () => engine.back() },
            ]}
          />
        </section>
      )}
    </div>
  )
}

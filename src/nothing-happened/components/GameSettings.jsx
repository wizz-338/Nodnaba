import { TEXT_SIZE_LABELS, TEXT_SPEED_LABELS } from '../data/gameConfig.js'
import MenuList from './MenuList.jsx'
import VolumeSettings from './VolumeSettings.jsx'

// DEV 0.0.9: the same settings on the title and in the pause menu: the four volumes, then the
// words' pace and size and the bus's sway (each a button that steps to the next choice)
const next = (labels, v) => {
  const keys = Object.keys(labels)
  return keys[(keys.indexOf(v) + 1) % keys.length]
}

export default function GameSettings({ engine, volumes }) {
  const { textSpeed = 'normal', textSize = 'normal', motion = 'normal' } = engine.save
  return (
    <>
      <VolumeSettings volumes={volumes} onChange={(k, v) => engine.setVolume(k, v)} />
      <MenuList
        label="설정"
        items={[
          { text: `대사 속도: ${TEXT_SPEED_LABELS[textSpeed]}`, onClick: () => engine.setTextSpeed(next(TEXT_SPEED_LABELS, textSpeed)), data: 'text-speed' },
          { text: `글자 크기: ${TEXT_SIZE_LABELS[textSize]}`, onClick: () => engine.setTextSize(next(TEXT_SIZE_LABELS, textSize)), data: 'text-size' },
          // DEV 0.0.5: for anyone the bus's sway bothers
          { text: `버스 흔들림: ${motion === 'calm' ? '끔' : '켬'}`, onClick: () => engine.setMotion(motion === 'calm' ? 'normal' : 'calm'), data: 'motion' },
          { text: '돌아가기', onClick: () => engine.back() },
        ]}
      />
    </>
  )
}

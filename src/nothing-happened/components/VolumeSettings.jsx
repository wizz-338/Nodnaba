import { AUDIO_LABELS } from '../data/gameConfig.js'

// the four volumes: in the title's and the pause menu's settings, and on the phone
export default function VolumeSettings({ volumes, onChange }) {
  return (
    <div className="nh-volumes">
      {AUDIO_LABELS.map(([id, label]) => {
        const v = Math.round(volumes[id] * 100)
        return (
          <label key={id}>
            <span>{label}</span>
            <input type="range" min="0" max="100" step="5" value={v} style={{ '--v': `${v}%` }} data-volume={id} onChange={(e) => onChange(id, Number(e.target.value) / 100)} />
            <output>{v}</output>
          </label>
        )
      })}
    </div>
  )
}

import { EPISODE_5 } from '../data/gameConfig.js'
import RoomScene from './RoomScene.js'

// EPISODE 05 "오늘도 출근" (added after DEV 0.0.7): a day at 온결테크. What the five places
// share: the day's clock (it moves on at the meeting, at lunch, at the end of the
// afternoon, never by itself), what the story asks of a place ({ act: [what, arg] }), and
// things to say once the screen is free again. Nothing is done for the player: the day
// ends when its work is done and 팀장님 has said "수고했어".
export const AT = { arrive: 8 * 60 + 52, meeting: 11 * 60 + 40, lunch: 13 * 60, evening: 17 * 60 + 40 }

export class OfficeScene extends RoomScene {
  enter(params) {
    this.queue = []
    super.enter(params)
  }

  get f() {
    return this.progress.flags
  }

  // the day's clock, set where the day moves on (never back)
  clock(minutes) {
    if (this.progress.time.minutes < minutes) this.progress.time.minutes = this.time.minutes = minutes
  }

  act(what, arg) {
    const fn = this[`act_${what.replace(/-/g, '_')}`]
    if (fn) fn.call(this, arg)
  }

  // ---- the lift (between the lobby and the 3rd floor)
  act_lift_up() {
    const then = [{ sound: 'elevator' }, { travel: { scene: 'company_office', entry: 'lift' } }]
    if (!this.f['office:gate']) {
      this.f['office:gate'] = true
      this.say('lobby-gate', then)
    } else this.say('elevator', then.slice(1))
  }

  act_lift_down() {
    if (this.f['office:done'] && !this.f['office:going']) {
      this.f['office:going'] = true
      return this.say('office-going', [{ sound: 'elevator' }, { travel: { scene: 'company_lobby', entry: 'lift' } }])
    }
    this.engine.audio.play('elevator')
    this.engine.travel({ scene: 'company_lobby', entry: 'lift' })
  }

  // ---- out of the lobby: only at the end of the day
  act_lobby_exit() {
    const f = this.f
    if (!f['office:done']) return this.say(f['office:fixed'] ? 'lobby-work-left' : 'lobby-not-yet')
    f['office:left'] = true
    const back = this.progress.objects.officeReplay
    // the day not had, played afterwards (an old evening save): back to where it was
    if (f['office:replay'] && back) {
      delete f['office:replay']
      f['office:missed'] = false
      this.progress.time.minutes = this.time.minutes = back.minutes
      this.progress.objects.officeReplay = { ...back, done: true }
      return this.say('lobby-leave', [{ talk: 'office-replay-done' }, { travel: { scene: back.scene, entry: back.entry } }])
    }
    f['evening:start'] = true // the evening begins outside (scenes/IndustrialStopScene.js)
    this.say('lobby-leave', [{ travel: { scene: 'industrial_district_stop', entry: 'company' } }])
  }

  update(dt) {
    super.update(dt)
    if (this.free && this.queue.length) {
      const [id, then] = this.queue.shift()
      this.say(id, then)
    }
  }
}

export class LobbyScene extends OfficeScene {
  static map = 'company_lobby'

  start() {
    super.start()
    const f = this.f
    if (!f['office:in']) {
      f['office:in'] = true
      this.story.run([{ event: ['event_office_day_2026', 'arrived'] }])
      this.clock(AT.arrive)
      this.engine.setUI({ mode: 'cut', prompt: null })
      this.engine.after(0.9, () => {
        this.engine.caption(EPISODE_5)
        this.engine.setUI({ mode: 'play' })
        this.engine.after(1.4, () => this.engine.scenes.current === this && this.free && this.say('lobby-first'))
      })
    }
    this.engine.commit()
  }
}

export class WorkOfficeScene extends OfficeScene {
  static map = 'company_office'

  start() {
    super.start()
    const f = this.f
    if (!f['office:floor']) {
      f['office:floor'] = true
      this.engine.after(0.8, () => this.engine.scenes.current === this && this.free && this.say('office-first'))
    }
    this.engine.commit()
  }

  // my desk: the work PC
  act_desk() {
    if (!this.f['office:desk']) {
      this.f['office:desk'] = true
      return this.say('desk-first', [{ sound: 'pc-on' }, { inspect: 'work-pc' }])
    }
    this.story.run([{ inspect: 'work-pc' }])
  }

  act_printer() {
    const S = this.story
    if (this.f['office:printed']) return this.say('printer-idle')
    if (S.events.is('event_office_printer_2026', 'jammed')) return S.run([{ inspect: 'printer' }])
    this.say('printer-nothing')
  }

  // the cover shut again: if the paper is out, it prints (and 서준 has something to say)
  act_printer_close() {
    const S = this.story
    if (!S.events.is('event_office_printer_2026', 'jammed') || !S.puzzles.is('printer', 'paper', 'out')) return
    this.engine.setStack([])
    this.say('printer-fixed', [{ talk: 'seojun-after' }])
  }

  // the stairs: the roof is open from lunchtime
  act_roof() {
    if (!this.f['office:lunch']) return this.say('roof-locked')
    this.engine.audio.play('door')
    this.engine.travel({ scene: 'company_rooftop', entry: 'door' })
  }

  // one of the afternoon's three things done; all three: the day is nearly over
  act_task() {
    const S = this.story
    if (!['minutes', 'final', 'retest'].every((k) => S.puzzles.is('office', k, 'done'))) return
    this.engine.setStack([])
    this.say('afternoon-done')
  }

  act_afternoon_done() {
    this.f['office:afternoon'] = true
    this.clock(AT.evening)
    // 팀장님, from her desk (the end of the day: then it is time to go)
    this.queue.push(['lead-bye', [{ flag: 'office:done' }]])
    this.engine.commit()
  }
}

export class MeetingScene extends OfficeScene {
  static map = 'company_meeting_room'

  start() {
    super.start()
    this.engine.commit()
  }

  act_meeting() {
    if (this.story.events.is('event_office_meeting_2026', 'done') || this.meetingOn) return
    this.meetingOn = true
    this.player.vx = 0
    this.say('meeting')
  }

  act_meeting_done() {
    this.clock(AT.meeting)
    this.queue.push(['lunch'])
    this.engine.commit()
  }

  // lunch, then back at the desks (유나 by the coffee machine)
  act_lunch(what) {
    this.f['office:lunch'] = true
    this.clock(AT.lunch)
    this.queue.push([`lunch-${what}`, [{ travel: { scene: 'company_office', entry: 'meeting' } }]])
    this.engine.commit()
  }
}

export class BreakRoomScene extends OfficeScene {
  static map = 'company_break_room'

  start() {
    super.start()
    if (!this.f['office:break']) {
      this.f['office:break'] = true
      this.engine.after(0.8, () => this.engine.scenes.current === this && this.free && this.say('break-first'))
    }
    this.engine.commit()
  }

  act_coffee() {
    this.f['office:coffee-had'] = true
    this.engine.audio.play('coffee')
  }
}

export class RooftopScene extends OfficeScene {
  static map = 'company_rooftop'

  start() {
    super.start()
    if (!this.f['office:roof']) {
      this.f['office:roof'] = true
      this.engine.after(0.9, () => this.engine.scenes.current === this && this.free && this.say('roof-first'))
    }
    this.engine.commit()
  }
}

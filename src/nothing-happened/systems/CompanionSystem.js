// DEV 0.0.7: someone walking along with the player (Minseok). Built on NpcSystem's Npc:
// the person is a puppet in it (drawn, talked to, kept out of the way like the others),
// and this decides where they go each frame. Nothing here is random per frame, and
// nothing jumps where it can be seen: a companion left far behind is put just out of
// sight behind the player and walks in.
//
// States: IDLE, FOLLOW, WALK_ALONGSIDE, WALK_AHEAD, WAIT, TALK, LOOK_AROUND, SIT,
// TRANSITION (walking in after a change of place), LEAVE (going their own way).
import { VIEW } from '../data/gameConfig.js'

export const COMPANION_STATES = ['IDLE', 'FOLLOW', 'WALK_ALONGSIDE', 'WALK_AHEAD', 'WAIT', 'TALK', 'LOOK_AROUND', 'SIT', 'TRANSITION', 'LEAVE']
const GAP = 30 // how far beside (behind) the player they keep
const NEAR = 6 // close enough to their spot to stop
const HOLD = 64 // this close, he waits rather than going round the player
const FAR = VIEW.w * 0.8 // further than this: out of sight; they catch up unseen

export default class CompanionSystem {
  // npc: the Npc (systems/NpcSystem.js) to move; state: the save's record
  // ({ with, x, scene, state, said: [], ... }); bounds: the map's { min, max }
  constructor(npc, state, { bounds, speed = 92 } = {}) {
    this.npc = npc
    this.s = state
    this.bounds = bounds
    this.speed = speed
    this.state = state.state && COMPANION_STATES.includes(state.state) ? state.state : 'IDLE'
    if (['TALK', 'TRANSITION', 'LEAVE', 'SIT'].includes(this.state)) this.state = 'IDLE'
    this.v = 0
    this.still = 0 // seconds the player has stood still
    this.walking = 0 // seconds the player has walked one way
    this.aheadLeft = 0
    this.target = null // a spot asked for (the bench...)
    npc.puppet = true
  }

  clamp(x) {
    return Math.min(this.bounds.max, Math.max(this.bounds.min, x))
  }

  // where they come in after a change of place: just out of sight on the side the player
  // came from, so they walk in (never appear in view)
  arrive(player, camX) {
    const behind = -player.facing
    const edge = behind < 0 ? camX - 30 : camX + VIEW.w + 30
    this.npc.x = this.clamp(edge)
    // the map's edge is in view (an entry at the end of a map): then right beside them
    if (Math.abs(this.npc.x - player.x) < GAP + 4 || this.npc.x === this.bounds.min || this.npc.x === this.bounds.max) this.npc.x = this.clamp(player.x + behind * GAP)
    this.npc.facing = player.facing
    this.state = 'TRANSITION'
  }

  // sit at x (a bench), or stand up again
  sit(x) {
    this.target = x
    this.state = 'FOLLOW'
    this.sitAt = x
  }

  stand() {
    this.sitAt = null
    this.target = null
    if (this.state === 'SIT') this.state = 'IDLE'
  }

  // going their own way, off to one side, until out of sight
  leave(dir) {
    this.leaving = dir
    this.state = 'LEAVE'
  }

  get gone() {
    return this.state === 'LEAVE' && this.left
  }

  // dt; player (Player); free: nothing open (menus, notebook, photo, talk): they stand still
  // camX: the camera's left edge
  update(dt, player, free, camX) {
    const n = this.npc
    n.t += dt
    if (n.talking) {
      this.state = 'TALK'
      this.v = 0
      return false
    }
    if (this.state === 'TALK') this.state = 'IDLE'
    if (this.state === 'LEAVE') return this.walk(dt, this.leaving > 0 ? this.bounds.max + 200 : this.bounds.min - 200, 1, true)
    if (!free) {
      // a menu, the notebook, a photo, someone talking: they stop where they are
      this.v = 0
      if (this.state !== 'SIT') n.state = 'IDLE'
      return false
    }
    // the player's own movement
    if (Math.abs(player.vx) > 4) {
      this.still = 0
      this.walking += dt
    } else {
      this.still += dt
      this.walking = 0
    }
    const dx = n.x - player.x
    // left far behind (another room's worth): unseen, put just behind the edge of view
    if (Math.abs(dx) > FAR) {
      const behind = dx < 0 ? -1 : 1
      const edge = behind < 0 ? camX - 30 : camX + VIEW.w + 30
      n.x = this.clamp(edge)
      if (n.x > camX - 8 && n.x < camX + VIEW.w + 8) n.x = this.clamp(player.x + behind * GAP) // the map ends in view
    }
    if (this.sitAt !== null && this.sitAt !== undefined) {
      if (this.state === 'SIT') return false
      if (Math.abs(n.x - this.sitAt) <= NEAR) {
        n.x = this.sitAt
        this.state = 'SIT'
        n.state = 'IDLE'
        this.v = 0
        return false
      }
      return this.walk(dt, this.sitAt, 1.1)
    }
    // walking on ahead now and then, on a long straight walk
    if (this.state !== 'WALK_AHEAD' && this.walking > 6 && Math.abs(player.vx) > 40) {
      this.state = 'WALK_AHEAD'
      this.aheadLeft = 5
    }
    if (this.state === 'WALK_AHEAD') {
      this.aheadLeft -= dt
      if (this.aheadLeft <= 0 || Math.abs(player.vx) < 4) this.state = 'FOLLOW'
    }
    // walking toward him, or standing near: he stays where he is (no circling round)
    const toward = Math.abs(player.vx) > 4 && Math.sign(player.vx) === Math.sign(n.x - player.x)
    const near = Math.abs(dx) <= HOLD && Math.abs(dx) >= 14
    if (this.state !== 'WALK_AHEAD' && this.state !== 'TRANSITION' && near && (toward || Math.abs(player.vx) <= 4)) {
      this.v = 0
      n.state = 'IDLE'
      if (this.state !== 'LOOK_AROUND') this.state = 'WAIT'
      if (this.still > 4) this.state = 'LOOK_AROUND'
      if (this.state === 'LOOK_AROUND') {
        n.state = 'LOOK'
        n.facing = Math.floor(this.still / 5) % 2 ? -player.facing : player.facing
      } else n.facing = player.x >= n.x ? 1 : -1
      return false
    }
    const side = this.state === 'WALK_AHEAD' ? player.facing : -player.facing
    const spot = this.clamp(player.x + side * GAP)
    const d = spot - n.x
    if (Math.abs(d) > NEAR) {
      const catchUp = Math.abs(dx) > GAP * 3 ? 1.45 : 1.05
      const moved = this.walk(dt, spot, catchUp)
      if (this.state !== 'WALK_AHEAD' && this.state !== 'TRANSITION') this.state = Math.abs(player.vx) > 4 ? 'WALK_ALONGSIDE' : 'FOLLOW'
      if (Math.abs(spot - n.x) <= NEAR && this.state === 'TRANSITION') this.state = 'IDLE'
      return moved
    }
    // standing beside the player
    this.v = 0
    n.state = 'IDLE'
    if (this.state === 'TRANSITION' || this.state === 'WALK_ALONGSIDE' || this.state === 'FOLLOW' || this.state === 'WALK_AHEAD') this.state = 'WAIT'
    if (this.still > 4 && this.state !== 'LOOK_AROUND') this.state = 'LOOK_AROUND'
    if (this.state === 'LOOK_AROUND') {
      n.state = 'LOOK'
      n.facing = Math.floor(this.still / 5) % 2 ? -player.facing : player.facing
    } else n.facing = player.x >= n.x ? 1 : -1
    return false
  }

  // a step toward x; -> whether a foot landed (for a footstep)
  walk(dt, x, k = 1, off = false) {
    const n = this.npc
    const d = x - n.x
    const want = this.speed * k
    this.v += (want - this.v) * Math.min(1, dt * 6)
    const move = Math.min(Math.abs(d), this.v * dt)
    const before = n.walkFrame
    n.facing = d >= 0 ? 1 : -1
    n.x += n.facing * move
    if (!off) n.x = this.clamp(n.x)
    n.walked += move
    n.state = move > 0.01 ? 'WALK' : 'IDLE'
    if (off && (n.x > this.bounds.max + 120 || n.x < this.bounds.min - 120)) this.left = true
    const now = n.walkFrame
    return now !== before && now % 4 === 3
  }

  // what goes into the save
  save() {
    this.s.x = Math.round(this.npc.x * 10) / 10
    this.s.state = this.state
  }
}

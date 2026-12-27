import { W, clamp, floors } from './worldLayout'
const accel = 0.7,
  speed = 1.6,
  ramp = speed / accel,
  total = -floors[4] / speed + ramp
export class Elevator {
  state:
    | 'IDLE_CLOSED'
    | 'DOORS_OPENING'
    | 'BOARDING'
    | 'DOORS_CLOSING'
    | 'SAG'
    | 'TRAVEL'
    | 'LEVELING'
    | 'ALIGHTING' = 'IDLE_CLOSED'
  t = 0
  y = 0
  door = 0
  v = 0
  from = 0
  riding = false
  down = true
  constructor(public reduced = false) {}
  get display() {
    if (this.state === 'TRAVEL')
      return this.down
        ? Math.min(4, Math.floor(this.t / 0.28))
        : Math.max(0, 4 - Math.floor(this.t / 0.28))
    return Math.round(-this.y / W.level)
  }
  get drop() {
    return this.state === 'SAG' ? this.from - this.y : 0
  }
  get shake() {
    return this.reduced ? 0 : this.drop * 0.47
  }
  change(state: Elevator['state']) {
    this.state = state
    this.t = 0
  }
  call(y: number) {
    if (![0, floors[4]].includes(y) || this.state !== 'IDLE_CLOSED')
      return false
    if (y === this.y) this.change('DOORS_OPENING')
    else this.request(y === 0 ? 'Ground' : 'B4', false)
    return true
  }
  request(dest: string, board = true) {
    if (
      !W.services.includes(dest) ||
      this.state !== (board ? 'BOARDING' : 'IDLE_CLOSED') ||
      (dest === 'Ground') === (this.y === 0)
    )
      return false
    this.down = dest === 'B4'
    this.from = this.y
    this.riding = board
    this.change('DOORS_CLOSING')
    return true
  }
  tick(dt: number, near = false) {
    this.t += dt
    const t = this.t
    switch (this.state) {
      case 'DOORS_OPENING':
        this.door = clamp(t / 1.2)
        if (t >= 1.2 - 1e-9) {
          this.door = 1
          this.change(this.riding ? 'ALIGHTING' : 'BOARDING')
        }
        break
      case 'BOARDING':
        if (!near && t > 5) {
          this.from = this.y
          this.change('DOORS_CLOSING')
          this.down = this.y !== 0
        }
        break
      case 'DOORS_CLOSING':
        this.door = clamp(this.door - dt / 1.2)
        if (t >= 1.2 - 1e-9) {
          this.door = 0
          this.change(this.down === (this.y === 0) ? 'SAG' : 'IDLE_CLOSED')
        }
        break
      case 'SAG': {
        const amp = this.reduced ? 0.03 : this.down ? 0.085 : 0.035
        const k =
          t < 0.12
            ? 0.016 * Math.sin(t * 80)
            : t < 0.34
              ? 0.5 - 0.5 * Math.cos((Math.PI * (t - 0.12)) / 0.22)
              : Math.cos((t - 0.34) * 10) *
                Math.pow(clamp((0.72 - t) / 0.38), 2)
        this.y = this.from - amp * k
        if (t >= 0.72 - 1e-9) {
          this.y = this.from
          this.change('TRAVEL')
        }
        break
      }
      case 'TRAVEL': {
        this.v =
          (this.down ? -1 : 1) *
          Math.max(0, Math.min(speed, t * accel, (total - t) * accel))
        const d =
          t < ramp
            ? 0.5 * accel * t * t
            : t < total - ramp
              ? speed * (t - ramp / 2)
              : -floors[4] - 0.5 * accel * (total - t) ** 2
        this.y = this.from + (this.down ? -d : d)
        if (t >= total) {
          this.v = 0
          this.y = this.down ? floors[4] : 0
          this.change('LEVELING')
        }
        break
      }
      case 'LEVELING':
        if (t >= 0.4 - 1e-9) this.change('DOORS_OPENING')
        break
      case 'ALIGHTING':
        if (!near) {
          this.riding = false
          this.change('BOARDING')
        }
        break
    }
  }
}

import { clamp, type Point, W } from './worldLayout'
export class Gate {
  state: 'CLOSED' | 'OPENING' | 'OPEN_HOLD' | 'CLOSING' | 'BLOCKED_HOLD' =
    'CLOSED'
  open = 0
  empty = 0
  constructor(public index: number) {}
  get foot() {
    return this.index === 2
  }
  get angle() {
    return this.open * 85
  }
  get blocked() {
    return this.foot ? this.open < 0.9 : this.angle < 70
  }
  senses(p: Point) {
    const g = W.gates[this.index],
      dz = (p.z - g.z) * g.dir
    return (
      Math.abs(p.y) < 2.4 &&
      Math.abs(p.x - g.x) < (this.foot ? 0.7 : 2) &&
      (this.foot ? Math.abs(dz) <= 1.6 : dz >= -4 && dz <= 7.2)
    )
  }
  tick(dt: number, occupied: boolean) {
    if (occupied) {
      this.empty = 0
      if (this.state === 'CLOSING') this.state = 'BLOCKED_HOLD'
      this.state = this.open < 1 ? 'OPENING' : 'OPEN_HOLD'
    }
    if (this.state === 'OPENING') {
      this.open = clamp(this.open + dt / (this.foot ? 0.45 : 1.05))
      if (this.open > 1 - 1e-9) {
        this.open = 1
        this.state = 'OPEN_HOLD'
      }
    } else if (this.state === 'OPEN_HOLD' && !occupied) {
      this.empty += dt
      if (this.empty >= 1.7 - 1e-9) this.state = 'CLOSING'
    } else if (this.state === 'CLOSING') {
      this.open = clamp(this.open - dt / (this.foot ? 0.5 : 1.15))
      if (!this.open) this.state = 'CLOSED'
    }
  }
}

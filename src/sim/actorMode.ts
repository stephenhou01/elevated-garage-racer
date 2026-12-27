import { offset, dist, spawn, type Pose } from './worldLayout'
export class Actor {
  mode: 'DRIVE' | 'EXITING' | 'WALK' | 'ENTERING' = 'DRIVE'
  p = { ...spawn }
  t = 0
  get visible() {
    return this.mode !== 'DRIVE'
  }
  seat(car: Pose) {
    return offset(car, 0.48, -0.46)
  }
  exit(car: Pose, v: number, parked: boolean, free: (p: Pose) => boolean) {
    if (this.mode !== 'DRIVE' || Math.abs(v) * 3.6 >= 1.2 || !parked)
      return '请先停稳'
    const p = offset(this.seat(car), 0, -1.1)
    if (!free(p)) return '侧面空间不足'
    this.p = p
    this.t = 0
    this.mode = 'EXITING'
    return ''
  }
  enter(car: Pose, v: number) {
    if (
      this.mode !== 'WALK' ||
      dist(this.p, this.seat(car)) > 2.2 ||
      Math.abs(v) * 3.6 >= 0.4
    )
      return '请靠近驾驶座'
    this.mode = 'ENTERING'
    this.t = 0
    return ''
  }
  tick(dt: number) {
    this.t += dt
    if (this.mode === 'EXITING' && this.t >= 0.85 - 1e-9) this.mode = 'WALK'
    if (this.mode === 'ENTERING' && this.t >= 0.8 - 1e-9) this.mode = 'DRIVE'
  }
}

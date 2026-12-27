import { offset, spawn, type Pose } from './worldLayout'
export class Actor {
  mode: 'DRIVE' | 'EXITING' | 'WALK' | 'ENTERING' = 'DRIVE'
  p = { ...spawn }
  t = 0
  get visible() {
    return this.mode !== 'DRIVE'
  }
  exit(car: Pose, v: number, free: (p: Pose) => boolean) {
    if (this.mode !== 'DRIVE') return ''
    if (Math.abs(v) > 2.5) return '请先减速再下车'
    for (const [f, s] of [
      [0.48, -1.56],
      [0.48, 1.56],
      [-2.95, 0],
      [2.95, 0],
      [-1, -1.35],
      [-1, 1.35],
      [1, -1.35],
      [1, 1.35],
    ]) {
      const p = offset(car, f, s)
      if (!free(p)) continue
      this.p = p
      this.t = 0
      this.mode = 'EXITING'
      return ''
    }
    return '侧面空间不足'
  }
  nearby(car: Pose) {
    return (
      Math.abs(this.p.y - car.y) <= 1.6 + 1e-9 &&
      Math.hypot(this.p.x - car.x, this.p.z - car.z) <= 3.8 + 1e-9
    )
  }
  enter(car: Pose, v: number) {
    if (this.mode !== 'WALK' || !this.nearby(car) || Math.abs(v) * 3.6 >= 0.4)
      return '请靠近车辆'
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

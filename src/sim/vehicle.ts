import { clamp, offset, spawn, type Pose } from './worldLayout'
export const carSize = { width: 1.85, length: 4.72, base: 2.78 }
export class Vehicle {
  p = { ...spawn }
  v = 0
  throttle = 0
  steering = 0
  pitch = 0
  brake = false
  hit = 0
  bump = 0
  step(
    dt: number,
    gas: number,
    stop: number,
    turn: number,
    hand: boolean,
    height: (p: Pose) => number,
    allowed: (p: Pose) => boolean,
    assist?: number,
    reverse = false,
  ) {
    const axle = carSize.base / 2
    const slope =
      (height(offset(this.p, axle)) - height(offset(this.p, -axle))) /
      carSize.base
    this.pitch += (Math.atan(slope) - this.pitch) * Math.min(1, dt * 9)
    this.hit = Math.max(0, this.hit - dt)
    this.bump = Math.max(0, this.bump - dt)
    this.throttle =
      hand || stop || reverse ? 0 : Math.max(gas, this.throttle - dt / 0.12)
    this.brake =
      hand ||
      stop > 0 ||
      (reverse && this.v > 0) ||
      (gas > 0 && this.v < 0 && !reverse)
    if (this.brake)
      this.v = Math.sign(this.v) * Math.max(0, Math.abs(this.v) - 9.2 * dt) || 0
    else {
      this.v +=
        dt *
        ((reverse ? -3 : this.throttle * (4.6 - 0.052 * this.v)) -
          9.81 * Math.sin(Math.atan(slope)))
      this.v =
        Math.sign(this.v) *
        Math.max(0, Math.abs(this.v) - dt * (0.27 + 0.007 * Math.abs(this.v)))
    }
    this.v = clamp(this.v, -5, 128 / 3.6)
    const speed = Math.abs(this.v) * 3.6
    const limit =
      clamp(32 - (speed - 20) / 3, 9, 36) *
      (this.p.y < 0 && speed > 28 ? 0.8 : 1)
    this.steering += (turn - this.steering) * Math.min(1, dt * 9)
    const yaw =
      ((this.v * Math.tan((this.steering * limit * Math.PI) / 180)) /
        carSize.base) *
      (hand ? 1.45 : 1)
    let a = this.p.a + yaw * dt
    if (assist !== undefined && Math.abs(turn) < 0.05 && this.v > 0.05) {
      const d = assist - a
      a +=
        Math.atan2(Math.sin(d), Math.cos(d)) *
        Math.min(0.65, dt * (6 + Math.abs(this.v)))
    }
    const next = offset({ ...this.p, a }, this.v * dt)
    next.y = height(next)
    if (allowed(next)) this.p = next
    else {
      const travel = this.v * dt
      // A bumper just catching a corner needs lateral clearance before advancing.
      for (const side of [-1, 1]) {
        const clearance = offset(this.p, travel, side * 0.32)
        clearance.y = height(clearance)
        if (!allowed(clearance)) continue
        for (const forward of [travel * 0.88, 0]) {
          const nudge = offset(
            this.p,
            forward,
            side * Math.min(0.075, Math.abs(travel)),
          )
          nudge.y = height(nudge)
          if (!allowed(nudge)) continue
          this.slide(nudge)
          return
        }
      }
      // Slide along a barrier without forcing a steering correction.
      for (const angle of [0, 0.32, -0.32, 0.73, -0.73, 1.15, -1.15]) {
        const slide = offset(
          this.p,
          travel * Math.cos(angle) ** 2,
          travel * Math.sin(angle) * Math.cos(angle),
        )
        slide.y = height(slide)
        if (!allowed(slide)) continue
        this.slide(slide)
        return
      }
      this.v *= 0.88
    }
  }
  private slide(p: Pose) {
    this.p = p
    // Apply one speed penalty per scrape, not one per simulation frame.
    if (this.hit === 0 && Math.abs(this.v) > 1) {
      this.v *= 0.88
      this.hit = 0.25
    }
  }
}

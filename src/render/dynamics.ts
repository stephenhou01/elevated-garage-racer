import { clamp } from '../sim/worldLayout'

export function adaptation(previous: number, target: number, dt: number) {
  return previous + (target - previous) * -Math.expm1(-3.4 * dt)
}

// Local +Z is the nose, so a negative X rotation lifts the hood.
export class Suspension {
  private speed = 0
  private heading = 0
  pitch = 0
  roll = 0
  heave = 0
  step(speed: number, heading: number, bump: number, dt: number) {
    const elapsed = Math.max(dt, 1 / 120)
    const longitudinal = (speed - this.speed) / elapsed
    const lateral = (speed * Math.sin(heading - this.heading)) / elapsed
    this.heading = heading
    this.speed = speed
    const k = -Math.expm1(-10 * dt)
    const pulse = Math.sin(bump * 32) * bump * Math.min(1, Math.abs(speed) / 7)
    this.pitch +=
      (clamp(-longitudinal * 0.003, -0.018, 0.026) +
        pulse * 0.06 -
        this.pitch) *
      k
    this.roll += (clamp(lateral * 0.004, -0.034, 0.034) - this.roll) * k
    this.heave += (pulse * 0.22 - this.heave) * k
  }
}

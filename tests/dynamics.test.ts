import { expect, test } from 'vitest'
import { adaptation, Suspension } from '../src/render/dynamics'

test('adaptation recovers 95% within 0.9 seconds at 30 and 60 fps', () => {
  for (const fps of [30, 60]) {
    let level = 0
    for (let i = 0; i < fps * 0.9; i++) level = adaptation(level, 1, 1 / fps)
    expect(level).toBeCloseTo(0.953, 3)
    expect(adaptation(level, 0, 1)).toBeLessThan(0.04)
  }
})
test('visual suspension follows acceleration, cornering and braking then settles', () => {
  const body = new Suspension()
  body.step(1, 0, 0, 0.2)
  expect(body.pitch).toBeLessThan(0)
  body.step(1, 0.25, 0.2, 0.1)
  expect(body.roll).toBeGreaterThan(0)
  expect(body.heave).toBeGreaterThan(0)
  body.step(0, 0.25, 0, 0.1)
  expect(body.pitch).toBeGreaterThan(0)
  body.step(0, 0.25, 0, 1)
  expect(body.roll).toBeCloseTo(0, 5)
})

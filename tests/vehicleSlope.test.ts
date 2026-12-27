import { it, expect } from 'vitest'
import { Vehicle } from '../src/sim/vehicle'
import { Game } from '../src/sim/game'
import { entry, offset } from '../src/sim/worldLayout'
it('W4 coasts downhill', () => {
  const v = new Vehicle()
  v.p = { x: 28, z: 145, y: entry(145), a: Math.PI }
  for (let i = 0; i < 120; i++)
    v.step(
      1 / 60,
      0,
      0,
      0,
      false,
      (p) => entry(p.z),
      () => true,
    )
  expect(v.v).toBeGreaterThan(1)
  expect(v.p.z).toBeLessThan(145)
})

it.each([0, 6])('dedicated reverse brakes then backs up from %s m/s', (v) => {
  const g = new Game()
  g.car.v = v
  let stopped = v === 0
  for (let i = 0; i < 100; i++) {
    const old = g.car.v
    g.tick(1 / 60, 0, 0, 0, false, undefined, true)
    expect(g.car.v).toBeLessThanOrEqual(old)
    expect(old - g.car.v).toBeLessThan(0.16)
    if (g.car.v === 0) stopped = true
  }
  expect(stopped).toBe(true)
  expect(g.car.v).toBeLessThan(-1)
  for (let i = 0; i < 90; i++) g.tick(1 / 60, 0, 1)
  expect(g.car.v).toBe(0)
})
it.each([0, 0.06])(
  'passes a stationary car with slight side overlap at steering %s',
  (turn) => {
    const g = new Game()
    const ai = g.traffic.cars[0]
    g.traffic.cars = [ai]
    ai.cruise = ai.v = 0
    g.car.p = offset(ai.p, -6, -1.75)
    g.car.v = 9
    for (let i = 0; i < 90; i++) g.tick(1 / 60, 0, 0, turn)
    expect(g.car.v).toBeGreaterThan(5)
    expect(g.p.z).toBeGreaterThan(ai.p.z + 4)
  },
)

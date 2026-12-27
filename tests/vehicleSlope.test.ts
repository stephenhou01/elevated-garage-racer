import { it, expect } from 'vitest'
import { Vehicle } from '../src/sim/vehicle'
import { entry } from '../src/sim/worldLayout'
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

import { it, expect } from 'vitest'
import { W, entry, floors, off, shafts } from '../src/sim/worldLayout'
it('W1 elevations', () =>
  expect(floors.slice(1)).toEqual([-3.6, -7.2, -10.8, -14.4]))
it('W2 narrow lanes', () => expect([W.lane, W.width]).toEqual([3.05, 6.1]))
it('W3 entry', () =>
  expect([
    entry(158) - entry(128),
    W.length,
    Number((-entry(128) / W.length).toFixed(4)),
  ]).toEqual([3.6, 30, 0.12]))
it('W6 shaft', () => {
  expect(W.lift).toMatchObject({ x: 22.4, z: 154.6 })
  expect(shafts[0].x).toBeCloseTo(48.4)
})
it('lands north of stop', () => {
  expect(off(118).x).toBeCloseTo(28)
  expect(off(118).z).toBeCloseTo(210)
})
import { surface, route } from '../src/sim/roads'
it('W5 continuous road to B4', () => {
  let y = 8.4
  for (const p of route) {
    const h = surface({ ...p, y })
    expect(Math.abs(h - y)).toBeLessThanOrEqual(0.05)
    expect(h).toBeCloseTo(p.y, 1)
    y = h
  }
  expect(y).toBeCloseTo(-14.4)
})
import { bays, parked } from '../src/sim/worldLayout'
it('parking inventory', () => {
  for (const y of floors.slice(1)) {
    expect(bays.filter((p) => p.y === y)).toHaveLength(36)
    const count = parked.filter((p) => p.y === y).length
    expect(count).toBeGreaterThanOrEqual(14)
    expect(count).toBeLessThanOrEqual(18)
  }
})

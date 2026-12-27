import { W, dist } from '../src/sim/worldLayout'
import { carSize } from '../src/sim/vehicle'
import { expect, it } from 'vitest'
import { Lights } from '../src/sim/trafficLights'
import { Traffic } from '../src/sim/trafficAI'
for (const [i, t, green, left] of [
  [1, 0, true, 10],
  [2, 9.99, true, 1],
  [3, 10, false, 10],
  [4, 20, true, 10],
] as const)
  it('L' + i, () => {
    const l = new Lights()
    l.tick(t)
    expect([l.ns, l.left]).toEqual([green, left])
  })
it('L5 60 seconds', () => {
  let n = 0
  const l = new Lights()
  for (let i = 0; i < 3600; i++) {
    if (l.ns) n++
    l.tick(1 / 60)
  }
  expect(n).toBe(1800)
})
it('L6 pause', () => {
  const l = new Lights()
  l.tick(4)
  l.tick(5, true)
  expect(l.left).toBe(6)
})
it('T1 T2 T3 queue, release and passing', () => {
  const l = new Lights(),
    t = new Traffic()
  let passes = 0
  const queue = t.cars.filter((c) => c.route === 'ew').slice(0, 3)
  for (let i = 0; i < 1800; i++) {
    t.tick(1 / 60, l, [])
    l.tick(1 / 60)
    if (i < 600) for (const c of queue) expect(c.p.x + 2.36).toBeLessThan(19.8)
    if (i === 599 || i === 1199) {
      const ns = i === 1199
      for (const d of [-1, 1]) {
        const gaps = t.cars
          .filter(
            (c) =>
              c.route === (ns ? 'ns' : 'ew') &&
              (ns ? Math.cos(c.p.a) : Math.sin(c.p.a)) * d > 0.99,
          )
          .map(
            (c) =>
              d * (ns ? W.intersection - c.p.z : W.entry - c.p.x) -
              W.stop -
              carSize.length / 2,
          )
          .filter((x) => x >= 0)
        expect(Math.min(...gaps)).toBeGreaterThanOrEqual(0.6)
        expect(Math.min(...gaps)).toBeLessThanOrEqual(1.2)
      }
    }
    if (i === 629) expect(queue[0].v).toBeGreaterThan(1)
    const b = t.cars.filter((c) => c.route === 'bridge')
    // IDs change direction at each end. Check all actual oncoming pairs.
    for (const north of b)
      for (const south of b) {
        if (
          north.p.a === 0 &&
          south.p.a === Math.PI &&
          Math.abs(north.p.z - south.p.z) < carSize.length
        ) {
          expect(north.p.x - south.p.x).toBeGreaterThan(1.85)
          passes++
        }
      }
  }
  expect(passes).toBeGreaterThan(0)
})
it('T4 every traffic car, visible or distant, moves continuously through repeated turns', () => {
  const t = new Traffic(),
    l = new Lights(),
    dt = 1 / 60
  let excess = 0,
    largest = 0
  const turns = new Set<string>()
  for (let i = 0; i < 60 * 90; i++) {
    const before = t.cars.map((c) => ({ ...c.p }))
    t.tick(dt, l, [])
    l.tick(dt)
    t.cars.forEach((c, j) => {
      const d = dist(c.p, before[j])
      largest = Math.max(largest, d)
      excess = Math.max(excess, d - c.v * dt)
      if (c.turn) turns.add(c.route)
    })
  }
  expect(turns).toEqual(new Set(['ns', 'ew', 'garage', 'bridge']))
  expect(excess).toBeLessThan(1e-6)
  expect(largest).toBeLessThan(5)
})

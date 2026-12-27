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
  const queue = t.cars.filter((c) => c.route === 'ew').slice(0, 3)
  for (let i = 0; i < 1800; i++) {
    t.tick(1 / 60, l, [])
    l.tick(1 / 60)
    if (i < 600) for (const c of queue) expect(c.p.x + 2.36).toBeLessThan(19.8)
    if (i === 629) expect(queue[0].v).toBeGreaterThan(1)
    const b = t.cars.filter((c) => c.route === 'bridge')
    expect(b[0].p.x - b[5].p.x).toBeGreaterThan(1.85)
  }
})

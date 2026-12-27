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
import { offPath, offEdges, spawn, dist, offset } from '../src/sim/worldLayout'
it('W5 ramp enters east, swings south and shares both mesh triangles with surface()', () => {
  expect(off(1).x).toBeGreaterThan(spawn.x)
  expect(off(118).a).toBeCloseTo(Math.PI)
  expect(W.offWidth).toBe(3.4)
  let length = 0
  for (let i = 1; i < offPath.length; i++) {
    const p = offPath[i - 1],
      q = offPath[i]
    const ds = Math.hypot(p.x - q.x, p.z - q.z)
    length += ds
    expect(Math.abs(q.a - p.a)).toBeLessThanOrEqual(0.5 / 18 + 1e-9)
    expect((p.y - q.y) / ds).toBeLessThanOrEqual(0.09)
    const [a, b] = offEdges[i - 1],
      [c, d] = offEdges[i]
    expect(dist(a, b)).toBeCloseTo(3.4, 8)
    for (const tri of [
      [a, c, b],
      [b, c, d],
    ]) {
      const mid = { x: 0, y: 0, z: 0 }
      for (const k of ['x', 'y', 'z'] as const)
        for (const v of tri) mid[k] += v[k] / 3
      expect(surface({ ...mid, y: p.y })).toBeCloseTo(mid.y, 8)
    }
    for (const side of [-1, 1]) {
      expect(surface(offset(q, 0, side * 1.7))).toBeCloseTo(q.y, 8)
    }
  }
  expect(length).toBeCloseTo(118, 2)
  for (let z = 210; z >= 196; z -= 0.05)
    expect(surface({ x: 28, z, y: 0 })).toBe(0)
})

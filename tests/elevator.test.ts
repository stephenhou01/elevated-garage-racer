import { Elevator } from '../src/sim/elevator'
import { W } from '../src/sim/worldLayout'
import { it, expect } from 'vitest'
function board(reduced = false) {
  const e = new Elevator(reduced)
  e.call(0)
  e.tick(1.2)
  expect(e.request('B4')).toBe(true)
  e.tick(1.2)
  return e
}
it('E1 E2 timing and overshoot', () => {
  const e = board()
  e.tick(0.34)
  expect(-e.y).toBeCloseTo(0.085, 3)
  e.tick(0.379)
  expect(e.state).toBe('SAG')
  e.tick(0.001)
  expect(e.state).toBe('TRAVEL')
})
it('E3 E6 E7 direct and return', () => {
  const e = board()
  e.tick(0.72)
  const seen = new Set<number>()
  while (e.state === 'TRAVEL') {
    e.tick(0.01)
    if (e.display > 0 && e.display < 4) {
      seen.add(e.display)
      expect(e.v).toBeLessThan(0)
    }
  }
  expect([...seen]).toEqual([1, 2, 3])
  expect(e.y).toBeCloseTo(-14.4)
  e.tick(0.4)
  e.tick(1.2)
  e.tick(0.1)
  expect(e.request('Ground')).toBe(true)
  for (let i = 0; i < 1000; i++) e.tick(1 / 60, true)
  expect(e.y).toBeCloseTo(0)
})
it('E4 E5 no intermediate buttons', () => {
  const e = new Elevator()
  e.call(0)
  e.tick(1.2)
  expect(W.services).toEqual(['Ground', 'B4'])
  for (const f of ['B2', '2F']) {
    expect(e.request(f)).toBe(false)
    expect(e.state).toBe('BOARDING')
  }
})
it('E8 reduced motion', () => {
  const e = board(true)
  for (let i = 0; i < 72; i++) {
    e.tick(0.01)
    expect(e.drop).toBeLessThanOrEqual(0.03)
    expect(e.shake).toBe(0)
  }
})

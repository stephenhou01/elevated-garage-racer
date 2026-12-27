import { Actor } from '../src/sim/actorMode'
import { spawn, offset } from '../src/sim/worldLayout'
import { it, expect } from 'vitest'
it('A1 A6 speed and parking interlock', () => {
  const a = new Actor()
  expect(a.exit(spawn, 8 / 3.6, true, () => true)).toBe('请先停稳')
  expect(a.exit(spawn, 0, false, () => true)).toBeTruthy()
  expect(a.visible).toBe(false)
})
it('A3 blocked', () => {
  const a = new Actor()
  expect(a.exit(spawn, 0, true, () => false)).toBe('侧面空间不足')
  expect(a.mode).toBe('DRIVE')
})
it('A2 A4 A5 transfer', () => {
  const a = new Actor()
  a.exit(spawn, 0, true, () => true)
  a.tick(0.85)
  expect(a.mode).toBe('WALK')
  expect(a.p.x).toBeCloseTo(spawn.x - 1.56)
  a.p = offset(a.seat(spawn), 3)
  expect(a.enter(spawn, 0)).toBeTruthy()
  a.p = offset(a.seat(spawn), 1.5)
  expect(a.enter(spawn, 0)).toBe('')
  a.tick(0.8)
  expect(a.mode).toBe('DRIVE')
})

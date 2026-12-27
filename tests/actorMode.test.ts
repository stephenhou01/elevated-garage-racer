import { Actor } from '../src/sim/actorMode'
import { Game } from '../src/sim/game'
import { spawn, offset, entry } from '../src/sim/worldLayout'
import { surface } from '../src/sim/roads'
import { it, expect } from 'vitest'

it.each([2.51, -2.51])('A1 A6 rejects unsafe exit at %s', (v) => {
  const g = new Game()
  g.car.v = v
  g.interact()
  expect(g.message).toBe('请先减速再下车')
  expect(g.car.v).toBe(v)
  expect(g.actor.visible).toBe(false)
})
it.each([2.5, -2.5, 8 / 3.6, 0])(
  'A2 stops at %s and ignores repeated exit and entry',
  (v) => {
    const g = new Game()
    g.car.v = v
    g.car.throttle = 1
    g.interact()
    g.interact()
    expect(g.actor.mode).toBe('EXITING')
    expect(g.p.x).toBeCloseTo(spawn.x - 1.56)
    expect(g.car.v).toBe(0)
    g.actor.tick(0.85)
    expect(g.actor.mode).toBe('WALK')
    g.notify('请靠近车辆')
    g.interact()
    g.interact()
    expect(g.timer).toBe(0)
    expect(g.message).toBe('')
    g.actor.tick(0.8)
    expect(g.actor.mode).toBe('DRIVE')
    g.tick(1 / 60)
    expect(g.car.v).toBe(0)
  },
)
it('A3 chooses passenger side inside bridge rails', () => {
  const g = new Game()
  g.car.p.x = -2
  g.interact()
  expect(g.p.x).toBeCloseTo(-0.44)
  expect(g.free(g.p, true)).toBe(true)
})
it('A3 uses the rear on a narrow slope and samples the actual height', () => {
  const g = new Game()
  g.car.p = { x: 28, y: entry(145), z: 145, a: Math.PI }
  g.interact()
  expect(g.p.z).toBeCloseTo(147.95)
  expect(g.p.y).toBeCloseTo(surface(g.p, true))
})
it('A3 refuses only when no safe space remains', () => {
  const a = new Actor()
  expect(a.exit(spawn, 0, () => false)).toBe('侧面空间不足')
  expect(a.mode).toBe('DRIVE')
})
it('A4 A5 validates horizontal and vertical limits independently', () => {
  const a = new Actor()
  a.mode = 'WALK'
  a.p = offset(spawn, 3.81)
  expect(a.enter(spawn, 0)).toBeTruthy()
  a.p = offset(spawn, 3.8)
  a.p.y += 1.61
  expect(a.enter(spawn, 0)).toBeTruthy()
  a.p.y = spawn.y + 1.6
  expect(a.enter(spawn, 0)).toBe('')
})

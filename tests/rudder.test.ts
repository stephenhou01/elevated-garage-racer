import { expect, it } from 'vitest'
import { rudderVector } from '../src/input/controls'
import { Game } from '../src/sim/game'

it('preserves partial deflection and clamps only the radial distance', () => {
  expect(rudderVector(-13, -21, 50)).toEqual({ x: -0.26, y: 0.42 })
  expect(rudderVector(60, 80, 50)).toEqual({ x: 0.6, y: -0.8 })
})

it('walks diagonally at analog speed without rotating the camera', () => {
  const g = new Game()
  g.interact()
  for (let i = 0; i < 60; i++) g.tick(1 / 60)
  expect(g.actor.mode).toBe('WALK')
  const { x, z, a } = g.p
  g.tick(0.1, 0, 0, 0, false, rudderVector(-13, -21, 50))
  expect(g.p.x - x).toBeCloseTo(-0.0806, 6)
  expect(g.p.z - z).toBeCloseTo(0.1302, 6)
  expect(g.p.a).toBe(a)
})

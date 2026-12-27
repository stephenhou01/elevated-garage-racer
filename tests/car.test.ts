import { expect, it } from 'vitest'
import { makeCar } from '../src/render/car'
import { spawn } from '../src/sim/worldLayout'

it('keeps a procedural car and independent reversing lamps without WebGL', () => {
  const hero = makeCar(0, true)
  const reverse = hero.g.getObjectByName('reverse-lights')!
  expect(hero.door.parent?.visible).toBe(true)
  hero.update(spawn, true)
  expect(reverse.visible).toBe(false)
  hero.update(spawn, false, 0, true)
  expect(reverse.visible).toBe(true)
  expect(reverse.children).toHaveLength(2)
})

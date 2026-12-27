import { it, expect, vi } from 'vitest'
import { Game } from '../src/sim/game'
import { W, floors, offset, posts } from '../src/sim/worldLayout'
import { CameraObstacles } from '../src/render/cameraObstacles'
import { Group, Mesh, BoxGeometry } from 'three'

it('holding gas into the back of a red-light queue never resets', () => {
  const g = new Game()
  const tail = g.traffic.cars.filter((c) => c.route === 'ew')[7]
  g.car.p = offset(tail.p, -5)
  const reset = vi.spyOn(g, 'reset')
  for (let i = 0; i < 480; i++) g.tick(1 / 60, 1)
  expect(reset).not.toHaveBeenCalled()
  expect(g.stuck).toBe(0)
  expect(g.p.x - tail.p.x).toBeCloseTo(4.72, 2)
})
it('holding gas during barrier opening clears stuck time', () => {
  const g = new Game()
  g.car.p = { x: 28, y: 0, z: W.gates[0].z + 2.41, a: Math.PI }
  g.stuck = 1.99
  const reset = vi.spyOn(g, 'reset')
  for (let i = 0; i < 60; i++) g.tick(1 / 60, 1)
  expect(g.stuck).toBe(0)
  expect(reset).not.toHaveBeenCalled()
})
it('recovers after two seconds off-road even without input', () => {
  const g = new Game()
  g.car.p.x = 145
  for (let i = 0; i < 119; i++) g.tick(1 / 60)
  expect(g.p.x).toBe(145)
  g.tick(1 / 60)
  expect(g.p.x).toBe(W.lane / 2)
})
it('a genuine wall collision still recovers', () => {
  const g = new Game()
  g.car.p = { x: 65.4, y: floors[4], z: 106, a: Math.PI }
  for (let i = 0; i < 125; i++) g.tick(1 / 60, 1)
  expect(g.p.z).toBeGreaterThan(120)
})
it('discards the failed exit notice on successful exit', () => {
  const g = new Game()
  g.car.v = 4
  g.interact()
  expect(g.message).toBe('请先减速再下车')
  g.car.v = 0
  g.interact()
  expect(g.actor.mode).toBe('EXITING')
  expect(g.timer).toBe(0)
  expect(g.message).toBe('')
})
it.each(floors.slice(1))(
  'safe aisle and follow camera clear walls and posts at %s',
  (y) => {
    const g = new Game()
    g.car.p.y = y
    g.reset()
    expect(g.free(g.p, false)).toBe(true)
    expect(g.p.x).toBeGreaterThan(W.aisleLeft)
    expect(g.p.x).toBeLessThan(W.aisleLeft + W.aisle)
    const group = new Group(),
      obstacles = new CameraObstacles()
    for (const p of posts.filter((p) => p.y === y)) {
      const post = new Mesh(new BoxGeometry())
      post.scale.set(W.post, W.level, W.post)
      post.position.set(p.x, y + W.level / 2, p.z)
      group.add(post)
    }
    const wall = new Mesh(new BoxGeometry())
    wall.scale.set(W.garage.w, W.level, 0.22)
    wall.position.set(38, y + W.level / 2, 104)
    group.add(wall)
    obstacles.collect(group)
    const q = offset(g.p, -9.1)
    obstacles.clamp(g.p, q, 2.27)
    expect(q.z).toBeCloseTo(g.p.z - 9.1)
    const pillar = posts.find((p) => p.y === y && p.x > 60 && p.z > 125)!
    const start = { ...pillar, z: pillar.z + 4, a: 0 }
    const end = offset(start, -6.4)
    obstacles.clamp(start, end, 2.27)
    expect(end.z).toBeCloseTo(pillar.z + W.post / 2 + 0.18)
    const near = { ...g.p, z: 108 },
      behind = offset(near, -6.4)
    obstacles.clamp(near, behind, 2.27)
    expect(behind.z).toBeCloseTo(104.29)
  },
)
it('a stationary traffic car away from any signal does not trigger recovery', () => {
  const g = new Game()
  const car = g.traffic.cars[0]
  car.cruise = car.v = 0
  g.car.p = offset(car.p, -5)
  const reset = vi.spyOn(g, 'reset')
  for (let i = 0; i < 300; i++) g.tick(1 / 60, 1)
  expect(reset).not.toHaveBeenCalled()
  expect(g.stuck).toBe(0)
  expect(car.p.z - g.p.z).toBeCloseTo(4.72, 2)
})

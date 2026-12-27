import { Game } from '../src/sim/game'
import { it, expect } from 'vitest'
it('drives to B4 under power with automatic steering and gate', () => {
  const g = new Game()
  for (let i = 0; i < 60 * 125; i++) {
    g.tick(
      1 / 60,
      g.car.v < (g.p.z < 176 && g.p.y > 8 ? 14 : 5) ? 1 : 0,
      g.car.v > 6 && g.p.y < 8.4 ? 1 : 0,
    )
    if (g.stuck > 1.9) throw Error(JSON.stringify(g.p))
    if (g.p.y === -14.4 && g.p.x > 60) return
  }
  expect(g.p).toMatchObject({ y: -14.4 })
})
import { helix, floors, W } from '../src/sim/worldLayout'
it('climbs the second spiral and garage exit', () => {
  const g = new Game()
  g.car.p = helix(1, 0)
  for (let i = 0; i < 60 * 85; i++) {
    g.tick(1 / 60, g.car.v < 4 ? 1 : 0)
    if (g.stuck > 1.9) throw Error(JSON.stringify(g.p))
    if (g.p.y === 0 && g.p.z > 171) return
  }
  throw Error(JSON.stringify(g.p))
})
it('walks through the pedestrian sensor, rides, returns and re-enters', () => {
  const g = new Game()
  g.car.p = { x: 28, y: 0, z: 172, a: Math.PI }
  g.interact()
  for (let i = 0; i < 60; i++) g.tick(1 / 60)
  expect(g.actor.mode).toBe('WALK')
  g.actor.p = { x: 24.6, y: 0, z: 165, a: Math.PI }
  for (let i = 0; i < 160; i++) g.tick(1 / 60, 1)
  expect(g.p.z).toBeLessThan(158)
  g.actor.p = { x: W.lift.x, y: 0, z: 156, a: Math.PI }
  for (let i = 0; i < 90; i++) g.tick(1 / 60)
  g.interact()
  for (let i = 0; i < 930; i++) g.tick(1 / 60)
  expect(g.p.y).toBe(floors[4])
  expect(g.lift.riding).toBe(false)
  g.interact()
  for (let i = 0; i < 930; i++) g.tick(1 / 60)
  expect(g.p.y).toBe(0)
  g.actor.p = { x: 29.56, y: 0, z: 172, a: Math.PI }
  g.interact()
  for (let i = 0; i < 60; i++) g.tick(1 / 60)
  expect(g.actor.mode).toBe('DRIVE')
})
it('uses the same gate sensor for ramp traffic and the player', () => {
  const g = new Game()
  let opened = false
  for (let i = 0; i < 60 * 65; i++) {
    g.tick(1 / 60)
    const q = g.traffic.inbound
    if (g.gates[0].senses(q.p) && !g.gates[0].blocked) opened = true
    if (q.p.z > 159 && q.p.z < 165) expect(g.gates[0].blocked).toBe(false)
  }
  expect(opened).toBe(true)
  expect(g.traffic.inbound.p).toMatchObject({ x: 44.25, z: 118, y: -3.6 })
})
it('freezes the entire simulation on pause', () => {
  const g = new Game()
  g.paused = true
  const state = JSON.stringify(g)
  for (let i = 0; i < 300; i++) g.tick(1 / 60, 1)
  expect(JSON.stringify(g)).toBe(state)
})
it('walks every stair flight', () => {
  const g = new Game()
  g.actor.mode = 'WALK'
  for (let i = 0; i < 4; i++) {
    g.actor.p = { x: 23.5, y: floors[i], z: 157.3, a: -Math.PI / 2 }
    for (let k = 0; k < 136; k++) g.tick(1 / 60, 1)
    expect(g.p.y).toBeCloseTo(floors[i + 1], 2)
  }
})

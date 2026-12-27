import { it, expect } from 'vitest'
import { Gate } from '../src/sim/barriers'
it('G1 sensor and opening', () => {
  const g = new Gate(0)
  g.tick(0.01, g.senses({ x: 28, y: 0, z: 169 }))
  expect(g.state).toBe('OPENING')
  g.tick(1.04, true)
  expect(g.angle).toBeGreaterThanOrEqual(84)
})
it('G2 G3 collision threshold', () => {
  const g = new Gate(1)
  g.open = 60 / 85
  expect(g.blocked).toBe(true)
  g.open = 70 / 85
  expect(g.blocked).toBe(false)
})
it('G4 G5 G6 hold and obstruction', () => {
  const g = new Gate(1)
  g.tick(1.05, true)
  g.tick(1.69, false)
  expect(g.state).toBe('OPEN_HOLD')
  g.tick(0.01, false)
  expect(g.state).toBe('CLOSING')
  g.tick(0.3, false)
  g.tick(0.01, true)
  expect(g.state).toBe('OPENING')
})
it('G7 pedestrian', () => {
  const g = new Gate(2)
  expect(g.blocked).toBe(true)
  g.tick(0.45, g.senses({ x: 24.6, y: 0, z: 163 }))
  expect(g.blocked).toBe(false)
  expect(g.open).toBe(1)
})
it('G6 re-entry on the exact start of closing does not jam the gate', () => {
  const gate = new Gate(0)
  gate.tick(1.05, true)
  gate.tick(1.7, false)
  gate.tick(1 / 60, true)
  expect(gate.state).toBe('OPEN_HOLD')
  gate.tick(1.7, false)
  gate.tick(1.15, false)
  expect(gate.state).toBe('CLOSED')
  expect(gate.blocked).toBe(true)
})

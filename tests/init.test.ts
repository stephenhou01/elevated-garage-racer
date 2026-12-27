import { it, expect } from 'vitest'
import { Scene } from 'three'
it('S0 initializes scene', () => expect(new Scene().isScene).toBe(true))

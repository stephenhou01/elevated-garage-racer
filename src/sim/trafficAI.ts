import { W, offset, floors, spawn, clamp, type Pose } from './worldLayout'
import { offPath, dist } from './worldLayout'
import { line, route } from './roads'
import type { Gate } from './barriers'
import type { Lights } from './trafficLights'
const endOfBend = route.findIndex((p) => p.y === floors[1] && p.x > 33.99)
const parkingTurn = Array.from({ length: 49 }, (_, i) => {
  const a = (i * Math.PI) / 96
  return {
    x: 40.25 + 4 * Math.sin(a),
    y: floors[1],
    z: 118 + 4 * Math.cos(a),
    a: a + Math.PI / 2,
  }
})
const approach = [
  ...route.slice(route.indexOf(offPath[60]), endOfBend),
  ...line(route[endOfBend], parkingTurn[0]),
  ...parkingTurn,
]
export class TrafficCar {
  brake = false
  reaction = 0
  waited = false
  constructor(
    public p: Pose,
    public v: number,
    public cruise: number,
    public route: string,
  ) {}
}
export function follow(car: TrafficCar, dt: number, gap: number) {
  const target = Math.min(car.cruise, Math.sqrt(14 * Math.max(0, gap)))
  car.brake = target < car.v - 0.01
  car.v += clamp(target - car.v, -7.5 * dt, 3.4 * dt)
  const move = Math.max(0, Math.min(car.v * dt, gap))
  if (move < car.v * dt) car.v = 0
  car.p = offset(car.p, move)
}
export class Traffic {
  cars: TrafficCar[] = []
  inbound = new TrafficCar(approach[0], 6, 7, 'entry')
  segment = 0
  along = 0
  constructor() {
    for (const d of [1, -1]) {
      for (let i = 0; i < 5; i++)
        this.cars.push(
          new TrafficCar(
            {
              ...spawn,
              x: (d * W.lane) / 2,
              z: (d > 0 ? 2 : 19) + i * 39,
              a: d > 0 ? 0 : Math.PI,
            },
            12,
            12 + i * 0.5,
            'bridge',
          ),
        )
      for (let i = 0; i < 4; i++) {
        this.cars.push(
          new TrafficCar(
            {
              x: W.entry - d * (11.7 + i * 7.5),
              z: W.intersection - (d * W.cross) / 4,
              y: 0,
              a: (d * Math.PI) / 2,
            },
            0,
            9,
            'ew',
          ),
        )
        if (i < 3)
          this.cars.push(
            new TrafficCar(
              {
                x: W.entry + d * 3.45,
                z: W.intersection - d * (11.7 + i * 7.5),
                y: 0,
                a: d > 0 ? 0 : Math.PI,
              },
              0,
              7,
              'ns',
            ),
          )
      }
    }
    for (const y of floors.slice(1))
      this.cars.push(
        new TrafficCar({ x: 71, y, z: 126, a: 0 }, 2.4, 3, 'garage'),
      )
    this.cars.push(this.inbound)
  }
  tick(dt: number, l: Lights, players: Pose[], gate?: Gate) {
    const obstacles = [...players, ...this.cars.map((c) => c.p)]
    for (const c of this.cars) {
      if (c === this.inbound) {
        this.driveIn(dt, l, players, gate)
        continue
      }
      const { p, route } = c,
        ns = route === 'ns',
        cross = ns || route === 'ew'
      const dir = Math.cos(p.a) + Math.sin(p.a)
      const s = dir * (ns ? p.z - W.intersection : p.x - W.entry)
      let gap =
        cross && l.ns !== ns && s <= -W.stop - 2.36
          ? -W.stop - 3.16 - s
          : Infinity
      for (const q of obstacles) {
        if (q === p || Math.abs(q.y - p.y) > 1.4) continue
        const dx = q.x - p.x,
          dz = q.z - p.z,
          f = dx * Math.sin(p.a) + dz * Math.cos(p.a)
        const lateral = Math.abs(dx * Math.cos(p.a) - dz * Math.sin(p.a))
        const same = Math.cos(p.a - q.a) > 0.95
        if (
          f > 0 &&
          lateral <
            (same || !cross || Math.cos(p.a - q.a) < -0.95 ? 1.86 : 3.23) &&
          (!cross || same || s < -W.stop || players.includes(q))
        )
          gap = Math.min(gap, f - (same ? 7.4 : 4.1))
      }
      const edge = ns ? 27 : 86
      const back = ns ? 28 : 84
      const end = route === 'bridge' ? (dir > 0 ? W.split + 2 : -W.start) : edge
      const next =
        route === 'bridge'
          ? { ...p, z: dir > 0 ? W.start : W.split }
          : ns
            ? { ...p, z: W.intersection - dir * back }
            : { ...p, x: W.entry - dir * back }
      if (
        route !== 'garage' &&
        obstacles.some(
          (q) =>
            q !== p &&
            Math.abs(q.y - next.y) < 1.5 &&
            Math.abs(
              Math.sin(p.a) * (q.z - next.z) - Math.cos(p.a) * (q.x - next.x),
            ) < 1.86 &&
            Math.hypot(q.x - next.x, q.z - next.z) < 7.35,
        )
      )
        gap = Math.min(gap, end - (cross ? s : p.z * dir) - 0.5)
      if (cross && s < -W.stop - 2.36) {
        if (l.ns !== ns) {
          c.waited = true
          c.reaction = Math.max(0, Math.round((-s - W.stop - 3.16) / 7.4)) * 0.7
        } else if (c.waited && c.reaction > 0) {
          c.reaction -= dt
          gap = 0
        } else c.waited = false
      }
      follow(c, dt, gap)
      if (route === 'bridge' && (c.p.z > W.split + 2 || c.p.z < W.start))
        c.p.z = dir > 0 ? W.start : W.split
      if (cross && s > edge) {
        if (ns) c.p.z = W.intersection - dir * back
        else c.p.x = W.entry - dir * back
      }
      if (route === 'garage' && (c.p.z > 151 || c.p.z < 112)) {
        c.p.a = dir > 0 ? Math.PI : 0
      }
    }
  }

  private driveIn(dt: number, l: Lights, players: Pose[], gate?: Gate) {
    const car = this.inbound,
      p = car.p
    if (this.segment >= approach.length - 1) {
      car.v = 0
      return
    }
    let gap = Infinity
    if (p.z < 211 && p.z >= W.intersection + W.stop + 2.36 && !l.ns)
      gap = p.z - W.intersection - W.stop - 3.16
    if (gate?.blocked && p.z > W.gates[0].z)
      gap = Math.min(gap, p.z - W.gates[0].z - 2.7)
    for (const q of players) {
      const dx = q.x - p.x,
        dz = q.z - p.z
      if (
        Math.abs(q.y - p.y) < 1.5 &&
        Math.abs(dx * Math.cos(p.a) - dz * Math.sin(p.a)) < 2 &&
        dx * Math.sin(p.a) + dz * Math.cos(p.a) > 0
      )
        gap = Math.min(gap, Math.hypot(dx, dz) - 6)
    }
    car.cruise = p.z < 170 ? 4 : 8
    follow(car, dt, gap)
    this.along += dist(car.p, p)
    while (this.segment < approach.length - 1) {
      const from = approach[this.segment],
        to = approach[this.segment + 1],
        len = dist(from, to)
      if (this.along < len) {
        const t = this.along / len
        car.p = {
          x: from.x + (to.x - from.x) * t,
          z: from.z + (to.z - from.z) * t,
          y: from.y + (to.y - from.y) * t,
          a: from.a + (to.a - from.a) * t,
        }
        return
      }
      this.segment++
      this.along -= len
    }
    car.p = approach[this.segment]
  }
}

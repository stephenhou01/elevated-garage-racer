import { W, offset, floors, spawn, clamp, type Pose } from './worldLayout'
import { offPath, dist, landing } from './worldLayout'
import { carSize } from './vehicle'
import { line, route } from './roads'
import type { Gate } from './barriers'
import type { Lights } from './trafficLights'
const nose = carSize.length / 2
const stopCenter = W.stop + nose + 0.85

// Two straights joined by semicircles. Parameterize turns by arc length
// so a car keeps its identity and speed through both lane changes.
const loops = {
  bridge: { lo: W.start + 3, hi: W.split - 3, radius: W.lane / 2, axis: 0 },
  ns: { lo: W.intersection - 27, hi: W.bounds.maxZ - 7, radius: 3.45, axis: 0 },
  ew: { lo: -9, hi: 120, radius: W.cross / 4, axis: Math.PI / 2 },
  garage: { lo: 112, hi: 151, radius: 1.6, axis: 0 },
}
type Loop = keyof typeof loops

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
  turn?: { start: Pose; angle: number; radius: number }
  brake = false
  reaction = 0
  waited = false
  constructor(
    public p: Pose,
    public v: number,
    public cruise: number,
    public route: Loop | 'entry',
  ) {}
}
export function follow(car: TrafficCar, dt: number, gap: number) {
  const target = Math.min(car.cruise, Math.sqrt(14 * Math.max(0, gap)))
  car.brake = target < car.v - 0.01
  car.v += clamp(target - car.v, -7.5 * dt, 3.4 * dt)
  const move = Math.max(0, Math.min(car.v * dt, gap))
  if (move < car.v * dt) car.v = move / dt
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
              x: W.entry - d * (stopCenter + i * 7.5),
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
                x: W.entry + d * loops.ns.radius,
                z: W.intersection - d * (stopCenter + i * 7.5),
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
      if (c.route === 'entry') {
        this.driveIn(dt, l, players, gate)
        continue
      }
      const { p, route } = c,
        ns = route === 'ns',
        cross = ns || route === 'ew'
      const { lo, hi, axis } = loops[route]
      // The north turnaround is wider so returning cars clear the low
      // end of the flyover. Merge back before the stop line.
      const dir = Math.cos(p.a - axis) > 0 ? 1 : -1
      const radius = loops[route].radius + (ns && dir > 0 ? 2 : 0)
      const remaining =
        dir > 0 ? hi - (axis ? p.x : p.z) : (axis ? p.x : p.z) - lo
      if (c.turn) {
        const t = c.turn,
          radius = t.radius
        const da = Math.min(Math.PI - t.angle, (c.v * dt) / radius)
        t.angle += da
        const q = offset(
          t.start,
          radius * Math.sin(t.angle),
          radius * (Math.cos(t.angle) - 1),
        )
        q.a = t.start.a - t.angle
        c.p = q
        if (t.angle >= Math.PI - 1e-10) {
          c.turn = undefined
          c.p.a = axis + (Math.cos(t.start.a - axis) > 0 ? Math.PI : 0)
        }
        continue
      }
      const s = dir * (ns ? p.z - W.intersection : p.x - W.entry)
      let gap =
        cross && l.ns !== ns && s <= -W.stop - nose ? -stopCenter - s : Infinity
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
            (same || !cross || Math.cos(p.a - q.a) < -0.95
              ? q === players[0]
                ? 1.68
                : 1.86
              : 3.23) &&
          (!cross || same || s < -W.stop || players.includes(q))
        )
          gap = Math.min(gap, f - (same ? 7.4 : 4.1))
      }
      const cornerSpeed = Math.min(c.cruise, Math.sqrt(4 * radius))
      gap = Math.min(gap, remaining + cornerSpeed ** 2 / 14)
      if (cross && s < -W.stop - nose) {
        if (l.ns !== ns) {
          c.waited = true
          c.reaction = Math.max(0, Math.round((-s - stopCenter) / 7.4)) * 0.7
        } else if (c.waited && c.reaction > 0) {
          c.reaction -= dt
          gap = 0
        } else c.waited = false
      }
      const merging =
        ns && dir < 0 && p.z > landing.z && p.x < W.entry - loops.ns.radius
      if (merging) {
        const angle = Math.atan2(
          W.entry - loops.ns.radius - p.x,
          p.z - landing.z,
        )
        c.p = { ...p, a: Math.PI - angle }
      }
      follow(c, dt, gap)
      if (merging && c.p.z <= landing.z) {
        c.p.x = W.entry - loops.ns.radius
        c.p.a = Math.PI
      }
      if (c.v * dt >= remaining && c.v > 0) {
        c.p = offset(p, remaining)
        c.turn = { start: c.p, angle: 0, radius }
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
    if (p.y === 0 && p.z >= W.intersection + W.stop + nose && !l.ns)
      gap = p.z - W.intersection - stopCenter
    if (gate?.blocked && p.z > W.gates[0].z)
      gap = Math.min(gap, p.z - W.gates[0].z - 2.7)
    for (const q of players) {
      const dx = q.x - p.x,
        dz = q.z - p.z
      if (
        Math.abs(q.y - p.y) < 1.5 &&
        Math.abs(dx * Math.cos(p.a) - dz * Math.sin(p.a)) <
          (q === players[0] ? 1.68 : 2) &&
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

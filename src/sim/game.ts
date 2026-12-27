import { Actor } from './actorMode'
import { Gate } from './barriers'
import { Elevator } from './elevator'
import { Traffic } from './trafficAI'
import { Lights } from './trafficLights'
import { Vehicle, carSize } from './vehicle'
import {
  bottom,
  guide,
  bridgeReturn,
  returnRoute,
  surface,
  exitTop,
  stairs,
} from './roads'
import {
  W,
  offset,
  parked,
  posts,
  shafts,
  spawn,
  floors,
  floor,
  type Pose,
} from './worldLayout'
const L = W.lift
export const landing = (p: Pose) =>
  Math.hypot(p.x - L.x, p.z - L.z - 1.2) < 1.85 && [0, floors[4]].includes(p.y)
function overlaps(
  p: Pose,
  q: Pose,
  foot: boolean,
  w = carSize.width,
  l = carSize.length,
) {
  if (
    Math.abs(p.y - q.y) > 1.7 ||
    Math.abs(p.x - q.x) > 3 + (w + l) / 2 ||
    Math.abs(p.z - q.z) > 3 + (w + l) / 2
  )
    return false
  const dx = p.x - q.x,
    dz = p.z - q.z
  for (const a of [p.a, q.a, p.a + Math.PI / 2, q.a + Math.PI / 2]) {
    const span = (b: number, x: number, z: number) =>
      (Math.abs(Math.sin(a - b)) * x) / 2 + (Math.abs(Math.cos(a - b)) * z) / 2
    if (
      Math.abs(dx * Math.sin(a) + dz * Math.cos(a)) >=
      span(q.a, w, l) +
        (foot ? 0.28 : span(p.a, carSize.width - 0.34, carSize.length))
    )
      return false
  }
  return true
}
export class Game {
  car = new Vehicle()
  actor = new Actor()
  traffic = new Traffic()
  lights = new Lights()
  gates = W.gates.map((_, i) => new Gate(i))
  lift = new Elevator()
  time = 0
  paused = false
  message = ''
  timer = 0
  walk = 0
  stuck = 0
  get p() {
    return this.actor.visible ? this.actor.p : this.car.p
  }
  get label() {
    return this.p.y > 0
      ? this.p.z > W.split
        ? '匝道'
        : '高架'
      : floor(this.p.y)
        ? 'B' + floor(this.p.y)
        : '地面'
  }
  notify(s: string) {
    this.message = s
    this.timer = 1.6
  }
  free(p: Pose, foot: boolean, maxRise = 0.2) {
    if (!Number.isFinite(p.y)) return false
    if (Math.abs(p.y - this.p.y) > maxRise) return false
    if (!foot && stairs(p)) return false
    if (p.y === 0) {
      for (const x of [15, 47])
        for (let z = 151; z < 188; z += 9)
          if (overlaps(p, { x, y: 0, z, a: 0 }, foot, 0.42, 0.42)) return false
      for (const d of [-1, 1])
        for (const [x, z] of [
          [W.entry + 4.5 * d, W.intersection + 6 * d],
          [W.entry + 6 * d, W.intersection - 4.5 * d],
        ])
          if (overlaps(p, { x, y: 0, z, a: 0 }, foot, 0.13, 0.13)) return false
    }
    const box = (x: number, z: number, w: number, d: number) =>
      overlaps(p, { x, z, a: 0, y: p.y }, foot, w, d)
    if (foot && overlaps(p, this.car.p, true)) return false
    for (const { p: q } of this.traffic.cars) {
      if (!overlaps(p, q, foot)) continue
      // Moving traffic may enter the player footprint between steps. Allow escape.
      const old = this.car.p
      if (
        foot ||
        !overlaps(old, q, false) ||
        Math.hypot(p.x - q.x, p.z - q.z) <= Math.hypot(old.x - q.x, old.z - q.z)
      )
        return false
    }
    if (
      p.y < 0 &&
      (parked.some((q) => overlaps(p, q, foot)) ||
        posts.some((q) => overlaps(p, { ...q, a: 0 }, foot, W.post, W.post)))
    )
      return false
    if (
      p.y === floors[4] &&
      [-1, 1].some((d) => box(L.x + 1.85, 156 + d * 0.65, 0.18, 0.2))
    )
      return false
    if (box(L.x, L.z, L.w + 0.15, L.d + 0.12)) return false
    if (p.y > -2) {
      for (const [i, g] of W.gates.entries()) {
        const w = i === 2 ? 0.8 : 1.75
        if (
          (this.gates[i].blocked || (!foot && i === 2)) &&
          box(g.x, g.z, w * 2, 0.1)
        )
          return false
        for (const d of [-1, 1])
          if (box(g.x + d * w, g.z, 0.25, 0.5)) return false
      }
      if (!foot && box(23.5, 157, 5, 9)) return false
    }
    if (p.y > floors[1] - 0.1) {
      for (const [cx, top] of [
        [W.entry, W.top],
        [W.exit, exitTop],
      ])
        for (const d of [-1, 1])
          if (
            box(cx + d * (W.ramp / 2 + 0.1), top - W.length / 2, 0.2, W.length)
          )
            return false
    }
    if (p.y < -2.5) {
      for (const c of shafts) {
        const dx = p.x - c.x,
          dz = p.z - c.z,
          r = Math.hypot(dx, dz)
        if (Math.abs(dx) < 7.7 && dz * c.sign < 0) continue
        if (r < W.r + W.spiral / 2 + 2) {
          for (const f of foot ? [0] : [-1.85, 0, 1.85]) {
            const q = offset(p, f),
              dr = Math.hypot(q.x - c.x, q.z - c.z) - W.r
            if (Math.abs(q.x - c.x) < 7.7 && (q.z - c.z) * c.sign < 0) continue
            if (Math.abs(Math.abs(dr) - W.spiral / 2) < (foot ? 0.28 : 0.76))
              return false
          }
        }
      }
    }
    for (const f of foot ? [0, -0.28, 0.28] : [-1.92, 1.92])
      for (const s of [-1, 1]) {
        const q = offset(p, f, s * (foot ? 0.28 : 0.76))
        if (
          !Number.isFinite(surface(q, foot)) &&
          !(foot && Math.abs(p.z - 157.3) < 0.61 && p.x > 16 && p.x < 24)
        )
          return false
      }
    return true
  }
  interact() {
    if (this.paused) return
    const { car: c, actor: a, lift: e } = this
    if (a.mode === 'DRIVE') {
      const err = a.exit(c.p, c.v, (p) =>
        this.free({ ...p, y: surface(p, true) }, true, 0.42),
      )
      if (err) this.notify(err)
      else {
        this.timer = 0
        this.message = ''
        this.stuck = 0
        c.v = c.throttle = c.steering = 0
        c.brake = false
        a.p.y = surface(a.p, true)
      }
    } else if (a.mode === 'WALK' && !e.riding) {
      if (landing(a.p)) {
        if (e.state === 'BOARDING' && e.y === a.p.y) {
          e.request(e.y ? 'Ground' : 'B4')
          a.p = { x: L.x, z: L.z, y: e.y, a: 0 }
        } else {
          e.call(a.p.y)
          this.notify('等待电梯')
        }
      } else {
        const err = a.enter(c.p, c.v)
        if (err) this.notify(err)
        else {
          this.timer = 0
          this.message = ''
        }
      }
    }
  }
  reset() {
    if (this.lift.riding) return
    const n = floor(this.p.y)
    const q = n
      ? { x: W.aisleLeft + W.aisle / 4, z: 133, y: floors[n], a: 0 }
      : this.p.y > 0
        ? { ...spawn }
        : { x: W.entry, y: 0, z: 174, a: Math.PI }
    if (this.actor.visible) this.actor.p = offset(q, 0, -2)
    else {
      this.car = new Vehicle()
      this.car.p = q
    }
    this.stuck = 0
  }
  private countBlocked(dt: number) {
    this.stuck += dt
    if (this.stuck >= 2 - 1e-9) {
      this.reset()
      this.notify('已返回安全点')
    }
  }
  private waiting(p: Pose) {
    const sin = Math.sin(p.a),
      cos = Math.cos(p.a)
    const ahead = (x: number, z: number, width: number, range: number) => {
      const dx = x - p.x,
        dz = z - p.z,
        f = dx * sin + dz * cos
      return f > 0 && f <= range && Math.abs(dx * cos - dz * sin) < width
    }
    if (
      this.traffic.cars.some(
        (c) => Math.abs(c.p.y - p.y) < 1.7 && ahead(c.p.x, c.p.z, 3.5, 8),
      )
    )
      return true
    if (this.gates.some((g) => !g.foot && g.state === 'OPENING' && g.senses(p)))
      return true
    const ns = Math.abs(cos) > Math.abs(sin)
    return (
      Math.abs(p.y) < 1.5 &&
      this.lights.ns !== ns &&
      ahead(W.entry, W.intersection, 6, 40) &&
      Math.abs(ns ? p.z - W.intersection : p.x - W.entry) >= W.stop
    )
  }
  tick(
    dt: number,
    gas = 0,
    stop = 0,
    turn = 0,
    hand = false,
    rudder = { x: 0, y: 0 },
    reverse = false,
  ) {
    if (this.paused) return
    this.time += dt
    this.timer -= dt
    const { actor: a, car: c, lift: e } = this
    a.tick(dt)
    this.lights.tick(dt)
    this.traffic.tick(
      dt,
      this.lights,
      [c.p, ...(a.visible ? [a.p] : [])],
      this.gates[0],
    )
    const bodies = [c.p, ...this.traffic.cars.map((o) => o.p)]
    this.gates.forEach((g) =>
      g.tick(
        dt,
        (!g.foot && bodies.some((p) => g.senses(p))) ||
          (a.visible && g.senses(a.p)),
      ),
    )
    const near = a.visible && landing(a.p)
    if (
      near &&
      Math.cos(a.p.a) < -0.6 &&
      !e.riding &&
      e.state === 'IDLE_CLOSED'
    )
      e.call(a.p.y)
    e.tick(dt, near || (e.riding && e.state !== 'ALIGHTING'))
    if (e.riding) {
      a.p.y = e.y
      if (e.state === 'ALIGHTING') {
        a.p = { x: L.x, z: L.z + 1.4, y: e.y, a: e.y ? Math.PI / 2 : 0 }
        e.tick(0, false)
      }
      return
    }
    if (a.mode === 'WALK') {
      a.p.a += turn * dt * 2.15
      const forward = gas - stop + rudder.y
      const speed = Math.hypot(forward, rudder.x)
      const step = (dt * 3.1) / Math.max(1, speed)
      const q = offset(a.p, forward * step, rudder.x * step)
      q.y = surface(q, true)
      if (this.free(q, true)) {
        a.p = q
        this.walk += dt * Math.min(1, speed) * 10
      }
      return
    }
    if (a.mode !== 'DRIVE') return
    const old = c.p
    const b = W.bounds
    if (
      !Number.isFinite(surface(old)) ||
      old.y < b.minY ||
      old.y > b.maxY ||
      old.x < b.minX ||
      old.x > b.maxX ||
      old.z < b.minZ ||
      old.z > b.maxZ
    ) {
      this.countBlocked(dt)
      return
    }
    // Hold a straight passing line instead of steering back into the overtaken car.
    const passing =
      old.y === W.deck &&
      old.z < W.split - 8 &&
      Math.cos(old.a) > 0.9 &&
      this.traffic.cars.some(
        ({ p }) =>
          p.y === old.y &&
          Math.abs(old.z - p.z) < 8 &&
          Math.abs(old.x - p.x) > 1.35 &&
          Math.abs(old.x - p.x) < 2.4,
      )
    const aim = passing
      ? 0
      : (guide(old) ?? guide(old, returnRoute) ?? guide(old, bridgeReturn))
    c.step(
      dt,
      gas,
      stop,
      turn,
      hand,
      (p) => {
        const h = surface(p)
        return Number.isFinite(h) ? h : old.y
      },
      (p) => Number.isFinite(surface(p)) && this.free(p, false),
      aim,
      reverse,
    )

    if (
      !gas ||
      hand ||
      stop ||
      old.x !== c.p.x ||
      old.z !== c.p.z ||
      this.waiting(old)
    )
      this.stuck = 0
    else if (old === c.p || this.stuck > 0) this.countBlocked(dt)
    const line = W.intersection + W.stop + carSize.length / 2
    if (
      old.y === 0 &&
      ((!this.lights.ns &&
        Math.abs(old.x - W.entry) < 5 &&
        Math.abs(old.z - W.intersection) >= line - W.intersection &&
        Math.abs(c.p.z - W.intersection) < line - W.intersection) ||
        (this.lights.ns &&
          Math.abs(old.z - W.intersection) < 4 &&
          Math.abs(old.x - W.entry) >= line - W.intersection &&
          Math.abs(c.p.x - W.entry) < line - W.intersection))
    )
      this.notify('红灯')
    if (
      c.p.y < 0 &&
      Math.abs(c.p.z - bottom) < 0.2 &&
      Math.abs(c.p.x - W.entry) < 2
    )
      c.bump = 0.26
  }
}

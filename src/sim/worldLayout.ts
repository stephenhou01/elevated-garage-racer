export const floors = [0, -3.6, -7.2, -10.8, -14.4],
  colors = [0, 0xe23b3b, 0x2f6bff, 0xe0a100, 0x2fa36b]
export const W = {
  lane: 3.05,
  width: 6.1,
  rail: 3.2,
  deck: 8.4,
  start: -40,
  end: 220,
  split: 176,
  offLength: 118,
  offWidth: 3.4,
  minR: 18,
  intersection: 196,
  stop: 8.5,
  cross: 6.4,
  entry: 28,
  exit: 36.8,
  top: 158,
  length: 30,
  grade: 0.12,
  ramp: 3.5,
  aisle: 5.6,
  level: 3.6,
  height: 3.2,
  grid: 8.1,
  bay: 2.5,
  depth: 5.3,
  post: 0.6,
  r: 8.4,
  spiral: 3.6,
  garage: { x: 2, z: 104, w: 72, d: 54 },
  lift: { x: 22.4, z: 154.6, w: 1.4, d: 1.6, h: 2.3, door: 0.9 },
  stair: { x: 23.2, z: 158, width: 1.2, run: 0.28, rise: 0.165 },
  services: ['Ground', 'B4'],
  gates: [
    { x: 28, z: 162.4, dir: 1 },
    { x: 36.8, z: 168, dir: -1 },
    { x: 24.6, z: 162.4, dir: 1 },
  ],
  twoWay: true,
  pedestrianLift: true,
}
export const shafts = [
  { x: W.lift.x + 26, z: W.lift.z - 18, sign: 1 },
  { x: 14, z: 118, sign: -1 },
]
export type Point = { x: number; y: number; z: number }
export type Pose = Point & { a: number }
export const clamp = (x: number, l = 0, h = 1) => Math.max(l, Math.min(h, x))
export const dist = (p: Point, q: Point) =>
  Math.hypot(p.x - q.x, p.z - q.z, p.y - q.y)
export function offset(p: Pose, f: number, s = 0) {
  return {
    ...p,
    x: p.x + Math.sin(p.a) * f + Math.cos(p.a) * s,
    z: p.z + Math.cos(p.a) * f - Math.sin(p.a) * s,
  }
}
export const spawn = { x: W.lane / 2, z: -22, y: W.deck, a: 0 }
export const floor = (y: number) => clamp(Math.round(-y / W.level), 0, 4)
const R = W.minR,
  angle = Math.acos((W.entry - spawn.x) / (2 * R)),
  bend = R * (Math.PI + 2 * angle)
const lead =
  (W.offLength -
    bend +
    W.intersection +
    14 -
    W.split -
    2 * R * Math.sin(angle)) /
  2
export function off(s: number): Pose {
  const t = clamp(s - lead, 0, bend),
    a = t < R * angle ? -t / R : t / R - 2 * angle
  const first = t < R * angle
  return {
    x:
      spawn.x +
      R * (first ? Math.cos(a) - 1 : 2 * Math.cos(angle) - 1 - Math.cos(a)),
    z:
      W.split +
      Math.min(s, lead) +
      R * (first ? -Math.sin(a) : 2 * Math.sin(angle) + Math.sin(a)) -
      Math.max(0, s - lead - bend),
    y: W.deck * (1 - s / W.offLength),
    a,
  }
}
export const offPath = Array.from({ length: 237 }, (_, i) => off(i / 2))
export const tau = Math.PI * 2
export function helix(i: number, t: number): Pose {
  const c = shafts[i],
    a = t * tau
  return {
    x: c.x + W.r * Math.sin(a),
    z: c.z - c.sign * W.r * Math.cos(a),
    y: -W.level * (i ? 4 - t : 1 + t),
    a: Math.PI / 2 - c.sign * a,
  }
}
export function entry(z: number) {
  return -clamp((W.top - z) / W.length) * W.level
}
export const parked: Pose[] = [],
  bays: Pose[] = [],
  posts: Point[] = []
for (const y of floors.slice(1)) {
  for (const [j, z] of [107, 118, 154.8].entries())
    for (let k = 0; k < 12; k++) {
      const p = { x: 39.25 + k * W.bay, y, z, a: j ? Math.PI : 0 }
      bays.push(p)
      if ((k + j + floor(y)) % 5 < 2 || k === 10) parked.push(p)
    }
  for (let x = 5; x < 74; x += W.grid)
    for (let z = 108; z < 158; z += W.grid) {
      if (
        shafts.some((c) => Math.hypot(x - c.x, z - c.z) < 11) ||
        (x > 23 && x < 41) ||
        (x > 36 && z < 122) ||
        (x > 36 && z > 146) ||
        (x > 18 && z > 145)
      )
        continue
      posts.push({ x, y, z })
    }
}

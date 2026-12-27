import {
  W,
  offPath,
  offEdges,
  landing,
  entry,
  tau,
  shafts,
  clamp,
  floor,
  floors,
  helix,
  offset,
  type Pose,
  type Point,
  spawn,
} from './worldLayout'
export const bottom = W.top - W.length,
  exitTop = W.gates[1].z - 2
export function nearest(path: Point[], p: Point) {
  let best = Infinity,
    k = 0
  for (let i = 0; i < path.length; i++) {
    const q = path[i],
      d = (q.x - p.x) ** 2 + (q.z - p.z) ** 2 + (q.y - p.y) ** 2
    if (d < best) {
      best = d
      k = i
    }
  }
  return k
}
export function stairs(p: Point) {
  return (
    Math.abs(p.z - (W.stair.z - 0.7)) <= W.stair.width / 2 &&
    p.x <= W.stair.x &&
    p.x >= W.stair.x - 22 * W.stair.run
  )
}
// Same diagonal and vertex order as strip(). Interpolate the actual mesh
// triangles so the tires follow the grade even near the inside rail.
function triangleHeight(a: Point, b: Point, c: Point, p: Point) {
  const bx = b.x - a.x,
    bz = b.z - a.z,
    cx = c.x - a.x,
    cz = c.z - a.z,
    dx = p.x - a.x,
    dz = p.z - a.z,
    det = bx * cz - bz * cx,
    u = (dx * cz - dz * cx) / det,
    v = (bx * dz - bz * dx) / det
  if (u >= -1e-8 && v >= -1e-8 && u + v <= 1 + 1e-8)
    return a.y + u * (b.y - a.y) + v * (c.y - a.y)
}
export function surface(p: Point, foot = false) {
  const { x, y, z } = p
  if (z >= W.split && y > -0.6) {
    for (let i = 1; i < offPath.length; i++) {
      const q = offPath[i]
      if (
        Math.abs(q.z - z) > W.offWidth / 2 + W.offStep ||
        Math.abs(q.x - x) > W.offWidth / 2 + W.offStep ||
        Math.abs(q.y - y) > 0.8
      )
        continue
      const [a, b] = offEdges[i - 1],
        [c, d] = offEdges[i]
      const h = triangleHeight(a, c, b, p) ?? triangleHeight(b, c, d, p)
      if (h !== undefined) return Math.abs(h) < 1e-10 ? 0 : h
    }
  }
  if (y > W.deck - 1 && z >= W.start && z <= W.split && Math.abs(x) <= W.rail)
    return W.deck
  if (y > 1) return NaN
  if (foot && stairs(p)) {
    const f = (W.stair.x - x) / (22 * W.stair.run)
    const h = clamp(Math.round(-y / W.level - f), 0, 3)
    if (Math.abs(y + (h + f) * W.level) < 0.55) return -(h + f) * W.level
  }
  if (y > floors[1] - 0.5) {
    for (const [cx, top] of [
      [W.entry, W.top],
      [W.exit, exitTop],
    ]) {
      if (Math.abs(x - cx) < W.ramp / 2 && z >= top - W.length && z <= top) {
        const h = entry(z - top + W.top)
        if (Math.abs(y - h) < 0.65) return h
      }
    }
    // The approach lanes flank the final straight. Keep the ramp rails
    // solid even where the two surfaces are virtually level.
    if (
      y > -0.65 &&
      z > landing.z &&
      z <= W.apron.end &&
      x >= W.apron.x &&
      x <= W.apron.x + W.apron.width
    ) {
      if (
        y > 0 ||
        (z < landing.z + W.offLength / W.deck &&
          Math.abs(x - landing.x) < W.offWidth / 2 + 0.18)
      )
        return NaN
      return 0
    }
    if (
      y > -0.65 &&
      z >= W.top - (foot ? 6 : 0) &&
      z <= landing.z &&
      x > 4 &&
      x < 58
    )
      return 0
    if (
      y > -0.65 &&
      Math.abs(z - W.intersection) < W.cross / 2 &&
      x > -5 &&
      x < 125
    )
      return 0
  }
  const g = W.garage
  if (x < g.x || x > g.x + g.w || z < g.z || z > g.z + g.d || y > -2.5)
    return NaN
  for (const [i, c] of shafts.entries()) {
    const dx = x - c.x,
      dz = z - c.z,
      r = Math.hypot(dx, dz)
    if (r > W.r + W.spiral / 2) continue
    if (r < W.r - W.spiral / 2) return NaN
    const t = Math.atan2(dx, -dz * c.sign) / tau
    const rev = i ? 4 + y / W.level : -1 - y / W.level
    const h = helix(i, clamp(t + Math.round(rev - t), 0, 3)).y
    if (Math.abs(h - y) < 0.6) return h
    return NaN
  }
  return floors[floor(y)]
}
export function line(a: Pose, b: Pose) {
  const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) * 3)
  return Array.from({ length: n }, (_, k) => ({
    x: a.x + ((b.x - a.x) * k) / n,
    y: a.y + ((b.y - a.y) * k) / n,
    z: a.z + ((b.z - a.z) * k) / n,
    a: Math.atan2(b.x - a.x, b.z - a.z),
  }))
}
const south = (z: number): Pose => ({ x: W.entry, z, y: entry(z), a: Math.PI })
const turn = Array.from({ length: 41 }, (_, k) => {
  const a = (Math.PI * k) / 80
  return {
    ...south(bottom - 6 * Math.sin(a)),
    x: W.entry + 6 * (1 - Math.cos(a)),
    a: Math.PI - a,
  }
})
const spiral = Array.from({ length: 721 }, (_, k) => helix(0, k / 240))
export const route = [
  ...line(spawn, offPath[0]),
  ...offPath.slice(0, -1),
  ...line(landing, south(W.top)),
  ...line(south(W.top), south(bottom)),
  ...turn,
  ...line(turn[40], helix(0, 0)),
  ...spiral,
  ...line(spiral[720], offset(spiral[720], 16)),
]
export function guide(p: Pose, path = route) {
  const k = nearest(path, p),
    q = path[k]
  if (
    Math.hypot(q.x - p.x, q.z - p.z) > 2 ||
    Math.abs(q.y - p.y) > 1 ||
    Math.cos(p.a - q.a) < 0.81
  )
    return
  let j = k
  while (
    j < path.length - 1 &&
    Math.hypot(path[j].x - p.x, path[j].z - p.z) < 2.2
  )
    j++
  if (
    k === path.length - 1 ||
    (j === path.length - 1 && Math.hypot(path[j].x - p.x, path[j].z - p.z) < 1)
  )
    return
  return Math.atan2(path[j].x - p.x, path[j].z - p.z)
}
const up = Array.from({ length: 721 }, (_, k) => helix(1, k / 240))
const right = Array.from({ length: 41 }, (_, k) => {
  const a = (Math.PI * k) / 80
  return {
    x: W.exit - 7 + 7 * Math.sin(a),
    z: shafts[1].z + W.r + 7 * (1 - Math.cos(a)),
    y: floors[1],
    a: Math.PI / 2 - a,
  }
})
const out = { x: W.exit, z: exitTop - W.length, y: floors[1], a: 0 }
export const returnRoute = [
  ...up,
  ...line(up[720], right[0]),
  ...right,
  ...line(right[40], out),
  ...line(out, { ...out, z: exitTop, y: 0 }),
  { ...out, z: exitTop, y: 0 },
]

export const bridgeReturn = offPath
  .slice()
  .reverse()
  .map((p) => ({ ...p, a: p.a + Math.PI }))

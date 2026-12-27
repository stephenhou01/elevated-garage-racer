import { Reflector } from 'three/examples/jsm/objects/Reflector.js'
import type { CameraObstacles } from './cameraObstacles'
import * as T from 'three'
import {
  W,
  helix,
  offPath,
  landing,
  offset,
  colors,
  floors,
  shafts,
  posts,
  bays,
  parked,
  tau,
  type Pose,
} from '../sim/worldLayout'
import { bottom, exitTop } from '../sim/roads'
import {
  batch,
  ground,
  black,
  box,
  cement,
  epoxy,
  flat,
  lamp,
  emitter,
  mesh,
  red,
  road,
  shadow,
  sign,
  slab,
  std,
  steel,
  strip,
  white,
  yellow,
} from './materials'
import { landscape } from './landscape'
import { makeCar } from './car'
import type { Game } from '../sim/game'
function rails(g: T.Group, path: Pose[], width: number, inside = false) {
  strip(g, path, width, inside ? epoxy : road)
  for (const s of [-1, 1]) {
    strip(g, path, 0.114, white, s * (width / 2 - 0.2), 0.005)
    for (let i = 1; i < path.length; i++) {
      const p = path[i - 1],
        q = path[i],
        u = offset(p, 0, s * (width / 2 + 0.09)),
        v = offset(q, 0, s * (width / 2 + 0.09)),
        t = Math.atan2(v.x - u.x, v.z - u.z)
      const x = (u.x + v.x) / 2,
        z = (u.z + v.z) / 2,
        y = (p.y + q.y) / 2
      if (
        inside &&
        Math.abs(x - shafts[p.x > 32 ? 0 : 1].x) < 7.7 &&
        Math.cos(t - Math.PI / 2) > 0.5
      ) {
        const c = shafts[p.x > 32 ? 0 : 1]
        if ((z - c.z) * c.sign < -W.r) continue
      }
      const length = Math.hypot(u.x - v.x, u.z - v.z, u.y - v.y)
      const pitch = Math.asin((u.y - v.y) / length),
        d = length + 0.014
      box(g, cement, x, y + 0.32, z, 0.18, 1.3, d).rotation.set(
        pitch,
        t,
        0,
        'YXZ',
      )
      box(g, inside ? lamp : steel, x, y + 1, z, 0.2, 0.08, d).rotation.set(
        pitch,
        t,
        0,
        'YXZ',
      )
      if (i % 4 === 0)
        box(
          g,
          yellow,
          x - s * 0.1 * Math.cos(t),
          y + 0.65,
          z + s * 0.1 * Math.sin(t),
          0.04,
          0.16,
          d,
        ).rotation.set(pitch, t, 0, 'YXZ')
      if (inside && i % 24 === 0 && s === 1)
        box(g, lamp, p.x, p.y + 2.9, p.z, 1.6, 0.05, 0.16).rotation.y = p.a
    }
  }
}
export function outside(g: T.Group, obstacles: CameraObstacles) {
  const foliage = landscape(g)
  slab(g, ground, 134, -0.22, 60, 180, 275)
  const apron = W.apron
  slab(
    g,
    road,
    apron.x + apron.width / 2,
    0,
    (landing.z + apron.end) / 2,
    apron.width,
    apron.end - landing.z,
  )
  slab(g, ground, 40, -0.28, 285, 530, 240)
  const H = W.deck,
    mid = (W.split + W.start) / 2,
    len = W.split - W.start
  slab(g, road, 0, H, mid, 7, len)
  box(g, cement, 0, H - 0.76, mid, 7, 1.49, len)
  for (let z = W.start; z < W.split; z += 4) {
    flat(g, yellow, 0, H + 0.004, z + 1, 0.12, 2)
    for (const s of [-1, 1]) {
      box(g, steel, s * 3.31, H + 0.49, z, 0.13, 0.77, 0.148)
      box(g, cement, s * 3.35, H + 0.15, z + 2, 0.3, 0.3, 4)
      for (const y of [0.51, 0.75])
        box(g, steel, s * 3.29, H + y, z + 2, 0.18, 0.153, 4)
      box(g, black, s * 3.19, H + 0.73, z, 0.061, 0.145, 0.25)
      box(
        g,
        s < 0 ? stripe : white,
        s * 3.155,
        H + 0.73,
        z,
        0.024,
        0.104,
        0.214,
      )
      box(g, cement, s * 3.17, H + 0.048, z + 2, 0.07, 0.095, 4)
      box(g, steel, s * 3.105, H + 0.003, z + 2, 0.057, 0.005, 4)
      for (let j = 0; j < 8; j++)
        flat(g, black, s * 3.103, H + 0.007, z + 0.07 * j, 0.05, 0.036)
    }
    if (z % 24 === 0) {
      box(g, cement, 0, 3.45, z, 2.35, 6.9, 1.66)
      for (const s of [-1, 1]) {
        const x = s * 3.46
        box(g, steel, x, H + 3.51, z, 0.11, 7.02, 0.11)
        box(
          g,
          steel,
          x - s * 0.893,
          H + 7.19,
          z,
          1.92,
          0.095,
          0.095,
        ).rotation.z = -s * 0.22
        box(g, black, x - s * 1.84, H + 7.39, z, 0.985, 0.106, 0.372)
        box(g, white, x - s * 1.84, H + 7.329, z, 0.9, 0.022, 0.31)
      }
    }
  }
  for (const s of [-1, 1])
    flat(g, white, s * (W.rail - 0.195), H + 0.004, mid, 0.15, len)
  for (const z of [7, 90, 160]) {
    for (const s of [-1, 1])
      box(g, steel, s * 3.45, H + 2.85, z, 0.155, 5.7, 0.155)
    box(g, steel, 0, H + 5.67, z, 7, 0.19, 0.17)
    box(g, black, 0.8, H + 5.49, z, 4.68, 1.56, 0.18)
    sign(
      g,
      '地下停车场   ↗',
      0.8,
      H + 5.49,
      z - 0.096,
      4.63,
      1.51,
      0,
      '#086054',
      'P   •   B1 – B4     /     PARKING',
    )
  }
  rails(g, offPath, W.offWidth)
  slab(g, road, W.entry, 0, (landing.z + 164) / 2, 54, landing.z - 164)
  slab(g, road, 28, -0.014, 161, 13, 6)
  slab(g, road, 22, -0.014, 161, 9, 6)
  slab(g, road, 57, -0.006, W.intersection, 140, W.cross)
  slab(g, cement, 21, -0.038, 154.3, 10, 4.6)
  slab(g, cement, 24.6, -0.038, 157.3, 2.8, 1.4)
  slab(g, cement, 41, -0.04, 162, 5, 8)
  for (let x = -6; x < 124; x += 4)
    if (Math.abs(x - W.entry) > 8)
      flat(g, yellow, x, 0.002, W.intersection, 2, 0.12)
  for (const s of [-1, 1]) {
    flat(g, white, W.entry, 0.004, W.intersection + s * W.stop, 9, 0.26)
    flat(g, white, W.entry + s * W.stop, 0.004, W.intersection, 0.26, W.cross)
    for (let i = -3; i <= 3; i++) {
      flat(g, white, W.entry + i, 0.004, W.intersection + s * 6, 0.48, 3)
      flat(g, white, W.entry + s * 6, 0.004, W.intersection + i, 3, 0.48)
    }
  }
  for (const [x, top] of [
    [W.entry, W.top],
    [W.exit, exitTop],
  ]) {
    const path = [
      { x, y: 0, z: top, a: Math.PI },
      { x, y: floors[1], z: top - W.length, a: Math.PI },
    ]
    strip(g, path, W.ramp, road, 0, 0.005)
    const toe = top - W.length
    box(
      g,
      cement,
      x,
      -0.44 + W.grade * 7.5,
      toe + 7.5,
      W.ramp + 0.3,
      0.29,
      15.15,
    ).rotation.x = -Math.atan(W.grade)
    box(g, black, x, -0.74, toe + 1, 3.35, 0.61, 0.13)
    sign(
      g,
      x === W.entry ? 'B1   ↓   停车场' : '出口   ↑',
      x,
      -0.74,
      toe + (x === W.entry ? 1.07 : 0.93),
      3.25,
      0.54,
      x === W.entry ? Math.PI : 0,
      '#942632',
    )
    for (let j = 3; j < 15; j += 3) {
      box(g, steel, x, -0.68 + j * W.grade, toe + j, 1.61, 0.13, 0.28)
      box(g, lamp, x, -0.76 + j * W.grade, toe + j, 1.5, 0.035, 0.18)
    }
    for (const s of [-1, 1]) {
      const u = x + s * (W.ramp / 2 + 0.1)
      box(g, cement, u, -1.45, top - W.length / 2, 0.2, 5.2, W.length)
      strip(g, path, 0.12, yellow, s * 1.52, 0.016)
      for (let i = 0; i < 10; i++) {
        box(
          g,
          lamp,
          u - s * 0.13,
          0.74 - i * 0.36,
          top - i * 3,
          0.045,
          0.09,
          2.83,
        ).rotation.x = -Math.atan(W.grade)
        for (const dz of [-0.42, 0, 0.42])
          box(
            g,
            stripe,
            u - s * 0.143,
            0.49 - i * 0.36,
            top - i * 3 + dz,
            0.024,
            0.19,
            0.19,
          ).rotation.x = -0.48
        box(
          g,
          black,
          u - s * 0.11,
          0.51 - i * 0.36,
          top - i * 3,
          0.05,
          0.19,
          3.02,
        ).rotation.x = -Math.atan(W.grade)
      }
    }
  }
  box(g, black, W.entry, 2.32, 161.2, W.ramp, 0.24, 0.16)
  for (let i = 0; i < 8; i++)
    box(g, yellow, W.entry - 1.5 + i * 0.43, 2.32, 161.2, 0.22, 0.25, 0.17)
  sign(g, '↓  B1 – B4    2.2 m', W.entry, 2.95, 161.25, 3.8, 0.84, Math.PI)
  sign(
    g,
    'P   地下停车场',
    21,
    2.88,
    163,
    4.4,
    1.6,
    Math.PI,
    '#105189',
    'B1   B2   B3   B4   /   直达 B4 电梯',
  )
  for (const x of [19, 23]) box(g, steel, x, 1.35, 162.9, 0.09, 2.7, 0.1)
  obstacles.collect(g)
  batch(g)
  return foliage
}
function floorSlab(g: T.Group, y: number, n: number, roof = false) {
  const b = W.garage,
    s = new T.Shape()
  s.moveTo(b.x, b.z)
  s.lineTo(b.x + b.w, b.z)
  s.lineTo(b.x + b.w, b.z + b.d)
  s.lineTo(b.x, b.z + b.d)
  s.closePath()
  if (!roof || n > 1)
    for (const c of shafts) {
      const hole = new T.Path()
      hole.absarc(c.x, c.z, W.r + W.spiral / 2, 0, tau, true)
      s.holes.push(hole)
    }
  function cut(x: number, z: number, w: number, d: number) {
    const hole = new T.Path()
    hole.moveTo(x, z)
    hole.lineTo(x, z + d)
    hole.lineTo(x + w, z + d)
    hole.lineTo(x + w, z)
    hole.closePath()
    s.holes.push(hole)
  }
  cut(W.stair.x - 22 * W.stair.run, 156.7, 22 * W.stair.run, 1.199)
  if (roof && n === 1) {
    cut(W.entry - W.ramp / 2, bottom, W.ramp, 29.99)
    cut(W.exit - W.ramp / 2, exitTop - W.length, W.ramp, 21.99)
  }
  const geo = new T.ShapeGeometry(s, 56),
    uv = geo.getAttribute('uv')
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 6, uv.getY(i) / 6)
  const m = roof ? cement : epoxy
  m.side = T.DoubleSide
  mesh(g, geo, m, 0, y, 0).rotation.x = Math.PI / 2
  return geo
}
export function floorMirror(geometry: T.BufferGeometry) {
  // Use the actual slab outline, including both spiral wells and stair opening.
  // Positive clip bias would admit the epoxy itself at grazing angles.
  const mirror = new Reflector(geometry, {
    textureWidth: 512,
    textureHeight: 512,
    clipBias: 0,
    multisample: 0,
  })
  mirror.rotation.x = -Math.PI / 2
  mirror.scale.y = -1
  mirror.visible = false
  mirror.renderOrder = -1
  const mat = mirror.material as T.ShaderMaterial
  mat.transparent = true
  mat.depthWrite = false
  mat.opacity = 0.28
  mat.uniforms.opacity = { value: mat.opacity }
  mat.fragmentShader = mat.fragmentShader
    .replace('uniform vec3 color;', 'uniform float opacity;')
    .replace(
      'vec4( blendOverlay( base.rgb, color ), 1.0 )',
      'vec4( min(base.rgb, vec3(4.)), opacity )',
    )
  return mirror
}

const pipe = new T.CylinderGeometry(1, 1, 1, 12).rotateX(Math.PI / 2)
const fire = std(0xb62719, 0.32, 0.44)
const zinc = std(0x94a4af, 0.33, 0.72)
zinc.roughnessMap = cement.roughnessMap
const stripe = std(0xffc326, 0.22, 0.35)
const contact = shadow.clone()
contact.opacity = 0.72
const beamPlane = new T.PlaneGeometry()
const halo = new T.MeshBasicMaterial({
  map: shadow.map,
  color: 0xc3dcff,
  transparent: true,
  opacity: 0.065,
  blending: T.AdditiveBlending,
  depthWrite: false,
  side: T.DoubleSide,
})
halo.forceSinglePass = true
function services(g: T.Group, y: number) {
  for (const x of [31, 64.9, 69]) {
    const start = W.garage.z + 1
    const end = 157
    const z = (start + end) / 2
    box(g, zinc, x, y + 2.91, z, 0.68, 0.33, end - start)
    for (const [offset, r] of [
      [0.61, 0.058],
      [0.8, 0.036],
    ]) {
      mesh(g, pipe, fire, x + offset, y + 2.86, z).scale.set(r, r, end - start)
    }
    for (let k = start + 1; k < end; k += 2.4) {
      box(g, steel, x, y + 2.91, k, 0.715, 0.36, 0.047)
      box(g, steel, x + 0.68, y + 2.78, k, 0.51, 0.032, 0.048)
      box(g, steel, x + 0.91, y + 2.98, k, 0.022, 0.4, 0.022)
      const nozzle = mesh(g, pipe, fire, x + 0.61, y + 2.77, k)
      nozzle.scale.set(0.028, 0.028, 0.19)
      nozzle.rotation.x = Math.PI / 2
      box(g, steel, x + 0.61, y + 2.67, k, 0.095, 0.021, 0.095)
    }
  }
}
const reflection = new T.MeshBasicMaterial({
  map: shadow.map,
  color: 0xffffff,
  transparent: true,
  opacity: 0.115,
  depthWrite: false,
  blending: T.AdditiveBlending,
})
reflection.map = lampMap()
function lampMap() {
  const el = document.createElement('canvas')
  el.width = 128
  el.height = 128
  const c = el.getContext('2d')!
  c.filter = 'blur(8px)'
  c.fillStyle = 'white'
  c.fillRect(30, 37, 68, 54)
  c.fillRect(24, 57, 80, 14)
  return new T.CanvasTexture(el)
}
export function garage(g: T.Group, n: number, obstacles: CameraObstacles) {
  const b = W.garage,
    y = floors[n],
    m = std(colors[n], 0.42),
    bg = '#' + colors[n].toString(16).padStart(6, '0')
  const slabGeometry = floorSlab(g, y, n)
  services(g, y)
  floorSlab(g, y + W.height, n, true)
  for (const s of [-1, 1]) {
    if (n === 1 && s === 1) {
      for (const [left, right] of [
        [b.x, W.exit - W.ramp / 2],
        [W.exit + W.ramp / 2, b.x + b.w],
      ])
        box(
          g,
          cement,
          (left + right) / 2,
          y + 1.6,
          W.top,
          right - left,
          W.level,
          0.22,
        )
    } else
      box(
        g,
        cement,
        b.x + b.w / 2,
        y + 1.6,
        b.z + b.d / 2 + (s * b.d) / 2,
        b.w,
        W.level,
        0.22,
      )
    box(
      g,
      cement,
      b.x + b.w / 2 + s * 36,
      y + 1.6,
      b.z + b.d / 2,
      0.22,
      3.6,
      54,
    )
    for (let i = 0; i < 18; i++) {
      flat(
        g,
        contact,
        b.x + 2 + i * 4,
        y + 0.002,
        b.z + b.d / 2 + (s * b.d) / 2,
        8,
        1.32,
      )
      flat(
        g,
        contact,
        b.x + b.w / 2 + (s * b.w) / 2,
        y + 0.002,
        b.z + 1.5 + i * 3,
        1.32,
        6,
      )
    }
    box(g, m, b.x + b.w / 2 + s * 35.86, y + 0.86, b.z + b.d / 2, 0.1, 0.58, 54)
  }
  for (const p of posts.filter((p) => p.y === y)) {
    flat(g, contact, p.x, y + 0.003, p.z, 2.65, 2.65)
    box(g, cement, p.x, y + 1.8, p.z, W.post, 3.6, W.post)
    box(g, m, p.x, y + 0.6, p.z, 0.61, 1.2, 0.61)
    for (const s of [-1, 1]) {
      sign(
        g,
        'B' + n,
        p.x,
        y + 1.52,
        p.z + s * 0.313,
        0.58,
        0.49,
        s > 0 ? Math.PI : 0,
        bg,
      )
      box(g, black, p.x + s * 0.258, y + 0.42, p.z, 0.126, 0.84, 0.64)
      for (const h of [0.22, 0.48, 0.74])
        box(g, stripe, p.x + s * 0.258, y + h, p.z, 0.132, 0.115, 0.65)
    }
  }
  for (const p of bays.filter((p) => p.y === y)) {
    for (const s of [-1, 1])
      flat(g, white, p.x + (s * W.bay) / 2, y + 0.006, p.z, 0.1, W.depth)
    flat(g, white, p.x, y + 0.006, p.z - Math.cos(p.a) * 2.6, W.bay, 0.1)
  }
  for (const p of parked.filter((p) => p.y === y)) {
    const car = makeCar(parked.indexOf(p) + 3)
    car.update(p, false)
    g.add(car.g)
  }
  for (const x of [10, 22, 32, 41, 51, 61, 66.9, 71])
    for (let z = 106; z < 157; z += 4.2) {
      if (
        shafts.some((c) => Math.hypot(x - c.x, z - c.z) < 10.4) ||
        (n === 1 && Math.abs(x - W.entry) < 2 && z > bottom)
      )
        continue
      box(g, steel, x, y + 3.08, z, 2.05, 0.18, 0.34)
      for (const s of [-1, 1])
        box(g, lamp, x, y + 2.974, z + s * 0.09, 1.94, 0.048, 0.067)
      flat(g, halo, x, y + 2.86, z, 3.8, 1.85)
      mesh(g, beamPlane, halo, x, y + 2.77, z).scale.set(3.2, 1.26, 1)
      flat(g, reflection, x, y + 0.009, z, 3.55, 3.88)
    }
  for (let x = 6; x < 74; x += W.grid)
    for (let z = 106; z < 157; z += 8.1) {
      if (shafts.some((c) => Math.hypot(x - c.x, z - c.z) < 16)) continue
      flat(g, black, x, y + 0.003, z, 0.021, 8.1)
      if (n !== 1 || z < bottom || x < W.entry - 6 || x > W.exit + 6)
        box(g, cement, x, y + 3.36, z, W.grid, 0.48, 0.39)
    }
  for (const x of [19, 34, W.aisleLeft + W.aisle / 2]) {
    box(g, black, x, y + 2.61, 142, 3.34, 0.75, 0.09)
    box(g, steel, x, y + 3.06, 142, 0.047, 0.29, 0.047)
    box(g, fire, x, y + 1, 157.8, 0.74, 1, 0.19)
    sign(g, '消火栓', x, y + 1.1, 157.699, 0.63, 0.28, 0, '#ab161a')
    box(g, steel, x + 0.27, y + 0.85, 157.676, 0.038, 0.18, 0.04)
    for (const a of [0, Math.PI])
      sign(
        g,
        'B' + n + '    ' + (n === 4 ? '↑  出口' : '↓  B' + (n + 1)),
        x,
        y + 2.61,
        142 - (a === 0 ? 0.052 : -0.052),
        3.25,
        0.67,
        a,
        bg,
      )
  }
  for (const [x, z, a] of [
    [30, 122, Math.PI / 2],
    [61, 128, Math.PI / 2],
    [66, 137, 0],
    [27, 139, Math.PI],
  ]) {
    const arrow = new T.Group()
    g.add(arrow)
    arrow.position.set(x, y + 0.012, z)
    arrow.rotation.y = a
    flat(arrow, white, 0, 0, 0, 0.23, 2.5)
    for (const d of [-1, 1])
      flat(arrow, white, d * 0.32, 0, 0.81, 0.22, 1.16).rotation.set(
        -Math.PI / 2,
        -d * 0.65,
        0,
        'YXZ',
      )
  }
  for (const x of [W.aisleLeft, W.aisleLeft + W.aisle]) {
    flat(g, white, x, y + 0.008, 136, 0.1, 28)
    for (let j = 0; j < 14; j++)
      flat(g, black, x - 0.26, y + 0.009, 123 + j * 2, 0.13, 1.93)
  }
  for (const x of [28, 62])
    for (let k = 0; k < 12; k++)
      box(
        g,
        k % 2 ? black : yellow,
        x - 1.62 + k * 0.295,
        y + 0.022,
        bottom - 0.18,
        0.295,
        0.045,
        0.35,
      )
  for (let k = 0; k < 22; k++)
    box(
      g,
      cement,
      W.stair.x - (k + 0.5) * W.stair.run,
      y + W.level - ((k + 1) * W.level) / 22 - 0.085,
      157.3,
      W.stair.run,
      0.17,
      W.stair.width,
    )
  for (const [i, c] of shafts.entries()) {
    const t = i ? 4 - n : n - 1
    mesh(
      g,
      new T.CylinderGeometry(W.r - W.spiral / 2, W.r - W.spiral / 2, 3.62, 72),
      cement,
      c.x,
      y + 1.8,
      c.z,
    )
    if (n === 4)
      mesh(
        g,
        new T.CylinderGeometry(
          W.r + W.spiral / 2 + 0.1,
          W.r + W.spiral / 2 + 0.1,
          0.36,
          96,
        ),
        epoxy,
        c.x,
        y - 0.19,
        c.z,
      )
    for (let k = 0; k < 72; k++) {
      const a = (k * tau) / 72
      if (Math.cos(a) > 0.66) continue
      const r = W.r + W.spiral / 2 + 0.15
      box(
        g,
        cement,
        c.x + Math.sin(a) * r,
        y + 1.7,
        c.z - c.sign * Math.cos(a) * r,
        0.98,
        3.82,
        0.25,
      ).rotation.y = -c.sign * a
    }
    if (t < 3)
      rails(
        g,
        Array.from({ length: 97 }, (_, j) => helix(i, t + j / 96)),
        W.spiral,
        true,
      )
    for (const a of [0, Math.PI])
      sign(
        g,
        'B' + n + '   ' + (i ? '↑' : '↓'),
        c.x,
        y + 2.56,
        c.z - c.sign * W.r,
        2.86,
        0.68,
        a + Math.PI / 2,
        bg,
      )
  }
  obstacles.collect(g)
  batch(g)
  return slabGeometry
}
export function mechanisms(scene: T.Scene, game: Game) {
  const signals = [0, 1, 2, 3].map((i) => {
    const ns = i % 2 === 0,
      d = i < 2 ? 1 : -1,
      x = W.entry + (ns ? 4.5 : 6) * d,
      z = W.intersection + (ns ? 6 : -4.5) * d
    box(scene, steel, x, 2.45, z, 0.12, 4.9, 0.12)
    box(scene, black, x, 4.35, z, ns ? 0.62 : 0.36, 1.55, ns ? 0.36 : 0.62)
    const lamps = [1, -1].map((s) =>
      mesh(
        scene,
        new T.SphereGeometry(0.205, 14, 10),
        red,
        x + (ns ? 0 : -d * 0.2),
        4.35 + s * 0.4,
        z + (ns ? -d * 0.2 : 0),
      ),
    )
    return { lamps, ns }
  })
  const green = emitter(0x24ffa0, 3),
    stop = emitter(0xff1410, 6)
  const arms = W.gates.map(({ x, z }, i) => {
    const w = i === 2 ? 0.8 : 1.6
    for (const s of [-1, 1])
      box(scene, steel, x + s * w, 0.56, z, 0.22, 1.12, 0.43)
    const pivot = new T.Group()
    scene.add(pivot)
    pivot.position.set(x - w, 1, z)
    box(pivot, white, w, 0, 0, 2 * w, 0.12, 0.08)
    for (let j = 0; j < 6; j++)
      box(pivot, red, ((j + 0.5) * w) / 3, 0, 0, w / 6, 0.124, 0.087)
    const led = box(scene, red, x - w, 1.17, z, 0.17, 0.072, 0.24)
    return { pivot, led }
  })
  const l = W.lift,
    cab = new T.Group()
  scene.add(cab)
  for (const y of floors) {
    if (y === 0 || y === floors[4]) {
      const m = y ? std(colors[4]) : steel
      for (const d of [-1, 1])
        if (y)
          box(scene, m, l.x + 1.85, y + 1.29, 156 + d * 0.65, 0.18, 2.6, 0.2)
      if (y) box(scene, m, l.x + 1.85, y + 2.54, 156, 0.18, 0.28, 1.5)
      if (y)
        sign(
          scene,
          'B4   →   P',
          l.x + 4.6,
          y + 2.38,
          156,
          2.1,
          0.62,
          Math.PI / 2,
          '#19694d',
        )
    }

    for (const s of [-1, 1])
      box(scene, steel, l.x + s * 0.77, y + 1.3, l.z, 0.12, 2.6, 1.8)
    box(scene, steel, l.x, y + 1.3, l.z - 0.86, 1.6, 2.6, 0.1)
    if (y && y !== floors[4])
      box(scene, steel, l.x, y + 1.3, l.z + 0.86, 1.6, 2.6, 0.1)
    else
      sign(
        scene,
        y ? '↑  1F 出口厅' : '▼  直达 B4',
        l.x,
        y + 2.54,
        l.z + 0.93,
        1.85,
        0.51,
        Math.PI,
      )
  }
  box(cab, steel, 0, -0.045, 0, l.w, 0.09, l.d)
  box(cab, lamp, 0, l.h, 0, l.w, 0.05, l.d)
  for (const s of [-1, 1]) {
    box(cab, steel, s * 0.69, 1.16, 0, 0.04, 2.3, 1.6)
    box(cab, black, s * 0.61, 0.85, 0, 0.055, 0.05, 1.4)
  }
  const doors = [-1, 1].map(() =>
    box(cab, steel, 0, 1.15, 0.8, 0.72, 2.3, 0.06),
  )
  box(cab, black, 0, 1.52, -0.81, l.w, 0.51, 0.1)
  sign(cab, '▼   B4     /     1F', 0, 1.51, -0.74, 1.26, 0.36, Math.PI)
  return () => {
    for (const { lamps, ns } of signals) {
      lamps[0].material = game.lights.ns === ns ? black : stop
      lamps[1].material = game.lights.ns === ns ? green : black
    }
    arms.forEach(({ pivot, led }, i) => {
      const gate = game.gates[i]
      if (i === 2) pivot.rotation.y = (gate.open * Math.PI) / 2
      else pivot.rotation.z = (gate.angle * Math.PI) / 180
      led.material = gate.open ? green : stop
    })
    cab.position.set(l.x, game.lift.y, l.z)
    doors.forEach(
      (d, i) =>
        (d.position.x = (i ? 1 : -1) * (0.36 + (game.lift.door * l.door) / 2)),
    )
  }
}

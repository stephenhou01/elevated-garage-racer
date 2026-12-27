import * as T from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import {
  batch,
  black,
  box,
  flat,
  glow,
  lamp,
  emitter,
  shine,
  canvas,
  mesh,
  red,
  shadow,
  sign,
  std,
  steel,
} from './materials'
import { model } from './models'
import type { Pose } from '../sim/worldLayout'
// The supplied mesh combines its exterior emblems with mirrors and exhaust trim.
function removeBadges(geometry: T.BufferGeometry, world: T.Matrix4) {
  const position = geometry.getAttribute('position')
  const point = new T.Vector3()
  const index = geometry.index
  const keep: number[] = []
  for (let i = 0; i < (index?.count ?? position.count); i += 3) {
    const a = index ? index.getX(i) : i
    point.fromBufferAttribute(position, a).applyMatrix4(world)
    if (
      Math.abs(point.x) < 0.2 &&
      ((point.z < -1.45 && point.y > 0.53) ||
        (point.z > 1.95 && point.y > 0.29))
    )
      continue
    keep.push(
      a,
      index ? index.getX(i + 1) : i + 1,
      index ? index.getX(i + 2) : i + 2,
    )
  }
  geometry.setIndex(keep)
}
export const paints = [
  0xc70804, 0x485565, 0xd5dcde, 0xa51d22, 0x234fa1, 0xd19739, 0x202326,
]
const glass = std(0x091522, 0.095, 0.5),
  trim = std(0x08090b, 0.36, 0.35),
  rubber = std(0x090b0e, 0.94),
  darkRed = std(0x480109, 0.2),
  running = emitter(0xff1809, 4.9)
const trafficPaints = [
  0xe5e6de, 0x9ba6b0, 0x102855, 0x323840, 0x09392e, 0x701625, 0xbda98a,
]
const wheel = new T.CylinderGeometry(0.34, 0.34, 0.22, 32),
  hub = new T.CylinderGeometry(0.238, 0.238, 0.23, 32)
function loft(rows: number[][], detail: number) {
  const pos = [],
    idx = [],
    n = detail * 4
  const paths = Array.from({ length: n }, (_, i) => {
    const c = Math.cos((i * Math.PI * 2) / n),
      s = Math.sin((i * Math.PI * 2) / n)
    return new T.CatmullRomCurve3(
      rows.map(
        ([z, w, b, t]) =>
          new T.Vector3(
            w * Math.sign(c) * Math.abs(c) ** 0.48,
            (b + t + (t - b) * Math.sign(s) * Math.abs(s) ** 0.52) / 2,
            z,
          ),
      ),
    )
  })
  const count = rows.length * detail
  for (let i = 0; i <= count; i++)
    for (let j = 0; j < n; j++) {
      const p = paths[j].getPoint(i / count)
      pos.push(p.x, p.y, p.z)
      if (i) {
        const a = i * n + j,
          b = i * n + ((j + 1) % n)
        idx.push(a - n, b - n, a, b - n, b, a)
      }
    }
  for (let j = 1; j < n - 1; j++) {
    const k = n * count
    idx.push(0, j + 1, j, k, k + j, k + j + 1)
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geo.setIndex(idx)
  geo.computeVertexNormals()
  return geo
}
// Bake distant trim into a single vertex-coloured mesh for each body and paint.
const lodCache = new Map<string, T.Mesh>()
const lodMaterial = std(0xffffff, 0.33, 0.45)
lodMaterial.vertexColors = true
function reduced(body: T.Group, key: string, far: boolean) {
  const cached = lodCache.get(key)
  if (cached) return cached.clone()
  const parts: T.BufferGeometry[] = []
  body.traverse((o) => {
    if (!(o instanceof T.Mesh)) return
    if (
      far &&
      o instanceof T.InstancedMesh &&
      o.material !== rubber &&
      o.material !== lamp
    )
      return
    const n = o instanceof T.InstancedMesh ? o.count : 1
    for (let i = 0; i < n; i++) {
      const m = new T.Matrix4()
      if (o instanceof T.InstancedMesh) o.getMatrixAt(i, m)
      else {
        o.updateMatrix()
        m.copy(o.matrix)
      }
      const geo = o.geometry.clone()
      if (!geo.index)
        geo.setIndex(
          Array.from(
            { length: geo.getAttribute('position').count },
            (_, j) => j,
          ),
        )
      geo.applyMatrix4(m)
      geo.deleteAttribute('uv')
      const count = geo.getAttribute('position').count,
        colors = new Float32Array(count * 3)
      for (let j = 0; j < count; j++) o.material.color.toArray(colors, j * 3)
      geo.setAttribute('color', new T.BufferAttribute(colors, 3))
      parts.push(geo)
    }
  })
  const res = new T.Mesh(mergeGeometries(parts), lodMaterial)
  lodCache.set(key, res)
  return res.clone()
}
// Share a stripped exterior across close traffic. Keep interior, badges and
// brake hardware out of the traffic draw list.
let coupe: T.Group | undefined
const waiting: ((source: T.Group) => void)[] = []
function shareCoupe(root: T.Group) {
  coupe = root.clone()
  const shell = coupe.getObjectByName('main')
  const modelRoot = coupe.getObjectByName('RootNode')
  if (!shell || !modelRoot) {
    coupe = undefined
    return
  }
  for (const part of shell.children.slice()) {
    if (
      ![
        'body',
        'glass',
        'leds',
        'lights',
        'lights_red',
        'plastic_gray',
        'metal',
        'carbon_fibre_trim',
        'carbon fibre',
        'interior_dark',
        'grills',
        'trim',
        'chrome',
      ].includes(part.name)
    )
      shell.remove(part)
  }
  for (const child of modelRoot.children.slice()) {
    if (child.name === 'steering_wheel') child.removeFromParent()
    if (child.name.startsWith('wheel_')) {
      for (const part of child.children.slice())
        if (part.name !== 'tire' && !part.name.startsWith('rim_'))
          child.remove(part)
    }
  }
  for (const ready of waiting.splice(0)) ready(coupe)
}
const templates = new Map<number, T.Group>()
export function makeCar(id: number, hero = false) {
  const type = id % 4,
    key = hero ? -1 : type
  const g = new T.Group(),
    paint = new T.MeshPhysicalMaterial({
      color: hero ? paints[0] : trafficPaints[id % trafficPaints.length],
      metalness: 0.65,
      roughness: 0.24,
      clearcoat: 0.99,
      clearcoatRoughness: 0.105,
    })
  let body = templates.get(key)
  if (!body) {
    body = new T.Group()
    const h = [1.32, 1.46, 1.65, 1.72][type],
      back = type === 3 ? -2.16 : type === 2 ? -2 : -1.78
    mesh(
      body,
      loft(
        [
          [-2.35, 0.74, 0.39, 0.81],
          [-2.29, 0.875, 0.24, 0.92],
          [-2.13, 0.922, 0.19, 0.966],
          [-1.48, 0.925, 0.18, 1],
          [-0.32, 0.9, 0.17, 0.942],
          [1.35, 0.923, 0.18, 0.925],
          [2.05, 0.9, 0.21, 0.817],
          [2.32, 0.801, 0.235, 0.685],
          [2.36, 0.69, 0.32, 0.62],
        ],
        hero ? 18 : 5,
      ),
      paint,
    )
    mesh(
      body,
      loft(
        [
          [back, 0.744, 0.885, 0.963],
          [back + 0.31, 0.792, 0.85, 1.09],
          [type >= 2 ? -1.42 : -0.8, 0.751, 0.86, h - 0.035],
          [-0.39, 0.743, 0.86, h],
          [0.31, 0.738, 0.835, h - 0.042],
          [1.18, 0.816, 0.82, 0.91],
        ],
        hero ? 14 : 5,
      ),
      glass,
    )
    mesh(
      body,
      loft(
        [
          [type >= 2 ? -1.52 : -0.964, 0.67, h - 0.082, h - 0.063],
          [-0.61, 0.712, h - 0.066, h + 0.005],
          [0.15, 0.69, h - 0.064, h - 0.003],
          [0.416, 0.65, h - 0.087, h - 0.046],
        ],
        hero ? 8 : 4,
      ),
      paint,
    )
    // Rounded radiator opening, lower splitter and horizontal grille vanes.
    mesh(
      body,
      new RoundedBoxGeometry(1.08, 0.295, 0.115, 2, 0.056),
      trim,
      0,
      0.43,
      2.322,
    )
    for (let j = 0; j < 4; j++)
      box(body, steel, 0, 0.348 + j * 0.05, 2.383, 0.89, 0.008, 0.01)
    mesh(
      body,
      new RoundedBoxGeometry(1.62, 0.061, 0.195, 2, 0.028),
      trim,
      0,
      0.238,
      2.23,
    )
    for (const s of [-1, 1]) {
      mesh(
        body,
        new RoundedBoxGeometry(0.53, 0.146, 0.125, 2, 0.058),
        glass,
        s * 0.564,
        0.618,
        2.289,
      ).rotation.y = s * 0.19
      for (let j = 0; j < 2; j++)
        mesh(
          body,
          new T.SphereGeometry(0.053, 10, 6),
          lamp,
          s * (0.48 + j * 0.14),
          0.598,
          2.354 - j * 0.022,
        )
      box(body, steel, s * 0.802, 0.935, -0.08, 0.015, 0.019, 1.62)
      const pillar = (
        x: number,
        z: number,
        w: number,
        d: number,
        angle: number,
        m: T.Material,
      ) => {
        const o = box(body!, m, s * x, (h + 0.88) / 2, z, w, h - 0.83, d)
        o.rotation.x = angle
        o.rotation.z = s * 0.19
      }
      pillar(0.768, -0.14, 0.064, 0.083, 0, black)
      pillar(
        0.74,
        type >= 2 ? -1.62 : -1.16,
        0.116,
        0.21,
        type >= 2 ? 0.45 : 0.89,
        paint,
      )
      pillar(0.743, 0.753, 0.085, 0.08, -0.94, paint)
      box(body, trim, s * 0.902, 0.222, 0, 0.055, 0.091, 2.15)
      box(body, steel, s * 0.905, 0.8, -0.43, 0.024, 0.025, 0.195)
      box(body, trim, s * 0.845, 1, 0.685, 0.24, 0.048, 0.066)
      mesh(
        body,
        new RoundedBoxGeometry(0.245, 0.112, 0.165, 2, 0.05),
        paint,
        s * 0.941,
        1.048,
        0.68,
      )
      for (const z of [-1.39, 1.39]) {
        mesh(body, wheel, rubber, s * 0.83, 0.34, z).rotation.z = Math.PI / 2
        mesh(body, hub, trim, s * 0.832, 0.34, z).rotation.z = Math.PI / 2
        for (let k = 0; k < 7; k++) {
          const a = (k * Math.PI) / 7
          box(body, steel, s * 0.952, 0.34, z, 0.012, 0.42, 0.032).rotation.x =
            a
        }
      }
      box(body, lamp, s * 0.57, 0.643, 2.335, 0.46, 0.046, 0.035).rotation.y =
        s * 0.16
      box(body, trim, s * 0.56, 0.328, 2.335, 0.414, 0.13, 0.04)
      box(
        body,
        darkRed,
        s * 0.595,
        0.752,
        -2.328,
        0.565,
        0.14,
        0.078,
      ).rotation.y = s * 0.134
      for (let k = 0; k < 5; k++)
        box(
          body,
          running,
          s * (0.48 + k * 0.073),
          0.735,
          -2.382 + k * 0.009,
          0.042,
          0.08,
          0.017,
        ).rotation.z = s * 0.4
      box(body, red, s * 0.69, 0.401, -2.34, 0.22, 0.019, 0.024)
      mesh(
        body,
        new RoundedBoxGeometry(0.27, 0.095, 0.114, 2, 0.04),
        steel,
        s * 0.617,
        0.261,
        -2.312,
      )
      box(body, black, s * 0.617, 0.26, -2.375, 0.219, 0.058, 0.01)
    }
    mesh(
      body,
      new RoundedBoxGeometry(1.57, 0.196, 0.16, 3, 0.077),
      trim,
      0,
      0.284,
      -2.265,
    )
    box(body, trim, 0, 0.542, -2.356, 0.562, 0.19, 0.018)
    box(body, trim, 0, 0.8, -2.359, 1.52, 0.08, 0.018)
    box(body, trim, 0, 0.937, -2.234, 1.627, 0.033, 0.158)
    for (let i = -3; i <= 3; i++)
      box(body, trim, i * 0.111, 0.215, -2.284, 0.022, 0.118, 0.2)
    box(body, steel, 0, 0.716, -2.379, 0.096, 0.034, 0.01).rotation.z = 0.21
    if (hero) {
      for (let i = 0; i < 8; i++)
        box(
          body,
          trim,
          0,
          1.014 + i * 0.046,
          -1.613 + i * 0.1,
          1.3,
          0.006,
          0.006,
        )
      for (const s of [-1, 1])
        box(body, black, s * 0.37, 1, -0.22, 0.39, 0.44, 0.2)
    }
    batch(body)
    templates.set(key, body)
  }
  const copy = body.clone()
  copy.traverse((o) => {
    if (o instanceof T.Mesh && o.material instanceof T.MeshPhysicalMaterial)
      o.material = paint
  })
  if (hero) g.add(copy)
  else {
    const lod = new T.LOD()
    lod.addLevel(copy, 0)
    for (const d of [18, 47])
      lod.addLevel(
        reduced(copy, [type, id % trafficPaints.length, d].join('-'), d > 40),
        d,
      )
    g.add(lod)
  }
  const bar = emitter(0xff1815, 5)
  box(g, bar, 0, 0.807, -2.383, 1.58, 0.031, 0.018)
  const brake = box(g, red, 0, 1.347, -0.994, 0.478, 0.024, 0.016)
  for (const s of [-1, 1]) {
    box(g, bar, s * 0.81, 0.772, -2.33, 0.024, 0.087, 0.026).rotation.z =
      -s * 0.4
    if (hero) {
      const o = mesh(
        g,
        new T.PlaneGeometry(1.15, 0.36),
        glow,
        s * 0.62,
        0.786,
        -2.41,
      )
      o.rotation.y = Math.PI
      flat(g, glow, s * 0.65, 0.015, -2.36, 0.68, 1.65)
    }
  }
  flat(g, shadow, 0, 0.013, 0, 3.7, 7.95)
  flat(g, shadow, 0, 0.017, 0, 2.8, 6.4)
  sign(
    g,
    hero ? 'B4 · 076' : 'EG · ' + (137 + id * 7),
    0,
    0.54,
    -2.37,
    0.48,
    0.146,
    0,
    '#111924',
  )
  if (!hero) g.scale.set(1, 1, [1, 0.91, 1, 0.97][type])
  const door = new T.Group()
  if (hero) {
    door.position.set(-0.899, 0.65, 0.66)
    g.add(door)
    box(door, paint, 0, 0, -0.5, 0.043, 0.604, 1.02)
    box(door, glass, 0.064, 0.453, -0.5, 0.038, 0.336, 0.96).rotation.z = -0.31
    box(door, steel, -0.029, 0.144, -0.87, 0.03, 0.024, 0.145)
  }
  const sprung = new T.Group()
  const reverse = new T.Group()
  reverse.name = 'reverse-lights'
  let tail: T.MeshStandardMaterial | undefined
  if (hero) {
    const fallback = new T.Group()
    fallback.add(...g.children.slice())
    g.add(sprung)
    sprung.add(fallback, reverse)
    const white = emitter(0xf4fcff, 4)
    const cone = shine.clone()
    cone.map = canvas(128, 256, (c) => {
      for (let row = 0; row < 256; row++) {
        const t = row / 256,
          radius = 12 + 52 * t
        const fade = Math.sin(Math.PI * t) ** 0.85
        const edge = c.createLinearGradient(64 - radius, row, 64 + radius, row)
        edge.addColorStop(0, '#ffffff00')
        edge.addColorStop(0.5, 'white')
        edge.addColorStop(1, '#ffffff00')
        c.globalAlpha = fade
        c.fillStyle = edge
        c.fillRect(0, row, 128, 1)
      }
    })
    cone.opacity = 0.18
    for (const side of [-1, 1])
      flat(g, cone, side * 1, 0.026, 6.4, 4.25, 9).rotation.set(
        -Math.PI / 2,
        side * 0.09,
        0,
        'YXZ',
      )
    for (const side of [-1, 1])
      box(reverse, white, side * 0.44, 0.58, -2.39, 0.16, 0.046, 0.025)
    paint.envMapIntensity = 0.83
    paint.metalness = 0.56
    paint.roughness = 0.23
    model('gt', (root) => {
      root.traverse((o) => {
        if (!(o instanceof T.Mesh)) return
        if (o.name === 'body') o.material = paint
        if (o.name === 'yellow_trim') o.visible = false
        if (o.name === 'glass') {
          o.material = glass.clone()
          o.material.transparent = true
          o.material.opacity = 0.53
        }
        if (o.name === 'chrome') removeBadges(o.geometry, o.matrixWorld)
        if (
          o.material.name === 'metal_gray' ||
          o.material.name === 'metal_chrome'
        )
          o.material = steel
        if (o.name === 'steering_centre' || o.name.startsWith('centre'))
          o.material = trim
        if (o.name === 'lights' || o.name === 'leds') o.material = white
        if (o.name === 'lights_red' || o.name === 'brakes') {
          tail ??= std(0x8a0202, 0.19, 0.24)
          tail.emissiveIntensity = 5
          tail.onBeforeCompile = white.onBeforeCompile
          o.material = tail
        }
      })
      fallback.visible = false
      reverse.clear()
      const rearGlow = glow.clone()
      rearGlow.opacity = 0.32
      for (const side of [-1, 1]) {
        mesh(
          reverse,
          new T.SphereGeometry(0.039, 16, 10),
          white,
          side * 0.773,
          0.89,
          -2.145,
        )
        flat(g, rearGlow, side * 0.76, 0.015, -2.13, 0.45, 0.8)
        for (const axle of [-1.5, 1.18])
          flat(g, shadow, 0.82 * side, 0.009, axle, 0.85, 1.3)
      }
      box(sprung, trim, 0, 0.717, -2.242, 0.462, 0.137, 0.086)
      sign(sprung, 'B4 · 076', 0, 0.717, -2.288, 0.44, 0.122, 0, '#101823')
      flat(g, shadow, 0, 0.013, 0, 3.9, 7.6)
      flat(g, shadow, 0, 0.017, 0, 2.85, 6.1)
      shareCoupe(root)
      // Keep all four hubs on the road while the chassis pivots above them.
      const hubs = root.clone(false)
      for (const name of ['wheel_rr', 'wheel_rl', 'wheel_fr', 'wheel_fl']) {
        const axle = root.getObjectByName(name)
        if (axle) hubs.attach(axle)
      }
      g.add(hubs)
      sprung.add(root)
    })
  }
  if (!hero && type === 1 && typeof document !== 'undefined') {
    const ready = (source: T.Group) => {
      const near = source.clone()
      near.traverse((o) => {
        if (!(o instanceof T.Mesh)) return
        if (o.name === 'body') o.material = paint
        if (o.name === 'lights_red') o.material = bar
        if (o.name === 'grills') o.material = trim
      })
      const detailed = new T.Group()
      detailed.add(near)
      flat(detailed, shadow, 0, 0.012, 0, 3.8, 7.4)
      flat(detailed, shadow, 0, 0.016, 0, 2.8, 6.2)
      sign(
        detailed,
        'EG · ' + (137 + id * 7),
        0,
        0.717,
        -2.288,
        0.44,
        0.122,
        0,
        '#101823',
      )
      const other = new T.Group()
      other.add(...g.children.slice())
      const levels = new T.LOD()
      levels.addLevel(detailed, 0)
      levels.addLevel(other, 17, 0.1)
      levels.name = 'traffic-coupe'
      g.add(levels)
    }
    if (coupe) ready(coupe)
    else waiting.push(ready)
  }
  return {
    g,
    paint,
    body: sprung,
    door,
    update(p: Pose, stopping: boolean, pitch = 0, reversing = false) {
      reverse.visible = reversing
      if (tail)
        tail.emissive.setRGB(
          stopping ? 1.85 : 0.98,
          stopping ? 0.023 : 0.002,
          0.005,
        )
      g.position.set(p.x, p.y + 0.015, p.z)
      g.rotation.set(-pitch, p.a, 0, 'YXZ')
      brake.visible = stopping
      bar.color
        .setHex(stopping ? 0xff3322 : 0xff160c)
        .multiplyScalar(stopping ? 8 : 4.9)
    },
  }
}

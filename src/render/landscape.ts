import * as T from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { W } from '../sim/worldLayout'
import {
  bark,
  box,
  canvas,
  cement,
  lit,
  mesh,
  rand,
  range,
  rock,
  std,
} from './materials'
export function sky(indoor = false) {
  const map = canvas(2048, 1024, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 1024)
    for (const [y, col] of (indoor
      ? [
          [0, '#364355'],
          [0.5, '#657382'],
          [1, '#232932'],
        ]
      : [
          [0, '#132f5c'],
          [0.32, '#4974a0'],
          [0.435, '#a7bed1'],
          [0.485, '#ffcd9e'],
          [0.51, '#ffc799'],
          [0.55, '#646170'],
          [1, '#151d27'],
        ]) as [number, string][])
      g.addColorStop(y, col)
    c.fillStyle = g
    c.fillRect(0, 0, 2048, 1024)
    if (indoor) {
      for (let i = 0; i < 18; i++) {
        c.fillStyle = '#ffffff'
        c.fillRect(i * 117, 145, 19, 245)
      }
      return
    }
    for (let i = 0; i < 280; i++) {
      const x = rand() * 2048,
        y = range(320, 485)
      for (let k = 0; k < 18; k++) {
        c.fillStyle = rand() > 0.4 ? '#ffdbb214' : '#fff1e50c'
        c.beginPath()
        c.ellipse(
          x + range(-52, 52),
          y + range(-4, 4),
          range(6, 62),
          range(0.6, 4),
          -0.04,
          0,
          Math.PI * 2,
        )
        c.fill()
      }
    }
    const sun = c.createRadialGradient(1476, 467, 0, 1476, 467, 164)
    sun.addColorStop(0, '#ffffed')
    sun.addColorStop(0.047, '#fffada')
    sun.addColorStop(0.06, '#ffda97')
    sun.addColorStop(0.26, '#ffaf5f77')
    sun.addColorStop(1, '#ffc16500')
    c.fillStyle = sun
    c.fillRect(0, 0, 2048, 1024)
    for (let i = 0; i < 190; i++) {
      const h = rand() * 28
      c.fillStyle = '#3e4858'
      c.fillRect(rand() * 2048, 516 - h, rand() * 18, h + 15)
    }
  })
  map.mapping = T.EquirectangularReflectionMapping
  return map
}
export const wind = { value: 0 }
function trees(g: T.Group) {
  const leaves = std(0xffffff, 0.88)
  leaves.map = canvas(512, 512, (c) => {
    function branch(x: number, y: number, a: number, l: number, n: number) {
      const u = x + Math.sin(a) * l,
        v = y - Math.cos(a) * l
      c.strokeStyle =
        n > 1
          ? '#433e26'
          : ['#456029', '#74933f', '#325439', '#859547', '#2b482d'][
              Math.floor(rand() * 5)
            ]
      c.lineWidth = n * 0.78 + 1.4
      c.beginPath()
      c.moveTo(x, y)
      c.lineTo(u, v)
      c.stroke()
      if (n > 0)
        for (let i = -1; i <= 1; i++)
          branch(u, v, a + i * range(0.38, 1.24), l * range(0.54, 0.8), n - 1)
      else
        for (let i = 0; i < 7; i++) {
          c.fillStyle = c.strokeStyle
          c.beginPath()
          c.ellipse(
            u + range(-9, 9),
            v + range(-7, 7),
            range(2, 6),
            range(1, 3),
            rand() * 3,
            0,
            7,
          )
          c.fill()
        }
    }
    for (let j = 0; j < 7; j++)
      branch(256, 497, (j - 3) * 0.24, range(98, 142), 5)
  })
  leaves.onBeforeCompile = (shader) => {
    shader.uniforms.windTime = wind
    shader.vertexShader =
      'uniform float windTime;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
 #include <begin_vertex>
 transformed.x+=.065*sin(windTime+instanceMatrix[3].z+position.y*.8);
 `,
      )
  }
  leaves.alphaTest = 0.37
  leaves.side = T.DoubleSide
  const trunks = [],
    crowns = []
  trunks.push(
    new T.CylinderGeometry(0.073, 0.229, 9.5, 12).translate(0, 4.75, 0),
  )
  for (let i = 0; i < 25; i++) {
    const a = i * 2.4,
      y = 3.9 + i * 0.229,
      r = range(1.35, 2.48) * (1 - i * 0.019)
    const o = new T.PlaneGeometry(r * 1.64, r * 1.76, 2, 2)
    o.rotateX(0.85 + rand() * 0.5)
      .translate(0, y + 0.55, r * 0.85)
      .rotateY(a)
    crowns.push(o)
    crowns.push(
      new T.PlaneGeometry(r * 1.55, r * 1.47)
        .translate(0, y + 0.96, r * 0.86)
        .rotateY(a + 0.28),
    )
    trunks.push(
      new T.CylinderGeometry(0.021, 0.073, r * 1.16, 5)
        .rotateX(1.12)
        .translate(0, y + 0.22, r * 0.48)
        .rotateY(a),
    )
  }
  const locations = []
  for (let i = 0; i < 25; i++) {
    const z = -43 + i * 9.6
    locations.push(
      [-6.45, 10.1, z, range(0.88, 1.24)],
      [z + 4 > W.split ? 12 : 6.5, 0, z + 4, range(0.93, 1.04)],
    )
    for (let j = 0; j < 3; j++) {
      const x = range(10, 40)
      locations.push([
        -x,
        mountain(x, z) - 1,
        z + rand() * 8,
        range(0.73, 1.25),
      ])
    }
  }
  for (let j = 0; j < 16; j++)
    for (const z of [185, 207])
      locations.push([48 + j * 9, 0, z + rand() * 2, range(0.68, 1.04)])
  for (const x of [15, 47])
    for (let z = 151; z < 188; z += 9) locations.push([x, 0, z, 1])
  const dummy = new T.Object3D()
  const foliage = new T.InstancedMesh(
      mergeGeometries(crowns),
      leaves,
      locations.length,
    ),
    wood = new T.InstancedMesh(mergeGeometries(trunks), bark, locations.length)
  locations.forEach(([x, y, z, k], i) => {
    dummy.position.set(x, y, z)
    dummy.scale.setScalar(k)
    dummy.rotation.y = 6 * rand()
    dummy.updateMatrix()
    wood.setMatrixAt(i, dummy.matrix)
    foliage.setMatrixAt(i, dummy.matrix)
    foliage.setColorAt(
      i,
      new T.Color().setHSL(range(0.17, 0.28), 0.19, range(0.43, 0.83)),
    )
  })
  for (const o of [foliage, wood]) {
    o.castShadow = o.receiveShadow = true
    g.add(o)
  }
  return foliage
}
function mountain(x: number, z: number) {
  const peak = Math.max(
    ...[
      [62, 90, 54],
      [48, 10, 41],
      [70, 170, 47],
    ].map(([u, v, h]) => h - Math.hypot((u - x) * 0.55, (v - z) * 0.43)),
  )
  return (
    10.1 +
    Math.max(0, peak - 10.1) * Math.min(1, (x - 6) / 23) +
    Math.sin(x * 1.43 + z * 0.16) * 0.75 +
    Math.sin(z * 0.38 + x * 0.66)
  )
}
export function landscape(g: T.Group) {
  const geo = new T.PlaneGeometry(84, 260, 162, 418),
    pos = geo.getAttribute('position'),
    uv = geo.getAttribute('uv')
  const colors = []
  for (let i = 0; i < pos.count; i++) {
    const z = pos.getY(i) + 67,
      x = 48 + pos.getX(i),
      y = mountain(x, z) + range(-0.36, 0.36)
    pos.setXYZ(i, -x + Math.sin(y * 5) * 0.28, y, z)
    uv.setXY(
      i,
      (z + x * 0.37) / 12,
      (y + x * 0.33 + Math.sin(z * 0.26) * 0.28) / 10,
    )
    const k = 0.8 + 0.14 * Math.sin(y * 5) + range(-0.09, 0.12)
    colors.push(k, k, k)
  }
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  rock.vertexColors = true
  rock.side = T.DoubleSide
  geo.computeVertexNormals()
  mesh(g, geo, rock)
  for (let z = -44; z < 196; z += 4) {
    box(g, cement, -6.32, 5.15, z, 1, 10.3, 4)
    box(g, cement, -6.34, 10.36, z, 1.23, 0.14, 4)
  }
  const foliage = trees(g)
  const towers = [0x485977, 0x687689, 0x5a6173, 0x7f838b].map((c) =>
    std(c, 0.36, 0.46),
  )
  const windows = lit(0xffd594),
    strips = std(0x354458, 0.26, 0.38)
  for (let i = 0; i < 82; i++) {
    const x = range(64, 232),
      z = range(-120, 370),
      w = range(8, 22),
      h = range(13, 64)
    if (z > 175 && z < 216 && x < 128) continue
    box(g, towers[i % 4], x, h / 2, z, w, h, w)
    box(g, strips, x, h, z, w * 0.75, 3, w * 0.75)
    for (let j = 4; j < h; j += 3.45) {
      box(g, strips, x, j, z, w + 0.15, 0.65, w + 0.15)
      for (let k = 0; k < 2; k++)
        box(
          g,
          windows,
          x - w * 0.5 - 0.1,
          j,
          z + range(-0.42, 0.42) * w,
          0.09,
          0.47,
          range(0.8, 3),
        )
    }
  }
  return foliage
}

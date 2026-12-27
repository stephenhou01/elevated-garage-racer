import * as T from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { W } from '../sim/worldLayout'
import {
  bark,
  box,
  canvas,
  cement,
  art,
  mesh,
  rand,
  range,
  rock,
  std,
} from './materials'
import { model } from './models'
export function sky(indoor = false) {
  const map = canvas(1024, 512, (c) => {
    const gradient = c.createLinearGradient(0, 0, 0, 512)
    gradient.addColorStop(0, indoor ? '#364355' : '#4974a0')
    gradient.addColorStop(0.5, indoor ? '#657382' : '#cee4fc')
    gradient.addColorStop(1, indoor ? '#232932' : '#72765b')
    c.fillStyle = gradient
    c.fillRect(0, 0, 1024, 512)
    if (indoor) {
      c.fillStyle = '#ffffff'
      for (let i = 0; i < 18; i++) c.fillRect(i * 58, 72, 10, 123)
    }
  })
  map.mapping = T.EquirectangularReflectionMapping
  return map
}
export const wind = { value: 0 }
function trees(g: T.Group) {
  const leaves = std(0xa09776, 0.88)
  leaves.map = art('bough')
  leaves.map.repeat.x = 0.5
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
    new T.CylinderGeometry(0.038, 0.154, 9.5, 12).translate(0, 4.75, 0),
  )
  for (let i = 0; i < 34; i++) {
    const a = i * 2.4,
      y = 3.25 + i * 0.18,
      r = range(1.05, 1.78) * (1 - i * 0.019)
    const o = new T.PlaneGeometry(r * 1.3, r * 1.68, 2, 2)
    o.rotateX(1.15 + rand() * 0.73)
      .translate(0, y + 0.55, r * 0.68)
      .rotateY(a)
    crowns.push(o)
    // Tilt a second spray off the branch so needles retain volume at eye level.
    crowns.push(
      o
        .clone()
        .rotateY(-a)
        .translate(0, -y, -r * 0.68)
        .rotateX(-0.84)
        .translate(0, y + 0.22, r * 0.62)
        .rotateY(a + 0.07),
    )
    trunks.push(
      new T.CylinderGeometry(0.009, 0.033, r * 1.16, 5)
        .rotateX(1.12)
        .translate(0, y + 0.22, r * 0.48)
        .rotateY(a),
    )
  }
  const locations = []
  for (let i = 0; i < 25; i++) {
    const z = -43 + i * 9.6
    locations.push(
      [-6.65, 10.1, z, range(0.8, 1.08)],
      [z + 4 > W.split ? 12 : 6.5, 0, z + 4, range(1.18, 1.42)],
    )
    for (let j = 0; j < 3; j++) {
      const x = range(14, 48)
      locations.push([-x, mountain(x, z) - 1, z, range(0.73, 1.25)])
    }
  }
  for (let j = 0; j < 16; j++)
    for (const z of [185, 207])
      locations.push([48 + j * 9, 0, z + rand() * 2, range(0.68, 1.04)])
  for (const x of [15, 47])
    for (let z = 151; z < 188; z += 9) locations.push([x, 0, z, 1])
  for (let z = -46; z < 176; z += 4.8)
    for (let j = 0; j < 2; j++)
      locations.push([range(12, 38), 0, z + rand() * 3, range(0.85, 1.55)])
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
  // Photographic outer sprays around the radial branches and bark core.
  for (let i = 0; i < 3; i++) {
    const mat = std(0xffffff, 0.96)
    mat.map = art('fir' + (3 + i))
    mat.alphaTest = 0.45
    mat.side = T.DoubleSide
    const geo = mergeGeometries(
      [0, 1, 2].map((j) =>
        new T.PlaneGeometry(4.15, 10.8, 2, 1)
          .translate(0, 5.4, 0)
          .rotateY((j * Math.PI) / 3),
      ),
    )
    const trees = new T.InstancedMesh(
      geo,
      mat,
      Math.ceil((locations.length - i) / 3),
    )
    for (let j = i; j < locations.length; j += 3) {
      wood.getMatrixAt(j, dummy.matrix)
      trees.setMatrixAt((j - i) / 3, dummy.matrix)
    }
    trees.castShadow = trees.receiveShadow = true
    g.add(trees)
  }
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
  const outcrops = Array.from({ length: 185 }, (_, i) => {
    const x = i % 3 ? range(8, 39) : range(8.7, 10),
      z = range(-45, 193)
    return new T.Matrix4().compose(
      new T.Vector3(-x, mountain(x, z) - 0.85, z),
      new T.Quaternion().setFromEuler(new T.Euler(0.15, rand() * 6, 0.12)),
      new T.Vector3(17, 24, 17).multiplyScalar(range(0.65, 1.32)),
    )
  })
  for (let z = -45; z < 193; z += 1.65) {
    for (let j = 0; j < 4; j++) {
      const k = j === 0 ? range(5.5, 11) : range(0.9, 3.6)
      outcrops.push(
        new T.Matrix4().compose(
          new T.Vector3(-range(6.3, 7.5), 10.28, z + rand() * 1.6),
          new T.Quaternion().setFromEuler(new T.Euler(0.09, rand() * 6, 0.18)),
          new T.Vector3(k, k * range(0.65, 1.2), k),
        ),
      )
    }
  }
  model('rock', (root) => {
    const mat = rock.clone()
    mat.vertexColors = false
    root.updateMatrixWorld()
    root.traverse((o) => {
      if (!(o instanceof T.Mesh)) return
      const rocks = new T.InstancedMesh(o.geometry, mat, outcrops.length)
      outcrops.forEach((m, i) =>
        rocks.setMatrixAt(i, m.multiply(o.matrixWorld)),
      )
      rocks.castShadow = rocks.receiveShadow = true
      g.add(rocks)
    })
  })
  return foliage
}

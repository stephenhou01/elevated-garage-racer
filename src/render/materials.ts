import * as T from 'three'
export let seed = 491
export function rand() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
  return seed / 4294967296
}
export const range = (a: number, b: number) => a + rand() * (b - a)
export function canvas(
  w: number,
  h: number,
  draw: (c: CanvasRenderingContext2D) => void,
) {
  const el = document.createElement('canvas')
  el.width = w
  el.height = h
  draw(el.getContext('2d')!)
  const map = new T.CanvasTexture(el)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  return map
}
export const std = (color: number, roughness = 0.7, metalness = 0) =>
  new T.MeshStandardMaterial({ color, roughness, metalness })
export const lit = (color: number) =>
  new T.MeshBasicMaterial({ color, toneMapped: false })
function texture(
  kind: string,
  color: number,
  rough: number,
  bump: number,
  rx = 1,
  ry = 1,
) {
  const n = 1024
  const map = canvas(n, n, (c) => {
    c.fillStyle = '#999'
    c.fillRect(0, 0, n, n)
    for (let d = 4; d <= 512; d *= 2) {
      const el = document.createElement('canvas')
      el.width = d
      el.height = kind === 'rock' ? d * 2 : kind === 'bark' ? d / 4 : d
      const a = el.getContext('2d')!,
        pixels = a.createImageData(el.width, el.height)
      for (let i = 0; i < pixels.data.length; i += 4) {
        pixels.data.fill(rand() * 255, i, i + 3)
        pixels.data[i + 3] = 255
      }
      a.putImageData(pixels, 0, 0)
      c.globalAlpha = kind === 'rock' || kind === 'bark' ? 0.37 : 0.14
      c.drawImage(el, 0, 0, n, n)
    }
    c.globalAlpha = 1
    if (kind === 'rock' || kind === 'bark') {
      if (kind === 'bark') {
        c.translate(n, 0)
        c.rotate(Math.PI / 2)
      }
      for (let y = 0; y < n; y += range(24, 94)) {
        c.fillStyle = rand() > 0.5 ? '#f5c68d33' : '#26252844'
        c.fillRect(0, y, n, 55)
        for (let i = 0; i < 90; i++) {
          c.strokeStyle = rand() > 0.5 ? '#201b1980' : '#fff3dd55'
          c.lineWidth = range(0.5, 5)
          const x = rand() * n,
            v = y + Math.pow(rand(), 4) * 55
          c.beginPath()
          c.moveTo(x, v)
          c.lineTo(x + range(6, 200), v + range(-6, 5))
          c.stroke()
        }
        for (let i = 0; i < 9; i++) {
          c.fillStyle = '#16151469'
          c.fillRect(rand() * n, y, range(1, 6), rand() * 68)
        }
      }
    }
    if (kind === 'cement') {
      for (let x = 0; x < n; x += 256) {
        c.fillStyle = '#2225'
        c.fillRect(x, 0, 2, n)
        for (let y = 32; y < n; y += 128) {
          c.fillRect(x + 28, y, 7, 7)
          c.fillRect(x + 226, y, 7, 7)
        }
      }
      for (let i = 0; i < 200; i++)
        c.fillRect(rand() * n, 0, range(1, 10), rand() * 180)
    }
    const pixels = c.getImageData(0, 0, n, n),
      data = pixels.data
    for (let i = 0; i < data.length; i += 4) {
      const v = (rand() - 0.5) * (kind === 'road' ? 102 : 36)
      for (let j = 0; j < 3; j++) data[i + j] += v
    }
    c.putImageData(pixels, 0, 0)
  })
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.repeat.set(rx, ry)
  const m = std(color, rough)
  m.map = map
  m.bumpMap = map
  m.bumpScale = bump
  return m
}
export const road = texture('road', 0x9198a2, 0.79, 0.015),
  cement = texture('cement', 0xd3d5d7, 0.83, 0.03),
  rock = texture('rock', 0xf3e7d4, 0.88, 0.21),
  bark = texture('bark', 0x896644, 0.9, 0.12),
  epoxy = texture('epoxy', 0xabb6bd, 0.31, 0.006)
export const steel = std(0xbcc5ce, 0.32, 0.78),
  black = std(0x10151e),
  white = std(0xe9eae4, 0.43),
  yellow = std(0xffbc31, 0.44),
  lamp = lit(0xfff4d4),
  red = lit(0xff2132)
export function gradient(color: string) {
  const map = canvas(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64)
    g.addColorStop(0, color)
    g.addColorStop(0.45, color + '55')
    g.addColorStop(1, color + '00')
    c.fillStyle = g
    c.fillRect(0, 0, 128, 128)
  })
  return new T.MeshBasicMaterial({
    map,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
  })
}
export const shadow = gradient('#020408'),
  glow = gradient('#ff2510'),
  shine = gradient('#ffecbf')
glow.blending = shine.blending = T.AdditiveBlending
const cube = new T.BoxGeometry(),
  plane = new T.PlaneGeometry()
export function mesh(
  parent: T.Object3D,
  geo: T.BufferGeometry,
  m: T.Material,
  x = 0,
  y = 0,
  z = 0,
) {
  const o = new T.Mesh(geo, m)
  o.position.set(x, y, z)
  parent.add(o)
  o.castShadow = !m.transparent
  o.receiveShadow = true
  return o
}
export function box(
  g: T.Object3D,
  m: T.Material,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
) {
  const o = mesh(g, cube, m, x, y, z)
  o.scale.set(w, h, d)
  return o
}
export function flat(
  g: T.Object3D,
  m: T.Material,
  x: number,
  y: number,
  z: number,
  w: number,
  d: number,
) {
  const o = mesh(g, plane, m, x, y, z)
  o.scale.set(w, d, 1)
  o.rotation.x = -Math.PI / 2
  return o
}
export function slab(
  g: T.Object3D,
  m: T.Material,
  x: number,
  y: number,
  z: number,
  w: number,
  d: number,
  repeat = 6,
) {
  const geo = new T.PlaneGeometry(w, d),
    uv = geo.getAttribute('uv')
  for (let i = 0; i < uv.count; i++)
    uv.setXY(i, (uv.getX(i) * w) / repeat, (uv.getY(i) * d) / repeat)
  const o = mesh(g, geo, m, x, y, z)
  o.rotation.x = -Math.PI / 2
  return o
}
export function batch(g: T.Group) {
  const groups = new Map<string, T.Mesh[]>()
  for (const o of g.children)
    if (o instanceof T.Mesh && !o.material.transparent) {
      const k = o.geometry.uuid + o.material.uuid
      if (!groups.has(k)) groups.set(k, [])
      groups.get(k)!.push(o)
    }
  groups.forEach((list) => {
    if (list.length < 2) return
    const first = list[0],
      inst = new T.InstancedMesh(first.geometry, first.material, list.length)
    list.forEach((o, i) => {
      o.updateMatrix()
      inst.setMatrixAt(i, o.matrix)
      g.remove(o)
    })
    inst.receiveShadow = inst.castShadow = true
    g.add(inst)
  })
}
// Signs face incoming traffic. Keep east on the right in the north-facing view.
const signPlane = new T.PlaneGeometry()
const signUV = signPlane.getAttribute('uv')
for (let i = 0; i < signUV.count; i++) signUV.setX(i, 1 - signUV.getX(i))
const labels = new Map<string, T.Material>()
export function sign(
  g: T.Object3D,
  title: string,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  a = 0,
  bg = '#103f46',
  sub = '',
) {
  const key = title + bg + sub + w / h
  if (!labels.has(key)) {
    const W = 768,
      H = Math.ceil((W * h) / w)
    const map = canvas(W, H, (c) => {
      c.fillStyle = bg
      c.fillRect(0, 0, W, H)
      c.strokeStyle = 'white'
      c.lineWidth = W * 0.008
      c.strokeRect(10, 10, W - 20, H - 20)
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      c.fillStyle = 'white'
      c.font = 'bold ' + H * (sub ? 0.45 : 0.67) + 'px sans-serif'
      c.fillText(title, W / 2, H * (sub ? 0.38 : 0.5), W * 0.89)
      if (sub) {
        c.font = '600 ' + H * 0.205 + 'px sans-serif'
        c.fillText(sub, W / 2, H * 0.76, W * 0.9)
      }
    })
    labels.set(key, new T.MeshBasicMaterial({ map, toneMapped: false }))
  }
  const o = mesh(g, signPlane, labels.get(key)!, x, y, z)
  o.scale.set(w, h, 1)
  o.rotation.y = a + Math.PI
  return o
}
export function strip(
  g: T.Group,
  points: { x: number; y: number; z: number; a: number }[],
  width: number,
  m: T.Material,
  shift = 0,
  h = 0,
) {
  const pos = [],
    uv = [],
    idx = []
  let d = 0
  for (const [i, p] of points.entries()) {
    if (i) {
      const q = points[i - 1]
      d += Math.hypot(p.x - q.x, p.z - q.z)
      const j = i * 2
      idx.push(j - 2, j, j - 1, j - 1, j, j + 1)
    }
    for (const s of [-1, 1]) {
      const r = shift + (s * width) / 2
      pos.push(p.x + r * Math.cos(p.a), p.y + h, p.z - r * Math.sin(p.a))
      uv.push(((s + 1) * width) / 8, d / 4)
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.setIndex(idx)
  geo.computeVertexNormals()
  return mesh(g, geo, m)
}
// Project the reflected view ray onto the same tube grid as the ceiling fixtures.
epoxy.onBeforeCompile = (shader) => {
  shader.vertexShader =
    'varying vec3 floorPoint;\n' +
    shader.vertexShader.replace(
      '#include <project_vertex>',
      `
 #include <project_vertex>
 floorPoint = (modelMatrix * vec4(transformed, 1.)).xyz;`,
    )
  shader.fragmentShader =
    'varying vec3 floorPoint;\n' +
    shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
 vec3 ray = floorPoint-cameraPosition;
 vec2 lampXZ = floorPoint.xz+ray.xz*(2.97/max(0.2,-ray.y));
 vec2 delta = abs(mod(lampXZ*vec2(1.,-1.)-vec2(1.,106.)+vec2(5.,2.1),vec2(10.,4.2))-vec2(5.,2.1));
 float fade = step(ray.y,0.)*smoothstep(0.,12.,length(ray))*exp(-length(ray)*0.05);
 float tube = exp(-pow(delta.x/1.16,4.)-pow(delta.y/.26,2.));
 float pool = exp(-dot(delta,delta)*.46);
 outgoingLight += vec3(.84,.91,1.)*(tube*1.8+pool*.55)*fade;
 #include <opaque_fragment>`,
    )
}

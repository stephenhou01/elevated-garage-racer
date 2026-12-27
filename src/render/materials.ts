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
  if (typeof document === 'undefined') return new T.Texture()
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
const loader = new T.TextureLoader()
export function art(name: string, ready?: (t: T.Texture) => void) {
  if (typeof document === 'undefined') return new T.Texture()
  const map = loader.load('./art/' + name + '.webp', ready)
  map.colorSpace = T.SRGBColorSpace
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.anisotropy = 4
  return map
}
// Pack cavity occlusion and roughness into R/G. Both maps share the same
// wrapped Sobel neighbourhood so tiled borders never sample a black edge.
function relief(
  image: HTMLImageElement,
  normal: T.Texture,
  surface: T.Texture,
) {
  const size = Math.min(1024, image.width)
  const el = document.createElement('canvas')
  el.width = el.height = size
  const c = el.getContext('2d')!
  c.drawImage(image, 0, 0, size, size)
  const pixels = c.getImageData(0, 0, size, size).data
  const height = new Float32Array(size * size)
  for (let i = 0; i < height.length; i++) {
    const j = i * 4
    height[i] = (pixels[j] + 2 * pixels[j + 1] + pixels[j + 2]) / 1020
  }
  const normals = c.createImageData(size, size),
    packed = c.createImageData(size, size)
  for (let y = 0; y < size; y++) {
    const top = ((y + size - 1) % size) * size,
      mid = y * size,
      bottom = ((y + 1) % size) * size
    for (let x = 0; x < size; x++) {
      const left = (x + size - 1) % size,
        right = (x + 1) % size
      const a = height[top + left],
        b = height[top + x],
        d = height[top + right]
      const e = height[mid + left],
        f = height[mid + x],
        g = height[mid + right]
      const h = height[bottom + left],
        i = height[bottom + x],
        j = height[bottom + right]
      const dx = a + 2 * e + h - d - 2 * g - j,
        dy = h + 2 * i + j - a - 2 * b - d
      const k = 127.5 / Math.sqrt(1 + dx * dx + dy * dy),
        o = (mid + x) * 4
      normals.data[o] = 127.5 + dx * k
      normals.data[o + 1] = 127.5 + dy * k
      normals.data[o + 2] = 127.5 + k
      normals.data[o + 3] = 255
      packed.data[o] = 255 - 240 * Math.max(0, (b + e + g + i) * 0.25 - f)
      packed.data[o + 1] = 250 - 66 * f + 22 * Math.abs(dx)
      packed.data[o + 3] = 255
    }
  }
  for (const [map, data] of [
    [normal, normals],
    [surface, packed],
  ] as const) {
    const out = document.createElement('canvas')
    out.width = out.height = size
    out.getContext('2d')!.putImageData(data, 0, 0)
    // WebGL immutable storage cannot grow from the 1px placeholder.
    map.dispose()
    map.image = out
    map.needsUpdate = true
  }
}
function detailed(name: string, color: number, rough: number, scale: number) {
  const m = std(color, rough)
  if (typeof document === 'undefined') return m
  const normal = canvas(1, 1, (c) => {
    c.fillStyle = '#8080ff'
    c.fillRect(0, 0, 1, 1)
  })
  const packed = canvas(1, 1, (c) => {
    c.fillStyle = 'white'
    c.fillRect(0, 0, 1, 1)
  })
  for (const t of [normal, packed]) {
    t.colorSpace = T.NoColorSpace
    t.wrapS = t.wrapT = T.RepeatWrapping
  }
  m.normalMap = normal
  m.normalScale.setScalar(scale)
  m.aoMap = m.roughnessMap = packed
  m.map = art(name, (t) => relief(t.image as HTMLImageElement, normal, packed))
  return m
}

// Reserve alpha > 1 in the half-float scene buffer for light sources.
// The direct LDR path simply clamps opaque alpha back to one.
export function emitter(
  color: number,
  intensity: number,
  map: T.Texture | null = null,
) {
  const m = new T.MeshBasicMaterial({ color, map, toneMapped: false })
  m.color.multiplyScalar(intensity)
  m.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      '#include <opaque_fragment>\n gl_FragColor.a = 5.0;',
    )
  }
  return m
}
function texture(name: string, color: number, rough: number, bump: number) {
  const m = std(color, rough)
  m.map = m.bumpMap = art(name)
  m.bumpScale = bump
  return m
}
export const road = detailed('tarmac', 0xe1e3e7, 0.91, 0.53),
  cement = detailed('cement', 0xdcdfe1, 0.94, 0.42),
  rock = detailed('cliff', 0xe1dfda, 0.98, 1.18),
  bark = texture('bark', 0xddd3c6, 0.91, 0.09),
  ground = texture('ground', 0x99b584, 0.95, 0.035),
  epoxy = detailed('floor', 0x939faa, 0.38, 0.14)
export const steel = std(0xbcc5ce, 0.32, 0.78),
  black = std(0x10151e),
  white = std(0xe9eae4, 0.43),
  yellow = std(0xffbc31, 0.44),
  lamp = emitter(0xeaf6ff, 3.6),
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
    if (
      o instanceof T.Mesh &&
      (!o.material.transparent || !o.material.depthWrite)
    ) {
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
    inst.receiveShadow = inst.castShadow = first.castShadow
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
  const luminous = y < 0 && h >= 0.5
  const key = String(luminous) + title + bg + sub + w / h
  if (!labels.has(key)) {
    const W = w < 0.5 ? 256 : 768,
      H = Math.ceil((W * h) / w)
    const map = canvas(W, H, (c) => {
      c.fillStyle = bg
      c.fillRect(0, 0, W, H)
      c.strokeStyle = 'white'
      c.lineWidth = W * 0.008
      const inset = W * 0.013
      c.strokeRect(inset, inset, W - 2 * inset, H - 2 * inset)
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
    labels.set(
      key,
      luminous
        ? emitter(0xffffff, 1.65, map)
        : new T.MeshBasicMaterial({ map, toneMapped: false }),
    )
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
export const fallbackReflection = { value: 1 }
epoxy.onBeforeCompile = (shader) => {
  shader.uniforms.fallbackReflection = fallbackReflection
  shader.vertexShader =
    'varying vec3 floorPoint;\n' +
    shader.vertexShader.replace(
      '#include <project_vertex>',
      `
 #include <project_vertex>
 floorPoint = (modelMatrix * vec4(transformed, 1.)).xyz;`,
    )
  shader.fragmentShader =
    'uniform float fallbackReflection; varying vec3 floorPoint;\n' +
    shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
 vec3 ray = floorPoint-cameraPosition;
 vec2 lampXZ = floorPoint.xz+ray.xz*(2.97/max(0.2,-ray.y));
 vec2 delta = abs(mod(lampXZ*vec2(1.,-1.)-vec2(1.,106.)+vec2(5.,2.1),vec2(10.,4.2))-vec2(5.,2.1));
 float fade = step(ray.y,0.)*smoothstep(0.,12.,length(ray))*exp(-length(ray)*0.05);
 float tube = exp(-pow(delta.x/1.16,4.)-pow(delta.y/.105,2.));
 float pool = exp(-dot(delta,delta)*.46);
 outgoingLight += vec3(.84,.91,1.)*((tube*3.8+pool*.38)*fallbackReflection)*fade;
 #include <opaque_fragment>`,
    )
}

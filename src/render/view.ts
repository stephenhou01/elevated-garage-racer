import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { SMAAPass } from 'three/examples/jsm/postprocessing/SMAAPass.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'
import { adaptation, Suspension } from './dynamics'
import * as T from 'three'
import { pilot } from './models'
import { Game } from '../sim/game'
import {
  floor,
  floors,
  shafts,
  offset,
  clamp,
  W,
  dist,
} from '../sim/worldLayout'
import { makeCar } from './car'
import { floorMirror, outside, garage, mechanisms } from './world'
import { fallbackReflection, box, mesh, std, black, canvas } from './materials'
import { sky, wind } from './landscape'
import { CameraObstacles } from './cameraObstacles'
export class View {
  obstacles = new CameraObstacles()
  renderer = new T.WebGLRenderer({
    antialias: true,
    powerPreference: 'high-performance',
  })
  scene = new T.Scene()
  camera = new T.PerspectiveCamera(62, 1, 0.035, 620)
  hero = makeCar(0, true)
  traffic: ReturnType<typeof makeCar>[] = []
  outside = new T.Group()
  levels: T.Group[] = []
  ambient = new T.HemisphereLight(0xe3edff, 0x978575, 1.29)
  sun = new T.DirectionalLight(0xfff2dc, 3.4)
  mode = 0
  orbit = 0
  quality = 2
  lock = -1
  slow = 0
  fast = 0
  exposure = 0
  avatar = new T.Group()
  stride: (phase: number, dt: number) => void
  legs: T.Mesh[] = []
  dark = new T.Color(0x273543)
  sky: T.Texture
  day: T.Texture
  night: T.Texture
  mechanisms: () => void
  constructor(public game: Game) {
    const { renderer: r, scene: s, sun } = this
    // Simulation north (+Z) maps to Three's forward (-Z), with +X east.
    s.scale.z = -1
    document.body.prepend(r.domElement)
    r.toneMapping = T.ACESFilmicToneMapping
    r.outputColorSpace = T.SRGBColorSpace
    r.shadowMap.type = T.PCFShadowMap
    const pm = new T.PMREMGenerator(r)
    this.sky = sky()
    this.day = pm.fromEquirectangular(this.sky).texture
    this.night = pm.fromEquirectangular(sky(true)).texture
    pm.dispose()
    new T.TextureLoader().load('./art/alps.jpg', (map) => {
      map.colorSpace = T.SRGBColorSpace
      map.mapping = T.EquirectangularReflectionMapping
      const bake = new T.PMREMGenerator(r)
      // Keep the detailed panorama for the background, but limit IBL to 256px cube faces.
      const env = canvas(1024, 512, (c) =>
        c.drawImage(map.image, 0, 0, 1024, 512),
      )
      env.mapping = T.EquirectangularReflectionMapping
      const day = bake.fromEquirectangular(env).texture
      env.dispose()
      bake.dispose()
      this.sky.dispose()
      this.day.dispose()
      this.sky = map
      this.day = day
      s.backgroundRotation.y = s.environmentRotation.y = 0.45
    })
    s.background = this.sky
    s.environment = this.day
    s.fog = new T.FogExp2(0xbacfe3, 0.0016)
    sun.castShadow = true
    sun.shadow.mapSize.setScalar(2048)
    sun.shadow.normalBias = 0.027
    sun.shadow.bias = -0.00018
    Object.assign(sun.shadow.camera, {
      left: -38,
      right: 38,
      top: 38,
      bottom: -38,
      near: 0.5,
      far: 172,
    })
    s.add(sun, sun.target, this.ambient, this.hero.g, this.outside, this.avatar)
    outside(this.outside, this.obstacles)
    for (let i = 1; i <= 4; i++) {
      const g = new T.Group()
      const geo = garage(g, i, this.obstacles)
      if (i === 1) s.add((this.mirror = floorMirror(geo)))
      this.levels.push(g)
      s.add(g)
    }
    this.mechanisms = mechanisms(s, game)
    this.obstacles.collect(s)
    this.traffic = game.traffic.cars.map((_, i) => {
      const car = makeCar(i + 1)
      s.add(car.g)
      return car
    })
    for (const d of [-1, 1]) {
      const light = new T.SpotLight(0xfff3dd, 46, 28, 0.41, 0.63, 1.3)
      light.position.set(0.59 * d, 0.67, 2.36)
      light.target.position.set(d, 0, 11)
      this.hero.g.add(light, light.target)
      this.legs.push(
        box(this.avatar, black, d * 0.118, 0.413, 0, 0.18, 0.82, 0.21),
      )
      box(this.avatar, black, d * 0.284, 1.1, 0, 0.13, 0.62, 0.18)
    }
    mesh(
      this.avatar,
      new T.CapsuleGeometry(0.24, 0.315, 6, 12),
      std(0x214157),
      0,
      1.1,
    )
    mesh(
      this.avatar,
      new T.SphereGeometry(0.174, 16, 12),
      std(0xa47c60),
      0,
      1.556,
    )
    mesh(
      this.avatar,
      new T.SphereGeometry(0.181, 16, 12, 0, Math.PI * 2, 0, 1.65),
      black,
      0,
      1.59,
    )
    this.stride = pilot(this.avatar)
    this.resize()
    window.addEventListener('resize', () => this.resize())
  }
  composer?: EffectComposer
  mirror?: ReturnType<typeof floorMirror>
  suspension = new Suspension()
  configurePost() {
    const r = this.renderer
    if (
      !this.quality ||
      !(
        r.extensions.has('EXT_color_buffer_float') ||
        r.extensions.has('EXT_color_buffer_half_float')
      )
    ) {
      if (this.composer) {
        for (const pass of this.composer.passes) pass.dispose()
        this.composer.dispose()
        this.composer = undefined
        this.mirror?.getRenderTarget().dispose()
      }
      return
    }
    if (!this.composer) {
      const composer = (this.composer = new EffectComposer(r))
      const bloom = new UnrealBloomPass(
        new T.Vector2(innerWidth, innerHeight),
        0.34,
        0.42,
        0.96,
      )
      // Filter on the emitter flag before thresholding, even in direct sun.
      const filter = bloom.materialHighPassFilter
      filter.fragmentShader = filter.fragmentShader.replace(
        'float v = luminance( texel.xyz );',
        'float v = texel.a > 1.01 ? luminance(texel.rgb) : 0.; texel.rgb *= .43; texel.a = 1.;',
      )
      composer.addPass(new RenderPass(this.scene, this.camera))
      composer.addPass(bloom)
      composer.addPass(new SMAAPass())
      composer.addPass(new OutputPass())
    }
    this.composer.setPixelRatio(r.getPixelRatio())
    this.composer.setSize(innerWidth, innerHeight)
  }
  resize() {
    this.renderer.setPixelRatio(
      Math.min(devicePixelRatio, [1, 1.25, 1.75][this.quality]),
    )
    this.renderer.setSize(innerWidth, innerHeight, false)
    this.configurePost()
    this.scene.traverse((o) => {
      if (o instanceof T.LOD && o.name === 'traffic-coupe')
        o.levels[1].distance = [0, 11, 17][this.quality]
    })
    this.camera.aspect = innerWidth / innerHeight
    this.camera.updateProjectionMatrix()
    this.renderer.shadowMap.enabled = this.quality > 0
    const size = this.quality === 2 ? 2048 : 1024
    if (this.sun.shadow.mapSize.x !== size) {
      this.sun.shadow.map?.dispose()
      this.sun.shadow.map = null
      this.sun.shadow.mapSize.setScalar(size)
    }
  }
  adapt(dt: number) {
    this.slow = dt > 0.029 ? this.slow + dt : Math.max(0, this.slow - dt)
    this.fast = dt < 0.021 ? this.fast + dt : 0
    const target =
      this.lock >= 0
        ? this.lock
        : clamp(
            this.quality + (this.fast > 8 ? 1 : this.slow > 1.6 ? -1 : 0),
            0,
            2,
          )
    if (target !== this.quality) {
      this.slow = this.fast = 0
      this.quality = target
      this.resize()
    }
  }
  draw(dt: number) {
    const { game: g, camera: c, scene: s, sun, renderer: r } = this,
      { lift: e, p, car, actor } = g
    this.adapt(dt)
    if (this.quality === 2) wind.value = g.time
    const under = clamp(-p.y / 1.6)
    this.exposure = adaptation(this.exposure, under, dt)
    if (this.mirror) {
      this.mirror.visible = !!this.composer && p.y <= -1.5 && !e.riding
      this.mirror.position.y = floors[Math.max(1, floor(p.y))] + 0.001
      fallbackReflection.value = this.mirror.visible ? 0 : 1
    }
    const night = p.y < -1.4 || e.riding
    s.background = p.y < -3 ? this.dark : this.sky
    s.environment = night ? this.night : this.day
    s.environmentIntensity = night ? 0.68 : 1.08
    r.toneMappingExposure =
      1 + 0.08 * this.exposure - 0.32 * (under - this.exposure)
    this.ambient.intensity = 1.29 - 0.86 * this.exposure
    sun.intensity = 3.25 - 3.13 * this.exposure
    sun.position.set(p.x + 54, p.y + 61, p.z - 24)
    sun.target.position.set(p.x, p.y, p.z + 13)
    const fog = s.fog as T.FogExp2
    fog.density = 0.0039 + 0.0081 * under
    fog.color.set(night ? 0x344251 : 0xbacfe3)
    this.outside.visible = p.y > floors[1] - 0.1
    sun.castShadow = !night && this.quality > 0
    // Keep both ends of a spiral visible when looking through its opening.
    const nearShaft = shafts.some(
      (center) =>
        Math.hypot(center.x - p.x, center.z - p.z) < W.r + W.spiral + 8,
    )
    this.levels.forEach(
      (o, i) =>
        (o.visible =
          Math.abs(i + 1 + p.y / W.level) < (nearShaft ? 1.15 : 0.99) ||
          (!i && p.y <= 0 && p.y > -W.level && p.z < 178 && p.z > 90)),
    )
    this.mechanisms()
    this.hero.update(car.p, car.brake, car.pitch, car.v < -0.01)
    this.suspension.step(car.v, car.p.a, car.bump, dt)
    const body = this.hero.body
    body.rotation.x = this.suspension.pitch
    body.rotation.z = this.suspension.roll
    body.position.y = this.suspension.heave
    this.hero.door.rotation.y =
      actor.mode === 'EXITING' || actor.mode === 'ENTERING'
        ? Math.sin(
            (Math.PI * actor.t) / (actor.mode === 'EXITING' ? 0.85 : 0.8),
          ) * 0.92
        : 0
    this.hero.g.visible = actor.visible || this.mode !== 2
    this.traffic.forEach((o, i) => {
      const q = g.traffic.cars[i]
      o.g.visible =
        dist(q.p, p) < (this.quality ? 125 : 82) && Math.abs(p.y - q.p.y) < 4
      if (o.g.visible) o.update(q.p, q.brake)
    })
    this.avatar.visible = actor.visible && !e.riding && this.mode !== 1
    this.avatar.position.set(p.x, p.y, p.z)
    this.avatar.rotation.y = p.a
    this.legs.forEach(
      (leg, i) => (leg.rotation.x = 0.53 * Math.sin(g.walk) * (i ? 1 : -1)),
    )
    this.stride(g.walk, dt)
    const shake = g.lift.reduced
      ? 0
      : Math.sin(g.time * 54) *
        (car.hit * 0.055 + car.bump * 0.025 * Math.abs(car.v))
    let back = [6.05, -1.19, 0.15, 9.1][this.mode],
      h = [2.12, 1.12, 1.19, 3.62][this.mode]
    if (actor.visible) {
      const close =
        this.mode === 1 || Math.hypot(p.x - W.lift.x, p.z - W.lift.z) < 1.9
      back = close ? 0 : 5.2
      h = close ? 1.58 : 2.06
      this.avatar.visible = !close && !e.riding
    }
    if (night) h = Math.min(h, 2.27)
    const pitch = actor.visible ? 0 : car.pitch
    const a = p.a + this.orbit,
      q = offset({ ...p, a }, -back),
      look = offset({ ...p, a }, 8)
    if (p.y < 0 && !e.riding && back > 0) {
      for (const center of shafts) {
        const r = Math.hypot(p.x - center.x, p.z - center.z)
        if (Math.abs(r - W.r) > W.spiral / 2) continue
        const k = r / Math.hypot(q.x - center.x, q.z - center.z)
        q.x = center.x + (q.x - center.x) * k
        q.z = center.z + (q.z - center.z) * k
      }
      this.obstacles.clamp(p, q, h)
      back = Math.hypot(p.x - q.x, p.z - q.z)
    }
    c.position.set(q.x, p.y + h - back * Math.sin(pitch) + shake, -q.z)
    c.lookAt(
      look.x,
      p.y +
        (actor.visible ? (back ? -0.32 : 1.58) : night ? 0 : 0.82) +
        8 * Math.sin(pitch),
      -look.z,
    )
    if (e.riding) {
      c.position.set(p.x, p.y + 1.54 - e.shake, -p.z - 0.42)
      c.lookAt(p.x, p.y + 1.425 + e.shake * 0.28, -p.z + 0.8)
      r.toneMappingExposure *= 1 - e.drop
    }
    c.fov = 62 + Math.abs(car.v) * 0.225
    c.updateProjectionMatrix()
    if (this.composer) this.composer.render(dt)
    else r.render(s, c)
  }
}

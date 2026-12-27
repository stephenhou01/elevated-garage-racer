import * as T from 'three'
import { flat, shadow } from './materials'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js'

const loader = new GLTFLoader().setDRACOLoader(
  new DRACOLoader().setDecoderPath('./draco/').setWorkerLimit(2),
)

export function model(
  name: 'gt' | 'pilot' | 'rock',
  ready: (root: T.Group) => void,
) {
  if (typeof document === 'undefined') return
  loader.load(
    './art/' + name + '.glb',
    ({ scene }) => {
      if (name !== 'rock') {
        // Both supplied models face -Z. The simulation uses +Z for forward.
        scene.scale.z = -1
        const bounds = new T.Box3().setFromObject(scene, true)
        const size = bounds.getSize(new T.Vector3())
        const k = name === 'gt' ? 4.55 / size.z : 1.75 / size.y
        scene.scale.multiplyScalar(k)
        scene.updateMatrixWorld(true)
        bounds.getCenter(scene.position).setY(bounds.min.y).multiplyScalar(-k)
        scene.traverse((o) => {
          if (o instanceof T.Mesh) o.castShadow = o.receiveShadow = true
        })
      }
      ready(scene)
    },
    undefined,
    (err) => console.warn('Model unavailable', name, err),
  )
}

export function pilot(avatar: T.Group) {
  const joints: { joint: T.Object3D; rest: number; swing: number }[] = []
  model('pilot', (root) => {
    for (const [side, d] of [
      ['L', 1],
      ['R', -1],
    ] as const) {
      for (const [bone, k] of [
        ['Thigh', 0.37],
        ['UpperArm', -0.24],
      ] as const) {
        const joint = root.getObjectByName(bone + side)
        if (joint) joints.push({ joint, rest: joint.rotation.x, swing: d * k })
      }
    }
    avatar.clear().add(root)
    flat(avatar, shadow, 0, 0.012, 0, 0.96, 0.75)
  })
  let last = 0,
    weight = 0
  return (phase: number, dt: number) => {
    weight += ((phase === last ? 0 : 1) - weight) * Math.min(1, dt * 12)
    last = phase
    for (const { joint, rest, swing } of joints)
      joint.rotation.x = rest + weight * swing * Math.sin(phase)
    avatar.position.y += weight * 0.034 * Math.abs(Math.sin(phase))
  }
}

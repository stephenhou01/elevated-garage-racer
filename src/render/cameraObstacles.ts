import { Box3, BoxGeometry, Mesh, Ray, Vector3, type Object3D } from 'three'
import { W, type Point } from '../sim/worldLayout'

export class CameraObstacles {
  private boxes: Box3[] = []
  private ray = new Ray()
  private hit = new Vector3()

  // Capture static wall and pillar transforms in simulation space before batching.
  collect(group: Object3D) {
    for (const o of group.children) {
      if (
        !(o instanceof Mesh && o.geometry instanceof BoxGeometry) ||
        o.scale.y < 1.5
      )
        continue
      if (o.position.y > 0 || o.position.z < W.garage.z - 1) continue
      o.updateMatrix()
      o.geometry.computeBoundingBox()
      this.boxes.push(
        o.geometry
          .boundingBox!.clone()
          .applyMatrix4(o.matrix)
          .expandByScalar(0.18),
      )
    }
  }

  clamp(p: Point, q: Point, height: number) {
    const { ray, hit } = this
    ray.origin.set(p.x, p.y + height, p.z)
    ray.direction.set(q.x - p.x, 0, q.z - p.z)
    let distance = ray.direction.length()
    ray.direction.normalize()
    for (const box of this.boxes) {
      if (ray.origin.y < box.min.y || ray.origin.y > box.max.y) continue
      if (ray.intersectBox(box, hit))
        distance = Math.min(distance, ray.origin.distanceTo(hit))
    }
    q.x = p.x + ray.direction.x * distance
    q.z = p.z + ray.direction.z * distance
  }
}

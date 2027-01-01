import type { Mesh } from './mesh-stage'
import type { ClipPose } from './clip-player'

/** Only a dedicated player viewport can borrow a frame. Inspectors keep
 * their own part objects, bounds, normals, visibility, camera and pick data. */
export function applyClipFrame(meshes: readonly Mesh[], frame: readonly ClipPose[], gpu: boolean) {
  if (meshes.length !== frame.length) throw Error('Stale animation frame')
  for (let i=0;i<frame.length;i++) {
    if (meshes[i].userData !== frame[i].part) throw Error('Wrong animation surface')
  }
  for (let i=0;i<frame.length;i++) {
    const m = meshes[i], pose = frame[i]
    m.matrixAutoUpdate = false
    m.matrix.fromArray(pose.matrix)
    m.matrixWorldNeedsUpdate = true
    if (!pose.deformed) continue
    const g = m.geometry
    g.getAttribute('position').needsUpdate = true
    if (gpu && pose.uvChanged && g.hasAttribute('uv')) g.getAttribute('uv').needsUpdate = true
    if (gpu) g.computeVertexNormals()
    g.computeBoundingBox()
    g.computeBoundingSphere()
  }
}

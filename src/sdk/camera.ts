import { Matrix4, Quaternion, Vector3 } from 'three'

const directions = {
  iso: [1, 0.89, 1.38],
  front: [0, 0, 1],
  back: [0, 0, -1],
  left: [-1, 0, 0],
  right: [1, 0, 0],
  top: [0, 1, 0],
  bottom: [0, -1, 0],
}
export type View = keyof typeof directions

/** Unit vector from the orbit target to a named camera position. */
export function direction(view: View) {
  return new Vector3().fromArray(directions[view]).normalize()
}

const turns = {
  front: new Matrix4(),
  back: new Matrix4().makeRotationY(Math.PI),
  left: new Matrix4().makeRotationY(-Math.PI / 2),
  right: new Matrix4().makeRotationY(Math.PI / 2),
  top: new Matrix4().makeRotationX(-Math.PI / 2),
  bottom: new Matrix4().makeRotationX(Math.PI / 2),
}

export type CubeFace = { name: keyof typeof turns; transform: string }

/** Project only visible faces into CSS so hit testing uses the same 2D geometry as the labels. */
export function cubeFaces(rotation: Quaternion): CubeFace[] {
  const inverse = new Matrix4().makeRotationFromQuaternion(rotation).transpose()
  const faces: CubeFace[] = []
  for (const name of Object.keys(turns) as CubeFace['name'][]) {
    const m = inverse.clone().multiply(turns[name]).elements
    if (m[10] < 0.001) continue
    const offset = `translate(${50 * m[8]}%, ${-50 * m[9]}%)`
    faces.push({ name, transform: `${offset} matrix(${m[0]}, ${-m[1]}, ${-m[4]}, ${m[5]}, 0, 0)` })
  }
  return faces
}

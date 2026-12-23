import * as T from 'three'
import { InstanceBatches } from './instance-batches'
import { materialSet, type DisplayMaterial } from './display-material'
import { turnedFinish } from './turned-finish'
import { installDisplayMode } from './display-mode'
import type { Part } from './document'

function geometry(p: Part,gpu:boolean) {
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.BufferAttribute(p.positions, 3))
  if (p.surfaceUV) g.setAttribute('uv1', new T.BufferAttribute(p.surfaceUV,2))
  if (p.uv) g.setAttribute('uv', new T.BufferAttribute(p.uv, 2))
  if (p.normals) g.setAttribute('normal', new T.BufferAttribute(p.normals, 3))
  // The software backend computes face normals from transformed positions.
  else if (gpu) g.computeVertexNormals()
  g.computeBoundingBox()
  return g
}
export type Mesh = T.Mesh<T.BufferGeometry, DisplayMaterial>

export function release(mesh: Mesh): void {
  mesh.geometry.dispose()
  mesh.material.dispose()
}

// Build all resources before removing the existing renderable document.
export function stage(parts: Part[], gpu=true, instancing=false) {
  const materials = materialSet()
  const next: Mesh[] = []
  const bounds = new T.Box3()
  try {
    for (const part of parts) {
      const mesh = new T.Mesh(geometry(part,gpu && !(instancing && part.repeat)), materials.create(part))
      next.push(mesh)
      if (part.finish === 'turned' && mesh.material instanceof T.MeshPhongMaterial) turnedFinish(mesh.material)
      installDisplayMode(mesh.material)
      mesh.name = part.id
      mesh.userData = part
      bounds.union(mesh.geometry.boundingBox!)
    }
    if (bounds.isEmpty() || !bounds.getSize(new T.Vector3()).toArray().every(Number.isFinite))
      throw Error('Invalid mesh bounds')
    const batches=gpu && instancing ? new InstanceBatches(next) : undefined
    return { next, bounds, materials, batches }
  } catch (error) {
    materials.dispose()
    next.forEach(release)
    throw error
  }
}

export function modelBounds(meshes:readonly Mesh[],id?:string) {
  const box = new T.Box3()
  for (const m of meshes) {
    if (id ? m.name!==id : !m.visible) continue
    // Meshes are direct children of the untransformed scene. Translations
    // and axis scales preserve exact bounds. Rotation needs actual vertices.
    const q=m.quaternion
    box.expandByObject(m,q.x!==0 || q.y!==0 || q.z!==0)
  }
  return box
}

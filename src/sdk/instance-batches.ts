import { DynamicDrawUsage, InstancedMesh, Matrix4 } from 'three'
import type { Mesh } from './mesh-stage'
import type { Part } from './document'

// Layer zero is visible to the camera. Full-resolution occurrence meshes
// remain available to the pick ray and inspection tools on either layer.
export const inspectionLayer=1

function normals(mesh:Mesh) {
  if (!mesh.geometry.hasAttribute('normal')) mesh.geometry.computeVertexNormals()
}

/** The batch borrows a member's geometry and the first visible unselected
 * material. Only the instance matrix belongs to the batch. */
export class InstanceBatches {
  private readonly groups:{members:Mesh[];draw:InstancedMesh}[]=[]
  private readonly matrix=new Matrix4()
  instances=0
  draws=0

  constructor(meshes:Mesh[]) {
    const candidates=new Map<Float32Array,Mesh[]>()
    for (const mesh of meshes) {
      const part=mesh.userData as Part
      if (!part.repeat) continue
      const base=part.repeat.base
      const group=candidates.get(base)
      if (group) group.push(mesh)
      else candidates.set(base,[mesh])
    }
    for (const [base,members] of candidates) {
      const source=members.find(m=>m.userData.positions===base)
      if (!source || members.length<2) {
        for (const mesh of members) normals(mesh)
        continue
      }
      normals(source)
      const draw=new InstancedMesh(source.geometry,source.material,members.length)
      draw.instanceMatrix.setUsage(DynamicDrawUsage)
      this.groups.push({members,draw})
    }
    this.sync(true,'')
  }

  attach(scene:import('three').Scene) {
    for (const {draw} of this.groups) scene.add(draw)
  }

  // Called on document or presentation changes, never on camera movement.
  sync(enabled:boolean,selected:string) {
    this.instances=this.draws=0
    for (const {members,draw} of this.groups) {
      let count=0
      for (const mesh of members) {
        const batch=enabled && mesh.visible && mesh.name!==selected
        mesh.layers.set(batch ? inspectionLayer : 0)
        if (!batch) {
          if (mesh.visible) normals(mesh)
          continue
        }
        if (!count) draw.material=mesh.material
        const {offset}=(mesh.userData as Part).repeat!
        draw.setMatrixAt(count++,this.matrix.makeTranslation(...offset))
      }
      draw.count=count
      draw.visible=count>0
      if (count) {
        this.instances+=count
        this.draws++
        draw.instanceMatrix.needsUpdate=true
        // Visibility compaction can move the entire group to a different tray.
        draw.computeBoundingSphere()
      }
    }
  }

  dispose() {
    for (const {draw,members} of this.groups) {
      for (const mesh of members) mesh.layers.set(0)
      draw.removeFromParent()
      draw.dispose()
    }
    this.groups.length=this.instances=this.draws=0
  }
}

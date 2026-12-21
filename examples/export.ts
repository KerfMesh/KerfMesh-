import { sample } from '../src/sdk/sample.ts'
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js'
import { Scene, Group, BufferGeometry, BufferAttribute, Mesh, MeshStandardMaterial } from 'three'
import { writeFileSync } from 'node:fs'
Object.assign(globalThis, {
  FileReader: class {
    result?: ArrayBuffer
    onloadend?: () => void
    async readAsArrayBuffer(blob: Blob) {
      this.result = await blob.arrayBuffer()
      this.onloadend?.()
    }
  },
})
const scene = new Scene()
const groups = new Map<string, Group>()
for (const part of sample()) {
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(part.positions, 3))
  const mesh = new Mesh(geometry, new MeshStandardMaterial({ color: part.shade }))
  mesh.name = part.name
  let parent: Scene | Group = scene
  for (const branch of part.groups ?? []) {
    let group = groups.get(branch.id)
    if (!group) {
      group = new Group()
      group.name = branch.name
      groups.set(branch.id, group)
      parent.add(group)
    }
    parent = group
  }
  parent.add(mesh)
}
const bytes = await new GLTFExporter().parseAsync(scene, { binary: true })
writeFileSync('examples/Drive.glb', new Uint8Array(bytes as ArrayBuffer))

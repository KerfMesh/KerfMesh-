import { BufferAttribute, BufferGeometry, Color, DoubleSide, Mesh, MeshBasicMaterial, type Material, type Scene } from 'three'
import type { CapReport, SectionFill } from './contracts'
import type { CapResult } from './section-cap'

export type CapPaint = {fill:SectionFill; ratio:number; ink:number; direction:number}
type SourceMesh = Mesh<BufferGeometry,Material>
type CapMesh = Mesh<BufferGeometry,MeshBasicMaterial>

function makeCap(positions:Float32Array,index:number) {
  const geometry = new BufferGeometry()
  geometry.setAttribute('position',new BufferAttribute(positions,3))
  const material = new MeshBasicMaterial({side:DoubleSide})
  const paint:CapPaint = {fill:'solid',ratio:1,ink:0,direction:index%2 ? -1 : 1}
  material.userData.cap = paint
  const ink = new Color()
  material.userData.ink = ink
  material.onBeforeCompile = shader=>{
    shader.uniforms.capInk = {value:ink}
    shader.uniforms.capScale = {get value(){return paint.ratio}}
    shader.uniforms.capDirection = {value:paint.direction}
    shader.uniforms.capPattern = {get value(){return paint.fill==='cross' ? 2 : paint.fill==='hatch' ? 1 : 0}}
    // These triangles are already on the clipping plane. Clipping them
    // again can lose random fragments to floating point round-off.
    shader.fragmentShader = `
      uniform vec3 capInk;
      uniform float capScale, capDirection, capPattern;
      float stripe(float t) {
        return 1.-smoothstep(.32,1.16,abs(mod(t+5.,10.)-5.));
      }
    `+shader.fragmentShader.replace('#include <clipping_planes_fragment>',`
      if (capPattern>.5) {
        vec2 p = gl_FragCoord.xy/capScale;
        float w = stripe(p.x+p.y*capDirection);
        if (capPattern>1.5) w = max(w,stripe(p.x-p.y*capDirection));
        diffuseColor.rgb = mix(diffuseColor.rgb,capInk,w);
      }
    `)
  }
  const mesh = new Mesh(geometry,material)
  mesh.renderOrder = -1
  return mesh
}

/** Disposable view geometry, kept out of the source mesh and raycast lists. */
export class SectionLayer {
  private entries = new Map<SourceMesh,{status:CapResult['status'];cap?:CapMesh}>()
  private cancel?:()=>void
  private fill:SectionFill = 'open'
  private axis = -1
  private offset = 0
  private last = ''
  private failed = false
  constructor(private scene:Scene,private draw:()=>void,private create:()=>Worker,
    private report?:(state:CapReport)=>void) {}

  clear() {
    this.cancel?.()
    this.cancel = undefined
    for (const {cap} of this.entries.values()) {
      if (!cap) continue
      this.scene.remove(cap)
      cap.geometry.dispose()
      cap.material.dispose()
    }
    this.entries.clear()
    this.axis = -1
    this.last = ''
    this.failed = false
  }

  set(meshes:SourceMesh[],axis:number,offset:number,fill:SectionFill) {
    this.fill = fill
    if (fill==='open') return this.clear()
    if (axis===this.axis && offset===this.offset && !this.failed) return
    this.clear()
    this.axis = axis
    this.offset = offset
    let worker:Worker|undefined, index=0, limit=100000
    const finish = (failed=false)=>{
      if (this.cancel!==cancel) return
      cancel()
      this.cancel = undefined
      this.failed = failed
      this.draw()
    }
    const next = ()=>{
      if (this.cancel!==cancel) return
      try {
        while (index<meshes.length) {
          const mesh=meshes[index]
          const data=mesh.geometry.getAttribute('position').array
          if (!limit || data.length>9000000) {
            this.entries.set(mesh,{status:'limit'})
            index++
            continue
          }
          // One structured clone at a time. Never detach the model buffers.
          if (data.byteLength===data.buffer.byteLength) worker!.postMessage({positions:data,axis,offset,limit})
          else {
            const positions = new Float32Array(data)
            worker!.postMessage({positions,axis,offset,limit},[positions.buffer])
          }
          return
        }
        finish()
      } catch { finish(true) }
    }
    // The clipping plane follows the slider immediately. Coalesce cap jobs.
    const timer = setTimeout(()=>{
      try {
        worker = this.create()
        worker.onerror = worker.onmessageerror = ()=>finish(true)
        worker.onmessage = ({data}:MessageEvent<CapResult>)=>{
          if (this.cancel!==cancel) return
          if (!(data?.positions instanceof Float32Array) || data.positions.length%9 ||
              data.positions.length>limit*9) return finish(true)
          const cap = data.status==='filled' ? makeCap(data.positions,index) : undefined
          if (cap) {
            limit -= data.positions.length/9
            this.scene.add(cap)
          }
          this.entries.set(meshes[index++],{status:data.status,cap})
          next()
        }
        next()
      } catch { finish(true) }
    },80)
    const cancel = this.cancel = ()=>{clearTimeout(timer); worker?.terminate()}
  }

  sync(selected:string,dark:boolean,ratio:number,wire:boolean) {
    if (this.axis<0) return
    const state:CapReport = {busy:!!this.cancel,failed:this.failed,filled:0,open:0,skipped:0}
    for (const [source,{status,cap}] of this.entries) {
      const surface = source.userData.appearance?.surface
      const unsupported = source.position.lengthSq()!==0 || source.quaternion.w!==1 ||
        (surface && surface.alphaMode!=='OPAQUE')
      if (cap) cap.visible = source.visible && !wire && !unsupported
      if (!source.visible || status==='empty') continue
      if(status==='open'||unsupported||!cap){
        const reason=status==='open'?'Open mesh':status==='limit'?'Triangle limit':
          surface&&surface.alphaMode!=='OPAQUE'?'Non-opaque surface':'Transformed occurrence'
        const issues=state.issues??=[]
        if(issues.length<20)issues.push({id:source.name,reason})
      }
      if (status==='open') state.open++
      else if (unsupported || !cap) state.skipped++
      else if (!wire) {
        state.filled++
        const active = !!selected && source.name===selected
        const paint:CapPaint = cap.material.userData.cap
        paint.fill = this.fill
        paint.ratio = Math.max(1,ratio)
        paint.ink = dark ? 0xc6d2dd : 0x424c56
        cap.material.userData.ink.setHex(paint.ink)
        cap.material.color.setHex(dark ? active ? 0x51677f : 0x434950 : active ? 0xb9d1e7 : 0xd6dbe0)
      }
    }
    const key = JSON.stringify(state)
    if (key!==this.last) { this.last=key; this.report?.(state) }
  }
}

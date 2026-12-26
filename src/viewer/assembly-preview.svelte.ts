import type {Axis,BRepSession,JointPose,MotionStudy,Vector3SI} from '../sdk'
import type {Sweep,RotaryDrive} from '../sdk/assembly-motion'

type SDK = typeof import('../sdk/assembly-motion')
type Suggest = (driver:string,axis?:Axis)=>void
type Result={study?:MotionStudy;poses?:JointPose[];caption?:string;error?:string}
const solved=new WeakMap<BRepSession,{sweep:Sweep;revision:number;parts:BRepSession['parts'];automatic:boolean}>()

/** Cache at most one path for the currently loaded revision. Never use the
 * previous file or another occurrence as an implicit drive. */
async function solve(sdk:SDK,model:BRepSession,signal:AbortSignal,driver?:string){
  const {assignments,gravityMps2,revision}=model.physics.snapshot()
  const cached=solved.get(model)
  const parts=model.parts
  if(cached&&cached.parts===parts&&cached.revision===revision){
    if(driver?parts[cached.sweep.driver]?.id===driver:cached.automatic)
      return {sweep:cached.sweep,gravityMps2}
  }
  const relativeDensities=parts.map(p=>(assignments.get(p.id)?.densityKgM3??sdk.previewDensity)/sdk.previewDensity)
  const surfaces=await model.motionParts(signal)
  const sweep=await sdk.solveMotion(surfaces,{driver,relativeDensities},signal,()=>{})
  signal.throwIfAborted()
  if(model.parts!==parts)throw Error('Assembly changed.')
  solved.set(model,{sweep,revision,parts,automatic:driver===undefined})
  return {sweep,gravityMps2}
}

export class AssemblyPreview {
  mode = $state<MotionStudy['coupling']>()
  private sdk = $state.raw<SDK>()
  private sweep = $state.raw<Sweep>()
  private gravity:Vector3SI=[0,0,0]
  private message = $state('')
  private pending = $state(false)
  private controller?: AbortController
  private order: string[]
  private model?: BRepSession
  constructor(model:BRepSession|undefined, initial:MotionStudy, saved:boolean) {
    this.model=model
    this.order=model?.parts.map(p=>p.id)??[]
    this.mode=initial.coupling??(model&&!saved?'auto':undefined)
  }
  stop(){this.controller?.abort()}
  async select(mode:MotionStudy['coupling'],driver?:string,suggest?:Suggest) {
    this.stop()
    this.mode=mode
    this.sweep=undefined
    this.message=''
    this.pending=false
    if(!this.model||!mode)return
    const {signal}=this.controller=new AbortController()
    this.pending=true
    try {
      if(import.meta.env.MODE!=='hosted'&&!import.meta.env.DEV)throw Error('Use the hosted STEP Viewer.')
      const sdk=await import('../sdk/assembly-motion')
      signal.throwIfAborted()
      this.sdk=sdk
      if(mode==='assembly')return
      const {sweep,gravityMps2}=await solve(sdk,this.model,signal,driver)
      signal.throwIfAborted()
      this.gravity=gravityMps2
      this.sweep=sweep
      suggest?.(this.order[sweep.driver],sdk.driveAxis(sweep))
    } catch(e) {
      if(!signal.aborted)this.message=e instanceof Error?e.message:'Joint detection unavailable.'
    } finally {
      if(!signal.aborted)this.pending=false
    }
  }
  motor(study?:MotionStudy):RotaryDrive|undefined{
    const s=this.sweep
    if(!this.sdk||!s||study?.kind!=='revolute'||study.coupling!=='auto')return
    const sign=this.sdk.alignment(s,study.frame)
    if(sign)return this.sdk.createDrive(s,this.gravity,sign,study.angleRad)
  }
  preview(input:MotionStudy,ids:Set<string>):Result {
    if(this.pending)return {caption:'Finding connected parts…'}
    if(!this.sdk)return {error:this.message||'Loading motion…'}
    if(this.message&&input.kind==='revolute')return {error:this.message+' Choose Whole assembly for a rigid move.'}
    const study={...input,coupling:this.mode}
    return {study,...this.sdk.assemblyPreview(study,ids,this.order,this.sweep)}
  }
}

import type {Axis,BRepSession,JointPose,MotionStudy,Vector3SI} from '../sdk'
import type {Sweep,RotaryDrive,Strokes,Circuit,DriveContext} from '../sdk/assembly-motion'

type SDK = typeof import('../sdk/assembly-motion')
type Suggest = (driver:string,axis?:Axis)=>void
type Result={study?:MotionStudy;poses?:JointPose[];caption?:string;error?:string}
const solved=new WeakMap<BRepSession,{sweep:Sweep;revision:number;parts:BRepSession['parts'];automatic:boolean}>()

/** Cache at most one path for the currently loaded revision. Never use the
 * previous file or another occurrence as an implicit drive. */
async function solve(sdk:SDK,model:BRepSession,signal:AbortSignal,driver?:string,strokes?:Strokes,from?:Strokes){
  const {assignments,gravityMps2,revision}=model.physics.snapshot()
  const cached=from?undefined:matching(model,revision,driver,strokes)
  const parts=model.parts
  if(cached)return {sweep:cached.sweep,gravityMps2}
  const relativeDensities=parts.map(p=>(assignments.get(p.id)?.densityKgM3??sdk.previewDensity)/sdk.previewDensity)
  const retained=strokes&&sdk.adjustMotion(signal,strokes,from)
  const sweep=await (retained??sdk.solveMotion(await model.motionParts(signal),{driver,relativeDensities},signal,()=>{},strokes,from))
  signal.throwIfAborted()
  if(model.parts!==parts)throw Error('Assembly changed.')
  if(!from)solved.set(model,{sweep,revision,parts,automatic:driver===undefined})
  return {sweep,gravityMps2}
}

function matching(model:BRepSession,revision:number,driver?:string,strokes?:Strokes){
  const cached=solved.get(model)
  if(!cached||cached.parts!==model.parts||cached.revision!==revision||!sameSettings(cached.sweep,strokes))return
  if(driver?model.parts[cached.sweep.driver]?.id===driver:cached.automatic)return cached
}
function sameSettings(s:Sweep,strokes:Strokes=[0,0,0]){
  return strokes.every((x,i)=>x===(s.controls?.strokes[i]??0))
}
export class AssemblyPreview {
  adjusting=$state(false)
  problem=$state('')
  private restored?: Strokes
  get travel(){return this.sweep?.progress?.u}
  get controls(){return this.sweep?.controls}
  get session(){return this.model}
  get api(){return this.sdk!}
  async adjust(strokes:Strokes,circuit:Circuit,update:(s:Sweep)=>void,context:()=>DriveContext){
    const signal=this.controller?.signal,s=this.sweep
    if(!signal||!s?.controls||this.adjusting)return
    this.problem=''
    this.adjusting=true
    try{
      const model=this.model!,revision=model.physics.snapshot().revision
      if(sameSettings(s,strokes))return
      const {sweep}=await solve(this.api,model,signal,this.order[s.driver],strokes,s.controls.strokes)
      const result=await this.api.moveStrokes(s,sweep,signal,circuit,next=>{this.sweep=next;update(next)},{
        context,lock:async held=>(await solve(this.api,model,signal,this.order[s.driver],held.controls!.strokes)).sweep
      })
      this.problem=result.problem??''
      signal.throwIfAborted()
      solved.set(model,{sweep:result.study,revision,parts:model.parts,automatic:false})
    }catch(e){
      if(!signal.aborted)this.problem=(e instanceof Error?e.message:'Cannot solve.')+' Previous pose retained.'
    }finally{if(!signal.aborted)this.adjusting=false}
  }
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
    this.restored=initial.strokesM
    this.order=model?.parts.map(p=>p.id)??[]
    this.mode=initial.coupling??(model&&!saved?'auto':undefined)
  }
  stop(){this.controller?.abort()}
  async select(mode:MotionStudy['coupling'],driver?:string,suggest?:Suggest) {
    this.stop()
    this.mode=mode
    this.adjusting=false;this.problem=''
    const strokes=this.restored;this.restored=undefined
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
      const {sweep,gravityMps2}=await solve(sdk,this.model,signal,driver,strokes)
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
  private settings(input:MotionStudy){
    const s=this.sweep
    if(input.kind==='revolute'&&s?.controls&&this.api.alignment(s,input.frame)&&!sameSettings(s))
      return {strokesM:s.controls.strokes}
    return {}
  }
  preview(input:MotionStudy,ids:Set<string>):Result {
    if(this.pending)return {caption:'Finding connected parts…'}
    if(!this.sdk)return {error:this.message||'Loading motion…'}
    if(this.message&&input.kind==='revolute')return {error:this.message+' Choose Whole assembly for a rigid move.'}
    const study={...input,coupling:this.mode,...this.settings(input)}
    return {study,...this.sdk.assemblyPreview(study,ids,this.order,this.sweep)}
  }
}

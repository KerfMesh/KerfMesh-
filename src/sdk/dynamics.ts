export type Vec=[number,number,number]
export type Box={center:Vec;size:Vec;yaw?:number}
export type Study={
  version:1;revision:number;units:'SI';body:Box;massKg:number
  mode?:'dynamic'|'fixed'|'driven';velocityMps?:Vec
  surface?:{friction:number;restitution:number;source:string}
  // One-axis translation on a horizontal supporting surface. Yaw is fixed.
  push?:{axis:'x'|'z';duration:number;friction?:number;floor:Box}
  joint?:{kind:'hinge'|'slide';anchor:Vec;travel:number;reverse?:boolean}
  gravity:Vec;force?:Vec;torque?:Vec;obstacles:Box[];seconds:number;hz:60|120|240
}
export function validate(s:Study){
  const vec=(v:Vec)=>Array.isArray(v)&&v.length===3&&v.every(n=>Number.isFinite(n)&&Math.abs(n)<=1e5)
  const box=(b:Box)=>!!b&&(b.yaw===undefined||Number.isFinite(b.yaw))&&vec(b.center)&&vec(b.size)&&b.size.every(n=>n>=.001&&n<=100)
  const j=s.joint,p=s.push
  const mode=s.mode??'dynamic',a=s.surface
  if(!['dynamic','fixed','driven'].includes(mode)||
    (mode==='driven'?(!s.velocityMps||!vec(s.velocityMps)):s.velocityMps!==undefined)||
    (mode!=='dynamic'&&(j||p||s.force||s.torque)))throw Error('Invalid body mode')
  if(a!==undefined&&(!a||![a.friction,a.restitution].every(Number.isFinite)||a.friction<0||a.friction>1.5||
    a.restitution<0||a.restitution>1||typeof a.source!=='string'||!a.source.trim()||a.source.length>120))
    throw Error('Surface properties need a source and valid coefficients')
  if(p?.friction!==undefined&&(!Number.isFinite(p.friction)||p.friction<0||p.friction>1.5))throw Error('Invalid friction')
  if(j?.reverse!==undefined&&(j.kind!=='hinge'||typeof j.reverse!=='boolean'))throw Error('Invalid hinge direction')
  if(p&&(j||s.torque||!s.force||!vec(s.force)||!['x','z'].includes(p.axis)||!box(p.floor)||
    !Number.isFinite(p.duration)||p.duration<=0||p.duration>s.seconds||
    s.force[1]!==0||s.force[p.axis==='x'?2:0]!==0))throw Error('Invalid push study')
  if(s.version!==1||s.units!=='SI'||!Number.isSafeInteger(s.revision)||s.revision<0||!vec(s.gravity)||
    ![60,120,240].includes(s.hz)||!(s.seconds>0&&s.seconds<=5)||!Number.isFinite(s.seconds)||
    !(s.massKg>0&&s.massKg<=1e5)||!Number.isFinite(s.massKg)||!box(s.body)||!Array.isArray(s.obstacles)||(!p&&!!s.body.yaw)||s.obstacles.length>200||
    !s.obstacles.every(box)||(s.force&&!vec(s.force))||(s.torque&&!vec(s.torque))||
    (j&&(!['slide','hinge'].includes(j.kind)||!vec(j.anchor)||!Number.isFinite(j.travel)||j.travel<=0||j.travel>(j.kind==='slide'?10:Math.PI))))
    throw Error('Invalid SI study')
}
export function localInertia(box:Box,kg:number):Vec{
 const [a,b,c]=box.size
 if(![a,b,c,kg].every(n=>Number.isFinite(n)&&n>0&&n<=1e5))throw Error('Invalid inertia inputs')
 return [(b*b+c*c)*kg/12,(a*a+c*c)*kg/12,(a*a+b*b)*kg/12]
}
export type Frame={rotation?:[number,number,number,number];time:number;center:Vec;angle:number;contact:boolean;hit?:number}
export type Result={revision:number;frames:Frame[];engine:string;hz:number
 diagnostics?:{mode:string;inertiaKgM2:Vec;dt:number;steps:number;contacts:number;source:string;friction:number;restitution:number}}
export function lockResult(result:Result){
 for(const frame of result.frames){
  Object.freeze(frame.center);if(frame.rotation)Object.freeze(frame.rotation);Object.freeze(frame)
 }
 if(result.diagnostics){Object.freeze(result.diagnostics.inertiaKgM2);Object.freeze(result.diagnostics)}
 Object.freeze(result.frames)
 return Object.freeze(result)
}
export function simulate(request:Study,signal:AbortSignal):Promise<Result>{
  validate(request)
  signal.throwIfAborted()
  const revision=request.revision
  return new Promise((resolve,reject)=>{
    const worker=new Worker(new URL('./dynamics.worker.ts',import.meta.url),{type:'module'})
    function finish(){worker.terminate();clearTimeout(timer);signal.removeEventListener('abort',abort)}
    function abort(){finish();reject(signal.reason??Error('Physics timeout'))}
    const timer=setTimeout(abort,30000)
    signal.addEventListener('abort',abort,{once:true})
    worker.onmessage=({data})=>{
      finish()
      if(data.error||data.revision!==revision||revision!==request.revision)reject(Error(data.error||'Stale result'))
      else {
        try{resolve(lockResult(data))}catch{reject(Error('Invalid physics result'))}
      }
    }
    worker.onerror=()=>{finish();reject(Error('Unable to start the local physics engine.'))}
    worker.onmessageerror=()=>{finish();reject(Error('Invalid worker response'))}
    try{worker.postMessage(request)}catch(e){finish();reject(e)}
  })
}
/** Static reactions at two simple supports under a vertical resultant. */
export function reactions(weightN:number,spanM:number,offsetM:number) {
  if(![weightN,spanM,offsetM].every(Number.isFinite)||spanM<=0||weightN<=0)throw Error('Invalid support load')
  const right=weightN*offsetM/spanM
  return {left:weightN-right,right,outside:offsetM<0||offsetM>spanM}
}

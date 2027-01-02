/** SI, one independent drive. A spatial constraint assembly can first reduce
 * its inertia and loads to the same coordinate (e.g. a STEP shaft sweep). */
export type Link = {from:string,to:string}
export type Coordinate = {q:number,speed:number}

function knownBody(edges:Map<string,Set<string>>,id:string) {
  const children=edges.get(id)
  if(!children) throw Error('Unknown body')
  return children
}
export function auditDrive(bodies:readonly string[],driver:string,links:readonly Link[]) {
  const edges=new Map(bodies.map(id=>[id,new Set<string>()]))
  if (!edges.has(driver)||edges.size!==bodies.length||bodies.some(b=>typeof b!=='string'||!b.trim()))
    throw Error('Unknown driver, duplicate or missing body')
  for(const {from,to} of links) {
    const children=knownBody(edges,from)
    if(!edges.has(to)||from===to||children.has(to)) throw Error('Invalid or duplicate joint')
    children.add(to)
  }
  const seen=new Set([driver])
  for(const id of seen) for(const child of edges.get(id)!) seen.add(child)
  return {connected:[...seen],disconnected:bodies.filter(id=>!seen.has(id))}
}

export function driveBalance(applied:number,gravity:number,bias:number,inertia:number,loss:number,speed:number,friction=0) {
  if(!(inertia>0&&friction>=0&&Number.isFinite(inertia+applied+gravity+bias+loss+friction+speed)))
    throw Error('Invalid drive balance')
  const net=applied+gravity-loss-bias
  const dry=speed===0?Math.max(-friction,Math.min(friction,net)):friction*Math.sign(speed)
  return {acceleration:(net-dry)/inertia,loss:loss+dry,stalled:speed===0&&Math.abs(net)<=friction}
}

export function stepCoordinate({q,speed}:Coordinate,dt:number,rate:(q:number,speed:number)=>number):Coordinate {
  if(!(dt>0&&Number.isFinite(dt+q+speed))) throw Error('Invalid coordinate step')
  const a=rate(q,speed),v=speed+a*dt/2
  const b=rate(q+speed*dt/2,v),u=speed+b*dt/2
  const c=rate(q+v*dt/2,u),z=speed+c*dt
  const d=rate(q+u*dt,z)
  const next=q+dt*(speed+2*v+2*u+z)/6,w=speed+dt*(a+2*b+2*c+d)/6
  if(!Number.isFinite(next+w)) throw Error('Non-finite drive response')
  return {q:next,speed:w}
}

/** Ideal scalar transmissions. Fixed locks the child to its parent's motion.
 * A pin constrains a guided slider to the intersection with a rigid rod.
 * A captive cam is bilateral. It can pull as well as push. */
export type Transmission = Link & (
  | {kind:'fixed'}
  | {kind:'revolute'|'slide',ratio:number,offset?:number}
  | {kind:'pin',radiusM:number,rodM:number,offsetM:number}
  | {kind:'cam',liftM:(angleRad:number)=>number}
)
export interface DriveBody {
  id:string
  /** Linear mass (kg) or moment about the bearing (kg·m²). */
  inertia:number
  rest?:number
  limits?:readonly [number,number]
}

function checkBody({inertia,rest=0,limits}:DriveBody) {
  if(!(inertia>=0&&Number.isFinite(inertia+rest))) throw Error('Invalid inertia or rest coordinate')
  if(limits && !(Number.isFinite(limits[0]+limits[1])&&limits[0]<=limits[1])) throw Error('Invalid travel')
}
function pin(radius:number,length:number,offset:number) {
  if(!(length>radius&&radius>0&&Number.isFinite(length+radius+offset))) throw Error('Impossible crank')
  return (q:number)=>offset+radius*Math.cos(q)-Math.sqrt(length**2-(radius*Math.sin(q))**2)
}
function constraint(j:Transmission) {
  switch(j.kind) {
    case 'fixed':return (v:number)=>v
    case 'revolute':case 'slide':{
      const {ratio,offset=0}=j
      if(!ratio||!Number.isFinite(ratio+offset))throw Error('Invalid transmission ratio')
      return (v:number)=>ratio*v+offset
    }
    case 'cam':return j.liftM
    case 'pin':return pin(j.radiusM,j.rodM,j.offsetM)
    default:throw Error('Unknown joint')
  }
}

type Sample = Record<string,number>
export interface DriveContact {
  id:string
  /** Minimum signed separation in metres of two surfaces at this pose. */
  gapM:(pose:Readonly<Record<string,number>>)=>number
}

function contactTest(bodies:readonly DriveBody[],pairs:readonly DriveContact[]) {
  const limited=bodies.filter(b=>b.limits)
  if(pairs.some(p=>!p.id||typeof p.gapM!=='function')||new Set(pairs.map(p=>p.id)).size!==pairs.length)
    throw Error('Invalid contact pair')
  return (frame:Sample) => {
    for(const b of limited) if(frame[b.id]<b.limits![0]||frame[b.id]>b.limits![1])return b.id
    for(const pair of pairs) {
      const gap=pair.gapM(frame)
      if(!Number.isFinite(gap))throw Error('Invalid contact clearance')
      if(gap<0)return pair.id
    }
    return ''
  }
}

export function compileDrive(bodies:readonly DriveBody[],driver:string,joints:readonly Transmission[],
    pairs:readonly DriveContact[]=[]) {
  const audit=auditDrive(bodies.map(b=>b.id),driver,joints)
  bodies.forEach(checkBody)
  if(!bodies.find(b=>b.id===driver)!.inertia) throw Error('Driver needs inertia')
  const index=new Map(joints.map(j=>[j.to,{from:j.from,move:constraint(j)}]))
  if(index.size!==joints.length||index.has(driver))throw Error('Overconstrained drive')
  const rest:Sample=Object.create(null)
  for(const b of bodies)rest[b.id]=b.rest??0
  const order=audit.connected.slice(1).map(id=>({id,...index.get(id)!}))
  const moving=bodies.filter(b=>!audit.disconnected.includes(b.id))
  function sample(q:number):Sample {
    const out=Object.assign(Object.create(null),rest)
    out[driver]=q
    for(const {id,from,move} of order)out[id]=move(out[from])
    if(!bodies.every(b=>Number.isFinite(out[b.id]))) throw Error('Non-finite joint coordinate')
    return out
  }
  /** Reflect inertia and resistive loads through local motion ratios.
   * A disconnected island stays parked and contributes neither. */
  function reflect(q:number,loads:Sample={}) {
    const h=1e-6,a=sample(q-h),b=sample(q+h)
    let inertia=0,resistance=0
    for(const body of moving) {
      const id=body.id,ratio=(b[id]-a[id])/(2*h)
      const load=Object.hasOwn(loads,id)?loads[id]:0
      if(!(load>=0&&Number.isFinite(load))) throw Error('Invalid joint resistance')
      inertia+=body.inertia*ratio**2
      resistance+=Math.abs(ratio)*load
    }
    return {inertia,resistance}
  }
  const test=contactTest(bodies,pairs)
  const blocked=(q:number)=>test(sample(q))
  /** Search each interval, including interior samples. The caller bounds
   * the interval by the narrowest lobe of the declared cam profile. */
  function sweep(from:number,to:number,subdivisions=8) {
    if(!Number.isInteger(subdivisions)||subdivisions<1||subdivisions>4096)throw Error('Invalid sweep')
    if(!Number.isFinite(from+to)) throw Error('Invalid sweep endpoints')
    if(blocked(from))throw Error('Initial joint overlap')
    let lo=from
    for(let i=1;i<=subdivisions;i++) {
      let hi=from+(to-from)*i/subdivisions
      const hit=blocked(hi)
      if(hit) {
        for(let k=0;k<36;k++) {
          const mid=(lo+hi)/2
          if(blocked(mid))hi=mid
          else lo=mid
        }
        return {q:lo,hit}
      }
      lo=hi
    }
    return {q:to,hit:''}
  }
  return {audit,sample,reflect,sweep}
}

export interface MotorArc {
  deltaRad:number
  speedRadS:number
  inertiaBefore:number
  inertiaAfter:number
  torqueLimitNm:number
  resistanceNm:number
  speedLimitRadS:number
}

/** One-way, speed-governed shaft. Work-energy over an angular cell with
 * linearly varying kinetic energy. The speed governor can dissipate energy,
 * never supply it. Integrate time from speed, including spin-up from rest.
 * No advance is committed if the drive cannot cross the cell. */
export function motorArc(p:MotorArc) {
  const {deltaRad:q,speedRadS:w,inertiaBefore:i,inertiaAfter:j,
    torqueLimitNm:limit,resistanceNm:load,speedLimitRadS:max}=p
  if(![q,i,j,max].every(v=>v>0&&Number.isFinite(v))||
     ![w,limit,load].every(v=>v>=0&&Number.isFinite(v)))throw Error('Invalid motor step')
  const energy=.5*i*w*w
  const balance=driveBalance(limit,0,0,i,load,0)
  const available=energy+balance.acceleration*i*q
  if(available<=0) return {stalled:true,speedRadS:0,dt:0,torqueNm:limit,workJ:0}
  const speedRadS=Math.min(max,Math.sqrt(2*available/j))
  const kinetic=.5*j*speedRadS**2-energy
  const torqueNm=Math.min(limit,Math.max(0,load+kinetic/q))
  const rate=balance.acceleration*i-.5*(j-i)*max**2/q
  // The ramp ends when the governor first engages.
  const ramp=speedRadS===max&&rate>0?Math.min(q,Math.max(0,.5*i*(max**2-w**2)/rate)):q
  const dt=2*ramp/(w+speedRadS)+(q-ramp)/max
  return {stalled:false,speedRadS,dt,torqueNm,workJ:torqueNm*q}
}

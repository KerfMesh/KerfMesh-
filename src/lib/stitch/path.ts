import { foldResultant } from '../physics/strand'

/** Millimetres, Y up. A positive Z coordinate is towards the operator.
 * Cam parameters from the original mechanism. Points are geometric guides for
 * one continuous yarn in material order, starting at the clamped tail. */
export type Point = [number, number, number]
/** Measured from the original mesh. See tests/pen-geometry.test.ts. */
export const sourcePen=Object.freeze({
  seatMM:.20579, strandMM:.182, openMM:.81837, footGapMM:.145, thicknessMM:.585,
})
export const pitch=4.2, xA=-1.39, xB=2.108, fork=2.59, noseMM=.60
const sin=Math.sin(Math.PI/12), cos=Math.cos(Math.PI/12)
const point=(x:number,y:number,z=0):Point=>[x,y,z]
export function ramp(t:number,a:number,b:number) {
  const f=Math.max(0,Math.min(1,(t-a)/(b-a)))
  return f*f*(3-2*f)
}
function mix(a:Point,b:Point,s:number):Point {
  return [a[0]+s*(b[0]-a[0]),a[1]+s*(b[1]-a[1]),a[2]+s*(b[2]-a[2])]
}
export function separation(a:Point,b:Point) {
  return Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])
}
export function drawn(path:Point[],end=path.length) {
  let length=0
  for(let i=1;i<end;i++) length+=separation(path[i-1],path[i])
  return length
}

export function camLift(t:number) {
  const s=(a:number,b:number)=>ramp(t,a,b)
  const a=10.5*(1-s(.01,.155)+s(.353,.505))
  const b=10.5-8.95*s(.08,.209)-1.55*s(.228,.274)+1.65*s(.313,.378)+8.85*s(.38,.55)
  return {a,b}
}

/** Axial keeper travel in mm relative to the parked carriage. */
export function forkTravel(t:number,insert:number) {
  return 2.32*ramp(t,.554,.645)-3.58*insert+1.26*ramp(t,.856,.971)
}

export function penPose(t:number,{a,b}=camLift(t)) {
  const s=(a:number,b:number)=>ramp(t,a,b)
  const eye=point(.5-sin*(a-1.025),-6+cos*(a-1.025))
  const jaw=point(.5+sin*b,-6+cos*b)
  const insert=s(.658,.731)
  const span=1.32-.43*s(.553,.59)-.655*s(.592,.654)+1.085*s(.729,.787)
  return {a,b,eye,jaw,seat:0,flex:[0,0] as [number,number],tip:[eye[1]-1.58,jaw[1]-.427] as [number,number],span,insert,
    grip:t>=.31 && t<.79,feed:s(.87,.985),release:0,
    loopFailure:'',pickupMarginMM:null as number|null,captured:false,
    spreaderN:0,spreaderMM:0,apertureMM:0,bendJ:0,
    legBendMM:0,spread:0}
}
export type Pose=ReturnType<typeof penPose>
function supply(a:number,eye:Point) {
  const guide=(q:number)=>point(.5-cos*cos-sin*q,-6-cos*sin+cos*q,.47)
  return [eye,point(eye[0]+.07,eye[1]-.29,.37),guide(a-.66),guide(a+8.5),
    point(-5,14.5,3.8),point(-5.8,23,6.1)]
}
const entry=(j:number,z:number)=>point(xA+.15*j,.135,z)
const under=(j:number,z:number,h:number)=>point(xA+.15*j,-h-.14,z+.11*j)
const exit=(j:number,z:number,h:number)=>point(xB+.15*j,-h-.14,z+.11*j)

/** Radiused crown beyond the ends of the keeper tines. The previous loop
 * contracts around the newly pulled bight while the fork is withdrawn. */
function crown(j:number,z:number,advance:number,seat:number):Point[] {
  const start=point(xB+.15*j,.14,z)
  const far=fork+1.62*j, near=xB+.69*j
  const tip=1.26*advance
  const held=[point(xB+.38*j,.58,z),point(far,1.34,tip-.28),point(far,2.07,tip-.15),
    point(far,2.15,tip+.18),point(fork+.95*j,2.18,tip+.32),point(fork,2.18,tip+.38)]
  const settled=[point(near,.17,z+.68),point(near,.18,z+pitch-.38),point(near,.2,z+pitch+.04),
    point(near-.10*j,.22,z+pitch+.43),point(xB+.36*j,.23,z+pitch+.66),point(xB,.23,z+pitch+.74)]
  return [start,...held.map((p,i)=>mix(p,settled[i],seat))]
}
function loop(j:number,z:number,h:number,feed:number,seat:number) {
  return [entry(j,z),under(j,z,h),exit(j,z,h),...crown(j,z,feed,seat)]
}

// During lift, both legs change direction at the edge of the B opening.
// The fork takes the load only after it has been inserted and spread.
function pickup(j:number,pose:Pose,h:number) {
  const {jaw,span,spread,feed,release}=pose
  const z=-feed*pitch
  const y=.14-pose.flex[1]
  h+=pose.flex[1]
  const lift=ramp(jaw[1],-h-.46,-h-.14)
  const base=exit(j,z,h)
  const lower=mix(jaw,base,lift)
  const upper=mix(lower,point(xB+.15*j,y,z),ramp(jaw[1],-h-.14,y))
  const rail=crown(j,z,feed,0)
  const capture=spread*ramp(jaw[1],1.55,3)
  const guides=rail.map((p,i)=>{
    const u=i/(rail.length-1)
    const straight=mix(upper,jaw,u)
    straight[0]+=j*pose.legBendMM*Math.sin(Math.PI*u)
    const grasp=i===rail.length-1 ? jaw : i===1 ? p : point(fork+(span+.30)*j,p[1],p[2])
    const bent=i>0?mix(straight,grasp,capture):straight
    return mix(bent,p,release)
  })
  return [lower,...guides]
}
function liveLoop(path:Point[],p:Pose,h:number) {
  const z=-pitch*p.feed
  const bottomH=h+p.flex[0],y=.135-p.flex[0]
  path.push(under(1,z,bottomH),...pickup(1,p,h))
  const seat=path.length-1
  path.push(...pickup(-1,p,h).reverse().slice(1))
  const a=ramp(p.eye[1],-5,-bottomH-.14)
  const bottom=mix(p.eye,under(-1,z,bottomH),a)
  const top=mix(bottom,point(xA-.15,y,z),ramp(p.eye[1],-bottomH-.14,y))
  path.push(bottom,top,mix(top,point(xA+.15,y,0),ramp(p.eye[1],y,2)))
  return seat
}
// Reference geometry alone has ideal guide positions for the asset tests.
// A simulation must pass its actual constrained pose and capture latch.
function idealGuides(t:number) {
  const pose=penPose(t)
  return {...pose,seat:ramp(t,.59,.649),captured:t>=.31,spread:pose.insert,release:ramp(t,.79,.85)}
}
export function yarnRoute(n:number,t:number,h:number,p:Pose=idealGuides(t)) {
  const path:Point[]=[entry(-1,-(n+1+p.feed)*pitch)]
  let lockedEnd=1
  for(let k=n;k>0;k--){
    const z=-(k+p.feed)*pitch,seat=k>1?1:p.seat
    path.push(...loop(1,z,h,1,seat),...loop(-1,z,h,1,seat).reverse().slice(1))
    if (k>1) lockedEnd=path.length
  }
  const seamEnd=path.length
  const surface=point(xA+.15,.135-p.flex[0],-pitch*p.feed)
  path.push(surface)
  let seat=-1
  if (p.captured) seat=liveLoop(path,p,h)
  else path.push(mix(surface,under(1,0,h+p.flex[0]),ramp(p.flex[0]-p.eye[1],-.135,h+.14)))
  const eyeAt=path.length
  path.push(...supply(p.a,p.eye))
  const lockedMM=Math.round(drawn(path,lockedEnd)*1e8)/1e8
  const gripLegs=p.grip && seat>0?foldResultant(path,seat):0
  return {path,gripLegs,lockedMM,freeMM:drawn(path)-lockedMM+64,seamEnd,eyeAt}
}

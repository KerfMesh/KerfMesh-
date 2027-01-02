import { Quaternion, Vector3 } from 'three'
import { yarnRoute } from '../lib/stitch/path'
import { nominal } from '../lib/stitch/press'
import type { Part } from './document'

type Route=ReturnType<typeof yarnRoute>
const radiusMM=.091, sides=8, arcSteps=8
// 12 sewn pairs, one live pickup and its supply, then optional take-up guides.
const maxGuides=12*19+27+30, maxRings=maxGuides+arcSteps-1
const meshRings=3*maxRings
const vectors=(n:number)=>Array.from({length:n},()=>new Vector3())
const cos=Array.from({length:sides},(_,i)=>radiusMM*Math.cos(i*2*Math.PI/sides))
const sin=Array.from({length:sides},(_,i)=>radiusMM*Math.sin(i*2*Math.PI/sides))
const arc=Array.from({length:arcSteps+1},(_,i)=>4*i*(arcSteps-i)/(arcSteps*arcSteps))

// The solver supplies excess length only. Show it as one bow between the
// supply guides. Match the polyline length without moving any contact.
function height(span:number,extra:number) {
  let low=0, high=(span+extra)/2
  for (let i=0;i<18;i++) {
    const mid=(low+high)/2
    let length=0
    for (let j=1;j<=arcSteps;j++)
      length+=Math.hypot(span/arcSteps,mid*(arc[j]-arc[j-1]))
    if (length<span+extra) low=mid
    else high=mid
  }
  return (low+high)/2
}

function centerline(points:Vector3[]) {
  const tip=new Vector3(), offset=new Vector3()
  function bow(n:number,slack:number) {
    const start=points[n-1], h=height(start.distanceTo(tip),slack)
    offset.subVectors(tip,start)
    // Project gravity onto the plane normal to the free span.
    offset.normalize()
    const y=offset.y
    offset.multiplyScalar(y)
    offset.y-=1
    offset.normalize()
    if (!offset.lengthSq()) offset.set(0,0,1)
    for (let j=1;j<arcSteps;j++)
      points[n++].lerpVectors(start,tip,j/arcSteps).addScaledVector(offset,h*arc[j])
    return n
  }
  function validate(count:number,slack:number) {
    if (count>maxGuides || !Number.isFinite(slack) || slack>10000 || slack<0)
      throw Error('Invalid yarn route or slack')
  }
  return ({path,eyeAt}:Route,slack:number)=>{
    validate(path.length,slack)
    let n=0
    for (let i=0;i<path.length;i++) {
      tip.fromArray(path[i])
      if (!(tip.lengthSq()<1e10)) throw Error('Invalid yarn point')
      // Several pickup guides coalesce while the catcher closes.
      if (n && tip.distanceToSquared(points[n-1])<1e-6) continue
      if (n && i===eyeAt+3 && slack>1e-5) n=bow(n,slack)
      points[n++].copy(tip)
    }
    return n
  }
}

// Round the displayed spans using the solver's bending rigidity. Convert
// sqrt(B/T) from metres to mm. Limit the turn close to the rigid guides.
// This tessellation never changes the solver's conserved material lengths.
function curve(raw:Vector3[],points:Vector3[]) {
  const u=new Vector3(),v=new Vector3()
  return (n:number,tensionN:number,bendNm2:number)=>{
    const bend=Math.min(.42,Math.sqrt(1e6*bendNm2/Math.max(.001,tensionN)))
    let count=0
    points[count++].copy(raw[0])
    for(let i=1;i<n-1;i++) {
      const q=raw[i]
      u.subVectors(raw[i-1],q)
      v.subVectors(raw[i+1],q)
      const a=u.length(),b=v.length()
      const guide=q.y>.4 || q.y<-.2
      const r=Math.min(.42*a,.42*b,bend,guide ? .06 : .42)
      if(r<.021 || u.dot(v)<-.986*a*b) {
        points[count++].copy(q)
        continue
      }
      points[count++].copy(q).addScaledVector(u,r/a)
      points[count++].copy(q).addScaledVector(u,.25*r/a).addScaledVector(v,.25*r/b)
      points[count++].copy(q).addScaledVector(v,r/b)
    }
    if(n>1) points[count++].copy(raw[n-1])
    return count
  }
}

/** Parallel transport from the incoming leg to the angle bisector and
 * through the same half-turn to the outgoing leg. This keeps a circular
 * section through sharp folds without extending mitres through the jaw. */
function frame() {
  const incoming=new Vector3(), outgoing=new Vector3(), tangent=new Vector3()
  const normal=new Vector3(), binormal=new Vector3(), rotation=new Quaternion()
  return (ring:Vector3[],point:Vector3,next:Vector3|undefined,first:boolean)=>{
    if (next) outgoing.subVectors(next,point).normalize()
    if (first) {
      incoming.copy(outgoing)
      if (Math.abs(incoming.y)<.95) normal.set(0,1,0)
      else normal.set(1,0,0)
      normal.cross(incoming).normalize()
    }
    tangent.addVectors(incoming,outgoing)
    if (tangent.lengthSq()<1e-10) tangent.copy(normal)
    else tangent.normalize()
    rotation.setFromUnitVectors(incoming,tangent)
    normal.applyQuaternion(rotation).normalize()
    binormal.crossVectors(tangent,normal)
    for (let i=0;i<sides;i++)
      ring[i].copy(point).addScaledVector(normal,cos[i]).addScaledVector(binormal,sin[i])
    normal.applyQuaternion(rotation)
    incoming.copy(outgoing)
  }
}

/** One continuous strand. Route coordinates and slack are in mm, the
 * non-indexed display mesh is in metres. Reuse the same Part on each frame. */
export function makeStitchYarn() {
  const positions=new Float32Array(18*sides*meshRings)
  const parts:Part[]=[{id:'yarn',name:'Thread',positions,shade:0xff362e,lift:0}]
  const raw=vectors(maxRings), points=vectors(meshRings), rings=[vectors(sides),vectors(sides)]
  const trace=centerline(raw), smooth=curve(raw,points), section=frame()
  let cursor=0
  function vertex(p:Vector3) {
    positions[cursor++]=p.x/1000
    positions[cursor++]=p.y/1000
    positions[cursor++]=p.z/1000
  }
  function sweep(n:number) {
    for (let i=0;i<n;i++) {
      const ring=rings[i%2], prev=rings[1-i%2]
      section(ring,points[i],i+1<n?points[i+1]:undefined,i===0)
      for (let a=0;a<sides;a++) {
        const b=(a+1)%sides
        if (i===0) {
          vertex(points[i]); vertex(ring[b]); vertex(ring[a])
        } else {
          vertex(prev[a]); vertex(prev[b]); vertex(ring[b])
          vertex(prev[a]); vertex(ring[b]); vertex(ring[a])
        }
        if (i===n-1) {
          vertex(points[i]); vertex(ring[a]); vertex(ring[b])
        }
      }
    }
  }
  function update(route:Route,slackMM:number,tensionN=.2,bendNm2=nominal.bendNm2) {
    if(!Number.isFinite(bendNm2) || bendNm2<0) throw Error('Invalid yarn bending rigidity')
    const n=smooth(trace(route,slackMM),tensionN,bendNm2), last=cursor
    cursor=0
    if (n>1) sweep(n)
    if (cursor<last) positions.fill(0,cursor,last)
  }
  update(yarnRoute(0,0,.585),0)
  return {parts,update}
}

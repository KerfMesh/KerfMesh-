import test from 'node:test'
import assert from 'node:assert/strict'
import type { Metric, Part, Reading, XYZ } from '../src/sdk/contracts'
import { linkedPair, recheckPair } from '../src/sdk/geometry/pair-link'
import { recheckMesh } from '../src/sdk/geometry/feature-link'
import type { Pick } from '../src/sdk/geometry/features'
import { dimensionTriangle } from '../src/sdk/geometry/dimension'
import { proposeDimensions } from '../src/sdk/dimension-revision'
import { saveDimension, meshProvenance, packDimensions, openDimensions, inspectDimensions, dimensionStatus } from '../src/sdk/engineering'

function plate(id='a',w=.125,h=.0625,shift=0,z=0):Part {
  const positions=new Float32Array([0,0,z,w,0,z,w+shift,h,z, 0,0,z,w+shift,h,z,shift,h,z])
  return {id,name:id,positions,shade:0,lift:0}
}
const original=plate(), revised=plate('a',.25,.125,.0625)
const pick=(kind:Pick['kind'],point:XYZ,part=original,index=0):Pick=>({kind,point,positions:part.positions,index})
const a=pick('edge',[.03125,0,0]),b=pick('edge',[.125,.015625,0])
const signal=new AbortController().signal
const blob=(data:unknown)=>new Blob([JSON.stringify(data)])
const check=(parts:Part[],rows:ReturnType<typeof saveDimension>[])=>proposeDimensions(parts,rows,signal,recheckMesh,recheckPair)
async function capture(first=a,second=b,method:Metric='minimum',angle=false,other=original) {
  const result=await linkedPair({a:first,b:second})
  assert.ok('ends' in result && result.pairLinks)
  const ends=method==='minimum'?result.ends:result.analysis[method]!.ends!
  const [x,y]=ends
  const triangle=method!=='minimum'?dimensionTriangle(result.analysis,method):undefined
  const reading:Reading={markers:[],method,pairLinks:result.pairLinks,angle:result.angle,
    angleReference:result.angleReference,triangle:triangle&&{...triangle,screen:{x:0,y:0}},
    provenance:meshProvenance,witnesses:[{part:'a',pointM:x},{part:other.id,pointM:y}],
    mm:Math.hypot(...x.map((n,i)=>n-y[i]))*1000}
  return saveDimension([original,other],reading,angle?{title:'Corner',note:'Keep',nominalDeg:90,toleranceDeg:1}:
    {title:'Spacing',note:'Keep',nominalMM:reading.mm,toleranceMM:.1},false,angle?'angle':'distance')
}

test('v5 preserves pick fractions, recomputes angle, extension, triangle and tolerance across two revisions',async()=>{
  const d=await capture(a,b,'toA')
  const angle={...await capture(a,b,'minimum',true),shown:false}
  const file=await packDimensions([original],[d,angle],signal)
  assert.equal(file.version,5)
  assert.deepEqual(await openDimensions([original],blob(file),signal),[d,angle])
  await assert.rejects(openDimensions([revised],blob(file),signal),/Geometry changed/)
  const review=await inspectDimensions([revised],blob(file),signal)
  const [distance,corner]=await check([revised],review.rows)
  assert.equal(d.distanceMM,15.625)
  assert.equal(distance.after!.distanceMM,31.25)
  assert.equal(distance.after!.extended,true)
  assert.equal(distance.after!.method,'toA')
  assert.equal(distance.after!.offsetMM,203.125)
  assert.equal(distance.after!.triangle?.foot,0)
  assert.equal(dimensionStatus(distance.after!),'Outside limit')
  assert.ok(Math.abs(corner.after!.angleDegrees!-63.43494882)<1e-6)
  assert.equal(corner.after!.nominalDeg,90)
  assert.equal(corner.after!.shown,false)
  assert.equal(corner.after!.note,'Keep')
  assert.equal(dimensionStatus(corner.after!),'Outside limit')
  assert.equal(dimensionStatus(angle),'Within limit')
  const back=await check([original],[distance.after!,corner.after!])
  assert.equal(back[0].after!.offsetMM,d.offsetMM)
  assert.equal(back[1].after!.angleDegrees,90)
})

test('two occurrences retain their roles for minimum, common normal and reverse perpendicular',async()=>{
  const other=plate('b',.125,.0625,0,.03125)
  const across=pick('edge',[.03125,0,.03125],other)
  const rows=await Promise.all((['minimum','common','toB'] as const).map(m=>capture(a,across,m,false,other)))
  const results=await check([plate('b',.125,.0625,0,.0625),original],rows)
  for (const {before,after} of results) {
    assert.equal(after!.distanceMM,62.5)
    assert.equal(after!.method,before.method)
    assert.deepEqual(after!.witnesses.map(w=>w.part),['a','b'])
  }
  const missing=await check([original],rows)
  assert.ok(missing.every(r=>r.reason && !r.after))
  const replaced=await check([original,{...other,positions:other.positions.slice(0,9)}],rows)
  assert.ok(replaced.every(r=>r.reason && !r.after))
})

test('surface weights, mesh vertex, face, midpoint and part anchors follow the changed mesh',async()=>{
  const surface=pick('surface',[.0625,.015625,0])
  const vertex=pick('vertex',[0,0,0])
  const face=pick('face',[.0625,.015625,0])
  const mid=pick('midpoint',[.03125,0,0])
  const other=plate('b',.125,.0625,0,.03125)
  const rows=[await capture(surface,vertex),await capture(mid,vertex),await capture(face,mid,'toB'),
    await capture(pick('part',[0,0,0],original,-1),pick('part',[0,0,.03125],other,-1),'minimum',false,other)]
  const result=await check([revised,other],rows)
  assert.deepEqual(result[0].after!.witnesses[0].pointM,[.140625,.03125,0])
  assert.equal(result[1].after!.distanceMM,125)
  assert.equal(result[2].after!.distanceMM,31.25)
  assert.equal(result[3].after!.distanceMM,31.25)
})

test('unsupported sections, invalid reference data and wrong versions cannot silently relink',async()=>{
  const cut=await linkedPair({a,b,cut:{normal:[1,0,0],constant:0}})
  assert.ok('ends' in cut && !cut.pairLinks)
  const row=await capture()
  const file=await packDimensions([original],[row],signal)
  const [left,right]=row.pair!
  for(const pair of [[left],[null,right],[{...left,fraction:2},right],[{...left,edge:[0,0]},right],
    [{...left,weights:[1,0,0]},right],[{...left,seed:-1},right],[{...left,snap:'cad'},right]]) {
    await assert.rejects(inspectDimensions([revised],blob({...file,dimensions:[{...row,pair}]}),signal),/reference/)
  }
  await assert.rejects(inspectDimensions([revised],blob({...file,version:4}),signal),/reference/)
  await assert.rejects(proposeDimensions([revised],[row],AbortSignal.abort(),recheckMesh,recheckPair),/abort/i)
})

test('a tilted rim changes its line-to-plane angle and carries the measured center',async()=>{
  const disc=(slope:number)=>{
    const values:number[]=[]
    const point=(i:number)=>{const angle=(i%16)*Math.PI/8,x=.02*Math.cos(angle)
      return [x+.0625,.02*Math.sin(angle),.125+slope*x]}
    for(let i=0;i<16;i++) values.push(.0625,0,.125,...point(i),...point(i+1))
    return {...plate('rim'),positions:new Float32Array(values)}
  }
  const flat=disc(0)
  const rim=pick('circle',[.08,0,.125],flat)
  const row=await capture(a,rim,'minimum',true,flat)
  assert.equal(row.angular?.kind,'line-plane')
  const tilted={...flat,positions:flat.positions.map((v,i)=>{
    const x=flat.positions[i-i%3]-.0625
    return i%3===0?.0625+x/Math.SQRT2:i%3===2?.125+x/Math.SQRT2:v
  })}
  const [angle]=await check([original,tilted],[row])
  assert.ok(Math.abs(angle.after!.angleDegrees!-45)<.001)
  assert.ok(Math.abs(angle.after!.witnesses[1].pointM[2]-.125)<1e-6)
})

test('an unavailable projection is never replaced by a minimum and abort discards pending pairs',async()=>{
  const other=plate('b',.125,.0625,0,.03125)
  const d=await capture(pick('part',[0,0,0],original,-1),pick('midpoint',[.0625,0,.03125],other),'toA',false,other)
  const moved={...other,positions:other.positions.map((x,i)=>i%3===0?x+1:x)}
  const [proposal]=await check([original,moved],[d])
  assert.match(proposal.reason!,/perpendicular/)
  assert.equal(proposal.after,undefined)
  const controller=new AbortController()
  await assert.rejects(proposeDimensions([original,other],[d],controller.signal,recheckMesh,async q=>{
    controller.abort()
    return recheckPair(q)
  }),/abort/i)
})

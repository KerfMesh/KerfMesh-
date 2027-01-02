import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { Box3, Line3, Matrix4, Ray, Triangle, Vector3 } from 'three'
import { yarnRoute } from '../src/lib/stitch/path'
import { importers } from '../src/sdk/importers'
import { createClipPlayer, type ClipPose } from '../src/sdk/clip-player'

// Independent measurements of the original keyed example. These checks describe
// its limitations, not acceptance targets for a redesigned pen or another GLB.
const bytes = readFileSync(new URL('../public/examples/stitching-pen.glb',import.meta.url))
const parts = await importers.glb(Uint8Array.from(bytes).buffer,'pen.glb',1)
const animation = parts[0].animation!
const player = createClipPlayer(parts,animation)
const sample = (k:number) => player.sample(0,k/12) // 121 authored samples over ten seconds
const near = (actual:number,expected:number,tolerance=.0001) =>
  assert.ok(Math.abs(actual-expected)<tolerance,`expected ${expected}, got ${actual}`)

function mesh(frame:readonly ClipPose[],name:string) {
  const pose=frame.find(p=>p.part.name===name)
  assert.ok(pose,name)
  const transform = new Matrix4().fromArray(pose.matrix)
  const positions = pose.part.positions
  const point = (i:number) => new Vector3().fromArray(positions,3*i).applyMatrix4(transform).multiplyScalar(1000)
  return {id:pose.part.id,point,count:positions.length/3}
}

function surface(frame:readonly ClipPose[],name:string) {
  const {count,point}=mesh(frame,name)
  return Array.from({length:count},(_,i)=>point(i))
}

// In this asset each original thread ring has seven equally spaced vertices.
// Undo triangle expansion before averaging so shared corners have equal weight.
function strand(frame:readonly ClipPose[],name:string) {
  const {id,point}=mesh(frame,'Thread | '+name)
  const indices=animation.bindings.find(b=>b.id===id)?.indices
  assert.ok(indices)
  const vertices:Vector3[]=[]
  indices.forEach((index,corner)=>vertices[index]??=point(corner))
  assert.equal(vertices.length%7,0)
  const line:Vector3[]=[]
  for(let i=0;i<vertices.length;i+=7){
    const centre=new Vector3()
    for(let j=i;j<i+7;j++) centre.add(vertices[j])
    line.push(centre.divideScalar(7))
  }
  const length=line.slice(1).reduce((sum,p,i)=>sum+p.distanceTo(line[i]),0)
  return {line,length,diameter:2*vertices[0].distanceTo(line[0])}
}

function intersections(triangles:Vector3[],origin:Vector3,dir:Vector3,limit=Infinity) {
  const ray=new Ray(origin,dir),p=new Vector3(),hits:Vector3[]=[]
  for(let j=0;j<triangles.length;j+=3) {
    const hit=ray.intersectTriangle(triangles[j],triangles[j+1],triangles[j+2],false,p)
    if(hit && p.distanceTo(origin)<limit && hits.every(q=>q.distanceTo(p)>1e-6)) hits.push(p.clone())
  }
  return hits
}

test('original jaw saddle clears the nominal strand at pickup, even after closure',()=>{
  const centre=new Vector3(.5,-6,0) // nominal pickup point, in Y-up mm
  function gap(k:number) {
    const frame=sample(k)
    const face=(jaw:string,z:number)=>Math.min(...intersections(surface(frame,'B | '+jaw+' jaw'),
      centre,new Vector3(0,0,z)).map(p=>p.distanceTo(centre)))
    return face('Front',1)+face('Rear',-1)
  }
  near(gap(33),.81837)
  const {line,diameter}=strand(sample(37),'New loop')
  const distance=line.slice(1).map((end,i)=>new Line3(line[i],end)
    .closestPointToPoint(centre,true,new Vector3()).distanceTo(centre))
  assert.ok(Math.min(...distance)<.002)
  near(diameter,.182)
  near(gap(37),.20579)
  near(gap(37)-diameter,.02379) // local gap only. The nose can still trap a fold.
})

// Treat each segment as a capsule. A closest pair is at a face crossing,
// a segment endpoint or a triangle edge. Bound the ray to the finite segment.
function threadContact(line:Vector3[],radius:number,vertices:Vector3[]) {
  const bounds=new Box3().setFromPoints(vertices).expandByScalar(radius)
  const segment=new Box3(),ray=new Ray(),p=new Vector3(),tri=new Triangle()
  for(let i=0;i+1<line.length;i++) {
    const a=line[i],b=line[i+1],length=a.distanceTo(b)
    if(!length || !bounds.intersectsBox(segment.setFromPoints([a,b]))) continue
    ray.origin.copy(a)
    ray.direction.subVectors(b,a).normalize()
    for(let j=0;j<vertices.length;j+=3) {
      tri.set(vertices[j],vertices[j+1],vertices[j+2])
      if(ray.intersectTriangle(tri.a,tri.b,tri.c,false,p) && a.distanceTo(p)<=length) return i
      if(tri.closestPointToPoint(a,p).distanceTo(a)<radius ||
        tri.closestPointToPoint(b,p).distanceTo(b)<radius) return i
      for(let k=0;k<3;k++) {
        const d2=ray.distanceSqToSegment(vertices[j+k],vertices[j+(k+1)%3],p)
        if(d2<radius*radius && a.distanceTo(p)<=length) return i
      }
    }
  }
  return -1
}

test('the commanded reload path crosses both solid keeper tines',()=>{
  const frame=sample(120)
  const {line,diameter}=strand(frame,'New loop')
  for(const [name,chord] of [['Left tine',.05072],['Right tine',.35207]] as const) {
    const triangles=surface(frame,name)
    assert.ok(threadContact(line,diameter/2,triangles)>=0)
    const hits=line.slice(1).flatMap((end,i)=>{
      const direction=end.clone().sub(line[i])
      const length=direction.length()
      return intersections(triangles,line[i],direction.normalize(),length)
    })
    assert.equal(hits.length,2)
    near(hits[0].distanceTo(hits[1]),chord)
  }
})

test('revised guide paths clear both keeper tines over three successive presses',()=>{
  const radius=strand(sample(37),'New loop').diameter/2
  // Cover every authored pose and intermediate poses during keeper withdrawal,
  // insertion and spread. This checks geometric clearance, not contact forces.
  for(let k=0;k<=240;k++){
    const t=k/240
    if(k%2 && (t<.55 || t>.85)) continue
    const frame=sample(k/2)
    const paths=[0,1,2].map(n=>yarnRoute(n,t,.585).path.map(p=>new Vector3(...p)))
    for(const name of ['Left tine','Right tine']){
      const triangles=surface(frame,name)
      paths.forEach((line,n)=>{
        const contact=threadContact(line,radius,triangles)
        assert.equal(contact,-1,`${name} hits segment ${contact} at phase ${t} of press ${n+1}`)
      })
    }
  }
})

test('the original shoe clears the fabric section, which does not follow the keyed 4.2 mm feed',()=>{
  const start=sample(0)
  const fabric=surface(start,'Fabric section')
  const top=Math.max(...fabric.map(p=>p.y))
  near(top-Math.min(...fabric.map(p=>p.y)),.585)
  for(const name of ['Left shoe','Right shoe']){
    const bottom=Math.min(...surface(start,name).map(p=>p.y))
    near(bottom-top,.145)
  }
  const seed=strand(start,'Starting end').line[0]
  const end=sample(120)
  near(seed.z-strand(end,'Starting end').line[0].z,4.2)
  assert.deepEqual(surface(end,'Fabric section'),fabric)
})

test('the drawn strands shorten during withdrawal and require slack management',()=>{
  // Changes in summed geometric length, excluding any unseen upstream path.
  // Neither the relaxed length nor the actual tension is specified by the GLB.
  function length(k:number) {
    const frame=sample(k)
    return ['Starting end','Previous loop','New loop','Supply']
      .reduce((sum,name)=>sum+strand(frame,name).length,0)
  }
  near(length(43)-length(52),5.50142,.001)
  near(length(120)-length(0),24.969,.001)
})

test('raised grip inserts leave room for the thread through the rigid noses', async ()=>{
  const {createPressTest,createStitchScene}=await import('../src/sdk/stitch-study')
  const sim=createPressTest(),scene=createStitchScene(parts,animation)
  const prior=parts[5].positions.slice()
  let originalClash=false
  for(let k=0;k<=360;k++) {
    const s=sim.state
    const frame=scene.sample(s,sim.settings,true)
    const path=yarnRoute(0,s.phase,sim.settings.thicknessMM,s.pose).path.map(p=>new Vector3(...p))
    for(const name of ['B | Front jaw','B | Rear jaw']){
      assert.equal(threadContact(path,.091,surface(frame,name)),-1,name+' blocked at '+s.phase)
      if(!originalClash) originalClash=threadContact(path,.091,surface(sample(k/3),name))!==-1
    }
    if(k===120) {
      const z=(pad:string)=>Math.min(...surface(frame,pad).map(p=>Math.abs(p.z)))
      near(z('Rear pad')+z('Front pad'),.182)
    }
    sim.step()
  }
  assert.ok(originalClash)
  assert.deepEqual(parts[5].positions,prior)
  while(sim.state.completed<12 && !sim.state.failure) sim.step()
  const complete=scene.sample(sim.state,sim.settings,false)
  assert.equal(sim.state.completed,12)
  assert.ok(complete.every(p=>p.part.positions.every(Number.isFinite)))
  assert.ok(complete.some(p=>p.part.id==='yarn'))
  assert.ok(scene.hidden('Seam','revised').has('Front pad'))
})

test('solved transfer and closure clear both tines through the next press',async()=>{
  const {createPressTest}=await import('../src/lib/stitch/press')
  const sim=createPressTest()
  const radius=strand(sample(37),'New loop').diameter/2
  for(let k=0;k<2*sim.settings.steps;k++) {
    const s=sim.step()
    assert.equal(s.failure,'')
    if(s.phase<.54) continue
    const frame=sample(s.phase*120)
    const path=yarnRoute(s.cycle,s.phase,sim.settings.thicknessMM,s.pose).path.map(p=>new Vector3(...p))
    for(const name of ['Left tine','Right tine']) {
      assert.equal(threadContact(path,radius,surface(frame,name)),-1,name+' at step '+k)
    }
  }
})

test('the moving spreader shoulders and keeper tines clear the thread during capture', async()=>{
  const {createPressTest,createStitchScene}=await import('../src/sdk/stitch-study')
  const sim=createPressTest(),scene=createStitchScene(parts,animation)
  const failures:Record<string,number[]>={}
  for(let k=0;k<sim.settings.steps*2;k++) {
    const s=sim.step()
    assert.equal(s.failure,'')
    const frame=scene.sample(s,sim.settings,false)
    const path=yarnRoute(s.cycle,s.phase,sim.settings.thicknessMM,s.pose).path.map(p=>new Vector3(...p))
    for(const part of ['Left wedge','Right wedge','Left tine','Right tine']){
      const contact=threadContact(path,.091,surface(frame,part))
      if(contact>=0) (failures[part]??=[]).push(k)
    }
  }
  assert.deepEqual(failures,{})
})

test('both follower shanks remain seated and the two crank pins coincide over a revolution',async()=>{
  const {createPressTest,createStitchScene}=await import('../src/sdk/stitch-study')
  // An empty track list would freeze a clip player. The study needs only
  // the rest meshes and part bindings, even for the formerly morphed jaws.
  const sim=createPressTest(),scene=createStitchScene(parts,{...animation,clips:[]})
  const local=new Map(scene.parts.map(p=>[p.name,new Box3().setFromArray(p.positions)]))
  for(let k=0;k<=sim.settings.steps;k++) {
    const s=k?sim.step():sim.state
    assert.equal(s.failure,'')
    const frame=scene.sample(s,sim.settings,true)
    const world=(name:string)=>new Matrix4().fromArray(frame.find(p=>p.part.name===name)!.matrix)
    const bounds=(name:string)=>local.get(name)!.clone().applyMatrix4(world(name))
    const pin=(name:string,y:number)=>new Vector3(.00088,y/1000,0).applyMatrix4(world(name))
    near(1000*pin('Wheel · 1',52.4).distanceTo(pin('Coupler · 1',52.4)),0)
    near(1000*pin('Slide · 1',39).distanceTo(pin('Coupler · 1',39)),0)
    for(const side of ['A','B']) {
      const link=bounds(side+' | Link'),shaft=bounds(side+' | Follower')
      const wrist=bounds(side+' | Rod pin').getCenter(new Vector3())
      near(1000*link.getCenter(new Vector3()).y,1000*wrist.y,.002)
      assert.ok(shaft.intersectsBox(link))
      assert.ok(shaft.intersectsBox(bounds(side+' extension')))
      assert.ok(link.min.x+.00042<wrist.x && wrist.x<link.max.x-.00042)
      near(world(side+' | Link').determinant(),1)
      near(world(side+' | Follower').determinant(),1)
      // The roller centre lies on its rocker slot for the entire lift.
      const roller=world(side+' cam pin')
      const localPin=new Vector3(.00088,.0428,0).applyMatrix4(roller).applyMatrix4(world(side+' rocker').invert())
      near(1000*localPin.y,42.8)
    }
  }
  assert.equal(sim.state.completed,1)
})

test('removing a link breaks motion of its needle while the wheel turns',async()=>{
  const {createPressTest,createStitchScene}=await import('../src/sdk/stitch-study')
  const scene=createStitchScene(parts,animation)
  for(const mode of ['cutA','cutB','locked'] as const){
    const sim=createPressTest(mode)
    const side=mode==='cutA'?'A':'B'
    const hidden=scene.hidden('Drive',mode)
    const frame=scene.sample(sim.state,sim.settings,false)
    const position=(name:string)=>frame.find(p=>p.part.name===name)!.matrix
    const needle=side==='A'?'A | Feed needle':'B | Front jaw'
    const rest=[...position(needle)]
    const initial=[...position('Wheel · 1')]
    let turning=false
    for(let i=0;i<sim.settings.steps && !sim.state.failure;i++){
      const s=sim.step()
      scene.sample(s,sim.settings,false)
      assert.deepEqual(position(needle),rest)
      if(position('Wheel · 1').some((v,j)=>v!==initial[j])) turning=true
    }
    assert.ok(sim.state.failure)
    assert.equal(turning,mode!=='locked')
    assert.equal(hidden.has('support-'+side+' wrist pin'),mode!=='locked')
    assert.equal(sim.state.completed,0)
  }
})

test('red stop contacts the lower face of the A crosshead at the swept limit',async()=>{
  const {createPressTest,createStitchScene}=await import('../src/sdk/stitch-study')
  const sim=createPressTest('jam'),scene=createStitchScene(parts,animation)
  for(let i=0;i<sim.settings.steps && !sim.state.failure;i++) sim.step()
  assert.equal(sim.state.failure,'Guide stop contacted')
  const frame=scene.sample(sim.state,sim.settings,false)
  const stop=new Box3().setFromPoints(surface(frame,'jam'))
  const link=new Box3().setFromPoints(surface(frame,'A | Link'))
  assert.ok(stop.min.x<link.max.x && stop.max.x>link.min.x)
  assert.ok(stop.min.z<link.max.z && stop.max.z>link.min.z)
  near(stop.max.y,link.min.y)
  assert.equal(scene.hidden('Drive','revised').has('support-jam'),true)
  assert.equal(scene.hidden('Drive','jam').has('support-jam'),false)
})

test('the chassis seats on both lower yoke posts without crossing a sliding link',async()=>{
  const {createPressTest,createStitchScene}=await import('../src/sdk/stitch-study')
  const sim=createPressTest(),scene=createStitchScene(parts,animation)
  const frame=scene.sample(sim.state,sim.settings,false)
  const chassis=surface(frame,'drive frame'),yoke=surface(frame,'guide')
  for(const side of [-1,1]){
    const origin=new Vector3(side*8.98,14.5,side*1.56),up=new Vector3(0,1,0)
    const end=intersections(yoke,origin,up).map(p=>p.y)
    const start=intersections(chassis,origin,up).map(p=>p.y)
    near(Math.max(...end),15.5)
    near(Math.min(...start),15.5)
  }
  for(const side of ['A','B']){
    const travel=new Box3().setFromPoints(surface(frame,side+' | Link'))
    travel.min.y-=10.5*Math.cos(Math.PI/12)
    for(let i=0;i<chassis.length;i+=3)
      assert.ok(!travel.intersectsTriangle(new Triangle(chassis[i],chassis[i+1],chassis[i+2])))
  }
})

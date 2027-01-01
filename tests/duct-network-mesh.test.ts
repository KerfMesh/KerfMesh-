import test from 'node:test'
import assert from 'node:assert/strict'
import {launchDuct} from '../src/addins/duct/pipe-edit'
import {branchEdit,resizeEdit} from '../src/addins/duct/network'
import {drawing} from '../src/addins/duct/site-plan'
import {siteMesh} from '../src/addins/duct/site-mesh'
import {projected} from '../src/addins/duct/span-projection'

function trunk(){
 const doc=launchDuct('?site=start')
 Object.assign(doc.values,{profile:'Rectangular sheet',ductWidth:400,ductHeight:200,wallGap:1800,
  legCount:2,span1:2,span2:1.5,way1:'Right',way2:'Right',reducerRate:300,teeRate:250,wyeRate:280})
 return doc
}
function near(a:number,b:number){return Math.abs(a-b)<1e-5}
function vertices(data:Float32Array){
 assert.ok(data.length%21===0&&data.every(Number.isFinite))
 const result=[]
 for(let i=0;i<data.length;i+=7)result.push([data[i],data[i+1],data[i+2]])
 return result
}
test('a collinear size change survives sweep simplification and agrees with the projected taper',()=>{
 const doc=trunk()
 Object.assign(doc.values,resizeEdit(2,200,100))
 const s=drawing(doc),mesh=siteMesh(s,false)
 assert.deepEqual(s.issues,[])
 const points=vertices(mesh.data)
 for(const [x,h,w] of [[2.5,.1,.2],[2.8,.05,.1],[4,.05,.1]]){
  assert.ok(points.some(([i,y,z])=>near(i,x)&&near(y,s.level+h)&&near(z,2+w)))
 }
 const l=s.parts[1]
 assert.equal(projected(l,[250,200],[400,200],100,'width').points,'0,-20 30,-10 150,-10 150,10 30,10 0,20')
 assert.equal(projected(l,[250,20],[400,20],100,'height').half,5)
 assert.doesNotMatch(mesh.label,/short bend/)
})
test('tee and diagonal wye outlets meet both of their actual terminal profiles in plan and mesh',()=>{
 const doc=trunk()
 Object.assign(doc.values,branchEdit(1,1,'T','Left',.7,1,160,100),branchEdit(2,2,'Y','Right',.6,1,200,120))
 const s=drawing(doc),mesh=siteMesh(s,false)
 assert.deepEqual(s.issues,[])
 const points=vertices(mesh.data)
 for(const l of s.branches){
  const {a,b,p,lengthM}=l
  const nx=(b[2]-a[2])/lengthM,nz=(a[0]-b[0])/lengthM
  for(const sign of [-1,1]){
   const x=b[0]+nx*sign*p.width/2000,z=b[2]+nz*sign*p.width/2000
   assert.ok(points.some(([u,v,w])=>near(u,x)&&near(v,b[1]+p.height/2000)&&near(w,z)))
  }
  const plan=projected(l,[a[0],a[2]],[b[0],b[2]],100,'width')
  assert.ok(near(plan.rotation,l.kind==='T'?-90:45))
 }
 assert.match(mesh.label,/2 branches/)
})
test('round transitions on either side of a short elbow remain finite and preserve the outlet',()=>{
 const doc=trunk()
 Object.assign(doc.values,{profile:'Round sheet',way2:'Front',span2:.4},resizeEdit(1,200,0),resizeEdit(2,100,0))
 const s=drawing(doc),mesh=siteMesh(s,false)
 assert.deepEqual(s.issues,[])
 assert.ok(vertices(mesh.data).some(([x,y,z])=>near(x,2.55)&&near(y,s.level)&&near(z,s.end[2])))
})

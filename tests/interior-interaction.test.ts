import test from 'node:test'
import assert from 'node:assert/strict'
import {sample,make,validate,quote,fits} from '../src/addins/interior/design'
import {compose} from '../src/addins/interior/scene'
import {raster} from '../src/addins/interior/render.worker'
import {home,pinch,projection,snap,zoomAt} from '../src/addins/interior/view'
import {Journal} from '../src/sdk/space'

test('Orbit keeps a fixed physical scale and contains the room at fit',()=>{
 const {room}=sample()
 for(const [w,h] of [[390,440],[910,630],[1200,440],[320,350]]){
  const scale=projection(room,home(),w,h).scale
  for(const angle of [0,.3,.83,1.1,1.57])for(const pitch of [.08,.48,.78,1.16,1.55]){
   const p=projection(room,{...home(),angle,pitch},w,h)
   assert.equal(p.scale,scale)
   for(const x of [-.14-p.X,p.X])for(const y of [-.125-p.Y,p.Y])for(const z of [-.13-p.Z,p.Z]){
    assert.ok(Math.abs(p.b*x-p.a*z)*scale<w/2)
    assert.ok(Math.abs(p.s*(p.a*x+p.b*z)-p.t*y)*scale<h/2)
   }
  }
 }
})
test('Cursor zoom and two-finger zoom/pan preserve the world anchor in all views',()=>{
 const {room}=sample()
 for(const view of ['Room','Lens','Plan','Front']){
  const camera={...home(view),panX:.12,panY:-.06},w=400,h=560
  const point=projection(room,camera,w,h).pick(150,280)
  const zoom=zoomAt(camera,1.25,{x:150/w,y:.5})
  assert.equal(zoom.zoom,1.25)
  const next=pinch(camera,[{x:100,y:280},{x:200,y:280}],[{x:100,y:320},{x:300,y:320}],w,h)
  assert.equal(next.zoom,2)
  for(const a of [projection(room,zoom,w,h).pick(150,280),projection(room,next,w,h).pick(200,320)]){
   assert.ok(a&&point)
   assert.ok(Math.hypot(a.x-point.x,a.z-point.z)<1e-10)
  }
  assert.equal(zoomAt(camera,99,{x:.5,y:.5}).zoom,6)
  assert.equal(zoomAt(camera,.001,{x:.5,y:.5}).zoom,.35)
 }
})
test('Moving and settled passes preserve every silhouette, pick and texture family',()=>{
 const d=sample(),frame={camera:home(),room:d.room,width:250,height:190,shapes:compose(d),night:false,revision:1}
 const moving=raster({...frame,fast:true}),still=raster({...frame,fast:false})
 assert.deepEqual(moving.ids,still.ids)
 let error=0
 for(let k=0;k<still.pixels.length;k++){
   if(k%4===3)assert.equal(moving.pixels[k],still.pixels[k])
   error+=Math.abs(moving.pixels[k]-still.pixels[k])
 }
 assert.ok(error/still.pixels.length<7)
})
test('Cabinet copies preview independently and their doors follow a move without duplicate geometry',()=>{
 const d=sample()
 for(const p of [make('Cabinet',4.4,3.5),{...d.parts[0],x:4.4,z:3.5}]){
   const shapes=compose(d,undefined,false,p)
   const ghost=shapes.filter(o=>o.owner===-1)
   assert.ok(ghost.length>10)
   assert.ok(ghost.every(o=>Math.abs(o.x-p.x)<=p.width/2+.01))
   assert.equal(shapes.some(o=>o.owner===1),p.id!==d.parts[0].id)
   assert.ok(shapes.some(o=>o.owner===2))
 }
})
test('Floor drop snaps after grab offset, checks doorway, walls and furniture, and prices one undoable copy',()=>{
 const d=sample(),j=new Journal(d,validate),before=quote(d).total!
 const pt=snap({x:4.737,z:3.28},{x:-.35,z:.1})
 assert.deepEqual(pt,{x:4.4,z:3.4})
 const bench=make('Bench',pt.x,pt.z)
 for(const [x,z] of [[4.8,.25],[.1,3],[2.25,2.7]]){
  const blocked={...bench,x,z}
  assert.equal(fits(d,blocked),false)
  assert.throws(()=>j.change(v=>v.parts.push(blocked)))
  assert.equal(j.canUndo,false)
 }
 assert.ok(fits(d,bench))
 j.change(v=>v.parts.push(bench))
 assert.ok(quote(j.value).total!>before)
 j.move(-1)
 assert.equal(quote(j.value).total,before)
 assert.equal(j.value.parts.length,4)
})

test('Lens projects and picks the same floor through orbit, fit and aspect changes',()=>{
 for(const room of [sample().room,{width:10,depth:2,height:5},{width:2,depth:9,height:2.1}]){
  for(const [w,h] of [[350,660],[1080,460]])for(const angle of [0,.46,1.57])for(const pitch of [.23,.55,1.55]){
   const p=projection(room,{...home('Lens'),angle,pitch},w,h)
   for(const x of [0,room.width/3,room.width])for(const z of [0,room.depth/2,room.depth]){
    for(const y of [0,room.height]){
     const pos=p.project(x,y,z)
     assert.ok(pos.x>0&&pos.x<w&&pos.y>0&&pos.y<h)
     if(y===0){
      const point=p.pick(pos.x,pos.y)
      assert.ok(point&&Math.hypot(point.x-x,point.z-z)<1e-9)
     }
    }
   }
   assert.equal(p.pick(w/2,-1e7),undefined)
  }
 }
})
test('Lens has foreshortening and identical component IDs in motion and at rest',()=>{
 const d=sample(),camera={...home('Lens'),angle:0},width=300,height=240
 const p=projection(d.room,camera,width,height)
 const length=(z:number)=>p.project(2,0,z).x-p.project(1,0,z).x
 assert.ok(length(4)>length(0)*1.15)
 const frame={camera,room:d.room,width,height,shapes:compose(d),night:false,revision:1}
 const a=raster({...frame,fast:true}),b=raster({...frame,fast:false})
 assert.deepEqual(a.ids,b.ids)
 for(const [i,item] of d.parts.entries()){
  const pos=p.project(item.x,item.height/2,item.z)
  if(item.kind!=='Planter')assert.equal(b.ids[Math.round(pos.y)*width+Math.round(pos.x)],i+1)
 }
})

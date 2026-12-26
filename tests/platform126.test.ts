import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {workspaces} from '../src/platform-home/workspaces'
import {startup,workspaceLink} from '../src/workspace/startup'
import {Inputs,type Studio,type Changes,type Binding} from '../src/sdk/studio'
import {advise} from '../src/workspace/agent-insights'
import {command} from '../src/workspace/agent'
import profile from '../src/addins/motion/agent'
import {bind} from '../src/addins/motion/settings'
import type {Review,Sweep} from '../src/sdk/assembly-motion'

test('public entry and themed deep links keep three primary workspaces and legacy viewer routes',()=>{
 const enabled=workspaces.map(w=>'kerfmesh.'+w.id)
 assert.deepEqual(enabled,['kerfmesh.motion','kerfmesh.interior','kerfmesh.duct'])
 for(const link of ['','?utm_source=test','?ref=invite'])assert.equal(workspaceLink(link),false)
 for(const key of ['demo','display','guide','section','site','feature'])assert.equal(workspaceLink('?'+key+'=a'),true)
 for(const w of workspaces){
  const query=w.url.slice(1)+'&assistant=1'
  assert.ok(workspaceLink(query))
  assert.equal(startup(query,enabled),'kerfmesh.'+w.id)
  assert.equal(readFileSync('public/showcase/'+w.image+'.webp').toString('ascii',8,12),'WEBP')
 }
 const gif=readFileSync('public/showcase/kestrel.gif')
 assert.ok(gif.length<3*1024*1024)
 assert.equal(gif.toString('ascii',0,6),'GIF89a')
 assert.ok(gif.includes('NETSCAPE2.0'))
 assert.ok(workspaces[0].url.includes('sample=rotor'))
})
function session(slide=false){
 let live=true,inputs!:Inputs
 const studio={instance:'test',changed(){},bind(source:Binding){return inputs=new Inputs('motion',source,()=>live)}} as Studio
 let values:Changes={drive:1,gravity:'−Y',damping:2,density:2700,fx:0,fy:0,fz:0,plan:'Sample',position:0}
 const sweep={driver:0,low:0,high:Math.PI*2,slide,members:[0,1]} as Sweep
 bind(studio,'fixture',{names:['Sample']} as Review,sweep,values,next=>values=next,3)
 return {inputs,values:()=>values,close:()=>live=false}
}
test('motion suggestions are local, reviewed and undoable. Queries use study values',()=>{
 const s=session(),inputs=s.inputs
 for(const text of profile.examples)assert.ok(command(inputs,profile,text).rows.length)
 for(const text of profile.ideas)assert.ok(advise(inputs,profile,text))
 const summary=advise(inputs,profile,'Design summary')
 assert.ok('lines' in summary&&summary.lines.some(([k,v])=>k==='Moving parts'&&v==='2 of 3'))
 const p=advise(inputs,profile,workspaces[0].prompt)
 assert.ok('rows' in p)
 assert.equal(s.values().damping,2)
 p.apply()
 assert.equal(s.values().damping,2.2)
 inputs.undo()
 assert.equal(s.values().damping,2)
 const force=command(inputs,profile,'force y -5 N and drive 1.5 N·m')
 force.apply()
 assert.equal(s.values().fy,-5)
 assert.equal(s.values().drive,1.5)
 assert.throws(()=>command(inputs,profile,'drive 2 N'))
 assert.throws(()=>command(session(true).inputs,profile,'drive 2 N·m'))
 assert.throws(()=>command(inputs,profile,'upload project'))
 const stale=command(inputs,profile,'gravity off')
 s.close()
 assert.throws(()=>stale.apply())
})

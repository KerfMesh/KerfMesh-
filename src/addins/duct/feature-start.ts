import {readPlan} from './chat-plan'
import type {Changes} from '../../sdk/studio'
import {designBasis,dutyDefaults} from './quick-air'
import {studyAdapter} from '../../sdk/studies'
import {spec} from './model'
import {launchDuct} from './pipe-edit'
import {readQuickEdit,tools} from './quick-inputs'

function ductStart(params:URLSearchParams){
 if(params.get('app')!=='kerfmesh.duct'||params.has('site')||params.has('offline'))return
 return params.get('feature')??''
}

// Saved studies and existing site drawing links always take precedence.
export function startDuctWorkspace(query:string,text?:string,hash=''){
 const data=launchDuct(query,text)
 const key=text===undefined?ductStart(new URLSearchParams(query)):undefined
 if(!key)return {data,initialSection:undefined}
 if(key==='duct-preview'){
  const plan=readPlan(hash)
  if(plan){
   studyAdapter(spec).apply(data,{changes:plan.doc.values})
   return {data,initialSection:'Section'}
  }
 }
 const preset=tools.get(key)
 if(!preset)return {data,initialSection:undefined}
 const edit=readQuickEdit(key,hash)
 Object.assign(data.values,preset.values)
 const {staticPa,exhaustRate,...changes}:Changes={...dutyDefaults,...edit?.changes}
 const basis=designBasis(key,{...data.values,...changes,staticPa,exhaustRate})
 if(basis)changes.flow=basis.flow
 if(edit||basis)studyAdapter(spec).apply(data,{changes})
 if(basis)return {data,initialSection:preset.section,basis}
 return {data,initialSection:preset.section}
}

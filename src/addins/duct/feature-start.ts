import {launchDuct} from './pipe-edit'
import {example} from './job'
import type {Changes} from '../../sdk/studio'

const rectangular={task:'By length',profile:'Rectangular sheet',straightLength:5,
 ductWidth:400,ductHeight:250,rateBasis:'Per m²',areaRate:800,seam:0}
const starts=new Map<string,{section:string;values:Changes}>([
 ['area',{section:'Section',values:rectangular}],
 ['sheet-cost',{section:'Rates',values:{...rectangular,waste:10}}],
 ['sizing',{section:'Air',values:{task:'Duct run',profile:'Round sheet',beam:'Off',diameter:200,flow:750,target:5}}],
 ['hood',{section:'Hood',values:{task:'Hood sheets'}}],
 ['estimate',{section:'Scope',values:{...example,task:'Estimate'}}]
])
function ductStart(params:URLSearchParams){
 if(params.get('app')!=='kerfmesh.duct'||params.has('site'))return
 return starts.get(params.get('feature')??'')
}

// Saved studies and existing site drawing links always take precedence.
export function startDuctWorkspace(query:string,text?:string){
 const data=launchDuct(query,text)
 const preset=text===undefined?ductStart(new URLSearchParams(query)):undefined
 if(preset)Object.assign(data.values,preset.values)
 return {data,initialSection:preset?.section}
}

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
 const preset=key&&tools.get(key)
 if(!preset)return {data,initialSection:undefined}
 const edit=readQuickEdit(key,hash)
 Object.assign(data.values,preset.values)
 if(edit)studyAdapter(spec).apply(data,edit)
 return {data,initialSection:preset.section}
}

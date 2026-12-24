import type {Manifest} from './studio'

/** Trusted manifest metadata. Project data cannot supply an executable entry point. */
export type ProjectFormat={extension:string;taggedFrom?:number;versions:readonly number[];maxBytes:number}
export class ProjectError extends Error {}
export type LocalProject=Readonly<{application:string;text:string;version:number}>
const limit=2_000_000

export function routeProject(filename:string,size:number,manifests:readonly Manifest[],status:(m:Manifest)=>string){
 const suffix=/\.([a-z0-9]{1,16})$/i.exec(filename)?.[1]?.toLowerCase()
 const matches=manifests.filter(m=>!m.builtin&&m.project&&m.project.extension===suffix)
 if(matches.length!==1)throw new ProjectError(matches.length?'Multiple add-ins claim this file type. Open it in its own add-in.':
  'No installed add-in recognizes this project type. The file is unchanged.')
 const meta=matches[0],format=meta.project!,state=status(meta)
 if(state==='Disabled')throw new ProjectError('Enable '+meta.name+' in Apps, then choose the file again.')
 if(!meta.grants.includes('local-files')||!['Running','Enabled','Failed'].includes(state))
  throw new ProjectError(meta.name+' cannot open projects here. Check compatibility and local file access.')
 if(!Number.isSafeInteger(size)||size<1||!Number.isSafeInteger(format.maxBytes)||size>Math.min(limit,format.maxBytes))
  throw new ProjectError('Choose a nonempty project up to '+Math.min(limit,format.maxBytes)/1000+' KB.')
 return meta
}
export async function readProject(file:Pick<File,'size'|'name'|'text'>,manifests:readonly Manifest[],
 status:(m:Manifest)=>string,signal:AbortSignal):Promise<LocalProject>{
 signal.throwIfAborted()
 const m=routeProject(file.name,file.size,manifests,status)
 const text=await file.text()
 signal.throwIfAborted()
 if(m!==routeProject(file.name,file.size,manifests,status)||text.length>file.size)throw new ProjectError('Project changed. Choose the file again.')
 let data
 try{data=JSON.parse(text)}catch{throw new ProjectError('Invalid project file. Choose a saved JSON project.')}
 if(!data||typeof data!=='object'||Array.isArray(data)||(data.application!==undefined||data.version>=(m.project!.taggedFrom??Infinity))&&data.application!==m.id)
  throw new ProjectError('The file does not match the selected project type.')
 if(!Number.isSafeInteger(data.version)||!m.project!.versions.includes(data.version))
  throw new ProjectError('This project requires a different version of '+m.name+'. The file is unchanged.')
 return Object.freeze({application:m.id,text,version:data.version})
}

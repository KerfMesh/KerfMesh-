import type {AgentVocabulary,Binding,Changes,Field,Value} from '../sdk/studio'
import {concept,describePart} from '../sdk/concept'
import type {DocumentSession,MeshDocument} from '../sdk/session'
const ids=Array.from({length:8},(_,i)=>'concept.'+(i+1))
const fields:Field[]=ids.map((id,i)=>({id,target:'concept',label:'Part '+(i+1),unit:'',type:'text',trackable:false,
 path:['Viewer','Concept mesh'],description:'Shape, dimensions with unit, optional centre and axis'}))
function parse(text:string,read:(id:string)=>Value){
 const current=ids.map(id=>String(read(id)))
 const edits:Changes={}
 const replace=/^part ([1-8]) (.+)$/i.exec(text.trim())
 if(replace)return {['concept.'+replace[1]]:replace[2]}
 const add=/^add /i.test(text)
 const items=text.replace(/^add /i,'').split(/\s*(?:;|\band\b|\n)\s*/i)
 const next=add?[...current.filter(Boolean),...items]:items
 if(next.length>8||next.some(x=>!x.trim()))throw Error('Use one to eight shapes.')
 for(const [i,id] of ids.entries())if(current[i]!== (next[i]??''))edits[id]=next[i]??''
 if(!Object.keys(edits).length)throw Error('This concept is already displayed.')
 return edits
}
export default {
 parse,fields:{},derivedFields:ids,dimensions:{},
 ideas:['Flange 180 x 60 x 15 mm','Box 120 x 10 x 80 mm and cylinder 30 x 60 mm at 0 35 0 mm','Tube 50 x 35 x 150 mm axis x','Sphere 90 mm'],
 examples:['Box 80 x 25 x 60 mm','Cylinder 50 x 100 mm','Cone 70 x 120 mm','Part 1 tube 60 x 50 x 100 mm'],
 reviewNote:'A concept mesh replaces the current view and its measurements. Check fit before manufacture. Use Inputs to undo shape edits.'
} satisfies AgentVocabulary
function checked(parts:string[]){
 const values=parts.filter(Boolean)
 if(!values.length||values.some((v,i)=>parts[i]!==v))throw Error('Fill parts in order, starting with Part 1.')
 return values.map(describePart)
}
export function bindConcept(session:DocumentSession,sample:()=>MeshDocument,available:()=>boolean,
 display:(model:MeshDocument,file?:File)=>void,changed:()=>void):Binding{
 let cursor=0,revision=0
 const history=[ids.map(()=>'')]
 function draft(changes:Changes){
  if(!available()||session.loading)throw Error('Finish the current operation before creating a model.')
  return ids.map((id,i)=>String(changes[id]??history[cursor][i]))
 }
 function show(values:string[]){
  if(!available()||session.loading)throw Error('Finish the current operation first.')
  const mesh=values.some(Boolean)?concept(values.filter(Boolean)):undefined
  const model=mesh?{name:'Concept.obj',parts:mesh.parts,sample:false}:sample()
  session.replaceReady(model,()=>display(model,mesh?.source))
 }
 function move(step:number){
  if(!history[cursor+step])return
  show(history[cursor+step])
  cursor+=step;revision++;changed()
 }
 return {document:'concept',fields:()=>fields,revision:()=>revision,read:id=>history[cursor][ids.indexOf(id)],
  validate:v=>{checked(draft(v))},
  summary:v=>{
   const parts=draft(v).filter(Boolean).map(describePart)
   const rows:[string,string][]=[['Concept mesh',parts.length+' parts · X, Y, Z centre · default axis Y']]
   for(const [i,p] of parts.entries())if(p.kind==='flange'){
    const [a,b]=p.size
    rows.push(['Flange '+(i+1)+' · assumed pattern','6 × Ø'+Math.min((a-b)/5,a/12).toFixed(2)+' mm on Ø'+((a+b)/2)+' mm'])
   }
   return rows
  },
  commit:v=>{
   const next=draft(v)
   checked(next);show(next)
   history.splice(++cursor,history.length,next)
   if(history.length>30){history.shift();cursor--}
   revision++;changed()
  },undo:()=>move(-1),redo:()=>move(1),locate(){}
 }
}

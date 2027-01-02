import type {AgentVocabulary,Binding,Changes,Field,Value} from '../sdk/studio'
import {concept,operations} from '../sdk/concept'
import type {DocumentSession,MeshDocument} from '../sdk/session'
const ids=Array.from({length:8},(_,i)=>'concept.'+(i+1))
const fields:Field[]=ids.map((id,i)=>({id,target:'concept',label:'Operation '+(i+1),unit:'',type:'text',trackable:false,
 path:['Viewer','Concept mesh'],description:'Shape, dimensions with unit, optional centre and axis'}))
function parse(text:string,read:(id:string)=>Value){
 text=text.trim().replace(/(gears? (?:pair )?\d+t?) and (\d+t? module)/i,'$1/$2')
 const current=ids.map(id=>String(read(id)))
 const edits:Changes={}
 const replace=/^(?:part|operation) ([1-8]) (.+)$/i.exec(text.trim())
 if(replace)return {['concept.'+replace[1]]:replace[2]}
 const add=/^add /i.test(text)
 const items=text.replace(/^add /i,'').split(/\s*(?:;|\band\b|\n)\s*/i)
 const next=add?[...current.filter(Boolean),...items]:items
 if(next.length>8||next.some(x=>!x.trim()))throw Error('Use one to eight operations.')
 for(const [i,id] of ids.entries())if(current[i]!== (next[i]??''))edits[id]=next[i]??''
 if(!Object.keys(edits).length)throw Error('This concept is already displayed.')
 return edits
}
export default {
 parse,fields:{},derivedFields:ids,dimensions:{},
 ideas:['Gears 20/40 module 2 face 15 mm shaft 12 mm','Coupling 160 x 40 x 14 mm 6 bolts 10 mm PCD 110 mm','Plate 150 x 100 x 8 mm 3 x 2 holes 8 mm pitch 50 x 60 mm','Shaft 25x40 / 40x60 / 25x40 mm','Box 120 x 10 x 80 mm and cylinder 30 x 60 mm at 0 35 0 mm','Tube 50 x 35 x 150 mm axis x','Sphere 90 mm'],
 examples:['Extrude 0 0 / 60 0 / 60 10 / 10 10 / 10 40 / 0 40 mm depth 8 mm repeat 3 pitch 80 mm','Revolve 10 0 / 20 0 / 15 40 / 10 40 mm','Flange 180 x 60 x 15 mm 8 holes 10 mm PCD 130 mm','Box 80 x 25 x 60 mm','Cylinder 50 x 100 mm','Cone 70 x 120 mm','Part 1 tube 60 x 50 x 100 mm'],
 reviewNote:'A concept mesh replaces the current view and its measurements. Check fit before manufacture. Use Inputs to undo shape edits.'
} satisfies AgentVocabulary
function checked(parts:string[]){
 const values=parts.filter(Boolean)
 if(!values.length||values.some((v,i)=>parts[i]!==v))throw Error('Fill parts in order, starting with Part 1.')
 return operations(values)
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
   const values=draft(v).filter(Boolean)
   if(!values.length)return []
   const {specs:parts,count}=operations(values)
   const rows:[string,string][]=[['Concept mesh',count+' parts · X, Y, Z centre · default axis Y']]
   for(const [i,p] of parts.entries())if(p.kind==='feature'){
    rows.push(['Operation '+(i+1),p.label+' · '+p.count+' parts'],...p.notes)
   }else if(p.kind==='flange'){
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

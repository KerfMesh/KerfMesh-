import type {Field,Value} from './studio'
export function permitted(fields:Field[]){
 const visible=fields.filter(f=>!f.sensitive&&f.permitted!==false)
 const allowed=new Set(visible.map(f=>f.id))
 if(allowed.size!==visible.length)throw Error('Duplicate input')
 return visible.map(f=>{
  if(!f.dependencies)return f
  return {...f,dependencies:f.dependencies.filter(k=>allowed.has(k))}
 })
}
export function groupEntries(fields:Field[],target:string,id:string,values:Record<string,{unit:string;value:Value}>){
 const members=fields.filter(f=>f.target===target&&f.group?.id===id)
 const requested=Object.keys(values)
 if(!members.length||requested.length!==members.length)throw Error('Supply the entire group')
 const keys=members.map(f=>f.group!.component)
 if(new Set(keys).size!==members.length||keys.some(key=>!Object.hasOwn(values,key)))throw Error('Invalid group components')
 return members.map(f=>({...values[f.group!.component],id:f.id}))
}
export function hierarchy<T extends {field:Field}>(rows:T[]){
 type Branch={label:string;children:Map<string,Branch>;leaves:T[]}
 const root:Branch={label:'',children:new Map(),leaves:[]}
 for(const row of rows){
  let parent=root
  const f=row.field
  const path=f.group?[...f.path,f.group.kind+' · '+f.group.id.split('.').at(-1)]:f.path
  for(const label of path){
   if(!parent.children.has(label))parent.children.set(label,{label,children:new Map(),leaves:[]})
   parent=parent.children.get(label)!
  }
  parent.leaves.push(row)
 }
 return root
}

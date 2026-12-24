/** Part 21 declaration inventory only. No assignment of colours or unit conversion. */
const limit=512*1024
function pair(text:string,i:number,s:string){return text[i]===s[0]&&text[i+1]===s[1]}
function stripped(text:string){
 let mode:'label'|'comment'|undefined,result=''
 for(let i=0;i<text.length;i++){
  const c=text[i]
  if(mode==='comment'){
   if(pair(text,i,'*/')){mode=undefined;i++}
  }else if(c==="'"){
   if(mode&&text[i+1]==="'")i++
   else mode=mode?undefined:'label'
  }else if(!mode){
   if(pair(text,i,'/*')){mode='comment';result+=' ';i++}
   else result+=c
  }
 }
 return result.toUpperCase()
}
export async function declarations(file:Blob){
 const head=stripped(await file.slice(0,limit).text())
 if(!head.trimStart().startsWith('ISO-10303-21;'))throw Error('No Part 21 header.')
 const units=new Set<string>()
 for(const match of head.matchAll(/\bSI_UNIT\s*\(\s*(\$|\.[A-Z]+\.)\s*,\s*\.METRE\.\s*\)/g))
  units.add(({'$':'m','.MILLI.':'mm','.CENTI.':'cm','.MICRO.':'µm'} as Record<string,string>)[match[1]]??'other metric prefix')
 const count=(name:string)=>head.split(new RegExp('\\b'+name+'\\s*\\(','g')).length-1
 return {truncated:file.size>limit,units:[...units],conversions:count('CONVERSION_BASED_UNIT'),
  colors:count('COLOUR_RGB'),solids:count('MANIFOLD_SOLID_BREP'),occurrences:count('NEXT_ASSEMBLY_USAGE_OCCURRENCE')}
}
export function duplicates(parts:readonly {name:string;groups?:readonly {name:string}[]}[]){
 const names=new Set<string>(),paths=new Set<string>()
 for(const p of parts){
  names.add(p.name)
  paths.add(JSON.stringify([...(p.groups??[]).map(g=>g.name),p.name]))
 }
 return {repeated:parts.length-names.size,ambiguous:parts.length-paths.size}
}

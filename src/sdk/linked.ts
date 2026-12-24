import type {Field,Changes} from './studio'

// A link names one shared parameter inside one binding. Expand before
// validation so all affected targets are reviewed and committed together.
export function linkedEdits(fields:readonly Field[],requested:Changes):Changes{
 const touched=new Map<string,Field>()
 for(const f of fields){
  if(!f.link||!Object.hasOwn(requested,f.id))continue
  const prior=touched.get(f.link)
  if(prior&&requested[prior.id]!==requested[f.id])throw Error('Conflicting edits to linked '+f.label)
  touched.set(f.link,f)
 }
 const result={...requested}
 if(touched.size)for(const f of fields){
  const source=f.link&&touched.get(f.link)
  if(!source)continue
  if(f.readonly||f.sensitive||source.type!==f.type||source.unit!==f.unit||source.scope!==f.scope)
    throw Error('Incompatible linked inputs')
  result[f.id]=requested[source.id]
 }
 return result
}

import {change,quote,shared,validate,type Design,type Item} from './design'
import type {Saved} from './shelf'

export function matches(a:Item,b:Item){
 return a.id!==b.id&&a.kind!=='Object'&&a.kind===b.kind&&a.definition?.id===b.definition?.id&&
  a.definition?.version===b.definition?.version&&shared.every(k=>a[k]===b[k])
}
export function linkMatches(d:Design,id:string){
 const p=d.parts.find(i=>i.id===id)
 if(!p)throw Error('Selection changed.')
 const others=d.parts.filter(i=>!i.link&&matches(p,i))
 if(!others.length)throw Error('No independent matches.')
 p.link??=crypto.randomUUID()
 for(const other of others)other.link=p.link
}
export function members(d:Design,p:Item){
 return d.parts.filter(i=>i.id===p.id||!!p.link&&i.link===p.link)
}
export function adopt(d:Design,id:string,latest:Saved){
 const p=d.parts.find(i=>i.id===id)
 if(!p?.definition||latest.id!==p.definition.id||latest.recipe.kind!==p.kind||
    Number(latest.version.split('.')[2])<=Number(p.definition.version.split('.')[2]))
  throw Error('Choose a newer version of the same component.')
 change(d,Object.fromEntries(shared.map(k=>[id+'.'+k,latest.recipe[k]])))
 for(const member of members(d,p))member.definition={id:latest.id,version:latest.version}
}
export function reviewPreset(d:Design,id:string,latest:Saved){
 const next=structuredClone(d)
 adopt(next,id,latest)
 validate(next)
 return quote(next).total
}

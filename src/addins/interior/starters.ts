import type {Definition} from '../../sdk/studio'
export type Starter='Cabinet'|'Sofa'|'Table'|'Planter'|'Bench'|'Chair'|'Object'
export const presets:Record<Starter,[number,number,number,string]>={
 Cabinet:[1.65,1.04,.52,'Walnut'],Sofa:[1, .84,2.5,'Linen'],Table:[1.32,.39,.78,'Oak'],Planter:[.48,1.62,.48,'Stone'],Bench:[1.2,.46,.49,'Oak'],
 Chair:[.5,.88,.55,'Walnut'],Object:[.65,.8,.65,'Stone']
}
const symbols=['▥','▰','▱','♧','⊓','⑁']
export const items:Definition[]=(Object.keys(presets) as Starter[]).filter(id=>id!=='Object').map((id,i)=>({
  id,name:id,version:'1.0.0',mode:'3d',category:id==='Planter'?'Decor':'Furniture',symbol:symbols[i],
  materials:[presets[id][3]],tags:[presets[id][3]],description:presets[id].slice(0,3).join(' × ')+' m · '+presets[id][3]
}))

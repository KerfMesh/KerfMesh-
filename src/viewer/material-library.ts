import { materialValue, type Material } from '../sdk/engineering'

type Store=Pick<Storage,'getItem'|'setItem'>
const key='kerfmesh.materials.v1'
function checked(m:Material) {
  const value=materialValue(m)
  if (!value.name || !value.densityKgM3) throw Error('Enter a name and positive density.')
  return value
}
export function materials(store:Store) {
  const list:unknown=JSON.parse(store.getItem(key)??'[]')
  if (!Array.isArray(list) || list.length>100) throw Error('Invalid material library.')
  return list.map(checked)
}
export function saveMaterial(store:Store,input:Material,remove=false) {
  const item=checked(input),list=materials(store)
  const index=list.findIndex(m=>m.name.toLowerCase()===item.name.toLowerCase())
  if (remove) {
    if (index<0 || list[index].densityKgM3!==item.densityKgM3) throw Error('The stored material changed. Reopen the library.')
    list.splice(index,1)
  } else {
    if (index>=0) throw Error('Name already saved. Use a different name or remove the original.')
    if (list.length>=100) throw Error('The library holds up to 100 materials.')
    list.push(item)
  }
  list.sort((a,b)=>a.name.localeCompare(b.name))
  store.setItem(key,JSON.stringify(list))
  return list
}

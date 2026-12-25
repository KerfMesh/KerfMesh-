import test from 'node:test'
import assert from 'node:assert/strict'
import {sample,fields,read,make} from '../src/addins/interior/design'
import {inspectorRows} from '../src/addins/interior/inspector-rows'
import {shapes,offsets} from '../src/sdk/floor'

test('all registered properties are reachable exactly once in the applicable inspector',()=>{
 const doc=sample()
 doc.parts.push(make('Object',2,1))
 doc.room.wallTone='#c0d0c0'
 doc.room.shape='Offset column'
 const all=fields(doc)
 const shown=['Design','Budget','Rates'].flatMap(mode=>inspectorRows(mode,all,doc,undefined,{}))
 for(const item of doc.parts)for(const mode of ['Design','Physics']){
  const rows=inspectorRows(mode,all,doc,item,{})
  const ids=rows.flatMap(row=>row.fields.map(f=>f.id))
  assert.equal(ids.length,new Set(ids).size)
  if(mode==='Design'){
   assert.deepEqual(rows[0].fields.map(f=>f.id),['width','depth','height'].map(k=>item.id+'.'+k))
   assert.deepEqual(rows[1].fields.map(f=>f.id),['x','z','rotation'].map(k=>item.id+'.'+k))
  }
  shown.push(...rows)
 }
 const displayed=shown.flatMap(row=>row.fields).filter(f=>f.id!=='snapAngle')
 assert.deepEqual(displayed.map(f=>f.id).sort(),all.filter(f=>f.id!=='snapAngle').map(f=>f.id).sort())
 for(const f of displayed){
  assert.ok(all.includes(f))
  if(f.type==='choice')assert.ok(f.choices?.includes(String(read(doc,f.id))))
 }
})
test('pending floor plan and opening icons reveal only their applicable dimensions',()=>{
 const doc=sample(),params=fields(doc)
 for(const shape of shapes)for(const openings of [true,false])for(const kind of ['Both','Door only','Window only']){
  const rows=inspectorRows('Design',params,doc,undefined,{'room.shape':shape,'room.openings':openings,'room.openingType':kind})
  const visible=(key:string)=>rows.some(row=>row.fields.some(f=>f.id==='room.'+key))
  assert.equal(visible('cutWidth'),shape!=='Rectangle')
  assert.equal(visible('cutX'),offsets(shape).left)
  assert.equal(visible('cutZ'),offsets(shape).back)
  assert.equal(visible('hinge'),openings&&kind!=='Window only')
  assert.equal(visible('doorWidth'),visible('hinge'))
  assert.equal(visible('windowHeight'),openings&&kind!=='Door only')
  assert.equal(visible('openingType'),openings)
  assert.equal(visible('useColours'),false)
 }
 assert.equal(doc.room.shape,'Rectangle')
 assert.equal(doc.room.openingType,'Both')
})

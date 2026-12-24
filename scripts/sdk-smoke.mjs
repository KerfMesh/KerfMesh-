import {audit} from './sdk-release.mjs'
// Run after npm run build. Import only what a consumer receives.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createContext,runInContext} from 'node:vm'
for(const root of ['dist','hosted']){
 const dir=new URL('../'+root+'/sdk-v1/',import.meta.url)
 const read=name=>readFileSync(new URL(name,dir),'utf8')
 const release=JSON.parse(read('release.json'))
 assert.deepEqual(audit(Object.fromEntries(release.files.map(k=>[k,read(k)]))),release.evidence)
 for(const file of release.files)assert.equal(read(file),readFileSync(new URL('../dist/sdk-v1/'+file,import.meta.url),'utf8'))
 const api=await import(new URL('api.mjs',dir))
 const {panel}=await import(new URL('template.js',dir))
 assert.equal(api.sdkVersion,'1.0.0')
 const realm=createContext({})
 runInContext(read('browser.js'),realm)
 assert.deepEqual(Object.keys(realm.KerfMeshSDK).sort(),Object.keys(api).sort())
 for(const mode of ['2d','3d','hybrid']){
  const html=read(mode+'.html')
  assert.doesNotMatch(html,/<script[^>]+src=|<link |\bimport\s*[(\{]/)
  assert.ok(html.includes(read('browser.js')))
  assert.throws(()=>panel(mode,['inputs']),/Permission/)
  const grants=['inputs','local-files']
  const id='example.panel-'+mode
  const one=panel(mode,grants),two=panel(mode,grants)
  assert.equal(api.compatibility({...one.meta,sdk:2},grants),'Incompatible')
  const saved=JSON.stringify({version:1,format:'example.panel',value:{widthCm:120,depthCm:60}})
  const migrated=panel(mode,grants,saved)
  assert.deepEqual(migrated.view.snapshot().value,{width:1200,depth:600})
  assert.throws(()=>panel(mode,grants,saved.replace('120','-1')))
  assert.throws(()=>panel(mode,grants,saved.replace('"version":1','"version":3')))
  for(const unsafe of ['x'.repeat(4097),saved.replace('120','"<svg>"'),saved.replace('120','120,"__proto__":{}'),
    '{"format":"example.panel","version":2,"value":{"width":2000,"depth":"<script>"}}']){
   assert.throws(()=>panel(mode,grants,unsafe))
  }
  const backup=migrated.serialize()
  migrated.inputs.apply(migrated.inputs.propose({depth:777}))
  const rollback=panel(mode,grants,backup)
  assert.equal(rollback.inputs.read('depth'),600)
  assert.equal(rollback.serialize(),backup)
  assert.equal(migrated.inputs.read('depth'),777)
  rollback.close()
  const proposal=one.inputs.propose({width:1300})
  assert.throws(()=>two.inputs.apply(proposal))
  one.inputs.apply(proposal)
  const restored=panel(mode,grants,one.serialize())
  assert.equal(restored.inputs.read('width'),1300)
  assert.equal(two.inputs.read('width'),900)
  const apps=new api.ApplicationRegistry(),host=new api.ApplicationHost(apps,{})
  apps.register({...one.meta,mount(){return one.close}})
  await host.activate(id)
  await host.close()
  assert.throws(()=>one.inputs.describe())
  assert.throws(()=>one.view.snapshot())
  for(const p of [migrated,two,restored])p.close()
 }
 console.log(root,'SDK 1 module, browser API, migration, isolation and 3 offline examples passed.')
}

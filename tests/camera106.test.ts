import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {cameraHelp,hostBlocksCamera} from '../src/sdk/capture'

test('a camera policy refusal directs the user to the browser and the local photo option',()=>{
 for(const key of ['permissionsPolicy','featurePolicy']){
  const doc={[key]:{allowsFeature:(name:string)=>name!=='camera'}} as unknown as Document
  const blocked=hostBlocksCamera(doc)
  assert.equal(blocked,true)
  const help=cameraHelp({name:'NotAllowedError'},blocked)
  assert.match(help,/blocked by this page/)
  assert.match(help,/browser/)
  assert.match(help,/photo/)
 }
})
test('missing or inconclusive policy support preserves the original device message',()=>{
 for(const doc of [{},{permissionsPolicy:{allowsFeature:()=>true}},
  {featurePolicy:{allowsFeature(){throw Error('unavailable')}}}]){
  const blocked=hostBlocksCamera(doc as unknown as Document)
  assert.equal(blocked,false)
  assert.match(cameraHelp({name:'NotAllowedError'},blocked),/allow this site/)
  assert.match(cameraHelp({name:'NotReadableError'},blocked),/Close other/)
 }
})
test('viewer layout cannot assign mobile camera controls to one grid cell or hide placement hints',()=>{
 const styles=['viewer/style','viewer/layout','workspace/studio'].map(file=>readFileSync('src/'+file+'.css','utf8'))
 for(const css of styles){
  const selectors=css.replace(/\/\*[^]*?\*\//g,'').split('{').map(part=>part.split('}').at(-1)!.trim())
  for(const selector of selectors)assert.doesNotMatch(selector,/(?:^|,)\s*\.(actions|hint|overlay)\b/)
 }
})

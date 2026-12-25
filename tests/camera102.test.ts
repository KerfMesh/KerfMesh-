import test from 'node:test'
import assert from 'node:assert/strict'
import {cameraSignal,cameraHelp,openCamera,previewVideo} from '../src/sdk/capture'

function device(...errors:string[]){
 const calls:MediaStreamConstraints[]=[]
 let stops=0
 const track=Object.assign(new EventTarget(),{readyState:'live',stop(){stops++}})
 const stream={getVideoTracks:()=>[track],getTracks:()=>[track]} as unknown as MediaStream
 const media={async getUserMedia(options:MediaStreamConstraints){
  calls.push(options)
  if(errors.length)throw new DOMException('',errors.shift())
  return stream
 }} as MediaDevices
 return {calls,stream,media,stops:()=>stops}
}
test('older camera drivers can fall back to silent unconstrained video once',async()=>{
 for(const name of ['OverconstrainedError','NotFoundError','TypeError']){
  const f=device(name),ctl=new AbortController()
  assert.equal(await openCamera(ctl.signal,f.media),f.stream)
  assert.equal(f.calls.length,2)
  assert.equal(f.calls[0].audio,false)
  assert.deepEqual(f.calls[1],{video:true,audio:false})
  ctl.abort();assert.equal(f.stops(),1)
 }
 const bad=device('NotFoundError','NotFoundError')
 await assert.rejects(openCamera(new AbortController().signal,bad.media),{name:'NotFoundError'})
 assert.equal(bad.calls.length,2)
})
test('permission and busy errors get distinct help without repeating the request',async()=>{
 for(const name of ['NotAllowedError','SecurityError','NotReadableError','AbortError']){
  const f=device(name)
  await assert.rejects(openCamera(new AbortController().signal,f.media),{name})
  assert.equal(f.calls.length,1)
 }
 assert.match(cameraHelp({name:'NotAllowedError'}),/blocked/)
 assert.match(cameraHelp({name:'NotReadableError'}),/Close other/)
 assert.match(cameraHelp({name:'NotSupportedError'}),/view/)
 assert.match(cameraHelp({name:'NotFoundError'}),/No usable camera/)
})
test('closing the view or the host releases live video exactly once',async()=>{
 for(const hostFirst of [true,false]){
  const host=new AbortController(),view=new AbortController(),f=device()
  const signal=cameraSignal(view.signal,host.signal)
  await openCamera(signal,f.media)
  ;(hostFirst?host:view).abort()
  assert.equal(f.stops(),1)
  view.abort();host.abort()
  assert.equal(f.stops(),1)
  await assert.rejects(openCamera(cameraSignal(view.signal,host.signal),f.media),{name:'AbortError'})
  assert.equal(f.calls.length,1)
 }
})
test('switching apps while negotiating prevents a new request and releases late video',async()=>{
 for(const error of [[],['OverconstrainedError']]){
  const host=new AbortController(),view=new AbortController(),f=device(...error)
  const pending=openCamera(cameraSignal(view.signal,host.signal),f.media)
  host.abort()
  await assert.rejects(pending,{name:'AbortError'})
  assert.equal(f.calls.length,1)
  assert.equal(f.stops(),error.length?0:1)
 }
})
test('autoplay denial leaves muted inline video attached for direct play until stopped',async()=>{
 const f=device(),view=new AbortController()
 let plays=0
 const video={srcObject:null,async play(){
  if(++plays===1)throw new DOMException('','NotAllowedError')
 }} as unknown as HTMLVideoElement
 await assert.rejects(previewVideo(s=>openCamera(s,f.media),video,view.signal,()=>{}),{name:'NotAllowedError'})
 assert.equal(video.muted,true);assert.equal(video.playsInline,true)
 assert.equal(video.srcObject,f.stream)
 await video.play()
 assert.equal(f.calls.length,1)
 view.abort()
 assert.equal(video.srcObject,null)
 assert.equal(f.stops(),1)
})

import test from 'node:test'
import assert from 'node:assert/strict'
import {Catalog,type Provider} from '../src/sdk/studio'
import {trackPlacement} from '../src/sdk/drag'
import {Placement} from '../src/sdk/placement'
import {providers} from '../src/addins/layout/catalog'

test('touch drag threshold, secondary pointer, cancellation, permission loss and one confirmed drop',t=>{
 const old=Object.getOwnPropertyDescriptor(globalThis,'window')
 const target=Object.assign(new EventTarget(),{setTimeout:(fn:()=>void)=>fn()})
 Object.defineProperty(globalThis,'window',{configurable:true,value:target})
 t.after(()=>{if(old)Object.defineProperty(globalThis,'window',old);else Reflect.deleteProperty(globalThis,'window')})
 let active=true
 const catalog=new Catalog('hybrid',()=>active)
 const source={setPointerCapture(id:number){assert.equal(id,1)},contains(){return false}}
 const tool=new Placement(()=>active,()=>{})
 const p:Provider=providers(tool,()=>{})[1],events:string[]=[]
 p.drag=(_,phase)=>events.push(phase)
 catalog.register(p)
 function down(){
  trackPlacement({pointerType:'touch',pointerId:1,isPrimary:true,button:0,currentTarget:source,clientX:10,clientY:10} as unknown as PointerEvent,
   catalog,p,p.items[0],()=>events.push('start'))
 }
 const send=(type:string,x:number,id=1)=>target.dispatchEvent(Object.assign(new Event(type),{pointerId:id,pointerType:'touch',clientX:x,clientY:10}))
 down();send('pointermove',25,2);send('pointerup',13)
 assert.deepEqual(events,[])
 down();send('pointermove',28);send('pointercancel',30);send('pointerup',40)
 assert.deepEqual(events.splice(0),['start','move','cancel'])
 down();send('pointermove',20);active=false;send('pointerup',24)
 assert.deepEqual(events.splice(0),['start','move','cancel'])
 active=true;down();send('pointermove',20);send('pointerdown',23,2);send('pointerup',29)
 assert.deepEqual(events.splice(0),['start','move','cancel'])
 down();send('pointermove',20);send('pointerup',29)
 assert.deepEqual(events,['start','move','move','drop'])
})

test('cancelled taps suppress synthetic clicks while preserving keyboard and subsequent taps',t=>{
 const old=Object.getOwnPropertyDescriptor(globalThis,'window')
 const target=Object.assign(new EventTarget(),{setTimeout:()=>1})
 Object.defineProperty(globalThis,'window',{configurable:true,value:target})
 t.after(()=>{if(old)Object.defineProperty(globalThis,'window',old);else Reflect.deleteProperty(globalThis,'window')})
 const catalog=new Catalog('hybrid',()=>true)
 const p=providers(new Placement(()=>true,()=>{}),()=>{})[1]
 p.drag=()=>{}
 catalog.register(p)
 const source={setPointerCapture(){},contains(){return true}}
 function tap(){
  trackPlacement({pointerType:'touch',pointerId:1,isPrimary:true,button:0,currentTarget:source,clientX:10,clientY:10} as unknown as PointerEvent,catalog,p,p.items[0])
  target.dispatchEvent(Object.assign(new Event('pointerdown'),{pointerType:'touch',pointerId:2}))
 }
 function click(detail:number){
  let suppressed=false
  target.dispatchEvent(Object.assign(new Event('click'),{detail,stopImmediatePropagation(){suppressed=true}}))
  return suppressed
 }
 tap();assert.equal(click(0),false);assert.equal(click(1),true)
 tap();target.dispatchEvent(new Event('pointerdown'));assert.equal(click(1),false)
})

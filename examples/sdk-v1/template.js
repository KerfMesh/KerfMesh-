import {ApplicationRegistry,ApplicationHost,DocumentService,Inputs,reviewSession,compatibility,sdkVersion} from '../../src/sdk/public-v1.ts'

// Reusable revisioned footprint. Files before v2 stored lengths in centimetres.
export const adapter={
 format:'example.panel',version:2,
 validate(v){
  if(!v||Object.keys(v).length!==2||![v.width,v.depth].every(n=>Number.isInteger(n)&&n>=100&&n<=3000))
   throw Error('Use 100–3000 whole millimetres.')
 },
 apply(v,changes){Object.assign(v,changes)},
 migrate(v,from){
  if(!v||Object.keys(v).length!==2||from!==1||![v.widthCm,v.depthCm].every(Number.isFinite))throw Error('Invalid centimetre drawing.')
  return {width:v.widthCm*10,depth:v.depthCm*10}
 }
}
export function panel(mode,grants,saved){
 if(saved!==undefined&&(typeof saved!=='string'||saved.length>4096))throw Error('Drawing exceeds 4096 characters.')
 const meta={id:'example.panel-'+mode,name:'Panel designer',mode,sdk:1,version:'1.0.0',
  category:'Sample',publisher:'KerfMesh',description:'Footprint and volume',grants:['inputs','local-files']}
 const reason=compatibility(meta,grants)
 if(reason)throw Error(reason)
 const provider=new DocumentService().register(adapter)
 const owner=saved===undefined?provider.create({width:900,depth:450}):provider.open(saved)
 const view=owner.attach(true)
 let live=true
 const documentId=meta.id+'.drawing'
 const fields=['width','depth'].map(id=>({id,target:'panel',path:[meta.name,'Size'],type:'number',
  label:id==='width'?'Width':'Depth',unit:'mm',min:100,max:3000,step:1}))
 const revision=()=>view.snapshot().revision
 const inputs=new Inputs(meta.id,{document:documentId,fields:()=>fields,revision,
  read:id=>view.snapshot().value[id],validate:v=>adapter.validate({...view.snapshot().value,...v}),
  commit:v=>view.commit(revision(),[v]),undo:()=>view.step(revision(),-1),redo:()=>view.step(revision(),1),locate(){}},()=>live)
 const review=reviewSession(inputs,'local.example',['width','depth'])
 return {meta,inputs,review,view,serialize:owner.serialize,close(){
  if(!live)return
  live=false;review.close();view.release();owner.close();provider.unregister()
 }}
}

function draw(canvas,mode,{width:w,depth:d}){
 const ctx=canvas.getContext('2d')
 const scale=Math.min(410/(w+d),230/Math.max(w,d),310/(.44*(w+d)+120))
 const x=w*scale,z=d*scale,h=120*scale
 ctx.clearRect(0,0,900,360)
 function face(points,colour){
  ctx.beginPath()
  for(const [u,v] of points)ctx.lineTo(u,v)
  ctx.closePath();ctx.fillStyle=colour;ctx.fill();ctx.stroke()
 }
 ctx.strokeStyle='#213943';ctx.lineWidth=2
 if(mode!=='3d'){
  const a=(mode==='2d'?450:222)-x/2,b=180-z/2
  face([[a,b],[a+x,b],[a+x,b+z],[a,b+z]],'#d6e5e8')
 }
 if(mode!=='2d'){
  const a=(mode==='3d'?450:676)-(x-z)*.43,b=180-(x+z)*.22-h/2
  const p=(u,v,t=0)=>[a+(u-v)*.86,b+(u+v)*.44+t]
  face([p(x,0),p(x,z),p(x,z,h),p(x,0,h)],'#678b97')
  face([p(0,z),p(x,z),p(x,z,h),p(0,z,h)],'#93b4c0')
  face([p(0,0),p(x,0),p(x,z),p(0,z)],'#d6e5e8')
 }
}
export async function launch(root,mode,quantity){
 const apps=new ApplicationRegistry(),host=new ApplicationHost(apps,root)
 const id='example.panel-'+mode
 apps.register({id,name:'Panel designer',mode,mount(target){
  const key=id+'.local',find=k=>target.querySelector('#'+k)
  const status=msg=>find('status').textContent=msg
  const grants=['inputs','local-files']
  let state=panel(mode,grants),pending
  // The offline examples bundle the shared field. A plain SDK consumer
  // can also mount this template with native inputs alone.
  const fields=state.inputs.describe().fields
  const controls={}
  if(quantity)for(const f of fields){
   const amount=find(f.id)
   const {wrap,state:editor}=quantity(amount,f.unit,f.label)
   amount.replaceWith(wrap)
   controls[f.id]=editor
  }
  const number=id=>controls[id]?.amount??find(id)
  function render(){
   const {value,revision}=state.view.snapshot()
   for(const f of fields){
    number(f.id).value=value[f.id]
    controls[f.id]?.show()
   }
   for(const id of ['width','depth'])find(id).removeAttribute('aria-invalid')
   find('preview').disabled=false
   draw(find('drawing'),mode,value)
   find('size').textContent=value.width+' × '+value.depth+' mm · '+(value.width*value.depth/1e6).toFixed(3)+' m² · Revision '+revision
   pending=undefined;find('confirm').disabled=true
   status('Ready')
  }
  function action(name,fn){
   find(name).onclick=()=>{try{fn()}catch(e){status(e.message)}}
  }
  function load(text){
   const next=panel(mode,grants,text)
   state.close();state=next;state.view.subscribe(render);render()
  }
  const form=find('edit').form
  form.noValidate=true
  form.oninput=()=>{
   pending=undefined
   find('confirm').disabled=true
   find('preview').disabled=true
   status('Apply the edited size before previewing a change.')
  }
  form.onsubmit=e=>{
   e.preventDefault()
   const invalid=['width','depth'].map(find).filter(el=>!el.validity.valid)
   for(const el of invalid)el.setAttribute('aria-invalid','true')
   if(invalid.length){
    status('Check '+invalid.map(el=>el.id).join(' and ')+'. Use 100–3000 whole millimetres.')
    invalid[0].focus()
    return
   }
   try{
    state.inputs.apply(state.inputs.propose({width:number('width').valueAsNumber,depth:number('depth').valueAsNumber}))
    render()
   }catch(error){status(error.message)}
  }
  action('undo',()=>state.inputs.undo());action('redo',()=>state.inputs.redo())
  action('save',()=>{localStorage.setItem(key,state.serialize());status('Saved on this device')})
  action('restore',()=>{const text=localStorage.getItem(key);if(!text)throw Error('No local drawing.');load(text);status('Local drawing restored')})
  action('migrate',()=>{load(JSON.stringify({format:adapter.format,version:1,value:{widthCm:120,depthCm:60}}));status('Converted the v1 example to millimetres')})
  action('preview',()=>{
   pending=undefined;find('confirm').disabled=true
   const {header}=state.review.snapshot(),width=state.inputs.read('width')
   const text=JSON.stringify([...header,[['set','width','panel','mm',width+50]]])
   const preview=state.review.review(text)
   pending=state.inputs.propose({width:preview.changes[0].to})
   find('confirm').disabled=false
   status('Local preview '+preview.sequence+' · Width '+width+' → '+(width+50)+' mm')
  })
  action('confirm',()=>{if(pending)state.inputs.apply(pending)})
  state.view.subscribe(render);render()
  return ()=>{form.onsubmit=form.oninput=null;state.close();for(const b of target.querySelectorAll('button'))b.onclick=null}
 }})
 await host.activate(id)
 root.querySelector('#version').textContent='KerfMesh SDK '+sdkVersion+' / '+mode.toUpperCase()
 return host
}

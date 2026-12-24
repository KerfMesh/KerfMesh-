import {profileAdapter,sketchPath,extrusions,type Profile,type ProfileCommand,type Plane} from '../../sdk/profile'
import {revolution} from '../../sdk/turn'
import type {DocumentAdapter} from '../../sdk/documents'
import type {Field,Changes} from '../../sdk/studio'
export type Drawing={profile:Profile;mode:'Extrude'|'Revolve';note:string;toleranceMm:number;annotation?:string;cutPercent?:number;zoom?:number;formMm?:number}
type Command=ProfileCommand|{type:'edit';changes:Changes}|{type:'clear'|'sample'}
export function initial(id:string=crypto.randomUUID()):Drawing{
 return {mode:'Extrude',note:'Mounting plate',toleranceMm:.2,annotation:'',cutPercent:50,zoom:3,formMm:0,profile:{id,plane:'XY',gridM:.005,
  points:[{x:.04,y:.04},{x:.28,y:.04},{x:.28,y:.18},{x:.04,y:.18}],closed:true,
  rules:[{a:0,b:1,kind:'horizontal'},{a:0,b:1,kind:'width',metres:.24},
   {a:1,b:2,kind:'vertical'},{a:1,b:2,kind:'height',metres:.14},{a:2,b:3,kind:'horizontal'},{a:0,b:3,kind:'vertical'}],
  features:[{id:'body',depthM:.04,count:1,pitchM:.35}]}}
}
export function mesh(d:Drawing){
 if(!d.profile.closed)return []
 return d.mode==='Extrude'?extrusions(d.profile):[revolution(d.profile,32)]
}
function reset(d:Drawing,blank:boolean){
 const fresh=initial(d.profile.id)
 if(blank){
  Object.assign(fresh.profile,{points:[],closed:false,features:[],rules:[],plane:d.profile.plane,gridM:d.profile.gridM})
  fresh.note=''
 }
 Object.assign(d,fresh)
}
function applyDimension(p:Profile,key:string,v:unknown){
 if(!/^dim[0-9]+$/.test(key))throw Error('Unknown property')
 profileAdapter.apply(p,{type:'dimension',index:Number(key.slice(3)),metres:Number(v)/1000})
}
function edit(d:Drawing,values:Changes){
 const p=d.profile,b=p.features[0]
 for(const [key,v] of Object.entries(values)){
  if(['annotation','cutPercent','zoom','formMm','note'].includes(key)){Object.assign(d,{[key]:v});continue}
  switch(key){
   case 'plane':p.plane=v as Plane;break
   case 'mode':d.mode=v as Drawing['mode'];break
   case 'grid':p.gridM=Number(v)/1000;break
   case 'depth':b.depthM=Number(v)/1000;break
   case 'pitch':b.pitchM=Number(v)/1000;break
   case 'count':b.count=Number(v);break
   case 'tolerance':d.toleranceMm=Number(v);break
   default:applyDimension(p,key,v)
  }
 }
}
function validateSheet(d:Drawing){
 const ok=(n:unknown,lo:number,hi:number)=>n===undefined||typeof n==='number'&&Number.isFinite(n)&&n>=lo&&n<=hi
 if(!ok(d.cutPercent,1,99)||!ok(d.zoom,1,20)||!ok(d.formMm,0,10))throw Error('Invalid sheet dimensions.')
 const note=d.annotation===undefined?'':d.annotation
 if(typeof note!=='string'||note.length>100||/[\x00-\x1f\x7f]/.test(note+d.note))throw Error('Check annotation.')
}
function validHeader(d:Drawing){
 return typeof d.profile.id==='string'&&['Revolve','Extrude'].includes(d.mode)&&typeof d.note==='string'&&d.note.length<=100&&
  Number.isFinite(d.toleranceMm)&&d.toleranceMm>=0&&d.toleranceMm<=10&&
  /^[a-zA-Z0-9_-]{1,80}$/.test(d.profile.id)
}
function checkBody(p:Profile){
 if(p.features.length!==Number(p.closed))throw Error('Expected one body per closed profile.')
 const b=p.features[0]
 if(b&&(b.id!=='body'||b.depthM<.001||b.depthM>1||b.count>8||b.pitchM<.001||b.pitchM>2))throw Error('Invalid pattern or depth.')
}
export const drawing:DocumentAdapter<Drawing,Command>={
 format:'kerfmesh.sketch',version:1,
 validate(d){
  if(!validHeader(d))throw Error('Check title and tolerance.')
  validateSheet(d)
  const p=d.profile
  if(p.rules.some(r=>r.metres!==undefined&&!['width','height'].includes(r.kind)))throw Error('Invalid driving constraint')
  profileAdapter.validate(p);checkBody(p)
  if(p.gridM<.001||p.gridM>.05||p.points.length>48||sketchPath(p).points.some(a=>a.x<0||a.y<0||a.x>.400001||a.y>.300001))
    throw Error('Keep the outline within 400 × 300 mm and use at most 48 points.')
  if(p.closed&&d.mode==='Revolve')revolution(p,32)
 },
 apply(d,c){
  if(c.type==='edit')edit(d,c.changes)
  else if(c.type==='clear'||c.type==='sample')reset(d,c.type==='clear')
  else if(c.type==='close'){
   profileAdapter.apply(d.profile,c)
   profileAdapter.apply(d.profile,{type:'extrude',feature:{id:'body',depthM:.04,count:1,pitchM:.45}})
  }else profileAdapter.apply(d.profile,c as ProfileCommand)
 }
}
export function properties(d:Drawing){
 const p=d.profile,b=p.features[0],fields:Field[]=[],values:Changes={}
 function add(key:string,label:string,value:string|number,options:Partial<Field>={}){
  fields.push({id:key,label,type:'number',target:p.id,path:['Sketch Workshop',p.plane,'Profile'],unit:'mm',...options})
  values[key]=value
 }
 add('plane','Plane',p.plane,{group:{kind:'reference',id:'orientation',component:'plane'},type:'choice',choices:['XY','YZ','ZX'],unit:''})
 add('grid','Grid',p.gridM*1000,{min:1,max:50})
 for(const [i,r] of p.rules.entries())if(r.metres!==undefined)
  add('dim'+i,r.kind+' '+(r.a+1)+' → '+(r.b+1),r.metres*1000,{min:-400,max:400})
 if(b){
  add('mode','Feature',d.mode,{type:'choice',choices:['Extrude','Revolve'],unit:''})
  if(d.mode==='Extrude'){
   add('depth','Depth',b.depthM*1000,{min:1,max:1000})
   add('count','Copies',b.count,{group:{kind:'composite',id:'pattern',component:'copies'},min:1,max:8,step:1,unit:''})
   add('pitch','Pitch',b.pitchM*1000,{group:{kind:'composite',id:'pattern',component:'pitch'},min:1,max:2000})
  }
 }
 add('note','Drawing title',d.note,{type:'text',trackable:false,unit:''})
 add('tolerance','Tolerance ±',d.toleranceMm,{min:0,max:10})
 add('cutPercent','Cut height',d.cutPercent??50,{unit:'%',min:1,max:99})
 add('zoom','Detail zoom',d.zoom??3,{unit:'×',min:1,max:20})
 add('formMm','Line profile B (0 off)',d.formMm??0,{min:0,max:10})
 add('annotation','Sheet annotation',d.annotation??'',{type:'text',trackable:false,unit:''})
 return {fields,values}
}
export function encode(d:Drawing){return JSON.stringify({application:'kerfmesh.sketch',version:1,id:d.profile.id,drawing:d})}
export function decode(text:string){
 const row=JSON.parse(text)
 if(row.application!=='kerfmesh.sketch'||row.version!==1||row.id!==row.drawing?.profile?.id)throw Error('Invalid sketch project')
 drawing.validate(row.drawing)
 return row.drawing as Drawing
}

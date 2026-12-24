import type {Manifest} from './studio'

const prefix='km.recovery.v1.'
export type Snapshot={key:string;at:number;app:string;document:string;extension:string;bytes:number;generation?:string}
function eligible(m:Manifest){
 return !!m.project&&m.grants.includes('local-files')&&m.grants.includes('inputs')&&!m.builtin
}
function validateRow(row:Partial<Snapshot>&{text?:string}){
  if(!row||typeof row.text!=='string'||typeof row.document!=='string'||typeof row.app!=='string'||
    typeof row.at!=='number'||!Number.isSafeInteger(row.at)||row.at<=0||row.at>8640000000000000||
    typeof row.extension!=='string'||!/^[a-z0-9]{1,16}$/.test(row.extension))throw Error('Invalid recovery copy.')
  return checkGeneration(row.generation)
}
function checkGeneration(generation?:string){
  if(generation!==undefined&&(typeof generation!=='string'||!/^[a-f0-9-]{36}$/.test(generation)))throw Error('Invalid recovery generation.')
  return generation
}
export class RecoveryStore{
 constructor(private storage:Storage){}
 private read(key:string){
  if(!key.startsWith(prefix))throw Error('Invalid recovery key.')
  const raw=this.storage.getItem(key)
  if(!raw||raw.length>2_500_000)throw Error('Recovery copy unavailable.')
  const row=JSON.parse(raw)
  const generation=validateRow(row)
  return {key,generation,document:row.document as string,app:row.app as string,extension:row.extension as string,at:row.at as number,text:row.text as string}
 }
 list():Snapshot[]{
  const rows:Snapshot[]=[]
  for(let i=0;i<this.storage.length;i++){
   const key=this.storage.key(i)
   if(!key?.startsWith(prefix))continue
   try{
    const {text,...row}=this.read(key)
    rows.push({...row,bytes:new TextEncoder().encode(text).length})
   }catch{/* A malformed entry must not block other documents. */}
  }
  return rows.sort((a,b)=>b.at-a.at)
 }
 write(m:Manifest,document:string,text:string,slot?:string){
  if(!eligible(m)||!document||document.length>160||new TextEncoder().encode(text).length>Math.min(2_000_000,m.project!.maxBytes))
   throw Error('Recovery size or permission limit reached.')
  const project=JSON.parse(text)
  if(project?.application!==m.id||project.id!==document||!m.project!.versions.includes(project.version))
   throw Error('Invalid project snapshot.')
  const key=slot??prefix+crypto.randomUUID()
  if(!slot&&this.list().length>=8)throw Error('Remove an older recovery copy first. Limit 8.')
  if(slot){
   const old=this.read(slot)
   if(old.app!==m.id||old.document!==document)throw Error('Recovery target changed.')
  }
  const raw=JSON.stringify({generation:crypto.randomUUID(),app:m.id,document,extension:m.project!.extension,at:Date.now(),text})
  if(raw.length>2_500_000)throw Error('Recovery copy too large.')
  this.storage.setItem(key,raw)
  return key
 }
 private checked(snapshot:Snapshot){
  const row=this.read(snapshot.key)
  if(row.generation!==snapshot.generation||row.at!==snapshot.at||row.document!==snapshot.document||row.app!==snapshot.app)throw Error('Recovery copy changed. Refresh the list.')
  return row
 }
 file(snapshot:Snapshot,m:Manifest){
  const row=this.checked(snapshot)
  if(!eligible(m)||m.id!==row.app||m.project?.extension!==row.extension)throw Error('Workspace unavailable.')
  return new File([row.text],'Recovered.'+row.extension,{type:'application/json'})
 }
 remove(snapshot:Snapshot){this.checked(snapshot);this.storage.removeItem(snapshot.key)}
}
export class Checkpoint{
 private slot?:string
 private document=''
 private encode?:()=>string
 error=''
 get active(){return !!this.slot}
 get ready(){return !!this.encode}
 owns(key:string){return key===this.slot}
 constructor(private disk:RecoveryStore,private app:Manifest,private live:()=>boolean){}
 bind(document:string,encode:()=>string){
  this.stop()
  this.document=document;this.encode=encode
 }
 start(){
  if(!this.live()||!this.encode)throw Error('Open an eligible project first.')
  this.slot=this.disk.write(this.app,this.document,this.encode(),this.slot)
  this.error=''
 }
 changed(){
  if(!this.slot)return
  try{this.start()}catch{
   this.slot=undefined
   this.error='Recovery paused. Save a file and check available device storage.'
  }
 }
 stop(){this.slot=undefined;this.error=''}
}

// Customer handoff v1. A compressed URL fragment is a portable copy, never
// an account token, a signed price, or a pointer to a live project.
export type Quotation={
 business:string;scope:string;items:{name:string;quantity:string}[]
 beforeTax:number;taxPct:number;tax:number;total:number;notes:string[]
}
export type Snapshot={app:'duct'|'interior';geometry:unknown;quote?:Quotation}
const maxBytes=32768,maxChars=12000
export const currency=(value:number)=>(value/100).toLocaleString('en-IN',{style:'currency',currency:'INR'})
function invalid():never{throw Error('Invalid or incomplete design link. Ask the sender for a fresh link.')}
function label(input:unknown){
 if(typeof input!=='string'||input.length>240||/[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/.test(input))invalid()
 return input
}
function totals(q:Quotation){
 const {beforeTax,taxPct,tax,total}=q
 if(![beforeTax,tax,total].every(n=>Number.isSafeInteger(n)&&n>=0)||beforeTax+tax!==total)invalid()
 const bp=Math.round(taxPct*100)
 if(!Number.isFinite(taxPct)||taxPct<0||taxPct>100||Math.abs(taxPct*100-bp)>1e-7)invalid()
 if((BigInt(beforeTax)*BigInt(bp)+5000n)/10000n!==BigInt(tax))invalid()
 return {beforeTax,taxPct,tax,total}
}
// Rebuild each level explicitly. Even a structurally compatible private object
// must never carry a supplier, rates, user IDs or internal rows into the link.
export function publicQuote(q:Quotation):Quotation{
 if(!Array.isArray(q.items)||q.items.length>128||!Array.isArray(q.notes)||q.notes.length>16)invalid()
 return {...totals(q),business:label(q.business),scope:label(q.scope),
  items:q.items.map(i=>({name:label(i.name),quantity:label(i.quantity)})),notes:q.notes.map(label)}
}
async function collect(stream:ReadableStream<Uint8Array>){
 const reader=stream.getReader(),out=new Uint8Array(maxBytes)
 let n=0
 for(;;){
  const {done,value}=await reader.read()
  if(done)return out.slice(0,n)
  if(n+value.length>out.length){await reader.cancel();invalid()}
  out.set(value,n);n+=value.length
 }
}
const stream=(bytes:Uint8Array<ArrayBuffer>)=>new Blob([bytes]).stream()
export async function designLink(s:Snapshot,withQuote:boolean,origin:string){
 if(withQuote&&!s.quote)throw Error('Complete the quote before sharing prices.')
 const raw=new TextEncoder().encode(JSON.stringify([s.app,s.geometry,withQuote?publicQuote(s.quote!):null]))
 if(raw.length>maxBytes)throw Error('Design too large for a link. Try design only.')
 const data=await collect(stream(raw).pipeThrough(new CompressionStream('gzip')))
 const encoded=btoa(String.fromCharCode(...data)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'')
 if(encoded.length>maxChars)throw Error('Design too large for a link. Try design only.')
 return new URL('/share/#v1.'+encoded,origin).href
}
export async function readLink(hash:string):Promise<Snapshot>{
 if(hash.length>maxChars+4||!/^#v1\.[\w-]+$/.test(hash))invalid()
 const bytes=Uint8Array.from(atob(hash.slice(4).replaceAll('-','+').replaceAll('_','/')),s=>s.charCodeAt(0))
 const data=await collect(stream(bytes).pipeThrough(new DecompressionStream('gzip')))
 const value=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(data))
 if(!Array.isArray(value)||value.length!==3)invalid()
 const [app,geometry,quote]=value
 if(app!=='duct'&&app!=='interior')invalid()
 return {app,geometry,quote:quote===null?undefined:publicQuote(quote)}
}
export function whatsapp(url:string,priced:boolean){
 const intro=priced?'View my 3D design and quotation':'View my 3D design'
 return 'https://wa.me/?text='+encodeURIComponent(intro+' on KerfMesh\n'+url)
}

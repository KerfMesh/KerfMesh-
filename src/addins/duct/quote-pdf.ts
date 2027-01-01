import {money,type CustomerQuote} from './quote'

// A single A4 JPEG page keeps local scripts and currency glyphs in the browser's
// own font. No font downloads, third-party renderer or project metadata.
function pageFile(jpeg:Uint8Array,w:number,h:number){
 const chunks:BlobPart[]=[],offsets:number[]=[]
 let size=0
 function put(value:string|Uint8Array){
  const bytes=typeof value==='string'?new TextEncoder().encode(value):value
  chunks.push(bytes as BlobPart)
  size+=bytes.length
 }
 function start(){offsets.push(size);put(offsets.length+' 0 obj\n')}
 put('%PDF-1.4\n')
 start();put('<< /Type /Catalog /Pages 2 0 R >>\nendobj\n')
 start();put('<< /Type /Pages /Count 1 /Kids [3 0 R] >>\nendobj\n')
 start();put('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /Sheet 4 0 R >> >> /Contents 5 0 R >>\nendobj\n')
 start();put(`<< /Type /XObject /Subtype /Image /Width ${w} /Height ${h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`)
 put(jpeg);put('\nendstream\nendobj\n')
 const draw='q 595 0 0 842 0 0 cm /Sheet Do Q\n'
 start();put('<< /Length '+draw.length+' >>\nstream\n'+draw+'endstream\nendobj\n')
 const xref=size
 put('xref\n0 6\n0000000000 65535 f \n')
 for(const offset of offsets)put(String(offset).padStart(10,'0')+' 00000 n \n')
 put('trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n')
 return new File(chunks,'Duct-quotation.pdf',{type:'application/pdf'})
}
export function quoteFile(q:CustomerQuote,revision?:{number:number;issued:number}){
 const canvas=document.createElement('canvas')
 canvas.width=1190;canvas.height=1684
 const ctx=canvas.getContext('2d')!
 const ink='#142926',muted='#49615d'
 function text(value:string,y:number,size=26,right=false,weight=400,color=ink,width=990){
  ctx.font=weight+' '+size+'px system-ui, sans-serif'
  ctx.fillStyle=color;ctx.textAlign=right?'right':'left'
  ctx.fillText(value,right?1090:100,y,width)
 }
 function rule(y:number){ctx.fillStyle='#cbd9d7';ctx.fillRect(100,y,990,2)}
 try{
  ctx.fillStyle='white';ctx.fillRect(0,0,1190,1684)
  ctx.fillStyle=ink;ctx.fillRect(0,0,1190,16)
  text(revision?'DUCT QUOTATION · R'+revision.number:'DUCT QUOTATION',108,24,false,700,muted)
  text(new Date(revision?.issued??Date.now()).toLocaleDateString('en-GB',{dateStyle:'medium'}),108,24,true)
  text(q.business,194,50,false,700)
  text(q.scope,260,28)
  rule(307)
  text('SCOPE OF WORK',365,22,false,650,muted)
  text('QUANTITY',365,22,true,650,muted)
  // Reserve space for totals and exclusions when all fitting types are present.
  const step=Math.min(60,Math.floor((1500-385-324-(q.notes.length-1)*42)/q.items.length))
  let y=385
  for(const item of q.items){
   y+=step;text(item.name,y,28,false,500,ink,650);text(item.quantity,y,28,true)
  }
  rule(y+35)
  text('Before tax',y+95);text(money(q.beforeTax),y+95,26,true)
  text('Tax · '+q.taxPct+'%',y+145);text(money(q.tax),y+145,26,true)
  text('Total (INR)',y+226,38,false,700);text(money(q.total),y+226,38,true,700,ink,680)
  rule(y+265)
  q.notes.forEach((note,i)=>text(note,y+324+i*42,24,false,400,muted))
  text('Preliminary estimate · Verify dimensions and scope before ordering.',1562,23,false,500,muted)
  text('Prepared with KerfMesh',1612,21,false,600,muted)
  const binary=atob(canvas.toDataURL('image/jpeg',.94).split(',')[1])
  return pageFile(Uint8Array.from(binary,c=>c.charCodeAt(0)),canvas.width,canvas.height)
 }finally{canvas.width=canvas.height=0}
}

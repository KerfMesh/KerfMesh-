// Minimal uncompressed OOXML workbook. All external strings are literal inline
// cells. There are no macros, formulas, external links or client-side scripts.
const crcTable=Uint32Array.from({length:256},(_,i)=>{
 for(let n=0;n<8;n++)i=(i>>>1)^((i&1)?0xedb88320:0)
 return i
})
function excelZip(files){
 const enc=new TextEncoder(),body=[],central=[]
 let size=0,dirSize=0
 const short=n=>[n&255,n>>>8&255],long=n=>[...short(n),...short(n>>>16)]
 for(const [path,xml] of files){
  const name=enc.encode(path),data=enc.encode(xml)
  let crc=0xffffffff
  for(const byte of data)crc=crcTable[(crc^byte)&255]^(crc>>>8)
  const meta=[20,0,0,0,0,0,0,0,33,0,...long(~crc),...long(data.length),...long(data.length),...short(name.length),0,0]
  const entry=new Uint8Array([80,75,3,4,...meta,...name])
  const index=new Uint8Array([80,75,1,2,20,0,...meta,0,0,0,0,0,0,0,0,0,0,...long(size),...name])
  body.push(entry,data);central.push(index)
  size+=entry.length+data.length
  dirSize+=index.length
 }
 const end=new Uint8Array([80,75,5,6,0,0,0,0,...short(files.length),...short(files.length),...long(dirSize),...long(size),0,0])
 return new Blob([...body,...central,end])
}
const xmlSafe=x=>String(x??'').replace(/[\u0000-\u001f\ufffe\uffff]/g,' ').replace(/_x[0-9a-f]{4}_/gi,t=>'_x005F_'+t.slice(1))
 .replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const excelNS='http://schemas.openxmlformats.org/spreadsheetml/2006/main'
const relNS='http://schemas.openxmlformats.org/officeDocument/2006/relationships'
const pkgNS='http://schemas.openxmlformats.org/package/2006/relationships'
function excelSheet(rows){
 const cols=rows[0].map((v,i)=>`<col min="${i+1}" max="${i+1}" width="${Math.max(15,v.length+5,...rows.map(r=>Math.min(50,String(r[i]??'').length+4)))}" customWidth="1"/>`).join('')
 const lines=rows.map((row,i)=>'<row r="'+(i+1)+'">'+row.map((x,j)=>{
  const cell='<c r="'+String.fromCharCode(65+j)+(i+1)+'"'
  return typeof x==='number'?cell+'><v>'+x+'</v></c>':cell+' t="inlineStr"><is><t xml:space="preserve">'+xmlSafe(x)+'</t></is></c>'
 }).join('')+'</row>').join('')
 return `<worksheet xmlns="${excelNS}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${cols}</cols><sheetData>${lines}</sheetData><autoFilter ref="A1:${String.fromCharCode(64+rows[0].length)}${rows.length}"/></worksheet>`
}
export function exportUsers({users,filter,page},headers){
 const rows=[['Account','Name','Email','Provider','Registered IST','Last login IST','Logins','Last seen IST','Last app','App seen IST','Most used','Opens','Plan','Access','Active in last 2 min','App opens by application','Recent logins IST (up to 20)']]
 for(const u of users)rows.push([u.person,u.display_name,u.email,u.provider,u.joined,u.login,u.login_count||null,u.seen,u.last,u.app_time,u.apps[0]?.name,
  u.apps.reduce((total,a)=>total+a.count,0),u.plan,u.blocked?'Blocked':'Allowed',u.recent?'Yes':'No',
  u.apps.map(a=>a.name+' ('+a.count+')').join(' · '),u.history.join(' · ')])
 const files=[
  ['[Content_Types].xml','<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>'],
  ['_rels/.rels',`<Relationships xmlns="${pkgNS}"><Relationship Id="rId1" Type="${relNS}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
  ['xl/workbook.xml',`<workbook xmlns="${excelNS}" xmlns:r="${relNS}"><sheets><sheet name="KerfMesh users" sheetId="1" r:id="rId1"/></sheets></workbook>`],
  ['xl/_rels/workbook.xml.rels',`<Relationships xmlns="${pkgNS}"><Relationship Id="rId1" Type="${relNS}/worksheet" Target="worksheets/sheet1.xml"/></Relationships>`],
  ['xl/worksheets/sheet1.xml',excelSheet(rows)]
 ]
 return new Response(excelZip(files),{headers:{...headers,
  'Content-Type':'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'Content-Disposition':'attachment; filename="KerfMesh-users-'+filter+'-'+page+'.xlsx"'}})
}

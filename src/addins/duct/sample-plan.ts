// Tiny local, vector-only tutorial. Dimension ticks coincide with the tap targets.
export function samplePlan(){
 const page='<< /Type /Page /Parent 2 0 R /MediaBox [0 0 600 400] /Resources << /Font << /F1 7 0 R >> >> /Contents '
 const objects=['<< /Type /Catalog /Pages 2 0 R >>','<< /Type /Pages /Kids [3 0 R 4 0 R] /Count 2 >>',page+'5 0 R >>',page+'6 0 R >>']
 for(const [i,x] of [365,185].entries()){
  const stream=[
   '0.13 0.20 0.23 RG 4 w 120 80 360 240 re S',
   '0.82 0.86 0.88 rg '+x+' 140 28 28 re B 135 234 120 70 re B',
   '0.04 0.44 0.43 RG 1 w 120 325 m 120 356 l 300 325 m 300 356 l 120 344 m 300 344 l S',
   '115 320 m 84 320 l 115 200 m 84 200 l 94 320 m 94 200 l S',
   '0.05 0.2 0.22 rg BT /F1 15 Tf 195 353 Td (3 m) Tj ET BT /F1 15 Tf 55 255 Td (2 m) Tj ET',
   'BT /F1 12 Tf 120 48 Td (SAMPLE  0'+(i+1)+'     /     6 x 4 m) Tj ET',
   'BT /F1 13 Tf 158 265 Td (Counter) Tj ET',
   '0.05 0.45 0.45 rg 116 316 8 8 re f 296 316 8 8 re f 116 196 8 8 re f'
  ].join('\n')
  objects.push('<< /Length '+stream.length+' >>\nstream\n'+stream+'\nendstream')
 }
 objects.push('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>')
 let pdf='%PDF-1.4\n',index='xref\n0 8\n0000000000 65535 f \n'
 for(const [i,row] of objects.entries()){
  index+=String(pdf.length).padStart(10,'0')+' 00000 n \n'
  pdf+=(i+1)+' 0 obj\n'+row+'\nendobj\n'
 }
 return new Blob([pdf,index,'trailer\n<< /Size 8 /Root 1 0 R >>\nstartxref\n'+pdf.length+'\n%%EOF\n'],{type:'application/pdf'})
}

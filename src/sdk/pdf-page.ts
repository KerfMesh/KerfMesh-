// The caller keeps the source File locally. Only the requested page is decoded.
export type RasterPage={width:number;height:number;blob:Blob;pages:number}
export function pageSize(w:number,h:number){
 if(![w,h].every(n=>Number.isFinite(n)&&n>0&&n<=14400))throw Error('Page size exceeds 200 inches or is invalid.')
 const scale=Math.min(2048/Math.max(w,h),Math.sqrt(3000000/(w*h)),4)
 const width=Math.floor(w*scale),height=Math.floor(h*scale)
 if(Math.min(width,height)<32)throw Error('Page is too narrow to calibrate.')
 return {width,height,scale}
}
export async function checkPDF(file:Blob,signal:AbortSignal){
 signal.throwIfAborted()
 if(file.size>20*1024*1024)throw Error('Choose a PDF no larger than 20 MiB.')
 const head=await file.slice(0,1024).text()
 signal.throwIfAborted()
 if(!/%PDF-\d\.\d/.test(head))throw Error('Choose a valid PDF file.')
}
export async function pdfPage(file:Blob,page:number,turn:number,signal:AbortSignal):Promise<RasterPage>{
 if(!Number.isInteger(page)||page<1||page>100)throw Error('Choose page 1–100.')
 if(![0,90,180,270].includes(turn))throw Error('Choose a quarter-turn rotation.')
 await checkPDF(file,signal)
 const {renderPage}=await import('./pdf-renderer')
 signal.throwIfAborted()
 return renderPage(file,page,turn,signal)
}

// Keep the parser and its worker entirely outside the normal startup graph.
import {PDFWorker,getDocument,AnnotationMode,type PDFDocumentProxy,type PDFPageProxy} from 'pdfjs-dist'
import workerURL from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import {pageSize,type RasterPage} from './pdf-page'

function png(canvas:HTMLCanvasElement){
 return new Promise<Blob>((ok,fail)=>canvas.toBlob(blob=>blob?ok(blob):fail(Error('Unable to create a page image.')),'image/png'))
}
async function draw(page:PDFPageProxy,turn:number,signal:AbortSignal){
 const rotation=(page.rotate+turn)%360
 const raw=page.getViewport({scale:1,rotation})
 const {width,height,scale}=pageSize(raw.width,raw.height)
 const canvas=document.createElement('canvas')
 canvas.width=width;canvas.height=height
 const task=page.render({canvas,viewport:page.getViewport({scale,rotation}),annotationMode:AnnotationMode.DISABLE,background:'white'})
 const cancel=()=>task.cancel()
 signal.addEventListener('abort',cancel,{once:true})
 try{
  await task.promise
  signal.throwIfAborted()
  return {width,height,blob:await png(canvas)}
 }finally{
  signal.removeEventListener('abort',cancel)
  page.cleanup()
  canvas.width=canvas.height=0
 }
}
async function read(document:Promise<PDFDocumentProxy>,number:number,turn:number,signal:AbortSignal){
 const doc=await document
 if(doc.numPages>100)throw Error('Choose a PDF with at most 100 pages.')
 if(number>doc.numPages)throw Error('Page does not exist.')
 const page=await doc.getPage(number)
 signal.throwIfAborted()
 return {...await draw(page,turn,signal),pages:doc.numPages}
}
function loading(data:ArrayBuffer,worker:PDFWorker){
 return getDocument({data,worker,stopAtErrors:true,useWorkerFetch:false,useWasm:false,
  disableWorkerRendering:true,enableXfa:false,disableAutoFetch:true,disableStream:true,
  maxImageSize:16000000,canvasMaxAreaInBytes:16000000,verbosity:0})
}
function interrupt(port:Worker,signal:AbortSignal){
 let timer:number
 let abort:()=>void
 const failure=new Promise<never>((_,fail)=>{
  abort=()=>fail(signal.reason)
  signal.addEventListener('abort',abort,{once:true})
  port.onerror=()=>fail(Error('PDF worker could not start. Reload and try again.'))
  timer=window.setTimeout(()=>fail(Error('PDF processing timed out. Try a smaller page.')),25000)
 })
 return {failure,clear(){clearTimeout(timer);signal.removeEventListener('abort',abort)}}
}
export async function renderPage(file:Blob,page:number,turn:number,signal:AbortSignal):Promise<RasterPage>{
 const data=await file.arrayBuffer()
 signal.throwIfAborted()
 const port=new Worker(workerURL,{type:'module',name:'PDF page'})
 const worker=PDFWorker.create({port})
 const ctl=new AbortController(),stop=interrupt(port,signal)
 let task:ReturnType<typeof loading>|undefined
 try{
  task=loading(data,worker)
  return await Promise.race([read(task.promise,page,turn,ctl.signal),stop.failure])
 }finally{
  stop.clear()
  ctl.abort()
  void task?.destroy().catch(()=>{})
  worker.destroy()
  port.terminate()
 }
}

export class FrameTimes{
 private samples:number[]=[]
 record(ms:number){
  if(!Number.isFinite(ms)||ms<0)return
  this.samples.push(ms)
  if(this.samples.length>120)this.samples.shift()
 }
 reset(){this.samples=[]}
 summary(){
  const values=this.samples.slice().sort((a,b)=>a-b)
  const at=(f:number)=>values[Math.ceil(values.length*f)-1]??0
  return {count:values.length,median:Math.round(at(.5)),p95:Math.round(at(.95))}
 }
}

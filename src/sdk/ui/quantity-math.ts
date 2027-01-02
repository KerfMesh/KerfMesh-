export function advance(value:number,delta:number,min:number,max:number){
 const start=Number.isFinite(value)?value:0
 return Math.min(max,Math.max(min,+(start+delta).toPrecision(14)))
}

// Place immediately before the caret, or the first selected digit.
// Both sides of a decimal separator remain useful on small screens.
export function caretPlace(value:string,start:number,end:number,places:number){
 const text=value.replace(',','.')
 const sign=/^[+-]/.test(text)?1:0
 const dot=text.includes('.')?text.indexOf('.'):text.length
 if(start===0&&end===text.length||/[eE]/.test(text))return 0
 const p=start<end?(start<dot?dot-start-1:Math.min(-1,dot-start))
  :start<=dot?dot-Math.max(sign+1,start):Math.min(-1,dot-start+1)
 return Math.min(Math.max(0,dot-sign-1),Math.max(0-places,p))
}

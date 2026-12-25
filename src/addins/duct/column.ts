import type {V} from './model'

function centre(x:number,size:number,room:number){
 if(size>room)throw Error('Reduce the column size to fit the room.')
 return Math.max(size/2,Math.min(room-size/2,Math.round(x*1000)/1000))
}
export function columnAt(v:V,x:number,z:number){
 return {column:'On',columnX:centre(x,v.columnW,v.width),columnZ:centre(z,v.columnD,v.depth)}
}
export function grabColumn(v:V,x:number,z:number,pad:number){
 const dx=x-v.columnX,dz=z-v.columnZ
 if(v.column==='On'&&Math.abs(dx)<=Math.max(pad,v.columnW/2)&&Math.abs(dz)<=Math.max(pad,v.columnD/2))
  return {dx,dz}
}

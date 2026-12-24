import {offsets} from '../../sdk/floor'
export function showCut(id:string,shape:string){
 const {left,back}=offsets(shape)
 if(id==='room.cutX')return left
 if(id==='room.cutZ')return back
 return shape!=='Rectangle'
}

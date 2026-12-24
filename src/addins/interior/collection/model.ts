import type {Item,SKU} from '../design'
import type {Finish} from '../finish-colors'

type Form='box'|'tube'|'soft'|'ball'
type Paint=Finish|'Brass'|'Espresso'|'Cream'|'Dark'|'Rust'|'Ivory'|'Sky'|'Sand'|'Trim'|'Leaf'|'Olive'
type Element=(x:number,y:number,z:number,width:number,height:number,depth:number,paint:Paint,form:Form)=>void
export type Render=(builder:ReturnType<typeof model>)=>void
export const sides=[-1,1]

// Coordinates are fractions of the envelope. X and Z are centred and Y starts
// at the bottom of the piece. One recipe drives geometry and material allowances.
export function model(p:Item,draw?:Element){
 const {width:w,height:h,depth:d}=p
 const finish=p.finish as Finish
 const totals=new Map<SKU,number>()
 const add=(sku:SKU,n:number)=>totals.set(sku,(totals.get(sku)??0)+n)
 function part(x:number,y:number,z:number,a:number,b:number,c:number,mat:Paint=finish,form:Form='box'){
  draw?.(p.x+x*w,(y+b/2)*h,p.z+z*d,a*w,b*h,c*d,mat,form)
 }
 function panel(x:number,y:number,z:number,a:number,b:number,c:number,mat:Finish=finish,form:Form='box'){
  part(x,y,z,a,b,c,mat,form)
  if(draw)return
  const A=w*a,B=h*b,C=d*c
  const face=Math.max(A*B,B*C,C*A)
  add('Ply 18 mm',face)
  add(mat,2*face)
 }
 function cushion(x:number,y:number,z:number,a:number,b:number,c:number,mat:Finish=finish,form:Form='soft'){
  part(x,y,z,a,b,c,mat,form)
  if(draw)return
  const A=w*a,B=h*b,C=d*c
  add('Foam 100 mm',A*B*C/.1)
  add(mat,2*(A*B+B*C+A*C))
 }
 function legs(height:number,mat:Finish=finish,x=.42,z=.39,size=.065){
  for(const i of sides)for(const j of sides)panel(i*x,0,j*z,size,height,size,mat,'tube')
 }
 function shell(y=.06,top=1,x=0,width=1,base=true){
  const range=top-y
  for(const i of sides)panel(x+i*(width/2-.014),y,0,.028,range,.92)
  for(const level of [y,top-.028])panel(x,level,0,width,.028,.96)
  panel(x,y,-.46,width-.055,range,.025)
  if(y&&base)panel(x,0,0,width*.9,y,.79,'Walnut')
 }
 function front(x:number,y:number,width:number,height:number,drawer=false,pull=0){
  panel(x,y,.465,width-.009,height-.009,.036)
  part(x+pull,y+height*.5,.491,drawer?width*.29:.018,drawer?.014:height*.24,.018,'Brass')
  add('Pull',1)
  if(drawer){
   add('Slides',1)
   add('Ply 18 mm',w*width*d*.82+2*h*height*.7*(d*.82+w*width))
  }else add('Hinge',height*h>1.4?3:2)
 }
 function books(x:number,y:number,z:number,n:number,scale=1){
  for(let i=0;i<n;i++)part(x+i*.037*scale,y,z,.034*scale,(.105+i%3*.018)*scale,.51,
   (['Cream','Rust','Dark','Sand'] as const)[i%4])
 }
 return {part,panel,cushion,legs,shell,front,books,add,totals,finish}
}

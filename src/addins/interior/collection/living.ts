import {sides,type Render} from './model'

export const living={
 Armchair:({legs,panel,cushion})=>{
  legs(.21,'Walnut',.38,.36,.084)
  panel(0,.18,0,.93,.085,.91,'Walnut')
  cushion(0,.245,.064,.74,.243,.87)
  cushion(0,.247,-.37,.958,.753,.26)
  cushion(0,.48,-.228,.72,.46,.15)
  for(const s of sides)cushion(s*.421,.232,.073,.158,.46,.85)
 },
 Ottoman:({panel,cushion,part})=>{
  panel(0,0,0,.83,.15,.83,'Walnut','tube')
  cushion(0,.15,0,.98,.57,.98,undefined,'tube')
  part(0,.715,0,.975,.031,.975,'Brass','tube')
  cushion(0,.745,0,1,.255,1,undefined,'tube')
 },
 'Chaise longue':({legs,panel,cushion,part})=>{
  legs(.18,'Oak')
  panel(0,.17,0,.98,.087,.96,'Oak','soft')
  cushion(0,.257,.03,1,.248,.94)
  cushion(0,.24,-.4,1,.76,.2)
  cushion(-.42,.46,-.13,.16,.31,.42)
  part(.052,.498,-.181,.65,.31,.18,'Rust','soft')
  part(0,.505,.31,.994,.04,.21,'Cream','soft')
 },
 'TV unit':({legs,shell,front,panel,part})=>{
  legs(.175,'Walnut',.413,.37,.045)
  shell(.175,1,0,1,false)
  for(const s of sides){
   panel(s*.154,.2,0,.019,.784,.91)
   front(s*.318,.21,.31,.756,false,-.113*s)
  }
  panel(0,.558,0,.296,.042,.92)
  part(0,.6,.06,.241,.143,.704,'Dark','soft')
  part(-.073,.65,.414,.049,.022,.014,'Ivory')
 },
 Bookshelf:({shell,panel,books})=>{
  shell(.04)
  for(let i=1;i<=4;i++)panel(0,.052+.182*i,0,.944,.017,.9)
  for(let i=0;i<5;i++){
   panel(i%2?.167:-.167,.069+.182*i,0,.024,.165,.89)
   books(i%2?-.394:.018,.069+.182*i,.078,5+i)
  }
 },
 'Nesting tables':({panel})=>{
  for(let i=0;i<3;i++){
   const x=-.203+.25*i,top=1-.208*i,a=.594-.102*i,c=1-.14*i
   panel(x,top-.069,0,a,.069,c,undefined,'soft')
   for(const s of sides)for(const t of sides)
    panel(x+s*(a/2-.022),0,t*(c/2-.046),.032,top-.069,.062,'Walnut','tube')
  }
 }
} satisfies Record<string,Render>

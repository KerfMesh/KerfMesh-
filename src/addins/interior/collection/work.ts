import {sides,type Render} from './model'

export const work={
 'Writing desk':({panel,shell,front})=>{
  shell(.073,.93,.321,.338)
  for(let i=0;i<3;i++)front(.32,.102+.266*i,.285,.266,true)
  for(const s of sides)panel(-.442,0,s*.383,.046,.932,.079)
  panel(-.138,.518,-.382,.594,.413,.039)
  panel(0,.93,0,1,.07,1)
 },
 'Office chair':({cushion,part,panel})=>{
  part(0,.062,0,1,.04,.061,'Dark')
  part(0,.062,0,.064,.04,1,'Dark')
  for(const s of sides){
   for(const x of [0,1])part(s*.445*x,0,s*.445*(1-x),.09,.074,.09,'Dark','ball')
   part(.406*s,.388,0,.058,.22,.07,'Dark')
   part(.406*s,.607,0,.085,.034,.451,'Espresso','soft')
  }
  part(0,.089,0,.122,.295,.121,'Brass','tube')
  panel(0,.362,.041,.858,.056,.779,'Walnut','soft')
  cushion(0,.418,.038,.853,.095,.779)
  cushion(0,.41,-.374,.834,.59,.235)
  cushion(0,.549,-.251,.747,.114,.074)
 },
 'Filing unit':({shell,front,part})=>{
  shell(.049)
  for(let i=0;i<4;i++){
   const y=.08+.221*i
   front(0,y,.942,.221,true)
   part(0,y+.152,.488,.25,.031,.009,'Ivory')
  }
 },
 'Cubby shelf':({shell,panel,books})=>{
  shell(.038)
  for(const s of sides){
   panel(0,.503+.15*s,0,.954,.029,.917)
   panel(.156*s,.066,0,.027,.906,.901)
  }
  books(-.424,.682,.086,6,.966)
  books(.225,.066,.084,5,1.11)
  panel(0,.068,.058,.258,.247,.763,'Sage','soft')
 },
 'Shoe rack':({panel,cushion})=>{
  for(const s of sides)panel(.483*s,0,0,.034,.828,1)
  for(const y of [.049,.404])for(let i=-3;i<=3;i++)panel(0,y,.134*i,.937,.055,.096)
  panel(0,.803,0,1,.047,1)
  cushion(0,.85,0,.985,.15,.979,'Linen')
 },
 'Hall tree':({panel,part,cushion})=>{
  for(const s of sides)panel(s*.477,0,0,.045,.209,1)
  panel(0,.025,0,.934,.024,.969)
  panel(0,.209,0,1,.023,1)
  cushion(0,.232,.08,.928,.041,.791,'Linen')
  for(let i=-4;i<=4;i++)panel(i*.11,.232,-.45,.093,.768,.083)
  panel(0,.897,-.21,1,.027,.58)
  for(let i=-2;i<=2;i++){
   part(i*.216,.735,-.333,.024,.017,.188,'Brass')
   part(i*.216,.735,-.247,.028,.039,.042,'Brass')
  }
 }
} satisfies Record<string,Render>

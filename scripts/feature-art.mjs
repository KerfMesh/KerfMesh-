// Built-in vector figures for the public guides. No external fonts or app bundle.
const mint='#99f3cb',white='#e8fff7',sea='#396e63',dark='#153631',soft='#76ad9d'
const rect=(x,y,w,h,fill=dark,r=3)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}"/>`
const path=(d,fill='none',stroke=white)=>`<path d="${d}" fill="${fill}" stroke="${stroke}"/>`
const text=(x,y,s,n=17,color=white,anchor='middle')=>`<text x="${x}" y="${y}" fill="${color}" font-size="${n}" stroke="none" text-anchor="${anchor}">${s}</text>`
const dim=(x,y,w,label)=>path(`M${x} ${y}v14m0-7h${w}m0-7v14`,'none',mint)+text(x+w/2,y-5,label,16,mint)
const vertical=(x,y,w,label)=>`<g transform="translate(${x} ${y}) rotate(-90)">${dim(0,0,w,label)}</g>`
const dash=d=>`<g stroke-dasharray="6 6">${path(d,'none',mint)}</g>`
function block(x,y,w,h,dx,dy,tone=sea){
 return path(`M${x} ${y}h${w}v${h}h-${w}Z`,tone)
 +path(`M${x} ${y}l${dx} -${dy}h${w}l-${dx} ${dy}Z`,soft)
 +path(`M${x+w} ${y}l${dx} -${dy}v${h}l-${dx} ${dy}Z`,dark)
}
function sofa(){
 return block(0,35,155,34,24,13)+block(10,0,135,32,14,7)+block(10,32,65,12,20,10,soft)
 +block(77,32,65,12,20,10,soft)+block(0,21,12,45,26,13)+block(144,21,12,45,26,13)
}
function ledger(rows,total,caption){
 return rect(42,18,396,282,'#163731',13)+rows.map(([name,value],i)=>
  text(65,58+i*50,name,17,white,'start')+text(415,58+i*50,value,18,white,'end')+
  path('M65 '+(74+i*50)+'h350','none','#46786c')).join('')+
  text(65,228,caption,16,mint,'start')+text(415,269,total,33,mint,'end')
}
const art={
 'room-3d':()=>path('M39 90L162 30H439V199L316 263H39Z','#244e46')+
  path('M39 90L162 30V199L39 263Z','#305c52')+
  path('M39 263L162 199H439L316 263Z','#122b29')+
  path('M78 100L134 73V146L78 173Z',soft)+path('M106 86V159M78 136L134 109')+
  block(275,146,105,53,19,10)+path('M310 146v53M345 146v53')+
  '<g transform="translate(92 159) scale(.86)">'+sofa()+'</g>'+
  block(226,229,71,17,25,13,soft)+dim(39,296,277,'5.60 m'),
 'plan-2d':()=>dim(85,30,308,'5.60 m')+vertical(58,290,242,'4.40 m')+
  path('M324 290H85V48H393V290H375M325 290v-51a51 51 0 0 1 50 51')+
  path('M92 114V244H78V114Z',soft)+path('M85 114v130')+
  dash('M238 71v64m0 67v64M110 168h51m155 0h55')+
  text(239,172,'24.64 m²',28,mint)+text(239,194,'Floor area',15),
 place:()=>dash('M40 47h182v83H40ZM132 132q0 94 118 94m-15 -12l15 12 -15 12')+
  '<g transform="translate(242 197)">'+sofa()+'</g>'+
  path('M224 83l26 65 10-24 24-9Z',mint)+text(132,95,'Start',17,soft)+
  text(332,294,'Place',18,mint),
 wardrobe:()=>block(142,65,158,230,49,23)+rect(150,73,67,207,dark)+rect(224,73,68,207,dark)+
  Array.from({length:6},(_,i)=>path('M'+(155+i*5)+' 78v197','none',soft)).join('')+
  path('M207 156v34m26-34v34')+dim(142,39,158,'1,500 mm')+
  vertical(115,295,230,'2,180 mm')+text(392,55,'620 mm',16,mint)+path('M355 54l-26 3','none',mint),
 kitchen:()=>block(41,62,68,158,24,13)+block(109,149,106,71,24,13)+
  block(215,149,91,71,24,13)+block(306,149,100,71,24,13)+
  path('M41 115h68m53 34v71m53-48h91m-91 23h91m17-33h64v44h-64Z')+
  path('M141 146l13-7h46l-13 7Z',dark)+path('M338 146l13-7h48l-13 7Z',dark)+
  path('M178 139v-21q0-12-11-5l-8 5v10')+
  block(134,242,196,61,55,29,'#2d544d')+path('M232 242v61')+text(278,63,'3.26 m cabinet run',19,mint)+
  path('M135 80h275m-275-6v12m275-12v12','none',mint),
 budget:()=>ledger([['Room budget','₹1,50,000.00'],['Estimated spend','₹1,25,361.78'],['Share used','83.6%']],'₹24,638.22','Remaining budget'),
 area:()=>dim(56,40,365,'1,300 mm perimeter')+rect(56,62,365,177,sea)+
  dash('M168 62v177M239 62v177M351 62v177')+
  [112,203,295,386].map((x,i)=>text(x,156,i%2?'250':'400',18)).join('')+
  text(237,270,'1.30 m × 5 m = 6.50 m²',23,mint)+text(238,294,'Face widths in millimetres',15),
 sizing:()=>'<circle cx="141" cy="144" r="72" fill="'+sea+'"/><circle cx="141" cy="144" r="90" stroke="'+mint+'" stroke-dasharray="6 7" fill="none"/>'+
  path('M69 144h144m-133-6l-11 6 11 6m122-12l11 6 -11 6')+
  text(141,132,'Ø200',20)+text(341,103,'6.63 m/s',26)+text(341,128,'at Ø200 mm',16)+
  text(341,183,'4.24 m/s',26,mint)+text(341,209,'at Ø250 mm',16,mint)+text(240,284,'750 m³/h airflow',21,mint),
 exhaust:()=>ledger([['Hood length','2.00 m'],['Example rate','250 L/s per m'],['Airflow','500 L/s']],'1,800 m³/h','Kitchen exhaust'),
 blower:()=>ledger([['Design flow','1,800 m³/h'],['Static pressure','100 Pa'],['Air density','1.2 kg/m³']],'1,854 m³/h','Operating point · 106 Pa'),
 hood:()=>path('M53 227L122 119H337L402 227Z',sea)+path('M337 119L388 91L449 195L402 227Z',dark)+
  path('M122 119L175 91H388L337 119Z',soft)+path('M220 111l20-11h45l-20 11Z',dark)+
  path('M53 227v12h349l47-32v-12M402 227v12')+dim(53,276,349,'2,700 mm rim')+
  dim(175,68,213,'2,100 mm top')+vertical(28,227,108,'400 mm'),
 'sheet-cost':()=>ledger([['Net sheet','6.50 m²'],['Extra stock','10%'],['Material rate','₹800 / m²']],'₹5,720','7.15 m² at the sample rate'),
 estimate:()=>ledger([['Round pipe · 2 m','₹1,800'],['Square duct · 3 m','₹2,880'],['One adapter','₹450']],'₹5,130','Mixed run subtotal')
}
export function diagram(key,caption){
 return `<svg viewBox="0 0 480 320" role="img" aria-label="${caption}">
<defs><pattern id="grid" width="20" height="20" patternUnits="userSpaceOnUse"><path d="M0 20V0H20" fill="none" stroke="#2a4942"/></pattern></defs>
<rect width="480" height="320" fill="url(#grid)"/>
<g stroke="${white}" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round">${art[key]()}</g>
</svg>`
}

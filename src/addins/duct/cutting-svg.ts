import type {Cut,CutPlan,CutSheet} from './cutting'

const fmt=(n:number)=>+n.toFixed(6)
const xml=(s:string)=>s.replace(/[\x00-\x1f\x7f\ud800-\udfff]/gu,' ').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const pair=(xy:number[])=>xy.map(fmt).join(',')
function opening(c:Cut){
 const h=c.part.hole
 if(!h)return ''
 if(h.type==='Round')return '<circle cx="'+fmt(h.x+h.w/2)+'" cy="'+fmt(h.y+h.d/2)+'" r="'+fmt(h.w/2)+'" fill="white"/>'
 return '<rect x="'+fmt(h.x)+'" y="'+fmt(h.y)+'" width="'+fmt(h.w)+'" height="'+fmt(h.d)+'" fill="white"/>'
}
function marks(c:Cut,stroke:number){
 const p=c.part
 const lines=p.folds.map(f=>'<path d="M'+pair(f.a)+'L'+pair(f.b)+'"><title>'+xml(f.label)+'</title></path>')
 if(p.seam){
  const x=fmt(p.widthMm-p.seam)
  lines.push('<path d="M'+x+',0V'+fmt(p.heightMm)+'"><title>Seam</title></path>')
 }
 return '<g stroke="#177363" stroke-dasharray="'+fmt(4*stroke)+' '+fmt(2*stroke)+'">'+lines.join('')+'</g>'
}
function blank(c:Cut,index:number,stroke:number,font:number){
 // Rotate around the local top-left, then move the old lower-left back to X.
 const tx=c.turned?c.x+c.widthMm:c.x
 const transform='translate('+fmt(tx)+' '+fmt(c.y)+')'+(c.turned?' rotate(90)':'')
 const text=c.id+(c.turned?' ↻':'')
 const size=Math.min(font,c.heightMm*.5,c.widthMm/(text.length+1))
 return '<g><title>'+xml(c.id+' · '+c.part.label)+'</title>'+
  '<g transform="'+transform+'">'+
  '<polygon points="'+c.part.outline.map(pair).join(' ')+'" fill="'+(index%2?'#edf1f3':'#d5ebe6')+'"/>'+
  opening(c)+marks(c,stroke)+'</g>'+
  '<text x="'+fmt(c.x+c.widthMm/2)+'" y="'+fmt(c.y+c.heightMm/2)+'" text-anchor="middle" dy=".34em" '+
  'font-size="'+fmt(size)+'" fill="#162525" stroke="white" paint-order="stroke">'+xml(text)+'</text></g>'
}
function body(plan:CutPlan,sheet:CutSheet){
 const {widthMm:w,heightMm:h,trimMm:t}=plan.stock
 const stroke=Math.min(w,h)/425,font=Math.min(w,h)/23
 const margin='<rect width="'+fmt(w)+'" height="'+fmt(h)+'" fill="#d6dbdd"/>'+
  '<rect x="'+fmt(t)+'" y="'+fmt(t)+'" width="'+fmt(w-2*t)+'" height="'+fmt(h-2*t)+'" fill="white"/>'
 return '<g stroke="#223331" stroke-width="'+fmt(stroke)+'">'+margin+
  sheet.cuts.map((c,i)=>blank(c,i,stroke,font)).join('')+'</g>'
}
function svg(w:number,h:number,contents:string){
 return '<svg xmlns="http://www.w3.org/2000/svg" width="'+fmt(w)+'mm" height="'+fmt(h)+'mm" viewBox="0 0 '+
  fmt(w)+' '+fmt(h)+'" font-family="sans-serif">'+contents+'</svg>'
}
export function sheetPreview(plan:CutPlan,sheet:CutSheet){
 const image=svg(plan.stock.widthMm,plan.stock.heightMm,body(plan,sheet))
 return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(image)
}
export function cuttingSVG(plan:CutPlan){
 const {widthMm:w,heightMm:h,kerfMm:k,trimMm:t,locked}=plan.stock
 const cols=Math.min(plan.sheets.length,Math.max(1,Math.ceil(Math.sqrt(plan.sheets.length*h/w))))
 const gap=w/25,cellW=w+gap,cellH=h+4*gap
 const contents=plan.sheets.map((sheet,i)=>{
  const label=xml('Sheet '+sheet.number+' · '+sheet.material+' · '+sheet.gauge+' mm')
  const spec=[w+' × '+h+' mm','Trim '+t,'Kerf '+k,locked?'Grain locked':'Free rotation'].join(' · ')
  const x=gap/2+(i%cols)*cellW,y=3*gap+Math.floor(i/cols)*cellH
  return '<g transform="translate('+fmt(x)+' '+fmt(y)+')">'+
   '<text y="'+fmt(-gap*1.7)+'" font-size="'+fmt(Math.min(w/32,w/(label.length+1)))+'">'+label+'</text>'+
   '<text y="'+fmt(-gap*.6)+'" font-size="'+fmt(Math.min(w/42,w/(spec.length+1)))+'">'+spec+'</text>'+
   body(plan,sheet)+'</g>'
 })
 return svg(cols*cellW,Math.ceil(plan.sheets.length/cols)*cellH,
  '<title>KerfMesh sheet layout · mm · dashed folds and seams · verify before cutting</title>'+contents.join(''))
}

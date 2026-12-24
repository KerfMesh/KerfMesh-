import {sheetAdapter,type Sheet} from '../../sdk/sheet'
function label(s:string){
 return s.replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';')
}
/** Paper coordinates in mm, 1:25 as long as the print dialog preserves scale. */
export function layoutSVG(s:Sheet){
 sheetAdapter.validate(s)
 if(s.width!==6||s.height!==4||s.holes.length)throw Error('Unsupported layout page')
 const shapes=s.items.map((p,i)=>{
  const x=28+(p.x+3)*40,y=130-p.y*40
  const shape=p.definition.id==='door'?'<path d="M-.5 .5v-1a1 1 0 0 1 1 1Z"/>':
   p.definition.id==='bolt'?'<path d="M.5 0L.25 .433H-.25L-.5 0L-.25 -.433H.25Z"/>':'<circle r=".5"/><path d="M-.5 0h1M0 -.5v1"/>'
  return '<g transform="translate('+x+' '+y+')"><g transform="rotate('+p.angle+') scale('+p.size*40+')" stroke="#20252b" stroke-width="'+.3/(p.size*40)+'" fill="#d2e2e8">'+shape+'</g><text y="-2" text-anchor="middle">'+(i+1)+'</text></g>'
 }).join('')
 const list=s.items.map((p,i)=>'<text x="285" y="'+(53+5*i)+'">'+(i+1)+' · '+label(p.definition.name.slice(0,24))+' · '+Math.round(p.size*1000)+' mm · '+p.angle+'°</text>').join('')
 const h=Math.max(250,70+s.items.length*5)
 return `<svg xmlns="http://www.w3.org/2000/svg" width="420mm" height="${h}mm" viewBox="0 0 420 ${h}" font-family="sans-serif" font-size="3.5">
 <rect width="420" height="${h}" fill="white"/><text x="28" y="22" font-size="7">Layout plan</text>
 <text x="28" y="30">1:25 at actual size · schematic symbols · centre origin · mm</text>
 <rect x="28" y="50" width="240" height="160" stroke="#222" fill="none" stroke-width=".4"/>
 <path d="M28 40v7m0 -3h240m0 -4v7M18 50h7m-4 0v160m-3 0h7" fill="none" stroke="#222" stroke-width=".25"/>
 <text x="148" y="42" text-anchor="middle">6000</text><text transform="translate(18 130) rotate(-90)" text-anchor="middle">4000</text>
 ${shapes}<text x="285" y="42" font-size="5">Components</text>${list}</svg>`
}

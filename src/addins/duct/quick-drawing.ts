// Small, bounded SVG illustrations. Use only validated geometry and local labels in markup.
export const ink='#193d3d',teal='#087760',copper='#b25921'
export const label=(x:number,y:number,text:string,anchor='middle',fill=ink,size=20)=>
 `<text x="${x}" y="${y}" text-anchor="${anchor}" fill="${fill}" font-size="${size}">${text}</text>`
export const path=(d:string,fill='none',stroke=ink,width=1.5)=>
 `<path d="M${d}" stroke="${stroke}" stroke-width="${width}" fill="${fill}"/>`
export const group=(x:number,y:number,body:string,angle=0)=>
 `<g transform="translate(${x} ${y})rotate(${angle})">${body}</g>`
export function dimension(span:number,text:string){
 const a=span/2
 return path(`${-a} -6v12m0 -6h${span}m0 -6v12`,'none','#618c84')+label(0,-10,text)
}
export function illustration(title:string,body:string,note:string){
 return {title,art:`<svg viewBox="0 0 480 268" role="img" stroke-linejoin="round" stroke-linecap="round">${body}</svg>`,note}
}
export const steel='url(#metal)',inside='url(#bore)'
function gradient(name:string,colors:string[]){
 return `<linearGradient id="${name}" x2="0" y2="1">${colors.map((c,i)=>
  `<stop offset="${i/(colors.length-1)}" stop-color="#${c}"/>`).join('')}</linearGradient>`
}
export function metal(body:string){
 return '<defs>'+gradient('metal',['a7c5c4','ffffff','d4e6e6','92b5b7','769b9e','c4dddd'])+
  gradient('bore',['102b33','275057','4c7979','25464c'])+'</defs><g class="metal">'+body+'</g>'
}

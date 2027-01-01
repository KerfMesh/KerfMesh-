// Original illustration. Project a bored flange, radial facets and a cutting plane.
export function flange(){
 const xy=(x:number,y:number,z:number)=>[300+x,220+y*.47-z].map(n=>+n.toFixed(1)).join(',')
 const point=(angle:number,r:number,z=0)=>xy(Math.cos(angle)*r,Math.sin(angle)*r,z)
 const path=(d:string)=>'<path d="'+d+'"/>'
 const ring=(r:number,z=0)=>'M'+point(0,r,z)+'a'+r+' '+r*.47+' 0 1 1 -'+2*r+' 0a'+r+' '+r*.47+' 0 1 1 '+2*r+' 0Z'
 const holes=Array.from({length:8},(_,i)=>{
  const a=(i+.5)*Math.PI/4
  return 'M'+xy(145*Math.cos(a)+12,145*Math.sin(a),0)+'a12 5.64 0 1 1 -24 0a12 5.64 0 1 1 24 0Z'
 }).join('')
 let grid=''
 for(let i=0;i<32;i++){
  const a=i*Math.PI/16,b=(i+1)*Math.PI/16
  for(const [r,s] of [[68,112],[112,184]]){
   grid+=path('M'+point(a,s)+'L'+point(a,r)+'L'+point(b,s)+'Z')
  }
  if(i<16)grid+=path('M'+point(a,184)+'L'+point(a,184,-46)+'L'+point(b,184))
 }
 return `<svg viewBox="0 0 600 420" role="img" aria-label="Illustrated flange with eight bolt holes, a central bore and optional mesh or section overlay" xmlns="http://www.w3.org/2000/svg">
 <defs>
 <linearGradient id="steel"><stop stop-color="#47607e"/><stop offset=".25" stop-color="#b6d0ed"/><stop offset=".6" stop-color="#5e7ea0"/><stop offset="1" stop-color="#213451"/></linearGradient>
 <linearGradient id="face" x2=".7" y2="1"><stop stop-color="#f0f8ff"/><stop offset="1" stop-color="#7e9bb8"/></linearGradient>
 <pattern id="hatch" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(35)"><rect width="9" height="9" fill="#2156aa"/><path d="M0 0V9" stroke="#95ceff" stroke-width="3"/></pattern>
 <clipPath id="back"><rect width="600" height="220"/></clipPath>
 </defs>
 <g fill="none" stroke="#6195db" stroke-dasharray="6 6" opacity=".65"><path d="M46 220H554M300 55V380"/>${path(ring(215))}</g>
 <g class="solid" stroke="#e3f2ff" stroke-width="1.3">
 <path fill="url(#steel)" d="M116 220v46a184 86.48 0 0 0 368 0v-46Z"/>
 <path fill="#213451" d="${ring(183)}"/>
 <path fill="url(#face)" fill-rule="evenodd" d="${ring(184)+ring(68)+holes}"/>
 <path fill="url(#steel)" d="M232 220a68 31.96 0 0 1 136 0v8a68 31.96 0 0 0-136 0Z"/>
 </g>
 <g class="mesh" fill="none" stroke="#195094" stroke-width="1.3">${grid}</g>
 <g class="slice" fill="url(#hatch)" stroke="#a4deff" stroke-width="1.5"><path d="M116 220H232V266H116ZM368 220H484V266H368Z"/></g>
 <g font-family="monospace" font-size="17" fill="#cce4ff">
 <path d="M232 220V88M368 220V88M232 96H368M225 101l14-10M361 101l14-10" fill="none" stroke="#6daeff" stroke-width="1.6"/>
 <text x="300" y="79" text-anchor="middle">Ø 68 mm</text>
 <text x="28" y="36" fill="#85bbff">KM / 01</text><text x="572" y="394" text-anchor="end">ILLUSTRATION</text></g></svg>`
}

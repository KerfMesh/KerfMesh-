import {floorPlan,wallRuns} from '../../sdk/floor'
import {door,windowOpening,hasDoor,hasWindow,quantities,recess,validate,type Design} from './design'
import {precision} from './format'

// Coordinates are in metres until the final page transform.
export function planSVG(d:Design){
 validate(d)
 const r=d.room,w=r.width,h=r.depth,cut=recess(d),a=quantities(d)
 const s=Math.min(695/w,590/h),x=80+(695-w*s)/2,y=152+(590-h*s)/2
 const outline=floorPlan(r).slabs.map(([x,z,w,d])=>'M'+x+' '+z+'h'+w+'v'+d+'h-'+w+'Z').join('')
 const lines=wallRuns(r).map(([x,z,u,v])=>'M'+x+' '+z+'L'+u+' '+v).join('')
 const gate=door(d),win=windowOpening(d),sign=r.hinge==='Right'?-1:1
 const start=gate.x-sign*gate.width/2
 const list=d.parts.map((p,i)=>{
  const cy=163+i*21
  return '<text x="867" y="'+cy+'">'+(i+1)+' · '+p.kind+(p.existing?' *':'')+'</text><text x="1148" y="'+cy+'" text-anchor="end">'+precision(p.width)+' × '+precision(p.depth)+'</text>'
 }).join('')
 const count=Math.max(830,220+d.parts.length*21)
 return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="${count}" viewBox="0 0 1200 ${count}" font-family="Arial,sans-serif" font-size="15" fill="#202629">
 <title>KerfMesh room plan in metres</title>
 <rect width="1200" height="${count}" fill="white"/>
 <text x="48" y="53" font-size="28" font-weight="bold">Room plan</text>
 <text x="48" y="82">${r.shape} · Floor ${precision(a.floor)} m² · Wall ${precision(a.wall)} m² · Height ${r.height} m</text>
 <text x="1148" y="53" text-anchor="end" letter-spacing="3">KERFMESH</text>
 <path d="M48 102H1150" stroke="#252d30"/>
 <text x="867" y="132" font-weight="bold">Furniture</text><text x="1148" y="132" text-anchor="end">Width × depth (m)</text>
 ${list}
 <g transform="translate(${x} ${y}) scale(${s})">
  <path d="${outline}" fill="#f5f5f2"/><path d="${lines}" fill="none" stroke="#202629" stroke-width="${4/s}"/>
  ${hasDoor(d)?`<path d="M${start} 0h${sign*gate.width}" stroke="white" stroke-width="${6/s}"/><path d="M${start} 0v${gate.width}a${gate.width} ${gate.width} 0 0 ${sign===1?0:1} ${sign*gate.width} -${gate.width}" fill="none" stroke="#3b555d" stroke-width="${1.5/s}"/>`:''}
  ${hasWindow(d)?`<path d="M0 ${win.z-win.width/2}v${win.width}" stroke="#78abb8" stroke-width="${6/s}"/>`:''}
  ${d.parts.map((p,i)=>`<g transform="translate(${p.x} ${p.z})"><rect x="${-p.width/2}" y="${-p.depth/2}" width="${p.width}" height="${p.depth}" transform="rotate(${p.rotation})" fill="${p.existing?'#d3d9da':'#ecdfcf'}" stroke="#475254" stroke-width="${1.2/s}"/><text text-anchor="middle" y="${5/s}" font-size="${14/s}">${i+1}</text></g>`).join('')}
 </g>
 <g text-anchor="middle"><text x="${x+w*s/2}" y="${y-14}">${w} m</text><text transform="translate(${x-22} ${y+h*s/2}) rotate(-90)">${h} m</text></g>
 <text x="48" y="774">${[hasDoor(d)&&'Door '+gate.width+' m · '+r.hinge+' hinge',hasWindow(d)&&'Window '+win.width+' m',cut&&'Recess '+r.cutWidth+' × '+r.cutDepth+' m'].filter(Boolean).join('     /     ')}</text>
 <text x="48" y="${count-22}" fill="#505c63">* Existing furniture · Dimensions in metres · Verify measurements before fabrication.</text></svg>`
}

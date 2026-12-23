/** Original schematic bench vise. Produce plain OBJ in mm and use the regular mesh reader. */
export function viseFile() {
  const rows = ['# KerfMesh · bench vise · millimetres']
  let count = 0
  type Point = [number,number,number]
  function extrude(base:Point[],delta:Point) {
    const ring = base.map((_,i)=>i+1+count), n = ring.length
    for (const k of [0,1]) for (const point of base) {
      rows.push('v ' + point.map((v,i)=>+(v + k*delta[i]).toFixed(5)).join(' '))
      count++
    }
    rows.push('f '+[...ring].reverse().join(' '),'f '+ring.map(i=>i+n).join(' '))
    ring.forEach((a,i)=>{
      const b = ring[(i+1)%n]
      rows.push('f '+[a,b,b+n,a+n].join(' '))
    })
  }
  function block(name:string,center:Point,size:Point,bevel=1) {
    const [x,y,z] = center, [w,h,d] = size, a = w/2, b = h/2
    rows.push('g '+name)
    const corners = [[-a+bevel,-b],[a-bevel,-b],[a,-b+bevel],[a,b-bevel],
      [a-bevel,b],[-a+bevel,b],[-a,b-bevel],[-a,-b+bevel]]
    extrude(corners.map(([u,v])=>[x+u,y+v,z-d/2]),[0,0,d])
  }
  function shaft(name:string,center:Point,length:number,radius:number,vertical=false) {
    const [x,y,z] = center
    rows.push('g '+name)
    extrude(Array.from({length:32},(_,i):Point=>{
      const u = radius*Math.cos(i*Math.PI/16), v = radius*Math.sin(i*Math.PI/16)
      return vertical ? [x+v,y-length/2,z+u] : [x-length/2,y+u,z+v]
    }),vertical ? [0,length,0] : [length,0,0])
  }
  rows.push('o Frame')
  block('Base plate',[0,4,0],[100,8,54],2)
  for (const z of [-16,16]) block(z>0?'Front guide':'Rear guide',[0,11,z],[96,6,10])
  block('Fixed jaw',[-40,27,0],[16,38,50],2)
  block('Screw support',[40,21,0],[14,26,40],2)
  rows.push('o Jaws')
  block('Fixed insert',[-30,39,0],[4,14,50],.5)
  block('Sliding jaw',[12,30,0],[16,32,50],2)
  block('Moving insert',[2,39,0],[4,14,50],.5)
  rows.push('o Spindle')
  shaft('Lead screw',[36,23,0],32,5)
  shaft('Collar',[49,23,0],4,8)
  shaft('Handle hub',[58,23,0],14,7)
  shaft('Crossbar',[58,23,0],59,2,true)
  for (const y of [-8,54]) shaft(y>0?'Upper stop':'Lower stop',[58,y,0],4,3.5,true)
  return new File([rows.join('\n')],'Bench vise.obj',{type:'model/obj'})
}

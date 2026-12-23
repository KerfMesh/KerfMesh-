/** 20 trays, each with 25 annular spacers. One glTF mesh, 500 placements.
 * Each sector has two annular faces, a bore and a rim (eight triangles).
 * The 10M stress case intentionally exceeds the import budget. */
export function assemblyFixture(triangles:100000|1000000|10000000) {
  const sectors = triangles/4000
  if (![25,250,2500].includes(sectors)) throw Error('Unsupported fixture size')
  const points = new Float32Array(sectors*12)
  const indices = new Uint16Array(sectors*24)
  for (let i=0;i<sectors;i++) {
    const a=2*Math.PI*i/sectors
    for (let j=0;j<4;j++) {
      const r=j===0 || j===3 ? .018 : .009
      const start=4*i+j, end=4*i+(j+1)%4
      const next=4*((i+1)%sectors)-4*i
      points.set([r*Math.cos(a),r*Math.sin(a),j<2 ? .006 : -.006],3*start)
      indices.set([start,start+next,end,end,start+next,end+next],6*start)
    }
  }
  const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity]
  points.forEach((v,i)=>{
    min[i%3]=Math.min(min[i%3],v)
    max[i%3]=Math.max(max[i%3],v)
  })
  const rows=Array.from({length:20},(_,row)=>({
    name:'Tray '+(row+1),children:Array.from({length:25},(_,col)=>20+row*25+col),
  }))
  const nodes=Array.from({length:500},(_,i)=>({
    name:'Spacer '+(i+1),mesh:0,translation:[(i%25-12)*.044,(9.5-Math.floor(i/25))*.044,0],
  }))
  const buffer = new File([points,indices],'spacers.bin')
  const model = {
    asset:{version:'2.0'},scene:0,scenes:[{nodes:rows.map((_,i)=>i)}],nodes:[...rows,...nodes],
    meshes:[{primitives:[{attributes:{POSITION:0},indices:1}]}],
    buffers:[{uri:buffer.name,byteLength:buffer.size}],
    bufferViews:[{buffer:0,byteLength:points.byteLength},{buffer:0,byteOffset:points.byteLength,byteLength:indices.byteLength}],
    accessors:[
      {bufferView:0,componentType:5126,type:'VEC3',count:points.length/3,
        min,max},
      {bufferView:1,componentType:5123,type:'SCALAR',count:indices.length},
    ],
  }
  return {file:new File([JSON.stringify(model)],'Spacer trays.gltf',{type:'model/gltf+json'}),files:[buffer]}
}

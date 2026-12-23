import { BoxGeometry, CylinderGeometry } from 'three'

/** Original inspection fixture. Two local buffers supply all repeated placements. */
export function conveyorFiles(textured = false) {
  const files: File[] = []
  const buffers: {uri:string;byteLength:number}[] = []
  const bufferViews: {buffer:number;byteLength:number;byteOffset?:number}[] = []
  let uv = new Float32Array()
  const accessors = [new BoxGeometry(),new CylinderGeometry(.5,.5,1,32)].map((geometry,i) => {
    const expanded = geometry.toNonIndexed()
    const vertices = expanded.getAttribute('position').array as Float32Array
    if (i && textured) uv = new Float32Array(expanded.getAttribute('uv').array)
    const uri = i ? 'rollers.bin' : 'frame.bin'
    files.push(new File([new Float32Array(vertices),uv],uri))
    buffers.push({uri,byteLength:files[i].size})
    bufferViews.push({buffer:i,byteLength:vertices.byteLength})
    return {bufferView:i,componentType:5126,type:'VEC3',count:vertices.length/3,
      min:[-.5,-.5,-.5],max:[.5,.5,.5]}
  })
  if (textured) bufferViews.push({buffer:1,byteOffset:bufferViews[1].byteLength,byteLength:uv.byteLength})
  const frame = {name:'Stand',children:[] as number[]}
  const bed = {name:'Roller bed',children:[] as number[]}
  const nodes:object[] = [frame,bed]
  function place(name:string,translation:number[],scale:number[],roller=false) {
    const group = roller ? bed : frame
    group.children.push(nodes.length)
    nodes.push({name,mesh:roller ? 1 : 0,translation,scale,
      ...(roller && {rotation:[Math.SQRT1_2,0,0,Math.SQRT1_2]})})
  }
  for (const z of [-1,1]) {
    const side = z>0 ? 'Front' : 'Rear'
    place(side+' rail',[0,.16,z*.11],[.48,.035,.02])
    for (const x of [-1,1]) {
      const end = side+(x>0?' right':' left')
      place(end+' post',[x*.2,.075,z*.11],[.025,.135,.02])
      place(end+' foot',[x*.2,.004,z*.11],[.045,.008,.04])
    }
  }
  for (let i=-4;i<=4;i++) place('Roller '+(i+5),[i*.052,.165,0],[.044,.2,.044],true)
  const model = {asset:{version:'2.0'},scene:0,scenes:[{nodes:[0,1]}],nodes,
    meshes:accessors.map((_,POSITION)=>({primitives:[{attributes:{POSITION,...(textured && POSITION===1 && {TEXCOORD_0:2})},material:POSITION}]})),
    materials:[{name:'Ocean blue',pbrMetallicRoughness:{baseColorFactor:[.032,.139,.235,1]}},
      {name:'Banded steel',pbrMetallicRoughness:textured ? {baseColorTexture:{index:0}} : {baseColorFactor:[.61,.65,.71,1]}}],
    // Original 1 × 64 RGB strip. Dark rims, amber bands and a steel center.
    ...(textured && {images:[{uri:'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAABACAIAAABUc4oXAAAAH0lEQVR4nGMwc/BgAOFvC9UxMEj89OVbQxrj8xsQAwA59IxhKTZfywAAAABJRU5ErkJggg=='}],textures:[{source:0}]}),
    buffers,bufferViews,accessors:textured ? [...accessors,{bufferView:2,componentType:5126,type:'VEC2',count:uv.length/2}] : accessors}
  return {file:new File([JSON.stringify(model)],'Conveyor.gltf',{type:'model/gltf+json'}), files}
}

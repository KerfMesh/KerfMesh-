import type {Manifest} from '../../sdk/studio'
export default {
 id:'kerfmesh.assembly',name:'Assembly Lab',mode:'hybrid',version:'1.0.0',sdk:1,publisher:'KerfMesh',
 category:'Design',description:'Fit sliding jaws, compare library parts, inspect gaps and route services.',grants:['inputs','library','local-files'],
 project:{extension:'kmassembly',versions:[1],taggedFrom:1,maxBytes:30000}
} satisfies Manifest

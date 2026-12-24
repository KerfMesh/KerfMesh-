import type {Manifest} from '../../sdk/studio'
export default {
 id:'kerfmesh.cabinet',name:'Cabinet Studio',version:'0.3.0',sdk:1,publisher:'KerfMesh',mode:'2d',
 category:'Design',description:'Plan shelving, paired doors, panels, hardware and sheet purchases.',grants:['inputs','local-files','worker'],
 project:{extension:'kmcab',versions:[1],taggedFrom:1,maxBytes:64000}
} satisfies Manifest

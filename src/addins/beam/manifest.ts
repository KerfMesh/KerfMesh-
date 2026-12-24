import type {Manifest} from '../../sdk/studio'
export default {
 id:'kerfmesh.beam',name:'Beam Lab',version:'0.4.0',sdk:1,publisher:'KerfMesh',mode:'2d',
 category:'Analysis',description:'Review loads, support forces, bending and deflection on a single rectangular span.',grants:['inputs','local-files','worker'],
 project:{extension:'kmbeam',versions:[1],taggedFrom:1,maxBytes:30000}
} satisfies Manifest

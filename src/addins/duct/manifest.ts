import type {Manifest} from '../../sdk/studio'
export default {
 id:'kerfmesh.duct',name:'Duct Planner',version:'0.1.0',sdk:1,publisher:'KerfMesh',mode:'2d',
 category:'Engineering',description:'Plan a single duct run with clearances, supports, airflow and cost.',grants:['inputs','local-files'],
 project:{extension:'kmduct',versions:[1],taggedFrom:1,maxBytes:64000}
} satisfies Manifest

import type {Manifest} from '../../sdk/studio'
export default {
 id:'kerfmesh.duct',name:'Duct Planner',version:'0.4.0',sdk:1,publisher:'KerfMesh',mode:'2d',
 category:'Engineering',description:'Price round pipe or round, square and rectangular sheet duct with supports and airflow.',grants:['inputs','local-files'],
 project:{extension:'kmduct',versions:[1,2],taggedFrom:1,maxBytes:64000}
} satisfies Manifest

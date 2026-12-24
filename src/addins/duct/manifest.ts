import type {Manifest} from '../../sdk/studio'
export default {
 id:'kerfmesh.duct',name:'Duct Planner',version:'0.5.0',sdk:1,publisher:'KerfMesh',mode:'2d',
 category:'Engineering',description:'Sketch hood panels, price sheet or pipe by length and route ducts with airflow and support checks.',grants:['inputs','local-files'],
 project:{extension:'kmduct',versions:[1,2,3],taggedFrom:1,maxBytes:64000}
} satisfies Manifest

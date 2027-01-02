import type {Manifest} from '../../sdk/studio'
export default {
 id:'kerfmesh.duct',name:'Duct Planner',version:'0.28.0',sdk:1,publisher:'KerfMesh',mode:'hybrid',
 category:'Engineering',description:'Sketch hood panels, price sheet or pipe by length and route ducts with airflow and support checks.',grants:['inputs','local-files','camera','worker'],
 project:{extension:'kmduct',versions:[1,2,3,4,5,6,7,8,9,10,11,12],taggedFrom:1,maxBytes:64000}
} satisfies Manifest

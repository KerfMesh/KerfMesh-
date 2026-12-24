import type {Manifest} from '../../sdk/studio'
export default {
 id:'kerfmesh.climate',name:'Climate Lab',version:'1.0.0',sdk:1,publisher:'KerfMesh',mode:'2d',
 category:'Analysis',description:'Check heat flow, ventilation and daylight in independent reference models.',grants:['inputs','local-files'],
 project:{extension:'kmclimate',versions:[1],taggedFrom:1,maxBytes:30000}
} satisfies Manifest

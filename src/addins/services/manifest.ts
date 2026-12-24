import type {Manifest} from '../../sdk/studio'
export default {
 id:'kerfmesh.services',name:'Room Services',version:'1.0.0',sdk:1,publisher:'KerfMesh',mode:'2d',category:'Design',
 description:'Route and estimate duct, pipe and conduit runs on a shared room plan.',grants:['inputs','local-files'],
 project:{extension:'kmservices',versions:[1],taggedFrom:1,maxBytes:50000}
} satisfies Manifest

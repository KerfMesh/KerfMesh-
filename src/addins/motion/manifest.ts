import type {Manifest} from '../../sdk/studio'
export default {
 id:'kerfmesh.motion',name:'Motion Lab',mode:'3d',version:'1.0.0',sdk:1,publisher:'KerfMesh',
 category:'Engineering',description:'Find joints in STEP assemblies, inspect dependent motion and run gravity and drive studies.',
 grants:['inputs','worker','local-files']
} satisfies Manifest

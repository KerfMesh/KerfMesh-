import type { Manifest } from '../../sdk/studio'
export default {
  id:'kerfmesh.interior',name:'Interior Designer',mode:'hybrid',version:'0.12.0',sdk:1,publisher:'KerfMesh',
  category:'Architecture',description:'Furnish a room, test moving parts and estimate materials.',
  grants:['inputs','library','local-files','worker','camera']
} satisfies Manifest

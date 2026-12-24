import type { Manifest } from '../../sdk/studio'
export default {
  id:'kerfmesh.interior',name:'Interior Designer',mode:'hybrid',version:'0.19.1',sdk:1,publisher:'KerfMesh',
  category:'Architecture',description:'Furnish a room, test moving parts and estimate materials.',
  project:{extension:'kmi',versions:[1,2,3],taggedFrom:3,maxBytes:200000},
  grants:['inputs','library','local-files','worker','camera']
} satisfies Manifest

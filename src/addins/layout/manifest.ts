import type {Manifest} from '../../sdk/studio'
export default {
 id:'kerfmesh.layout',name:'Layout Lab',mode:'hybrid',version:'1.1.0',sdk:1,
 publisher:'KerfMesh',category:'Examples',grants:['inputs','library','local-files','contributions'],
 description:'Place example components in linked plan and axonometric views. Review quantities in Workspace tools.',
 project:{extension:'kmlayout',versions:[1],taggedFrom:1,maxBytes:200000}
} satisfies Manifest

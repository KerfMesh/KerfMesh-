import type {Manifest} from '../../sdk/studio'
export default {
 id:'kerfmesh.home',name:'Home Designer',version:'0.2.0',sdk:1,publisher:'KerfMesh',mode:'2d',
 category:'Architecture',description:'Arrange rooms on multiple floors, inspect sections and estimate finishes.',grants:['inputs','local-files'],
 project:{extension:'kmhome',versions:[1],taggedFrom:1,maxBytes:600000}
} satisfies Manifest

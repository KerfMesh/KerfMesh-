import type {Manifest} from '../../sdk/studio'
export default {
 id:'kerfmesh.sketch',name:'Sketch Workshop',mode:'hybrid',version:'1.0.0',sdk:1,
 publisher:'KerfMesh',category:'Design',grants:['inputs','local-files'],
 description:'Draw a section, constrain dimensions and preview an extrusion or full turn.',
 project:{extension:'kmsketch',versions:[1],taggedFrom:1,maxBytes:120000}
} satisfies Manifest

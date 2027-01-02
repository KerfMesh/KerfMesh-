import {chatPlan,plannerURL,planHash} from './chat-plan'
import {inputSchema} from './chat-plan'
export {inputSchema}
const numeric={type:'number'}
const metres={width:numeric,depth:numeric,height:numeric}
const output={
 input:inputSchema,section:{type:'string'},indoorM:numeric,totalM:numeric,bends:{type:'integer'},
 roomM:{type:'object',properties:metres,required:Object.keys(metres),additionalProperties:false},
 airflowM3h:numeric,speedMps:numeric,assumptions:{type:'array',items:{type:'string'}},
 previewUrl:{type:'string',format:'uri'},plannerUrl:{type:'string',format:'uri'}
}
export const outputSchema={type:'object',properties:output,required:Object.keys(output),additionalProperties:false}

export function summary({input,site:s,speedMps}:ReturnType<typeof chatPlan>){
 const {width,depth,height,flow}=s.v
 const indoorM=+(s.length-(s.fan?.length??0)).toFixed(3)
 const assumptions=['Centred in a clear room. Check actual dimensions, clearances and fittings before fabrication.']
 if(!input.airflowM3h)assumptions.push('Assumed airflow 750 m³/h.')
 if(!input.diameterMm&&!input.widthMm)assumptions.push('Assumed rectangular section 400 × 250 mm.')
 if(!input.roomWidthM||!input.roomDepthM||!input.roomHeightM)assumptions.push('Unspecified room dimensions were estimated.')
 if(s.fan)assumptions.push('Rooftop connection included. Verify opening, supports and blower duty on site.')
 return {input,section:s.p.label,indoorM,totalM:s.length,bends:s.bends,
  roomM:{width,depth,height},airflowM3h:flow,speedMps,assumptions,
  previewUrl:'https://kerfmesh.com/duct-preview/'+planHash(input),plannerUrl:plannerURL(input)}
}
export function preview(args:unknown){
 const plan=chatPlan(args)
 const structuredContent=summary(plan)
 const {site:s,speedMps}=plan
 const {assumptions,airflowM3h:flow}=structuredContent
 const length=s.fan?structuredContent.indoorM+' m indoors · '+s.length+' m with blower':s.length+' m centreline'
 const text=['Duct layout · '+s.p.label+' · '+length+' · '+s.bends+(s.bends===1?' bend':' bends')+' · '+speedMps+' m/s at '+flow+' m³/h.',
  ...assumptions,'[3D preview]('+structuredContent.previewUrl+') · [Open in KerfMesh]('+structuredContent.plannerUrl+')'].join('\n')
 return {structuredContent,content:[{type:'text',text}]}
}

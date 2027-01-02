import {chatPlan,plannerURL,planHash} from './chat-plan'
export {inputSchema} from './chat-plan'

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
 const text=['Duct layout · '+s.p.label+' · '+s.length+' m centreline · '+s.bends+' bends · '+speedMps+' m/s at '+flow+' m³/h.',
  ...assumptions,'[3D preview]('+structuredContent.previewUrl+') · [Open in KerfMesh]('+structuredContent.plannerUrl+')'].join('\n')
 return {structuredContent,content:[{type:'text',text}]}
}

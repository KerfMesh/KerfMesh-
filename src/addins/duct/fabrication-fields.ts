import {section} from '../../sdk/studies'
import type {Changes} from '../../sdk/studio'

export const shopDefaults={
 shopTab:12,shopRadius:1,shopK:.4,shopJoint:'Up',shopWidth:1250,shopHeight:2500,
 shopTrim:5,shopKerf:2,shopGrain:'Free',planReference:3,planVerify:2
}
export const shopSections=[
 section('Fabrication',['shopTab','Flange leg','mm',0,100],['shopRadius','Inside radius','mm',0,50],
  ['shopK','K factor','',0,.5],['shopJoint','Fold direction',['Up','Down']]),
 section('Cutting stock',['shopWidth','Sheet width','mm',100,20000],['shopHeight','Sheet length','mm',100,20000],
  ['shopTrim','Edge trim','mm',0,500],['shopKerf','Kerf','mm',0,50],['shopGrain','Rotation',['Free','Locked']]),
 section('PDF plan',['planReference','Known length','m',.01,100],['planVerify','Check length','m',.01,100])
]
export function shopVisible(id:string,v:Changes){
 if(!Object.hasOwn(shopDefaults,id))return
 if(id.startsWith('plan'))return v.task==='Site drawing'
 return ['Site drawing','By length','Hood sheets','Transition'].includes(String(v.task))
}

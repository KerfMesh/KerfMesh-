import type {Changes,Value} from '../../sdk/studio'
import {branchEdit,branchSlots,resizeEdit} from './network'
import {limit} from './site-fields'

type Read=(id:string)=>Value
const slots=Array.from({length:limit},(_,i)=>i+1)
export const networkKeys=['station',...slots.flatMap(i=>['size'+i,'high'+i,'span'+i,'way'+i]),
 ...branchSlots.flatMap(i=>[...Object.keys(branchEdit(i,1,'T','Right',1,1,160,160)),'air'+i])]

// Resolve S and B numbers against this drawing only. The model cannot name
// internal fields, change locks, replace occupied outlets or delete geometry.
export function networkStep(line:string,read:Read){
 const edits:Changes={},rest:string[]=[]
 const original=Number(read('legCount'))
 const slot=()=>branchSlots.find(i=>!read('parent'+i)&&!edits['parent'+i]&&read('lockB'+i)==='Off')
 for(const part of line.split(' and ')){
  const branch=part.match(/^(?:add )?([ty]) (?:branch )?(?:on )?s(\d{1,2}) at ([\d.]+)\s*m (left|right) ([\d.]+)\s*m (\d+)(?:\s*[x×]\s*(\d+))?\s*mm(?: flow (\d+)\s*(?:m³\/h|m3\/h))?$/)
  if(branch){
   outlet(branch,slot(),edits,read)
   continue
  }
  const change=part.match(/^(?:resize|reduce|transition) s(\d{1,2}) (?:to )?(\d+)(?:\s*[x×]\s*(\d+))?\s*mm$/)
  if(change){
   resize(change,edits,read)
   continue
  }
  if(/^end (?:at|and|with) (?:a )?(?:hood|grill)$/.test(part)){
   endpoint(part,edits,read)
   continue
  }
  rest.push(part)
 }
 checkEdit(original,edits,read)
 return {line:rest.join(' and '),edits}
}
export function checkNetwork(v:Changes,read:Read,text:string){
 const count=Number(v.legCount??read('legCount'))
 if(!Object.keys(v).some(k=>networkKeys.includes(k)))return
 if(v.task&&v.task!=='Site drawing')throw Error('Select Site drawing for branches and transitions.')
 v.task='Site drawing'
 if(!count)throw Error('Draw the main run before adding equipment or branches.')
 checkWidth(v,read,text)
 checkParents(v,count)
}
function checkParents(v:Changes,count:number){
 for(const i of slots)if(v['size'+i]&&i>count)throw Error('S'+i+' is outside this route.')
 for(const i of branchSlots)if(Number(v['parent'+i])>count)throw Error('B'+i+' requires an existing parent section.')
}

function outlet(branch:RegExpMatchArray,i:number|undefined,edits:Changes,read:Read){
 if(!i)throw Error('No free branch slots. Review the eight existing branches and locks.')
 const [,kind,s,at,side,length,w,h,q]=branch
 if(!+s||+s>limit)throw Error('Use S1 to S24 for a parent span.')
 if(read('hoodOn'+i)!=='Off'||read('air'+i))throw Error('Clear the old outlet data before adding B'+i+'.')
 Object.assign(edits,branchEdit(i,+s,kind==='t'?'T':'Y',side==='right'?'Right':'Left',+at,+length,+w,h?+h:+w))
 if(q)edits['air'+i]=+q
}

function resize(change:RegExpMatchArray,edits:Changes,read:Read){
 const i=+change[1]
 if(!i||i>limit||edits['size'+i]!==undefined||+change[2]<80||Number(change[3]??80)<80)throw Error('Check span number and size. Set each size once.')
 if(read('lockS'+i)==='On')throw Error('S'+i+' size is locked.')
 Object.assign(edits,resizeEdit(i,+change[2],+(change[3]||change[2])))
}

function endpoint(part:string,edits:Changes,read:Read){
 if(edits.station||read('station')!=='Run')throw Error('Keep the existing endpoint or remove it manually first.')
 edits.station=part.endsWith('grill')?'Grill':'Hood'
}

function checkEdit(original:number,edits:Changes,read:Read){
 if(original>0&&Object.keys(edits).length&&read('task')!=='Site drawing')throw Error('Open Site drawing before editing the existing network.')
}

function checkWidth(v:Changes,read:Read,text:string){
 const rectangular=(v.profile??read('profile'))==='Rectangular sheet'
 for(const match of text.matchAll(/(?:[ty] (?:branch )?(?:on )?s\d+ at [\d.]+\s*m (?:left|right) [\d.]+\s*m |(?:resize|reduce|transition) s\d+ (?:to )?)(\d+)(\s*[x×]\s*\d+)?\s*mm/gi)){
  if(!!match[2]!==rectangular)throw Error(rectangular?'Specify both width and height for rectangular outlets and transitions.':'Use one diameter or side for a round or square section.')
 }
}

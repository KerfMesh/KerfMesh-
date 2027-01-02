import './agent-layout'
import type {AgentVocabulary} from '../../sdk/studio'
export default {
 expand(text:string){
  let index=0
  function add(name:string){
   if(++index>12)throw Error('Add up to twelve items or groups at once.')
   return 'insert '+index+' '+name
  }
  return text.split(/\s*(?:;|\band\b|\n)\s*/i).map(raw=>{
   const part=raw.trim().toLowerCase()
   const line=part.replace(/^(?:add|place|arrange|create) (?:a |one )?/,'')
   const dining=line.match(/^(?:dining (?:set|table|area) for ([2468])(?: people)?|([2468])[- ]seat(?:er)? dining (?:set|table))$/)
   if(dining)return add('dining '+(dining[1]??dining[2]))
   if(/^lounge (?:set|area)$/.test(line))return add('lounge')
   if(line===part&&!/^\d+ /.test(line))return part
   const group=line.match(/^(?:(\d+) )?(chair|bench|sofa|table|cabinet|planter)(?:es|s)?$/)
   if(!group)return part
   const n=Number(group[1]??1)
   if(n<1||n>12)throw Error('Choose a quantity from 1 to 12.')
   return Array.from({length:n},()=>add(group[2])).join(' and ')
  }).join(' and ')
 },
 reviewNote:'Check placement and walking clearances. Use Undo to reverse the complete edit.',
 ideas:["Room 7 x 6 m and add a dining set for 6 and budget ₹250000","What is the room width?","Increase ceiling height by 10 cm","Room 6 by 5 m with a budget of ₹1,80,000","Add a chair and a bench","Design summary","Room 8 x 6 m and add a lounge set and 2 planters"],
 examples:['Room 6 × 5 m','Ceiling height 3 m','Budget ₹180000','Discount 5%','Door width 90 cm'],
 fields:{...Object.fromEntries(Array.from({length:12},(_,i)=>['insert '+(i+1),'@place'+(i+1)])),width:'room.width',depth:'room.depth',height:'room.height','room width':'room.width','room depth':'room.depth',
  'room length':'room.depth','room height':'room.height','ceiling height':'room.height','door width':'room.doorWidth',
  'door height':'room.doorHeight','window width':'room.windowWidth','window height':'room.windowHeight',
  'sill height':'room.sill',budget:'budget','target budget':'budget',labor:'labor',labour:'labor',
  delivery:'delivery',installation:'installation',tax:'tax',discount:'discount',contingency:'contingency',waste:'waste'},
 dimensions:{room:['room.width','room.depth','room.height'],bedroom:['room.width','room.depth','room.height']},
 modes:{'show openings':{'room.openings':true},'hide openings':{'room.openings':false},
  'show decor':{'room.decor':true},'hide decor':{'room.decor':false}},
 objects:['rotation','width','height','depth','x','z','finish']
} satisfies AgentVocabulary

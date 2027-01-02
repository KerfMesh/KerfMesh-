import type {AgentVocabulary} from '../../sdk/studio'
export default {
 expand(text:string){
  let index=0
  return text.split(/\s*(?:;|\band\b|\n)\s*/i).map(part=>part.trim().replace(/^(?:add|place) (?:a |one )?(chair|bench|sofa|table|cabinet|planter)$/i,
   (_,kind:string)=>'insert '+(++index)+' '+kind)).join(' and ')
 },
 ideas:["Design summary","What is the room width?","Increase ceiling height by 10 cm","Room 6 by 5 m with a budget of ₹1,80,000","Add a chair and a bench"],
 examples:['Room 6 × 5 m','Ceiling height 3 m','Budget ₹180000','Discount 5%','Door width 90 cm'],
 fields:{'insert 1':'@place1','insert 2':'@place2','insert 3':'@place3','insert 4':'@place4',width:'room.width',depth:'room.depth',height:'room.height','room width':'room.width','room depth':'room.depth',
  'room length':'room.depth','room height':'room.height','ceiling height':'room.height','door width':'room.doorWidth',
  'door height':'room.doorHeight','window width':'room.windowWidth','window height':'room.windowHeight',
  'sill height':'room.sill',budget:'budget','target budget':'budget',labor:'labor',labour:'labor',
  delivery:'delivery',installation:'installation',tax:'tax',discount:'discount',contingency:'contingency',waste:'waste'},
 dimensions:{room:['room.width','room.depth','room.height'],bedroom:['room.width','room.depth','room.height']},
 modes:{'show openings':{'room.openings':true},'hide openings':{'room.openings':false},
  'show decor':{'room.decor':true},'hide decor':{'room.decor':false}},
 objects:['rotation','width','height','depth','x','z','finish']
} satisfies AgentVocabulary

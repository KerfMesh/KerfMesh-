import type {Changes,Value} from '../../sdk/studio'

const walls='(left|right|front|back)'
const roof=new RegExp('^(?:(?:put|place|move|add) )?(?:the |a )?blower on (?:the )?(?:terrace|roof|roof ?top)(?: (?:via|through) (?:the )?'+walls+' wall)?$')
const outside=new RegExp('^(?:(?:put|place|move|add) )?(?:the |a )?blower outside (?:the )?'+walls+' wall$')
const movement=/^(?:go |run |move )?(\d+(?:\.\d+)?)\s*(metres?|meters?|m|cm|mm|ft|feet) (?:to(?:wards)? (?:the )?)?(left|right|front|back|up|down)$/
const names=['first','second','third','fourth','fifth','sixth']
export const routeFields:Record<string,string>={
 'room width':'width','room depth':'depth','room height':'height','start from left':'startX',
 'back gap':'wallGap','ceiling gap':'ceilingGap','exit wall':'exitWall','roof height':'roofLevel',
 'inlet above roof':'roofInlet','blower reach':'fanReach','blower route':'blower',
 'outdoor support rate':'outdoorRate','stand price':'standRate','outdoor spacing':'outdoorSpacing',
 'opening width':'openingWidth','opening height':'openingHeight'
}
for(const [i,label] of names.entries()){
 routeFields[label+' direction']='way'+(i+1)
 routeFields[label+' span']='span'+(i+1)
}
function phrase(line:string,moves:string[]){
 const terrace=roof.exec(line)
 if(terrace)return terrace[1]?'wall riser and exit wall '+terrace[1]:'blower route through roof'
 const wall=outside.exec(line)
 if(wall)return 'blower route outside wall and exit wall '+wall[1]
 const step=movement.exec(line.replace(/^(?:go |run |move |draw )?(right|left|front|back|up|down) (\d+(?:\.\d+)?\s*(?:m|metres?|meters?|feet|ft|mm|cm))$/, '$2 $1'))
 if(!step)return line
 const name=names[moves.length]
 if(!name)throw Error('Draw up to six sections by request. Continue in Site drawing.')
 moves.push(name)
 return name+' span '+step[1]+' '+step[2]+' and '+name+' direction '+step[3]
}
// Only produce registered field expressions. No free-form edits or executable text.
export function expandRoute(text:string){
 const moves:string[]=[]
 const line=text.replace(/\n/g,' and ').toLowerCase().replace(/\b(one|two|three|four|five|six|seven|eight|nine|ten)\b(?=\s+(?:metres?|meters?|feet|by)\b)/g,word=>String('zero one two three four five six seven eight nine ten'.split(' ').indexOf(word))).trim().replace(/[.!]+$/,'').replace(/\s+/g,' ')
  .replace(/^(?:please )?(?:draw|create|make) (?:a )?(?:duct )?plan(?: for| in)?(?: a)? /,'')
  .replace(/^(?:draw|create) (?=\d)/,'')
  .replace(/(\d+) (?:by|x) (\d+) mm rectangular duct/g,'rectangular duct $1 x $2 mm')
  .replace(/^(\d+(?:\.\d+)? (?:by|x) \d+(?:\.\d+)? (?:by|x) \d+(?:\.\d+)? (?:m|metres|meters)) room/,'room $1')
 if(/^(?:create|draw|make) (?:a )?(?:duct )?plan$/.test(line))throw Error('What length and direction? Try “Draw 3 m right then 2 m front”.')
 return line.split(/\s*(?:,|;|\n|\band then\b|\band\b|\bthen\b|\bwith\b)\s*/).filter(Boolean).map(x=>phrase(x,moves)).join(' and ')
}
const ids=new Set(Object.values(routeFields))
export function prepareRoute(v:Changes,read:(id:string)=>Value){
 if(!Object.keys(v).some(k=>ids.has(k)))return
 if(v.task&&v.task!=='Site drawing')throw Error('Use Site drawing for a route.')
 v.task='Site drawing'
 const spans=Object.keys(v).filter(k=>/^span\d+$/.test(k)).length
 const ways=Object.keys(v).filter(k=>/^way\d+$/.test(k)).length
 if(!spans&&!ways)return
 if(Number(read('legCount')))throw Error('This drawing already has a route. Use Pipe to extend it or start an empty drawing.')
 if(spans!==ways||names.slice(0,spans).some((_,i)=>!v['way'+(i+1)]||!v['span'+(i+1)]))
  throw Error('Give one length and direction for each section.')
 v.legCount=spans
}

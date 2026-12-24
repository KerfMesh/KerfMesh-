import {drawing,type Drawing} from './model'
import {sketchPath} from '../../sdk/profile'

/** Keep the same right-handed frame and solved vertices as the preview. */
export function historyFile(doc:Drawing){
 drawing.validate(doc)
 const p=doc.profile
 if(!p.closed)throw Error('Close the outline before exporting.')
 const profile=sketchPath(p).points.map(({x,y})=>[x*1000,y*1000])
 if(profile.length>128)throw Error('Use at most 128 sampled vertices for the native tool.')
 const body=p.features[0],plane=p.plane
 const operation=doc.mode==='Revolve'?{op:'revolve',degrees:360}:{op:'extrude',height:body.depthM*1000}
 const feature={id:'body',plane,profile,...operation}
 const pitch=body.pitchM*1000
 const step=plane==='XY'?[pitch,0,0]:plane==='YZ'?[0,pitch,0]:[0,0,pitch]
 const copies=doc.mode==='Extrude'&&body.count>1
 const pattern={id:'array',op:'pattern',base:'body',count:body.count,step}
 return JSON.stringify({version:1,units:'mm',result:copies?'array':'body',features:copies?[feature,pattern]:[feature]},null,2)
}

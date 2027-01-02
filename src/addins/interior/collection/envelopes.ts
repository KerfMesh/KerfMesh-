import type {Finish} from '../finish-colors'

export type Dimensions=[number,number,number]
export type Spec=[size:Dimensions,kg:number,material:Finish,keywords:string]
// Shared nominal dimensions in mm (width, depth, height). No models on the public guides.
export const layouts={
 Wardrobe:[[1500,620,2180],118,'Walnut','closet cupboard almirah clothes'],
 'Kitchen island':[[1720,940,910],109,'Oak','breakfast counter worktop'],
 Pantry:[[640,610,2130],76,'Walnut','tall cabinet larder cupboard'],
 'Sink unit':[[920,600,1190],52,'Sage','basin tap wash counter cabinet'],
 'Drawer base':[[800,600,900],48,'Oak','modular kitchen cabinet drawers'],
 'Hob unit':[[900,620,920],61,'Walnut','cooktop stove cooking range cabinet'],
} satisfies Record<string,Spec>

// Scale 70–145% of nominal, rounding inward to whole centimetres.
function range(mm:number){
 return [Math.max(.3,Math.ceil(mm*7/100)/100),Math.floor(mm*145/1000)/100]
}
export function limits([w,d,h]:Dimensions){
 return {width:range(w),depth:range(d),height:[range(h)[0],Math.min(2.4,range(h)[1])]}
}

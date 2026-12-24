import {clearance,quote,type Design,type Item} from './design'
import {withPiece} from './layout'

export function placementReview(doc:Design,item:Item){
 const {label,gap}=clearance(doc,item)
 return {label,gap,total:quote(withPiece(doc,item)).total}
}

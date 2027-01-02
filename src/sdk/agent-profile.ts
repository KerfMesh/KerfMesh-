import type {Changes,Value} from './studio'
// Add-ins opt in with public field aliases. No callback can run model output.
export interface AgentVocabulary {
 examples:string[]
 reviewNote?:string
 parse?:(text:string,read:(id:string)=>Value)=>Changes|undefined
 ideas?:string[]
 dictation?:boolean
 fields:Record<string,string>
 dimensions:Record<string,string[]>
 modes?:Record<string,Changes>
 objects?:string[]
 expand?:(text:string)=>string
 derivedFields?:string[]
 prepare?:(edits:Changes,read:(id:string)=>Value)=>Changes
}
export type AgentLoader=()=>Promise<{default:AgentVocabulary}>

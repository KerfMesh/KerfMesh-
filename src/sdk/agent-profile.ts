import type {Changes,Value} from './studio'
// Add-ins opt in with public field aliases. No callback can run model output.
export interface AgentVocabulary {
 examples:string[]
 ideas?:string[]
 fields:Record<string,string>
 dimensions:Record<string,string[]>
 modes?:Record<string,Changes>
 objects?:string[]
 prepare?:(edits:Changes,read:(id:string)=>Value)=>Changes
}
export type AgentLoader=()=>Promise<{default:AgentVocabulary}>

import type {AgentVocabulary} from '../sdk/studio'
type DeviceSession={prompt:(s:string)=>Promise<string>;destroy:()=>void}
type DeviceModel={
 availability:()=>Promise<string>
 create:(setup:{signal:AbortSignal;initialPrompts:{role:string;content:string}[]})=>Promise<DeviceSession>
}
function model(){
 return (globalThis as {LanguageModel?:DeviceModel}).LanguageModel
}
export async function deviceReady(){
 try{return (await model()?.availability())==='available'}catch{return false}
}
// No downloads, background requests or provider switching.
export async function translateOnDevice(profile:AgentVocabulary,text:string,signal:AbortSignal){
 const engine=model()
 if(!engine||!await deviceReady())throw Error('On-device AI is unavailable.')
 signal.throwIfAborted()
 const content='Translate a design request to ONE short command, no commentary. Keep all measurements, never invent values. '+
  'For unsupported requests answer NONE. Use the form: input name then number and unit. Join commands with " and ". '+
  'Inputs: '+Object.keys(profile.fields).join(', ')+'. Commands: '+Object.keys(profile.modes??{}).join(', ')+
  '. Examples: '+profile.examples.join('; ')+'.'
 const session=await engine.create({signal,initialPrompts:[{role:'system',content}]})
 try{
  const output=(await session.prompt(text)).trim()
  signal.throwIfAborted()
  if(!output||output==='NONE'||output.length>200)throw Error('Try a shorter design request with units.')
  return output
 }finally{session.destroy()}
}

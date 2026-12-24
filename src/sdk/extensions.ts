export type Tool={id:string;label:string;run:()=>void}
export type PanelContribution={id:string;label:string;mount:(root:ShadowRoot)=>()=>void}
export class Contributions{
 private tools=new Map<string,Tool>()
 private panels=new Map<string,PanelContribution>()
 private mounted=new Map<string,()=>void>()
 private disposed=false
 constructor(private live:()=>boolean,private changed:()=>void){}
 private check(){if(this.disposed||!this.live())throw Error('Inactive contribution')}
 private register<T extends Tool|PanelContribution>(store:Map<string,T>,value:T){
  this.check()
  if(!value.id||!value.label||store.has(value.id))throw Error('Duplicate or empty contribution')
  const id=value.id
  store.set(id,Object.freeze({...value}));this.changed()
  return ()=>{if(store.delete(id)){if('mount' in value)this.mounted.get(id)?.();this.changed()}}
 }
 tool(t:Tool){return this.register(this.tools,t)}
 panel(p:PanelContribution){return this.register(this.panels,p)}
 list(){
  this.check()
  const label=({id,label}:Tool|PanelContribution)=>({id,label})
  return {tools:[...this.tools.values()].map(label),panels:[...this.panels.values()].map(label)}
 }
 run(id:string){
  this.check()
  const t=this.tools.get(id)
  if(!t)throw Error('Unknown tool')
  t.run()
 }
 mount(id:string,target:HTMLElement){
  this.check()
  const panel=this.panels.get(id)
  if(!panel)throw Error('Unknown panel')
  this.mounted.get(id)?.()
  const root=target.shadowRoot??target.attachShadow({mode:'open'})
  const stop=panel.mount(root)
  let done=false
  const remove=()=>{
   if(done)return
   done=true;this.mounted.delete(id)
   try{stop()}finally{root.replaceChildren()}
  }
  this.mounted.set(id,remove)
  return remove
 }
 dispose(){
  this.disposed=true
  for(const cleanup of this.mounted.values())try{cleanup()}catch(e){console.error(e)}
  this.tools.clear();this.panels.clear()
 }
}

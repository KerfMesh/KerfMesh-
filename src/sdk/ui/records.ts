/** A data-only custom element. Add-ins supply labels and values, never markup. */
export type Presentation='table'|'cards'|'tree'
export function records(view:Presentation,rows:readonly (readonly string[])[]){
 const tag='km-records-v1'
 if(!customElements.get(tag))customElements.define(tag,class extends HTMLElement{
  constructor(){super();this.attachShadow({mode:'open'})}
 })
 const el=document.createElement(tag),root=el.shadowRoot!
 const style=document.createElement('style')
 style.textContent=':host{display:block;font:14px system-ui;color:#24272b}table{border-collapse:collapse;width:100%}td,article,details{border:1px solid #ddd;padding:8px;overflow-wrap:anywhere}article,details{margin:8px 0;border-radius:8px}summary{cursor:pointer}'
 root.append(style)
 const table=document.createElement('table')
 if(view==='table')root.append(table)
 if(!rows.length)root.append('Place a component to see quantities.')
 for(const row of rows){
  if(view==='table'){
   const tr=table.insertRow()
   for(const value of row)tr.insertCell().textContent=value
  }else{
   const block=document.createElement(view==='tree'?'details':'article')
   row.forEach((value,i)=>{
    const label=document.createElement(i?'div':view==='tree'?'summary':'strong')
    label.textContent=value;block.append(label)
   })
   root.append(block)
  }
 }
 return el
}

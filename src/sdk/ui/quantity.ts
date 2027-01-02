import './quantity.css'

// The large touch controls and conversion tables load only on first use.
export async function openQuantity(button:HTMLButtonElement,name:string,precision?:number){
 const input=button.previousElementSibling as HTMLInputElement
 if(button.disabled||button.hasAttribute('aria-busy'))return
 button.setAttribute('aria-busy','true')
 try{
  const {adjust}=await import('./adjust')
  if(input.isConnected&&!input.disabled)adjust(input,button.dataset.unit!,name,precision)
 }catch{
  button.title='Could not open controls. Type a value directly.'
  input.focus()
 }finally{button.removeAttribute('aria-busy')}
}

export function quantity(input:HTMLInputElement,unit:string,name:string,precision?:number){
 const wrap=document.createElement('span'),button=document.createElement('button')
 wrap.className='km-value'
 button.className='km-unit'
 button.type='button'
 button.dataset.unit=unit
 wrap.style.setProperty('--chars',String(unit.length))
 button.title='Adjust '+name
 input.setAttribute('aria-label',name+' ('+unit+')')
 button.setAttribute('aria-label',button.title)
 button.setAttribute('aria-haspopup','dialog')
 button.onclick=()=>openQuantity(button,name,precision)
 wrap.append(input,button)
 return wrap
}

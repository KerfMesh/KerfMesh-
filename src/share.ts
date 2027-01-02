// The public reader only loads a bundled view adapter. No editor or account boot.
import {mount,type Component} from 'svelte'
import {readLink,type Snapshot} from './sdk/design-link'
const views=import.meta.glob<{default:Component<{snapshot:Snapshot}>}>('./addins/*/Review3D.svelte')
const target=document.getElementById('review')!
async function start(){
 try{
  const snapshot=await readLink(location.hash)
  const view=await views['./addins/'+snapshot.app+'/Review3D.svelte']()
  target.replaceChildren()
  mount(view.default,{target,props:{snapshot}})
 }catch{
  target.replaceChildren()
  const title=document.createElement('h1'),help=document.createElement('p'),link=document.createElement('a')
  title.textContent='Unable to open design'
  help.textContent='Check your connection or ask the sender for the complete link, including everything after #.'
  link.href='/';link.textContent='Designed with KerfMesh'
  target.append(title,help,link)
 }
}
window.addEventListener('hashchange',()=>location.reload())
void start()

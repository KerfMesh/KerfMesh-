// Loading the public site must never start CAD, camera or planner sessions.
import {workspaceLink} from './workspace/startup'
if(workspaceLink(location.search)){
 const root=document.getElementById('app')!
 root.replaceChildren()
 root.hidden=false
 void import('./studio')
}else{
 void import('./platform-home/home')
}

// Loading the public site must never start CAD, camera or planner sessions.
import {workspaceLink} from './workspace/startup'
if(workspaceLink(location.search)){
 void import('./studio')
}else{
 void import('./platform-home/home')
}

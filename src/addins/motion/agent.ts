import type {AgentVocabulary} from '../../sdk/studio'

// Only reviewed study inputs. Loading files, running the solver and arming
// contact remain explicit actions in Motion Lab.
export default {
 ideas:['Design summary','What is the gravity?','Increase damping by 10%','Gravity off'],
 examples:['Gravity off','Damping 0.1','Force Y -5 N','Density 2700 kg/m³'],
 fields:{gravity:'gravity',drive:'drive',damping:'damping',density:'density','force x':'fx','force y':'fy','force z':'fz',
  'bearing friction':'friction',friction:'friction','air drag':'drag','blade model':'airMode',collective:'collective',
  'tip radius':'radius',chord:'chord','inflow ratio':'inflow','air density':'airKg',restitution:'bounce'},
 dimensions:{},
 modes:{'gravity off':{gravity:'Off'},'gravity down':{gravity:'−Y'},'gravity -y':{gravity:'−Y'},
  'gravity -x':{gravity:'−X'},'gravity -z':{gravity:'−Z'},'enable blade model':{airMode:'Axial flow'},
  'disable blade model':{airMode:'Off'}}
} satisfies AgentVocabulary

/** Browser and headless consumer surface. SDK major 1, no DOM at import. */
export const sdkVersion='1.0.0'
export {ApplicationHost,ApplicationRegistry,type ApplicationRegistration,type ApplicationMode} from '../platform'
export {DocumentService,type DocumentAdapter,type DocumentView} from './documents'
export {Inputs,Catalog,compatibility,type Studio,type Entry,type Field,type Binding,type Manifest,type Grant,type Changes} from './studio'
export {reviewSession,type ProposalAdapter} from './agent-review'

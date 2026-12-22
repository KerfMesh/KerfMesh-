import { mount, unmount } from 'svelte'
import Viewer from './viewer/App.svelte'
import Drawing from './drawing/Drawing.svelte'
import { ApplicationRegistry } from './platform'
import { createViewer, read, sample, openStep } from './sdk'
import { startWorkspace, type BrowserTarget } from './workspace/browser'
import './viewer/style.css'
import './viewer/layout.css'
import './workspace/studio.css'

const apps = new ApplicationRegistry<BrowserTarget>()
apps.register({
  id: 'kerfmesh.viewer', name: 'Viewer', mode: '3d',
  mount({ target, navigation }) {
    const services = { createViewer, read, sample, openStep: window.isSecureContext && location.protocol !== 'file:' ? openStep : undefined }
    const instance = mount(Viewer, { target, props: { navigation, services } })
    return () => unmount(instance)
  },
})
apps.register({
  id: 'kerfmesh.drawing', name: 'Drawing', mode: '2d',
  mount({ target, navigation }) {
    const instance = mount(Drawing, { target, props: { navigation } })
    return () => unmount(instance)
  },
})

const workspace = startWorkspace(document.getElementById('app')!, apps)
void workspace.show('kerfmesh.viewer')
if (import.meta.hot) import.meta.hot.dispose(() => workspace.dispose())

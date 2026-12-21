import { mount, unmount } from 'svelte'
import App from './viewer/App.svelte'
import { ApplicationHost, ApplicationRegistry } from './platform'

const target = document.getElementById('app')!
const applications = new ApplicationRegistry<HTMLElement>()
applications.register({
  id: 'kerfmesh.viewer',
  name: 'Viewer',
  mode: '3d',
  mount(element) {
    const instance = mount(App, { target: element })
    return () => unmount(instance)
  },
})

const host = new ApplicationHost(applications, target)
void host.activate('kerfmesh.viewer').catch(error => {
  console.error('KerfMesh application startup failed', error)
  target.replaceChildren(document.createTextNode('Cannot start KerfMesh Viewer. Reload to retry.'))
})

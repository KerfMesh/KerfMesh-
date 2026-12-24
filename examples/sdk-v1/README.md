# KerfMesh SDK 1.0.0

Download a single HTML file to run the 2D, 3D or hybrid drawing offline. For an ES module project, save api.mjs and template.js together. Use a local web server for module imports. The repository version of the template imports the public TypeScript entry directly. Run npm run build to generate both distributions and node --import tsx scripts/sdk-smoke.mjs to validate them.

```js
import {panel} from './template.js'
const p=panel('hybrid',['inputs','local-files'])
const edit=p.inputs.propose({width:1200})
p.inputs.preview(edit)
p.inputs.apply(edit)
console.log(p.serialize())
p.close()
```

The browser bundle exposes KerfMeshSDK. The ES module has named exports. Applications must match SDK major 1 and declare required grants. Minor releases add capabilities, patches preserve existing behavior. Breaking changes require a different major, migration guidance and compatibility checks. Only trusted bundled applications can register with the main host. Templates run in their own hosts.

The example document format example.panel v2 stores whole millimetres from 100 to 3000. Its v1 reader converts widthCm and depthCm before validation. Invalid imports leave the current drawing unchanged. Views have isolated identities. Each edit or undo advances the revision. Closing releases the view and input binding. Local saving is explicit and per mode. Access to storage may be restricted in file mode.

## Local proposal review

Host code creates reviewSession(inputs, actor, allowedFieldIds) once per caller and binding. Do not accept identities or grants from a model. Treat labels and all provider text as data. The snapshot supplies a JSON Schema, ordered header, permitted document fields, origin paths and units. A wire request is JSON.stringify([...header, [['set','width','panel','mm',950]]]). Pass it to review(text). Results are previews only. No arbitrary operations, credential access or remote execution are enabled. The host separately asks the human to approve an original Inputs transaction. Each change invalidates earlier previews.

Limits are 512 allowed fields, 32 requested and expanded edits, 32 KiB UTF-8 and 20 review attempts per minute per session. The audit ring contains only caller, scope, sequence, revision, field IDs and outcomes for up to 64 previews or rejections. Dispose with close(). A trusted optional adapter implements propose(snapshot, AbortSignal) returning a JSON string. No network adapter is bundled. Never route private fields or secrets to a provider.

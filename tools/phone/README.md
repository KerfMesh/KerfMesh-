# KerfMesh phone server

One 64-bit ARM Android owner phone interprets requests for the hosted Viewer, Motion Lab, Interior Designer and Duct Planner. The Go worker is a foreground Termux process. The phone runs the model. KerfMesh hosts sign-in, quotas and a one-job relay on its current Worker and D1 database. Local commands still work when the phone is unavailable.

## Start serving

1. Install [Termux from F-Droid](https://f-droid.org/packages/com.termux/) on the owner phone. Use Wi-Fi for the initial model download (about 986 MB plus installed tools). Check that the phone has enough free memory to keep the model loaded. Keep Termux active.
2. Open [Phone server](https://kerfmesh.com/analytics/phone) with the existing owner sign-in. Run the displayed install command in Termux. The installer checks the compressed program digest before extracting it in Termux private storage. The launcher starts a dedicated Ollama instance on 127.0.0.1 port 11439 with cloud access disabled. It pulls [Qwen 2.5 1.5B](https://ollama.com/library/qwen2.5:1.5b) only if missing, then warms it up.
3. At the terminal prompt, choose **Create pairing code** on the owner page. Paste it directly into Termux within ten minutes. Keep it out of chat, scripts and screenshots. One successful claim invalidates this code and the previous device credential.
4. After **Connected**, refresh the page to check for **Ready**. In a signed-in workspace, select the sparkle, type a request and choose **Ask Ollama**. Review each change and select **Apply changes**. Check geometry, fit and design assumptions independently.
5. Stop with Ctrl+C. Restart with `kerfmesh`. Use `kerfmesh pair` to request a replacement pairing. Revoke a lost phone immediately from the owner page. Revocation also clears pending codes and the current relay slot. To uninstall, stop the process and remove the Termux launcher and private KerfMesh directory. The separately installed model remains in Ollama.

## Multi-step designs

Use **Agent** for the bundled examples. **Command** and the local Ask action work on the website while the phone is offline. Choose **Ask Ollama** to use the Android server for natural language. The Go worker recognizes some explicit commands directly and uses named fields for common mechanical, duct and room requests. Check which dimensions the model assigned to each field. A rejected proposal leaves the document unchanged.

### 3D Viewer

Open the [Viewer assistant](https://kerfmesh.com/?app=kerfmesh.viewer&assistant=1) on the initial sample. Each row below is an independent request. In a compound command, separate operations with a semicolon. For a second assembly specify a different origin, for example `add gears 24/48 module 2 face 20 mm shaft 14 mm at 200 0 0 mm axis z`. The position translates the entire feature and the axis maps local Y to X, Y or Z. Extrusions start in XY and run along local Z. The feature does not check for intersections between independent operations.

| Request | Result and assumptions |
| --- | --- |
| `gears 20/40 module 2 face 15 mm shaft 12 mm` | Two sampled spur gears and two shafts. Nominal 60 mm centres and a 2 to 1 ratio. Uses 20° pressure angle, full-depth teeth, radial root segments and no backlash. No motion study or stress rating. |
| `coupling 160 x 40 x 14 mm 6 bolts 10 mm pcd 110 mm` | Two mating flanges, two shafts, six bolts and six nuts. Values are flange OD, bore and individual thickness. The bolt circle uses the supplied diameter, 10% diametral clearance and simplified unthreaded hardware. |
| `flange 180 x 60 x 15 mm 8 holes 10 mm pcd 130 mm` | Circular pattern with a specified through diameter. The older three-dimension flange defaults to six holes. |
| `plate 150 x 100 x 8 mm 3 x 2 holes 8 mm pitch 50 x 60 mm` | A centred X/Z grid of six through holes. Preview includes the shortest hole-to-edge distance. |
| `shaft 25x40 / 40x60 / 25x40 mm` | Three diameter-by-length stages turned into one centred shaft. |
| `extrude 0 0 / 60 0 / 60 10 / 10 10 / 10 40 / 0 40 mm depth 8 mm repeat 3 pitch 80 mm` | Three L sections. Enter counterclockwise XY points. Omit the repeat and pitch for one section. |
| `revolve 10 0 / 20 0 / 15 40 / 10 40 mm` | Turn a closed profile 360° around Y. Enter radius and axial position per point. |

Boxes, cylinders, cones, spheres and tubes retain their original dimension syntax. A fresh description replaces the current concept and measurements. Use `add` to append or `operation 1 sphere 80 mm` to replace a particular operation. Inputs supports undo and redo within the session. One concept can have eight operations, up to 64 separately selectable parts and at most 90,000 triangles. Imported projects are protected. A .km save reopens as meshes without the operation history. These are drafts. Check fit, tolerances, loads and applicable requirements separately.

### Duct Planner

Open [Duct Planner](https://kerfmesh.com/?app=kerfmesh.duct&assistant=1) with an empty drawing. Try `4 m right; 2 m front; T branch S1 at 1 m right 1.5 m 160 mm; reduce S2 to 200 mm; tee rate 250; reducer rate 400`. Branch sides are relative to the parent span direction. Branch distance is measured from its start. Use both dimensions for a rectangular branch. Add `flow 450 m3/h` at the end of the branch clause to specify demand. Inspect the estimate and missing-rate warnings before ordering.

Try `extend 1 m left` to continue from a free endpoint. Explicit extensions preserve earlier spans. Each request can add up to 12 sections within the 24-section drawing, eight branch slots and 32-setting review limit. A size lock, collision, unsupported turn or out-of-room section will block the corresponding assistant change.

For an integrated example, start a fresh drawing and use `room 8 x 6 x 3 m; diameter 250 mm; 4 m right; 2.5 m front; T branch S1 at 1 m right 1 m 160 mm; end at hood; hood 1800 x 900 x 400 mm; blower on roof; roof height 4 m`.

### Interior Designer and Motion Lab

In [Interior Designer](https://kerfmesh.com/?app=kerfmesh.interior&assistant=1), try `room 7 x 6 m; add dining set for 6; budget 250000` or `room 8 x 6 m; add lounge set; add 2 planters`. A dining set supports 2, 4, 6 or 8 chairs. The search tries each arrangement at 90° rotations while preserving existing furniture. Each object remains individually editable. The planner checks room boundaries, the door opening, cutouts and object overlaps. Check walking clearance and door swing yourself. Up to 12 additions or groups per request and 32 objects per room.

In an open Motion Lab study try `gravity off`. Running the study is a separate action. The model can omit details or misassign dimensions. Always review the proposal. Each request is limited to 200 characters and runs only through supported tools.

### Update an installed Android server

Stop the old process with Ctrl+C, then run the install command from the owner page again. The installer keeps the model and existing device pairing. Confirm **Ready** before using the new operations remotely.

## Operation and privacy

- A signed-in, unblocked account selects the phone explicitly. The shared remote allowance is ten attempts per account and 150 site-wide per UTC day. Busy submissions do not spend an attempt. A job accepted by the relay counts even if the caller disconnects or the model cannot return a usable command. No provider fallback.
- Only app name and request text are encrypted in the browser and decrypted by the phone, which can read the text. Existing identity checks run at the relay. The phone receives neither account details nor project files. No inference tools or model-directed network targets are allowed. The relay is trusted to supply the paired public key. Each process generates a fresh RSA-OAEP key pair and each request uses a fresh AES-GCM key. Job IDs bind replies to requests. Never send confidential content.
- One encrypted job at a time. The relay leases the slot for 115 seconds. A browser polls every 2.5 seconds, with a two-minute timeout. Cancel discards the slot, though a claimed inference may finish on the phone. The Go client polls every eight seconds when idle. A missing heartbeat disables new requests after 30 seconds. Expired ciphertext is cleared at the next phone poll, replacement or revocation. A fully disconnected phone can leave inaccessible expired ciphertext in D1. Database backups follow host retention.
- The private pairing token stays in the Termux home directory with mode 0600. Only its digest is stored in D1. Do not expose the Ollama API publicly, forward ports, configure wildcard origins or share the token. Keep the OS and Termux updated. Android may suspend background processes. Monitor heat, memory, battery and connectivity. This is a single-device pilot with no uptime guarantee.
- For troubleshooting, run `kerfmesh` with Termux visible and check the owner page. If installation is interrupted, rerun the same command. For failed pairing, revoke the stale device and use `kerfmesh pair` with a new code. If device memory is insufficient, stop the process and continue with local commands.

## Maintainers

Use Go 1.23 or newer. Run `go test ./...` and `go vet ./...` from tools/phone. For the optional live test, run the named model on the loopback port and set KM_TEST_OLLAMA=1. The Go program imports only the standard library. Termux curl resolves the fixed public host for a pure Go Android build, and Go performs HTTPS hostname validation. There is no Node runtime on the phone.

After the existing hosted web build, run `sh tools/phone/package.sh` at the repo root. Include hosted/phone in the Sites build, append the 0010 migration and retain existing deployment-specific domain behavior. Keep the site unpaired until the owner explicitly connects. The current website still uses its existing TypeScript tooling and Worker runtime.

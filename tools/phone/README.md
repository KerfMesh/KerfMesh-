# KerfMesh phone server

One 64-bit ARM Android owner phone interprets requests for the hosted Viewer, Motion Lab, Interior Designer and Duct Planner. The Go worker is a foreground Termux process. The phone runs the model. KerfMesh hosts sign-in, quotas and a one-job relay on its current Worker and D1 database. Local commands still work when the phone is unavailable.

## Start serving

1. Install [Termux from F-Droid](https://f-droid.org/packages/com.termux/) on the owner phone. Use Wi-Fi for the initial model download (about 986 MB plus installed tools). Check that the phone has enough free memory to keep the model loaded. Keep Termux active.
2. Open [Phone server](https://kerfmesh.com/analytics/phone) with the existing owner sign-in. Run the displayed install command in Termux. The installer checks the compressed program digest before extracting it in Termux private storage. The launcher starts a dedicated Ollama instance on 127.0.0.1 port 11439 with cloud access disabled. It pulls [Qwen 2.5 1.5B](https://ollama.com/library/qwen2.5:1.5b) only if missing, then warms it up.
3. At the terminal prompt, choose **Create pairing code** on the owner page. Paste it directly into Termux within ten minutes. Keep it out of chat, scripts and screenshots. One successful claim invalidates this code and the previous device credential.
4. After **Connected**, refresh the page to check for **Ready**. In a signed-in workspace, select the sparkle, type a request and choose **Ask Ollama**. Review each change and select **Apply changes**. Check geometry, fit and design assumptions independently.
5. Stop with Ctrl+C. Restart with `kerfmesh`. Use `kerfmesh pair` to request a replacement pairing. Revoke a lost phone immediately from the owner page. Revocation also clears pending codes and the current relay slot. To uninstall, stop the process and remove the Termux launcher and private KerfMesh directory. The separately installed model remains in Ollama.

## Examples and scope

- Viewer on its initial sample supports box, cylinder, cone, sphere, tube and six-hole flange meshes, with up to eight positioned parts. Try `box 120 x 10 x 80 mm; cylinder 30 x 60 mm at 0 35 0 mm`. A new description replaces the current concept. Use `add sphere 20 mm at 0 75 0 mm` or `part 2 cylinder 20 x 60 mm` for incremental changes. Dimensions are X, Y, Z for boxes, diameter and length for cylinders and cones, and outer diameter, bore and length for tubes and flanges. The default axis is Y. Append `axis x` or `axis z` after dimensions or position to change it. Inputs provides shape undo and redo. Saved .km files reopen as meshes. The generator is disabled on imported models.
- Start an empty Duct Planner drawing and ask for `3 m right; 2 m front; blower on roof`. Existing routes are protected. Verify airflow and equipment against actual project requirements.
- In Interior Designer try `room 6 x 5 m; add chair; add bench`. Up to four additions at a time use the starter library, a bounded automatic placement search and normal room validation. Check the proposed centres. Adjust individual objects manually or with their numbered inputs.
- In an open Motion Lab study try `gravity off`. Running a study remains a separate action.

The model can misunderstand requests, omit details or suggest dimensions. These are concept meshes and planner proposals. Arbitrary CAD features, certified calculations, manufactured tolerances and unattended execution are outside this feature.

## Operation and privacy

- A signed-in, unblocked account selects the phone explicitly. The shared remote allowance is ten attempts per account and 150 site-wide per UTC day. Busy submissions do not spend an attempt. A job accepted by the relay counts even if the caller disconnects or the model cannot return a usable command. No provider fallback.
- Only app name and request text are encrypted in the browser and decrypted by the phone, which can read the text. Existing identity checks run at the relay. The phone receives neither account details nor project files. No inference tools or model-directed network targets are allowed. The relay is trusted to supply the paired public key. Each process generates a fresh RSA-OAEP key pair and each request uses a fresh AES-GCM key. Job IDs bind replies to requests. Never send confidential content.
- One encrypted job at a time. The relay leases the slot for 115 seconds. A browser polls every 2.5 seconds, with a two-minute timeout. Cancel discards the slot, though a claimed inference may finish on the phone. The Go client polls every eight seconds when idle. A missing heartbeat disables new requests after 30 seconds. Expired ciphertext is cleared at the next phone poll, replacement or revocation. A fully disconnected phone can leave inaccessible expired ciphertext in D1. Database backups follow host retention.
- The private pairing token stays in the Termux home directory with mode 0600. Only its digest is stored in D1. Do not expose the Ollama API publicly, forward ports, configure wildcard origins or share the token. Keep the OS and Termux updated. Android may suspend background processes. Monitor heat, memory, battery and connectivity. This is a single-device pilot with no uptime guarantee.
- For troubleshooting, run `kerfmesh` with Termux visible and check the owner page. If installation is interrupted, rerun the same command. For failed pairing, revoke the stale device and use `kerfmesh pair` with a new code. If device memory is insufficient, stop the process and continue with local commands.

## Maintainers

Use Go 1.23 or newer. Run `go test ./...` and `go vet ./...` from tools/phone. For the optional live test, run the named model on the loopback port and set KM_TEST_OLLAMA=1. The Go program imports only the standard library. Termux curl resolves the fixed public host for a pure Go Android build, and Go performs HTTPS hostname validation. There is no Node runtime on the phone.

After the existing hosted web build, run `sh tools/phone/package.sh` at the repo root. Include hosted/phone in the Sites build, append the 0010 migration and retain existing deployment-specific domain behavior. Keep the site unpaired until the owner explicitly connects. The current website still uses its existing TypeScript tooling and Worker runtime.

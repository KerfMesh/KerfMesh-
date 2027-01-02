# KerfMesh Duct Planner for ChatGPT

The package uses OpenAI’s supported Codex compatibility layout with one remote MCP server. It requires no local executable, account, payment, external MCP headers, browser extension or desktop software. The [guest endpoint](https://kerfmesh.com/api/duct-mcp) takes JSON-RPC POST requests. A GET returns 405 by design. The existing managed connection at `/mcp` retains its separate access policy.

## Release checks

1. Run `npm run build` and `python3 scripts/package-duct-plugin.py` from the repository root. The ZIP in `hosted/duct-plugin` contains the two hidden manifests and the square SVG. Preserve the walkthrough in that folder. Never put credentials or challenge tokens in the ZIP.
2. Run `node --import tsx --test tests/duct-mobile.test.mjs tests/duct-mcp.test.mjs tests/gestures104.test.ts`. Check both compiled endpoints with `node site/check-mcp.mjs` in the deployment checkout after the Worker build.
3. Verify the public product, [support](https://kerfmesh.com/duct-plugin/support), [privacy](https://kerfmesh.com/duct-plugin/privacy), [terms](https://kerfmesh.com/duct-plugin/terms) and [walkthrough](https://kerfmesh.com/duct-plugin/duct-walkthrough.mp4) URLs. The walkthrough uses the Duct Planner renderer, five [example inputs](../../tests/fixtures/duct-review.json), the draft created by the editor link and three expected no-action cases. It is a rendered demonstration. Record device-specific evidence separately.
4. Confirm the publishing identity, policy text and support channel with the owner. Upload the ZIP under the intended organization in [Plugins](https://platform.openai.com/plugins). Follow the [submission guide](https://developers.openai.com/plugins/deploy/submission). If the portal requests domain verification, configure the exact portal value in the deployment environment as `KERFMESH_OPENAI_CHALLENGE` and check the plain-text response at `/.well-known/openai-apps-challenge`. Never replace another active challenge. If the host lacks environment settings, deploy the public challenge file issued for this domain.
5. Connect the staged server without authentication. Compare the single tool and its annotations against the manifest. The tool computes a new transient drawing. It cannot read accounts, write files, make external requests or approve equipment. Opening the editor requires a user action. Review imported metadata and keep the availability list empty for all supported regions. Submit only after the owner approves the listing. Publish after review.

## Native device checklist

Run the [five positive prompts and three negative prompts](.codex-plugin/plugin.json) in fresh chats on Android, iOS and desktop with the staged connection. Record client version, date and outcome for each. Verify the inline widget itself separately from the linked standalone page.

- Check the initial result, a follow-up air volume change and a reopened chat. The card must show current measurements without an indefinite loading state.
- Drag, pinch, switch to Top, reset, expand assumptions and scroll the surrounding conversation. Check narrow portrait, landscape, large text, dark mode and returning from the external browser.
- For the rooftop case expect 15 m indoors, 18.1 m with blower and 4.17 m/s. Choose **Open in KerfMesh** and compare the editable drawing, four bends, section and airflow. Confirm that a saved job is untouched and guest saving stays gated.
- If cards are unavailable, both links in the text should carry identical measurements. Report missing inline UI separately.
- Confirm the assistant asks for missing measurements and does not attempt account edits or compliance approval. Server validation alone cannot verify tool selection.

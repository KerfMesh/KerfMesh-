// These pages use fixed content. No sign-in, cookies, account lookup or analytics.
export function ductPage(path,page){
 const support='<p><a href="/duct-plugin/support">Duct Planner support</a></p>'
 const privacy='<p><a href="/duct-plugin/privacy">Preview privacy policy</a> · <a href="/duct-plugin/terms">Terms of use</a></p>'
 if(path==='/duct-plugin/support')return page('Duct Planner support',`
 <p>Ask for a measured route such as “Preview a 400 mm round duct going right 2 m, front 1 m and down 1 m at 750 m³/h.”</p>
 <p>Drag to rotate, pinch to zoom or use the zoom buttons. Tap Top to check the footprint. Expand Route and assumptions to check the inputs.</p>
 <p>If the preview is missing, use the 3D preview link in the reply. Open in KerfMesh starts a new editable layout in your browser. Keep the complete link, including the part after #. Saving in the editor requires sign-in.</p>
 <p><a href="/duct-preview/">Try the rooftop example</a></p>
 <p>Report problems or request help in our <a href="https://github.com/KerfMesh/KerfMesh-/issues">public issue tracker</a>. Include your device, browser or app version and steps using made-up measurements. Never post personal data, real project links, account details or private drawings. Use ChatGPT Help for chat history and account requests.</p>${privacy}`)
 if(path==='/duct-plugin/privacy')return page('Duct preview privacy policy',`
 <p>KerfMesh uses the route directions, lengths, section dimensions and optional room, roof and airflow values sent by ChatGPT to build your preview and calculate route length, bends and air speed. No KerfMesh account is needed for this public tool.</p>
 <p>The calculation runs in memory for this request. The preview handler does not save the request or result, link it to an account, set cookies or send measurements to analytics or advertisers. Hosting infrastructure handles network requests and may keep operational logs. ChatGPT processes your conversations under your ChatGPT settings. Manage or delete chat history there.</p>
 <p>Both links include encoded measurements after the # sign. Anyone with the link can read them. They can remain in browser history or a shared conversation. Clear your browser history and avoid sharing confidential layouts.</p>
 <p>Opening the editor is optional. The <a href="/privacy">KerfMesh site privacy policy</a> covers site analytics, sign-in, local editing and optional sync. Support issues on GitHub are public. Use example measurements only.</p>${support}`)
 if(path==='/duct-plugin/terms')return page('Duct preview terms of use',`
 <p>Use KerfMesh Duct Planner to explore preliminary duct layouts. Provide only measurements you have permission to share. Avoid personal data, confidential site information and customer identifiers.</p>
 <p>The preview estimates centreline lengths and air speed. Check the room, airflow, assumed dimensions and clearances. The diagram simplifies fittings and supports. It does not certify equipment, structural support, fire safety or compliance with local requirements.</p>
 <p>Have a qualified professional verify measurements, pressure losses, equipment and installation requirements before fabrication or installation.</p>
 <p>The public preview requires no sign-in or purchase. Opening the editor starts a new draft. Saving or syncing is a separate action in KerfMesh.</p>
 <p><a href="/duct-plugin/privacy">Preview privacy policy</a></p>${support}`)
}

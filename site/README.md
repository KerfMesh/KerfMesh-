# Hosted workspace · v111

The public editor works without registration. Open **Profile** at the right of the top bar to check the current session. Visitors to Motion Lab, Interior Designer and Duct Planner use the same KerfMesh account page with the Google Identity Services button. The owner signs in separately at [/analytics](/analytics) with ChatGPT. Signed-in visitors see **My account**, **Privacy** and **Sign out**. Only the verified owner sees **Owner analytics**. The green dot indicates an authenticated session. **Apps → Account** also opens the [account page](https://kerfmesh.ideallily8192.chatgpt.site/account).

**Save** requires an authenticated session. Guests can edit. Sign in in a separate tab, return and select **Continue** to recheck access. No project data goes to the save-check endpoint. A missing, expired or unverifiable session blocks the hosted save. Registration remains an explicit action. A verified Google session or the managed owner session can save before joining. Other managed sessions count as guests, including in the cloud assistant. Old memberships and activity are retained separately. Signing in with Google does not automatically transfer previous registrations or plan settings.

The restriction applies to the hosted workspace UI. Ordinary projects are local files. [Duct Planner sync](../src/addins/duct/SPEC.md#quote-revisions-and-offline-sync) is optional. Migration 0008 adds account-scoped duct jobs in D1. The same-origin POST endpoint /api/duct-sync verifies Google or owner identity and block status for list, get and put requests. Writes use the previous version and enforce an unchanged revision prefix. A conflict returns 409. The opt-in service worker caches the offline launcher and a bounded set of public assets. It skips API requests. Device storage remains after logout. This cannot prevent copying local browser data. Standalone builds and third-party SDK hosts retain their independent save policies. The policy does not revoke previously downloaded files or already loaded versions of the editor.

The [privacy page](https://kerfmesh.ideallily8192.chatgpt.site/privacy) describes what is recorded. Neither signup nor page counting uploads designs. Signed-in profile and activity details are stored for the owner. There is no cloud project backup or mailing list.

## Owner analytics

Open [Owner analytics](https://kerfmesh.ideallily8192.chatgpt.site/analytics) with the hosting owner's ChatGPT account. Access requires a managed user ID and authenticated email matching the server-only KERFMESH_OWNER_EMAIL setting. Keep it aligned with ownership changes. An unset value denies access. Only run behind managed dispatch that removes caller-supplied identity headers. Google membership never grants owner access.

The report covers the last 7, 30 or 90 Indian calendar days including today. It shows daily totals, an all-time registered account count and application rankings. Recent registrations lists signup time in IST and provider for up to 50 accounts in the period. The aggregate overview keeps personal attributes separate in the owner directory.

- Hits count workspace boots reaching the counter since v89. Refreshes, test visits and JavaScript-capable crawlers can count. Blocked requests, offline loads, app switches, account pages, assets, browser cache restores and unactivated prerenders are excluded.
- New signups count first explicit joins. Each provider has its own accounts. Signup conversion is new accounts per 100 hits in the same period. It can exceed 100 when people join directly, and is undefined with zero hits. Guests receive no persistent identifier.
- Guest activity begins in v92. Guest hits are signed-out page loads. Guest browsers are daily estimates. A first-party HTTP-only cookie contains the same calendar date for everyone and expires at midnight IST. Concurrent tabs, cookie blocking or clearing, and shared devices can affect counts. A single browser may count on multiple days. Blocked saves count rejected unauthenticated attempts at the save check, including retries. Service outages and malformed requests do not count.
- Application opens count successful initial activations and switches, including switching back, starting in v90. Rank is by opens with share of total opens. Add new official application IDs to the allowlist in analytics.mjs. These aggregate counters are approximate and can include automated requests.

## Users and activity

Open [Users & activity](https://kerfmesh.ideallily8192.chatgpt.site/analytics/users) from Profile or Owner analytics. Use the owner’s ChatGPT sign-in. Protection applies to the HTML, Excel export and every account action. Names and emails are display data only. An email match from Google never grants access. Each provider identity is separate.

- Registration is still optional. Existing memberships appear with the original registration time. Profile data comes from subsequent authenticated requests. Historical per-user activity cannot be recovered from the old anonymous counters.
- Login counts measure browser sessions first observed since v111. The HTTP-only session marker is independent from authorization. A browser restart, simultaneous first requests, clearing cookies or reconnecting can change counts. Session restoration may suppress a count. Keep the running count and the latest 20 observed login times.
- Application totals count initial activations and switches. A signed-in focused workspace also reports its current application each minute. The recent filter covers the last two minutes. Use Refresh to check again. A last app can be present without an open if sign-in occurred after the app launched. No document IDs or project content are included.
- Expand Activity & account to see usage or change access. Block prevents the account from saving through hosted controls and joining. It cannot prevent public browsing, editing as a guest, or using a different provider. The owner cannot block their own account. Free and Paid are owner-managed labels with no charges, renewal or feature restrictions.
- Excel downloads include the selected filter, up to 1,000 users per file. Manage these as private files. Sign-in notices and the privacy page describe collection. Profile records and app totals persist until administratively removed.

## Configure customer sign-in

1. Open [Google Auth Platform](https://console.cloud.google.com/auth/clients), select or create a project and set the app name to KerfMesh and configure the KerfMesh logo, homepage, privacy URL and audience. Submit the public brand for Google verification. Use External for public users.
2. Create a Web application client with the authorized JavaScript origin `https://kerfmesh.ideallily8192.chatgpt.site`. The popup needs no redirect URI. Add the exact new HTTPS origin before switching domains and keep the current origin during the transition.
3. In Owner analytics under **Direct Google sign-in**, enter only the public Web client ID ending in `.apps.googleusercontent.com`. Select **Save client ID**. Never enter a secret. A valid hosting GOOGLE_CLIENT_ID overrides the saved value.
4. In a signed-out browser, open **Account → Continue with Google**, finish sign-in and join once. Check repeat saves, logout and owner denial. Verify the audience and publishing status in Google Cloud before launch.

Both the signed-out account page and the existing /google shortcut render the same Google sign-in. If Google is unavailable, sign-in stays closed and guest editing remains available. The server checks the signed token against Google's keys, issuer, client, expiry and login challenge. A secure HTTP-only cookie holds the Google ID token for at most one hour. The directory stores the provider-specific ID, optional display name, Google email when email_verified is true, and account activity. Google IDs derive from the client and subject, so changing clients changes membership keys. Review provider terms and privacy before commercial launch.

## Build and release

Run the regular build first. The server-backed deployment uses a separate checkout with its existing project ID, a D1 binding named DB and no static configuration. Copy the hosted output and site directory into that checkout, plus site/drizzle at the checkout root as drizzle. Run node site/build.mjs there. Keep older hashed assets for active sessions. The script copies the hosted files into dist/client and writes the Worker and migration metadata. Preserve the migration history. Apply new schema changes only through ordered migrations.

The hosted Vite page includes searchable metadata, structured WebApplication data, canonical and social tags, a sitemap and crawler instructions. Terms describe actual features. No search volume, indexing or rankings have been verified. Update absolute URLs when moving to a custom domain.

Run node --import tsx --test tests/access89.test.mjs tests/analytics90.test.mjs tests/profile91.test.mjs tests/people111.test.mjs with Node 24 for the database and save-contract checks. Check that hosted guest saves and recovery downloads are blocked and cancel keeps the project open, sign in with a test identity, verify direct saving before and after joining, then sign out and verify that the save restriction returns. Verify the daily count separately. The standalone viewer and ordinary static builds work without calling the account service.

### Feature pages

The homepage is rendered at build time from src/platform-home/markup.ts. Keep all 18 public canonical URLs on https://kerfmesh.com/. Edit the technical guides in scripts/engine-guides.mjs. Edit the examples in `scripts/feature-pages.mjs` and diagrams in `scripts/feature-art.mjs`. Run `node scripts/feature-pages.mjs` before building and commit the generated public HTML, guide links and sitemap. Check for drift with `node scripts/feature-pages.mjs --check`. Each guide links to a built-in example via `?app=kerfmesh.interior&feature=…` or `?app=kerfmesh.duct&feature=…`. The registered add-ins choose their own controls and examples. Saved files and existing site drawing links take priority. Only the homepage and static guides belong in the sitemap.

## KerfMesh Assistant · v113

Open the sparkle button at the bottom right of either planner. **Agent** starts with local design tools. Ask for a design summary, read a current input or request a relative change. After asking “What is the room width?” try “Increase it by 10 cm”. **Command** previews explicit edits locally, including when signed out. The clock opens **History**, limited to the last 20 answers and applied edits per open design in memory. Clear the list there or reload. Raw prompts are excluded.

On-device AI is offered only when the browser reports its language model is already available. It runs on request, does not download a model, and proposes commands through the same local validation and review. The default Ask action uses local rules. Cloud requests require a separate provider button.

Separate multiple settings with “and”. The examples and measurement aliases live in each add-in’s agent.ts. An existing object can be addressed by its unique type or by its numbered name, e.g. “rotate sofa 2 to 180 degrees”. The assistant edits existing inputs only. New components and routing operations are outside the current vocabulary.

Cloud interpretation requires the server-backed site, a verified session and D1 migration 0007. Cloudflare deployments can use a Workers AI binding named `AI`. On the existing Sites host, set `CLOUDFLARE_ACCOUNT_ID` and secret `CLOUDFLARE_AI_TOKEN` in the production environment and redeploy. Use a Workers AI inference token scoped to the intended Workers Free account. Never place a token in the client, Git or a user prompt. The model is `@cf/openai/gpt-oss-20b` on Cloudflare. Keep the account on Workers Free to avoid paid overages. Workers AI enforces an account-wide daily neuron budget.

OpenAI is independently opt-in. Configure both secret `OPENAI_API_KEY` and `KERFMESH_OPENAI_MODEL` to enable its paid Responses API button. A failed Cloudflare call never switches providers. Neither cloud transport receives the project or user ID. The endpoint sends the text the user submits and static tool instructions for the active app. Responses must parse into the same local vocabulary. Every preview requires explicit Apply, checks the original binding and revision, and supports normal Undo.

The server reserves up to 10 cloud attempts per account and 150 across the site per UTC day. Both providers and both apps share these limits. This is a request cap, not a token or billing guarantee. Failed calls consume a reservation. Old daily counter rows are removed on the next active day. Confirm the provider list in /api/agent after deployment. Test with a signed-in, unblocked account and a nonsensitive measurement. Inspect the preview before applying. The existing static Pages ZIP has no authenticated backend. Do not publish the Sites worker outside Sites dispatch because its identity headers are platform supplied.

## Platform entry · v126

The root entry loads the public [homepage](../src/platform-home/home.ts). The [route selection](../src/workspace/startup.ts) sends application, feature, demonstration and viewer links to the existing studio. Avoid starting CAD or camera sessions on a marketing visit. Query parameters for referrals leave the homepage active. The studio budget includes the portal bootstrap and the studio module.

- Motion Lab opens the [Kestrel assembly](../public/step/kestrel.step). The 36-frame [GIF](../public/showcase/kestrel.gif) uses transformations sampled from the assembly motion solver at ten-degree intervals and rendered with Blender. It illustrates a kinematic sweep. The still replaces playback when paused, offscreen or when reduced motion or data saving is selected.
- The room, gears and hood are original rendered illustrations. The private rotor test model is excluded.
- The [workspace directory](../src/platform-home/workspaces.ts) contains the three featured products and feature launch links. Apps → All apps retains access to other tools. App links with assistant=1 request the local panel after the target binds its document. They never apply commands or invoke providers automatically.
- The three website palettes persist in this browser. Explicit palette selection also sets the existing light/dark preference for compatible workspace surfaces.

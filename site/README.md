# Hosted workspace · v91

The public editor works without registration. Open **Profile** at the right of the top bar to check the current session. Guests can sign in with Google directly or use ChatGPT. Signed-in visitors see **My account**, **Privacy** and **Sign out**. Only the verified owner sees **Owner analytics**. The green dot indicates an authenticated session. **Apps → Account** also opens the [account page](https://kerfmesh.ideallily8192.chatgpt.site/account).

On **Save**, only a confirmed guest receives a sign-in invitation. Choose **Save without signing up** or sign in in a separate tab, then return and select **Save to device**. A signed-in visitor skips the invitation even before selecting **Create KerfMesh account**. Registration is optional and still counted only on explicit join. The workspace checks the session on return, when opening Profile and before saving. Local saves remain available if the account service is unavailable.

The [privacy page](https://kerfmesh.ideallily8192.chatgpt.site/privacy) describes what is recorded. Neither signup nor page counting uploads designs. No project backup, subscriber mailing list or email database is created.

## Owner analytics

Open [Owner analytics](https://kerfmesh.ideallily8192.chatgpt.site/analytics) with the hosting owner's ChatGPT account. Access requires a managed user ID and authenticated email matching the server-only KERFMESH_OWNER_EMAIL setting. Keep it aligned with ownership changes. An unset value denies access. Only run behind managed dispatch that removes caller-supplied identity headers. Google membership never grants owner access.

The report covers the last 7, 30 or 90 Indian calendar days including today. It shows daily totals, an all-time registered account count and application rankings. No individual records are displayed.

- Hits count workspace boots reaching the counter since v89. Refreshes, test visits and JavaScript-capable crawlers can count. Blocked requests, offline loads, app switches, account pages, assets, browser cache restores and unactivated prerenders are excluded.
- New signups count first explicit joins. Each provider has its own accounts. Signup conversion is new accounts per 100 hits in the same period. It can exceed 100 when people join directly, and is undefined with zero hits. No unique visitors are tracked.
- Application opens count successful initial activations and switches, including switching back, starting in v90. Rank is by opens with share of total opens. Add new official application IDs to the allowlist in analytics.mjs. These aggregate counters are approximate and can include automated requests.

## Enable direct Google sign-in

1. Open [Google Auth Platform](https://console.cloud.google.com/auth/clients), select or create a project and complete branding and audience setup if prompted. Use External for public users.
2. Create a Web application client with the authorized JavaScript origin `https://kerfmesh.ideallily8192.chatgpt.site`. The popup needs no redirect URI. Update the origin when changing domains.
3. In Owner analytics under **Direct Google sign-in**, enter only the public Web client ID ending in `.apps.googleusercontent.com`. Select **Save client ID**. Never enter a secret. A valid hosting GOOGLE_CLIENT_ID overrides the saved value.
4. In a signed-out browser, open **Account → Continue with Google**, finish sign-in and join once. Check repeat saves, logout and owner denial. Verify the audience and publishing status in Google Cloud before launch.

Only the direct sign-in page loads Google Identity Services. The server checks the signed token against Google's keys, issuer, client, expiry and login challenge. A secure HTTP-only cookie holds the Google ID token for at most one hour. The database stores only the provider-specific member ID and creation time. Google IDs derive from the client and subject, so changing clients changes membership keys. Review provider terms and privacy before commercial launch.

## Build and release

Run the regular build first. The server-backed deployment uses a separate checkout with its existing project ID, a D1 binding named DB and no static configuration. Copy the hosted output and site directory into that checkout, plus site/drizzle at the checkout root as drizzle. Run node site/build.mjs there. Keep older hashed assets for active sessions. The script copies the hosted files into dist/client and writes the Worker and migration metadata. Preserve the migration history. Apply new schema changes only through ordered migrations.

The hosted Vite page includes searchable metadata, structured WebApplication data, canonical and social tags, a sitemap and crawler instructions. Terms describe actual features. No search volume, indexing or rankings have been verified. Update absolute URLs when moving to a custom domain.

Run node --import tsx --test tests/access89.test.mjs tests/analytics90.test.mjs tests/profile91.test.mjs with Node 24 for the database and save-contract checks. Check the hosted guest download and cancel actions, sign in with a test identity, verify direct saving before and after joining, then sign out and verify that the invitation returns. Verify the daily count separately. The standalone viewer and ordinary static builds work without calling the account service.

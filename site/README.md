# Hosted workspace · v89

The public editor is available without registration. Use **Save** to sign up or continue with a local file. **Apps → Account** also opens the [account page](https://kerfmesh.ideallily8192.chatgpt.site/account). Sign-in takes place in a separate tab so that the design remains in memory. If Google is available on the ChatGPT sign-in page, visitors can choose it there. A direct Google OAuth client is not configured. Complete membership explicitly with **Create KerfMesh account**. Return to the original tab and choose **Save to device**. Future saves skip the invitation while the member is signed in.

The [privacy page](https://kerfmesh.ideallily8192.chatgpt.site/privacy) describes what is recorded. Neither signup nor page counting uploads designs. No project backup, subscriber mailing list or email database is created.

## Reading traffic

The owner can inspect the **DB** binding and **daily_visits** table through the site's database tools. Each row is one Indian calendar date. Sum the hits column for an all-time count. There is no public analytics endpoint.

A hit means one workspace boot that reaches the same-origin counter. Refreshes, test visits and JavaScript-capable crawlers can count. Blocked requests, offline loads, app switches, account pages, assets, restores from the browser back-forward cache and unactivated prerenders do not count. This is an approximate page-view metric. It cannot identify unique visitors. The counter starts with this deployment.

Membership records contain only the site-scoped authenticated ID and creation timestamp. Identity comes exclusively from managed dispatch. Never deploy this Worker behind a proxy that passes client-supplied identity headers through. The host handles sign-in and sign-out. Review host data practices and applicable privacy requirements before commercial launch.

## Build and release

Run the regular build first. The server-backed deployment uses a separate checkout with its existing project ID, a D1 binding named DB and no static configuration. Copy the hosted output and site directory into that checkout, plus site/drizzle at the checkout root as drizzle. Run node site/build.mjs there. Keep older hashed assets for active sessions. The script copies the hosted files into dist/client and writes the Worker and migration metadata. Preserve the migration history. Apply new schema changes only through ordered migrations.

The hosted Vite page includes searchable metadata, structured WebApplication data, canonical and social tags, a sitemap and crawler instructions. Terms describe actual features. No search volume, indexing or rankings have been verified. Update absolute URLs when moving to a custom domain.

Run node --import tsx --test tests/access89.test.mjs with Node 24 for the database and save-contract checks. Check the hosted guest download and cancel actions, sign in with a test identity, explicitly join, then verify that subsequent project saves skip the invitation. Verify the daily count separately. The standalone viewer and ordinary static builds work without calling the account service.

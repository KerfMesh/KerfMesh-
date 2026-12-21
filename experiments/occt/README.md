# OCCT browser experiment

This optional check runs the public KerfMesh kernel session against a real WebAssembly
reader. Only use the two synthetic shapes created by the fixture worker. The test has
no file picker and accepts no customer CAD data.

Use the repository's Node 24 and Playwright setup from the root README. From the
repository root run the following commands in Bash.

```sh
npm ci
archives="$(mktemp -d)"
npm pack --ignore-scripts --pack-destination "$archives" occt-wasm@5.28.0
npm pack --ignore-scripts --pack-destination "$archives" replicad-opencascadejs@1.2.1
python experiments/occt/run.py "$archives" --runs 2
```

An existing Chromium executable can be selected with `--chromium /path/to/chromium`.
The runner checks both archives against pinned SHA-512 values before reading assets.
It compiles the SDK into a temporary directory. Playwright intercepts requests to a
test origin in memory and rejects other requests. No HTTP server is needed. Keep the
archives outside the repository and the public site.

The writer exports STEP data and exits before the reader starts. During replacement
two reader instances briefly coexist to preserve the previous model. The reader
transfers only mesh buffers and face identifiers. Native faces stay in the worker
for queries. Each model accepts one query at a time. Termination releases its entire
WASM instance. Cancellation during a query ends that experimental model.

Reported times include local Playwright routing overhead. `initMs` covers reader WASM
loading and initialization. `openMs` includes worker startup, STEP translation,
tessellation and transfer. `linearBytes` measures the reader's WASM linear memory
after each import. It excludes the JS heap, browser, graphics and concurrent workers.
See [the decision record](ADR.md) for distribution and production limits.

# Development guidelines
- Read AGENTS.md and original epics; inspect current branch, tests and progress before changes.
- One reviewable story at a time; preserve working behavior. Record context, goal, layers, acceptance, out-of-scope, tests and performance budget.
- Strict TypeScript, downward dependencies, no Svelte in engine, public SDK only for apps. SI internally, explicit units at boundaries. Document is authoritative; mutations through commands with undo/redo where meaningful.
- Worker heavy processing, cancellation, transferable buffers, explicit resource cleanup. Render on demand; no allocations/reactive UI in hot path. Profile before optimizing.
- Validate input sizes, finite numbers, transforms, malformed files, worker failures and stale results. Do not claim mesh results are exact.
- Before dependencies, record ADR, license, security, maintenance, bundle impact and alternatives. Keep lockfile reproducible.
- Use the 08:00 India time GitHub Actions run for the daily full suite. On each change, run focused tests for the affected behavior and build when needed. Check the latest morning result before repeating any work. Add unit, integration, known-geometry and regression tests; benchmarks for hot paths. CI Node 22/24. Report actual results, not assumed passes.
- Update docs, progress and roadmap with evidence; no invented completion. Never commit secrets or private customer models. Use small commits; avoid destructive history changes.

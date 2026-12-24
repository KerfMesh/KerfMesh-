# KerfMesh release policy

A package declares a semantic version in its manifest and package.json.
An incompatible change to an existing public contract needs a new major
version, a migration example and a retained reader or explicit rejection
for old data. Additive API changes use a minor version. Compatible fixes
use a patch version. SDK compatibility, package release and saved design
versions are separate. The host loads only trusted bundled entries.

## Pull requests and main

The npm build runs the dependency notice and source checks before the
type check and production builds. The same build runs on GitHub pushes.
The source check reads TypeScript syntax trees, including Svelte scripts.
It checks imports, re-exports and literal dynamic imports, prohibits
framework dependencies in the core and prevents one add-in from accessing
another or private host modules. Only the reviewed renderer can import
Three.js directly from an add-in. Each add-in declares entry and manifest
exports. Source paths in the baseline are relative to src.

The starting limit is 300 lines per file and complexity 10 per function
or module body. Count one plus branches, loops, cases, catch clauses,
conditional expressions and short-circuit binary operators. Existing
exceptions in scripts/release-baseline.json are individual ceilings.
They include the existing Viewer and Interior shells and the bounded
validators introduced with this baseline. Shrink those exceptions during
refactoring. New modules use the standard limits. Templates count toward
length. The complexity check covers scripts only.

The baseline also records public names for twelve SDK entry points and
the allowed SDK subpaths for bundled add-ins. Removed exports fail the
build. Strict type checking and focused consumer tests cover usage.
A name check cannot prove parameter or behavior compatibility. Review
signature changes, package versions, migration examples and downstream
tests together. Update the baseline deliberately with
`node scripts/check-boundaries.mjs --record`, inspect its diff and run
the ordinary build again. CI never refreshes its own baseline.

## Preview and release

Use focused tests for affected services, including old project readers,
denied access, stale edits and disposal. Verify both production outputs,
the optional-package-free host when applicable, and the relevant UI on
a managed preview. Run the full regression matrix on the existing
08:00 India schedule. Preserve failure evidence until the next passing
run. Never promote a preview to production on an unverified matrix.

Publish only the validated hosted files from the matching main tree.
Check the deployed package version and exercise one changed flow.
Keep the preceding site version available for rollback. On a regression
restore the previous verified version and keep new-format user files
unchanged. Check format support before opening files on a rollback.
Automatic hosting and external code distribution require separate work.

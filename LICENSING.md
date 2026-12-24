# Intellectual property and licensing
Policy: independent implementation and original UI. Competitors are functional references only; no copied proprietary source, icons, screenshots, documentation or distinctive visual assets in product. Use independently authored specifications and maintain provenance.
## Dependency gate
Record exact version, SPDX identifier, source, copyright notices, modifications, distribution obligations, transitive dependencies and approval in an inventory/SBOM. Verify actual license texts before distributing.
OCCT is a candidate under LGPL-2.1 with an additional exception; assess exact release, exception, WASM linking/replacement and source/notice obligations with qualified counsel. Review wrapper separately. Three.js, Svelte, Rapier and all other dependencies require version-specific review. Do not assume a permissive wrapper removes kernel obligations.
## Distribution
Keep third-party notices, required license texts and source/relinking materials as applicable. Audit assets, fonts, sample models, datasets and generated code. No proprietary format reverse engineering or commercial translator use without legal review. Patent and trademark clearance for specialized techniques and KerfMesh branding before commercial launch.
Repository visibility does not establish a license. Project outbound license requires owner decision; do not select one automatically. Public hosting eligibility and commercial terms require review. This policy is not a legal clearance or legal opinion.

## ADR 2026-12-23 · Bounded joint studies

Use @dimforge/rapier3d-compat 0.12.0 from the locked npm tarball for the
trusted browser preview. The existing @types/three dependency already
pins this version. Promote it to an explicit runtime dependency. The
package names Sébastien Crozet as collaborator and ships Apache-2.0
terms with no separate NOTICE or JS dependencies. Retain the unmodified
license in public/licenses. Upstream source is github.com/dimforge/rapier.js.
Bundle its supplied JS and WASM through Vite without editing the engine.
The 2.05 MB source loads only on a requested worker study. Bound all
inputs and steps, provide termination and never load user-supplied code.
A hand-authored kinematic sweep cannot model contact response. A native
service would lose local execution. Review upstream maintenance, compiled
Rust dependency notices, security and distribution before commercial use.
Keep Three.js and Svelte MIT notices beside the physics notice.

## Preview inventory check · 24 December 2026

The release build checks source, integrity metadata and version for 106
locked npm package entries. All currently have a license field. The
installed Three.js 0.180.0 and Svelte 5.63.0 MIT notices and Rapier
0.12.0 Apache-2.0 license match the shipped copies byte for byte.
See scripts/check-notices.mjs and package-lock.json. The check covers
these three notice texts only. It cannot determine completeness of
transitive attribution, embedded Rust sources or OCCT obligations.
The STEP loader still uses the pinned external replicad artifact.
Reproducible rebuilding, source distribution, brand clearance and the
project owner's choice of outbound terms remain unresolved.

## v71 distribution inventory

The postbuild check writes licenses/inventory.json in both distributions. It lists the locked npm inputs including build tools, upstream integrity information and the pinned STEP source reference. It also compares the three bundled notices with their checked-in copies. Embedded code, replacement and source distribution still require review. The project license decision remains with the owner.

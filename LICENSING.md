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

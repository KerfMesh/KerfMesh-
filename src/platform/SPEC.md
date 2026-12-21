# Application host (E1/E15/E16)

Purpose: register trusted, framework-independent applications and control their lifecycle without requiring Three.js, Svelte, a DOM or a particular target type. This first slice is host infrastructure, not the complete workspace framework.

Public API:
- ApplicationManifest: immutable id, name, mode (2d, 3d, hybrid).
- ApplicationRegistration<T>: manifest plus mount(target): cleanup or Promise<cleanup>.
- ApplicationRegistry<T>: register, list, resolve.
- ApplicationHost<T>: activeId, activate, close.

Invariants:
- Registration is inert. IDs are unique, namespaced and validated. Metadata returned by list cannot mutate registrations.
- An unknown application does not disturb the active one. Re-activating the same ID is a no-op.
- A host has at most one active registration. Independent hosts have independent lifecycle state.
- Await previous cleanup before mounting the next app; reject overlapping transitions.
- If cleanup rejects, keep the previous registration and allow retry; do not mount a replacement. Cleanup must be idempotent and retry-safe.
- If mount rejects, the host is inactive; mount must roll back resources it acquired before rejecting. A host cannot clean resources it was never given.
- Factories own event listeners, workers, render resources and subscriptions; release these on cleanup.
- App mode is declarative metadata; it does not yet supply a 2D, 3D or hybrid viewport service.
- Trusted bundled code only. External extension isolation and permission enforcement are future gates.

Dependencies: platform contracts use TypeScript built-ins only. Browser bootstrap owns Svelte integration. Viewer retains existing behavior and existing SDK API.

Acceptance: tests/platform.test.ts proves registration, ordering, concurrency, isolation and failure behavior. Existing browser smoke must continue to pass. See WORKSPACE.md for foreground switching and tests/workspace.test.ts for retention, failure recovery and cleanup. Multi-view coordination, document persistence and package publishing remain out of scope.

## Scoped commands · E1, E15, E16

Each app instance owns a command scope. Registration binds typed local IDs to labels, groups, optional shortcuts, tool placement, availability, toggle state and a handler. Neither handlers nor renderers belong in the exposed menu metadata. Toolbar, palette and hotkeys use the same dispatch path. A disabled command must be unavailable through every path.

Emit typed start and terminal events. Cancel outstanding work on disposal and allow individual cancellation. Async handlers must check the signal before publishing results. Reject duplicate IDs and key collisions, prevent duplicate execution, isolate observers and report failures. Scopes are independent even when IDs match. The shell gates input on foreground and modal state.

Budget for the command palette and contributions is 25 KiB additional uncompressed HTML. No dependencies or idle work. Verify keyboard, touch, focus, filtering, cleanup, scope isolation and the existing viewer suite. General document transactions and arbitrary dockable panels remain separate work.

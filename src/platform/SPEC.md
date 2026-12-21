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

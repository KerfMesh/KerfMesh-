# KerfMesh design system
Original premium engineering workspace, not a clone. Black/white/neutral chrome; functional color only for selection, axes, warnings and analysis, with redundant labels/shapes.
## Proposed tokens
Light: canvas #F4F4F4, panel #FFFFFF, text #171717, border #D4D4D4. Dark: canvas #181818, panel #222222, text #F2F2F2, border #424242. Validate contrast before release. 4px spacing base, restrained radii, consistent original line icons, compact density with touch alternative.
## Workspace
Application launcher, document tabs, split viewports, dockable/resizable panels, contextual tool groups, feature explorer, property inspector, command palette, status/progress, timeline, preferences and saved layouts. App manifests contribute tools and panels rather than hardcoding shell logic. Support keyboard, focus, screen reader labels, reduced motion and responsive layouts.
## Application launcher and Add-in Manager

Provide a permanent Apps/Add-ins entry in the platform header, accessible also from the command palette and compact navigation. Show a searchable catalog with Installed and Available filters; each item displays icon, name, short purpose, publisher, version, compatibility and lifecycle state. Distinguish Open, Enable, Disable and supported Install/Remove actions; unavailable or planned entries show status rather than a misleading action. Keep the active-app switcher compact and the manager separate from document tabs and the component library. Use original monochrome tokens, keyboard focus, touch layouts and clear empty/error states. Confirm destructive lifecycle actions only when necessary; never silently discard unsaved work.

## Shared component library

The platform owns a consistent Library toolbar action and dockable/resizable browser, with search, category navigation, compatible-content filters, thumbnail/list modes, recent and favorite items, preview and parameter inspector. Keep original monochrome chrome, accessible labels and keyboard/touch insertion; use hover/selection only where meaningful. Show unavailable compatibility or metadata with text and clear reasons. On selection, delegate placement preview and confirmation to the active registered tool, preserving Escape cancellation and undo. Add-ins provide content rather than separate library toolbar implementations. On narrow screens use a collapsible panel, not permanent viewport obstruction. Support no-provider, loading and failure states.

## Engineering display
Thin normal edges; stronger emphasis only on selected geometry. Keep annotation text readable during orbit; show perpendicular, base, diagonal and right-angle symbol, units and extension warnings. Avoid obscuring model; support multiple readings and configurable precision. Distinguish approximate results. Analysis colors have legends.
## Acceptance
Original assets and provenance, desktop/tablet/phone smoke tests, light/dark contrast checks, keyboard workflows, screenshot regression and user review. Tokens and layout are proposals pending design validation.

## Studio workspace

Use a continuous graphite header, navigation panel and status bar with a
light or dark central working surface. Application tabs pair icons with text
and prioritize the mode on compact screens. Keep the command launcher, theme
and file controls reachable. Group the floating tools by purpose. Use short
labels where space permits and retain accessible names at every size.

Keep grouping, selection and visibility distinct in Structure. An eye button
changes only its own part. Use the same layout for the sample and imported
models. The axis diagram follows camera rotation. The dotted backdrop has no
world units. The sample metal shader is decorative and supplies no physical
properties. Avoid idle animation and respect reduced motion.

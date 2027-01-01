// Stylesheet preload callbacks can live as long as the page. Avoid
// capturing a workspace (including its canvas) in a dynamic import.
export const inspector=()=>import('./InspectorFields.svelte')
export const loadScan=()=>import('./Scan.svelte')
export const loadRuler=()=>import('./Ruler.svelte')
export const loadTimings=()=>import('./Timings.svelte')
export const loadPlanControls=()=>import('./PlanControls.svelte')
export const loadPlacementBar=()=>import('./PlacementBar.svelte')
export const loadReplacements=()=>import('./Replacements.svelte')
export const loadRoomReport=()=>import('./RoomReport.svelte')
export const loadGroups=()=>import('./Groups.svelte')
export const loadPhysics=()=>import('./Physics.svelte')
export const loadBudget=()=>import('./Budget.svelte')

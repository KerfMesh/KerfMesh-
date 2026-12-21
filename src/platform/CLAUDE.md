# Module guidance
Read SPEC.md before changes. Keep public contracts free of framework, renderer, browser and worker imports. Mount/cleanup may be async. Do not silently swallow lifecycle errors, allow overlapping switches or advertise unimplemented viewport modes. Tests: tests/platform.test.ts; Viewer compatibility: tests/browser_smoke.py. Update the spec when public behavior changes.

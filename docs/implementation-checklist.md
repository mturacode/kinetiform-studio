# Implementation checklist

## Workflow

- [x] Inspect existing projects, repo state, and user constraints; preserve existing work.
- [x] Choose a distinct product and define the domain model and success evidence.
- [x] Add public-seam tests and confirm RED before implementation.
- [x] Implement the smallest usable end-to-end slice.
- [x] Verify unit tests, production build, and real browser behaviour.
- [ ] Review the final diff and obtain independent findings tied to exact HEAD and patch-id.
- [ ] Create and push only a private repository under `mturacode`; do not change visibility or deploy.

## Throughput checkpoint

- **Blocking steps:** the state/URL contract precedes the UI; browser exports depend on the renderer being ready.
- **Independent workstreams:** none for implementation; state, renderer, and controls share one live `StudioState` and are safest to integrate serially. Independent review is reserved for the final exact patch.
- **Shared mutable state:** one normalized `StudioState` drives controls, geometry, URL, lighting, and exports.
- **Smallest safe decomposition:** pure state/URL module, scene renderer, UI/bootstrap, and end-to-end browser verification.

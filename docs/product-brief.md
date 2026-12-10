# Kinetiform Studio — product brief

## Product

Kinetiform Studio is a no-account, browser-based workshop for making original procedural 3D sculptures. A creator chooses a form family, adjusts its geometry and finish while orbiting the live scene, then exports a shareable configuration, PNG render, or GLB model.

## First usable slice

- Three procedural form families: Bloom, Knot, and Ribbon.
- Direct manipulation: orbit and zoom the 3D view; adjust form detail, twist, hue, finish, light intensity, and studio backdrop.
- A deterministic randomize action: the seed is visible and forms can be reproduced from the URL.
- Share URL: serializes supported settings into the query string and restores them on load.
- Export PNG: downloads the current rendered view.
- Export GLB: downloads the current editable mesh with its material.
- Responsive layout, labelled controls, keyboard-accessible orbit/zoom and actions, and reduced-motion support.

## Domain model

`StudioState` is the single normalized source for the current sculpture and presentation: `shape`, `petals`, `twist`, `color`, `finish`, `backdrop`, `lighting`, `seed`, and `motion`. The same state drives the URL, controls, geometry, material, lighting, and exports. Invalid URL/input values fall back to safe defaults rather than creating partial state.

## Non-goals for this slice

- Accounts, cloud storage, collaboration, or a server-side database.
- Imported meshes, sculpting brushes, node graphs, animation timelines, or a marketplace.
- Hosting, deployment, repository visibility changes, or a second project.
- External models, textures, or image dependencies; the art and studio environment are generated locally.

## Success evidence

1. Unit tests prove normalization, URL round-trip, and deterministic seed behavior at the public state module.
2. A real browser run verifies the WebGL canvas, shape and material controls, share URL, PNG/GLB downloads, mobile layout, no external CSS/font imports, and absence of runtime exceptions.
3. `npm run verify` passes against the final local commit.

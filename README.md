# Kinetiform Studio

A browser-based workshop for making procedural 3D sculptures. Shape, twist, palette, material finish, and studio lighting update live; export a PNG render or a GLB model, or share a URL that restores the same seeded form.

## What is in the first slice

- Three procedural forms: Bloom, Knot, and Ribbon
- Orbitable Three.js viewport with keyboard and pointer camera controls, plus live geometry, material, lighting, and backdrop controls
- Seeded randomize and reproducible share URLs
- PNG and GLB export
- Responsive, keyboard-friendly controls and reduced-motion support

The scene and its reflective environment are created in code. There are no downloaded models, texture dependencies, accounts, or network-backed data.

## Run locally

Requires Node.js 20.19+ (or 22.12+) and npm.

```bash
npm install
npm run dev
```

Open the local URL printed by Vite. `npm run verify` also runs a real Chromium browser check; install a system Chromium at `/usr/bin/chromium`, `/usr/bin/google-chrome`, or `/usr/bin/google-chrome-stable` first. To verify unit behaviour, production compilation, and the real browser interaction flow:

```bash
npm run verify
```

## Project boundaries

The current repository is intentionally a standalone creative tool. It is not part of AgenticOS. The first slice is designed to be useful offline after installation; there is no deployment or hosted service included.

See [`docs/product-brief.md`](docs/product-brief.md) for the product scope and proof criteria. This project is MIT licensed; see [`LICENSE`](LICENSE).

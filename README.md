<div align="center">

# ARGON MINERS 2.0

**A 2.5D WebGL 2 PBR diorama puzzle-action excavation game built for the browser — 7 campaigns (84 levels), 4 robotic miners, Meshy-6 PBR `.glb` models, custom GLSL shaders, serverless WebRTC P2P multiplayer & EN / العربية RTL UI.**

**[🎮 Play Live on GitHub Pages](https://abualnassr.github.io/argon-miners/)** · **[📦 Classic 2D v1 Archive](https://abualnassr.github.io/argon-miners/v1/)**

</div>

---

## 📸 In-Game Screenshots

| 🧊 **2.5D Meshy-6 PBR Diorama (Desktop)** | 📱 **Mobile Landscape Side-Rail Controls** |
|---|---|
| ![Desktop 3D PBR Diorama](assets/screenshots/gameplay-3d.png) | ![Mobile Landscape 3D](assets/screenshots/mobile-landscape.png) |

| 🌍 **Arabic RTL (`العربية`) & WebRTC P2P Lobby** | 🎨 **Live Diorama Title Screen** |
|---|---|
| ![Arabic RTL P2P](assets/screenshots/arabic-rtl-p2p.png) | ![Title 3D Diorama](assets/screenshots/title-3d.png) |

---

## ✨ Highlights

- 🧊 **2.5D Miniature Diorama WebGL 2 Engine (`js/renderer3d.js`)** — Carved cavern cross-section over the untouched deterministic 2D grid physics engine, with instant **`3D PBR` / `2D HD` / `2D Vector`** toggling (`[V]` key or ⚙️ Settings), `Q`/`Shift+E` orbit peek, scroll/pinch zoom, Live Diorama Title Screen, and 3D studio bot portraits.
- 🗿 **Quantized Meshy-6 PBR `.glb` Streaming (`js/glb-loader.js`)** — 512px WebP PBR textures + INT16 positions / INT8 normals / UINT16 UVs (`37.58×` smaller: `184.70 MB` raw → `4.92 MB` quantized), `EXT_meshopt_compression` support, 2-wave priority streaming, and versioned `Cache API` storage (`0 MB` repeat loads).
- 🎨 **Custom GLSL Shaders & Diorama Post-Processing** — Refractive faceted Argon crystals, 7-biome world-space geological strata & underwater caustics, molten spreading magma, single-draw-call GPU-instanced `BeamBatch`, soot-capped volumetric fireballs, thin-film optical interference shields/gates, screen-space cavity AO, dual-scale HDR Bloom, and ACES Filmic tone mapping.
- 🌐 **Serverless WebRTC P2P Multiplayer (`js/net.js`)** — Zero-backend 1-click compressed invite links (`#p2p=...`) for **2P Co-op Excavation** and **1v1 Crystal Race** (with Seismic Sabotage Pulses every 3 gems, live race bar, cavern pings, and quick chat).
- 🌍 **Full Bilingual English & Arabic (`العربية` RTL)** (`js/i18n.js`) — Instant live EN/AR toggle & RTL layout mirroring.
- 📡 **Tactical EVA Voice, Live Softlock Detector & Interactive 5-Step Boot-Camp** (`js/eva.js`, `js/tutorial.js`, `js/engine.js`) — Alerts & glows `[Z]` Rewind if a cavern becomes unsolvable, delivers spoken EN/AR callouts, and teaches core mechanics hands-on.
- 📱 **iOS Safari Hardening & Automated CDP Visual QA** (`js/mobile-controls.js`, `tools/cdp.js`) — Strict OS touch reconciliation, pinch-to-zoom, 34 automated unit tests, and 6-viewport headless Chrome CDP visual verification with 0-error enforcement.

---

## 🛠️ Local Development, QA & Meshy-6 Generation

```powershell
# Run local & LAN server (http://localhost:3000)
npm start

# Run all 34 automated unit tests
npm test

# Run headless Chrome CDP Visual QA (6 screenshots + 0-error check)
npm run qa

# Build clean production bundle in dist/
npm run build

# Resume/generate remaining Meshy-6 PBR .glb models (put MESHY_API_KEY in .env)
python tools/generate_meshy.py --wave all
```

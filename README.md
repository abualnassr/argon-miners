<div align="center">

# ARGON MINERS 2.0 — ULTRA 2D EDITION

**A razor-sharp, modern 2D grid-physics puzzle-action excavation game — 7 campaigns (84 levels), Endless Descent Roguelite + Daily Seed, 4 robotic miners, auto-tiled ambient-occlusion caverns, dynamic 2D lighting, tactile hit-stop & combos, serverless WebRTC P2P multiplayer, overhauled mobile touch controls & EN / العربية RTL UI.**

**[🎮 Play Live on GitHub Pages](https://abualnassr.github.io/argon-miners/)** · **[📦 Classic v1 Archive](https://abualnassr.github.io/argon-miners/v1/)**

</div>

---

## 📸 In-Game Screenshots

| 💎 **Ultra 2D Auto-Tiled Cavern + Dynamic Lighting** | 🔥 **Endless Descent & Falling Boulder Telegraphs** |
|---|---|
| ![Ultra 2D Gameplay](assets/screenshots/gameplay-2d.png) | ![Endless Descent Daily Run](assets/screenshots/endless-daily.png) |

| 📱 **Overhauled Mobile Controls (Floating Stick & D-Pad)** | 🌍 **Arabic RTL (`العربية`) & WebRTC P2P Lobby** |
|---|---|
| ![Mobile Landscape Controls](assets/screenshots/mobile-landscape.png) | ![Arabic RTL P2P](assets/screenshots/arabic-rtl-p2p.png) |

---

## ✨ What's New in 2.0 Ultra 2D

- 🎨 **100× Upgraded Pure 2D Visuals (`js/renderer.js`)** — Razor-sharp orthographic grid clarity enhanced with 4-neighbor **ambient-occlusion wall shadows**, organic beveled carved earth, **7-biome animated atmosphere** (dust motes, cryo snow, rising magma embers, glowing emerald spores, brass sparks, underwater caustics, astral stars), grounded contact shadows, directional **volumetric headlamp cone**, glowing Argon/Lava/Portal bloom, **falling-boulder drop-column danger telegraphs**, Snap-Drill target reticles, rover tread trails, and elastic squash-and-stretch animations.
- ⚡ **Silky Game Feel & Depth (`js/engine.js`, `js/main.js`)** — **110ms desktop keyboard corner-rounding buffer**, tactile **Hit-Stop** impact freeze frames, **Argon Chain-Combos (`×2`, `×3`, `×5`!)** that recharge Overdrive Supers, and directional micro-recoil.
- 🔥 **Endless Descent Roguelite + Daily Deep-Core Run (`js/endless.js`)** — Deterministic Daily Seed & infinite procedural escalating caverns with **between-floor Rig Upgrade Drafts** (7 stackable upgrades: Overclocked Drill, Titanium Thermal Plate, Seismic Munitions Rack, Argon Flux Magnet, Chrono Capacitor, Hyper-Thrusters, Overdrive Core).
- 📱 **Overhauled Mobile Browser Controls (`js/mobile-controls.js`)** — Instant **Floating Thumbstick** (`14px` activation, smooth corner-sliding without lifting your thumb), **Oversized Slide-Across D-Pad** (`164×164px`) with a **1-tap Stick ↔ Pad switcher** right on the touch deck, **Hybrid Tap-or-Hold Snap-Drill** (works one-handed!), strict `100dvh` + `overscroll-behavior: none` scroll lock, and iOS ghost-touch reconciliation.
- 🌐 **Serverless WebRTC P2P Multiplayer (`js/net.js`)** — Zero-backend 1-click `#p2p=...` invite links for **2P Co-op Excavation** & **1v1 Crystal Race** (with Seismic Sabotage Pulses, cavern pings & chat).
- 🌍 **EN / العربية RTL, Live Softlock Detector, Tactical EVA Voice & 5-Step Boot-Camp** (`js/i18n.js`, `js/eva.js`, `js/tutorial.js`).

---

## 🛠️ Local Development & QA

```powershell
npm start   # Local & LAN server (http://localhost:3000)
npm test    # 36 automated unit tests
npm run qa  # 7-viewport headless Chrome CDP visual QA (0 console errors)
npm run build
```

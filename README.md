<div align="center">

# ARGON MINERS 2.5 — ULTRA 2D EDITION

**A razor-sharp, zero-dependency pure-2D grid-physics puzzle-action excavation game — 7 campaigns (84 levels) on a Vertical Subterranean Descent Map, 2D Raycasted Headlamp Shadows + 2D WebGL Post-FX (HDR Bloom, Shockwave Warp & Magma Shimmer), Adaptive Audio, Speedrun Ghost Replays (`#ghost=`), Endless Descent 2.0 (Boss Arenas, Mutators & Epic Relics), Rig Mastery Lab Mk.II, 100% GitHub-Native Global Daily Leaderboard, Serverless WebRTC P2P Multiplayer, Mobile Touch Controls + Camera Peek, Installable PWA & EN / العربية RTL.**

**[🎮 Play Live on GitHub Pages](https://abualnassr.github.io/argon-miners/)** · **[🏆 Global Daily Leaderboard](data/leaderboard.json)** · **[📦 Classic v1 Archive](https://abualnassr.github.io/argon-miners/v1/)**

</div>

---

## 📸 In-Game Screenshots

| 🚀 **Streamlined Launchpad & 4 Robotic Miners** | 💎 **Ultra 2D + GPU HDR Bloom & Raycast Headlamp** |
|---|---|
| ![Title Screen](assets/screenshots/title-2d.png) | ![Ultra 2D Gameplay](assets/screenshots/gameplay-2d.png) |

| 🔥 **Endless Descent 2.0 — Boss Depth 5 Arena** | 🏆 **100% GitHub-Native Global Daily Leaderboard** |
|---|---|
| ![Endless Boss Depth 5](assets/screenshots/endless-boss.png) | ![Global Daily Leaderboard](assets/screenshots/leaderboard.png) |

| 🗺️ **Vertical Subterranean Descent Map (0m → -6000m)** | 🧬 **Rig Mastery Lab (Mk.II Upgrades & Auras)** |
|---|---|
| ![Vertical Descent Map](assets/screenshots/descent-map.png) | ![Rig Mastery Lab](assets/screenshots/mastery-lab.png) |

| 📱 **Mobile Controls (Floating Stick, D-Pad & 👁 Peek)** | 🌍 **Arabic RTL (`العربية`) & WebRTC P2P Lobby** |
|---|---|
| ![Mobile Landscape Controls](assets/screenshots/mobile-landscape.png) | ![Arabic RTL P2P](assets/screenshots/arabic-rtl-p2p.png) |

---

## ✨ Highlights

- ✨ **True 2D Raycasted Headlamp Shadows + 2D WebGL Post-FX (`js/renderer.js`, `js/postfx2d.js`)** — Pure orthographic 2D clarity enhanced with 26-ray shadow-cast headlamp visibility, 4-neighbor AO wall shadows, organic beveled earth, 7-biome atmosphere, and a toggleable zero-dependency WebGL 2D post-processor for **HDR Bloom**, **radial blast shockwave warp + chromatic split**, and **molten magma heat-shimmer**.
- 🏆 **100% GitHub-Native Global Daily Leaderboard (`js/leaderboard.js`, `.github/workflows/leaderboard.yml`)** — Everyone digs the exact same deterministic **Daily Seed** (`DAILY-YYYY-MM-DD`). Click **🌐 Post Globally (GitHub)** after a run to submit a pre-filled `[SCORE]` issue that an automated GitHub Action validates, publishes into `data/leaderboard.json`, and closes in ~20 seconds — or share a **`#score=`** link directly with friends for instant zero-login competition.
- 🎵 **Adaptive Dynamic Audio + Biome Dig Foley (`js/audio.js`)** — Procedural Web Audio synth ramps tempo, hi-hat drive, and energy during combos, Boss battles, and cascades, paired with 7 biome-specific excavation foley profiles.
- 👻 **Speedrun Holographic Ghost Replays & Daily Scorecards (`js/ghost.js`)** — Race a glowing cyan hologram of your personal best or challenge friends with 1-click `#ghost=...` URLs and clipboard-ready Daily Run emoji scorecards.
- 🔥 **Endless Descent 2.0 & Rig Mastery Lab Mk.II (`js/endless.js`, `js/mastery.js`)** — Stack optional **Risk/Reward Mutators** (`Volatile Caverns +50%`, `Magma Flood +60%`, `Glass Cannon +75%`), battle **Core Boss Arenas every 5th Depth** for guaranteed **Epic Relics**, and spend **Core Shards** from Campaign Stars & Endless Depths to unlock **Mk.II Rig Upgrades & Prestige Auras**.
- 🗺️ **Vertical Underground Descent Map, Mobile Camera Follow + `👁 Peek` & Installable PWA (`js/main.js`, `js/mobile-controls.js`)** — Navigate all 7 campaigns vertically (`-0m` to `-6000m`), enjoy smooth auto-zoom follow + 1-tap `👁` full-cavern peek on mobile, Floating Thumbstick ↔ Oversized D-Pad switching, and 1-tap **Install** PWA offline support.
- 🌐 **Serverless WebRTC P2P Multiplayer (`js/net.js`) & EN / العربية RTL (`js/i18n.js`)** — 2P Co-op Excavation & 1v1 Crystal Race via `#p2p=` invite links with zero backend servers.

---

## 🎮 Controls

| Action | Desktop | Mobile Browser |
|---|---|---|
| **Move / Dig / Push** | `WASD` or `Arrow Keys` | Floating Thumbstick *(drag anywhere)* or 1-tap Oversized D-Pad |
| **Snap-Drill *(dig/grab without stepping)*** | `Shift + Direction` | Tap or Hold **⚡ SNAP DRILL** + Direction |
| **Bot Overdrive Super** | `F` | **⚡ SUPER** button |
| **Chrono-Rewind (3s)** | `Z` or `Backspace` | **⏪ REWIND** button |
| **Place Seismic Charge** | `Space` | **🧨 CHARGE** button |
| **Instant Retry / Levels / Peek** | `R` / `L` | **↻ RETRY** / `☰` / **`👁` Peek** |

---

## 🛠️ Local Development & QA

Zero npm dependencies — only Node.js is required:

```powershell
npm start   # Local & LAN server (http://localhost:3000)
npm test    # 45 automated unit tests
npm run qa  # 11-shot headless Chrome CDP visual QA (0 console errors)
npm run build
```

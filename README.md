<div align="center">

# STARFRONT: EVO

**Three-lane space fleet tug-of-war strategy game with 36 branching starship evolutions, modular command bays, orbital super weapons, multi-slot campaign saves, and a live QA sandbox.**

![React](https://img.shields.io/badge/React-19-149eca?style=flat-square&logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178c6?style=flat-square&logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-6.2-646cff?style=flat-square&logo=vite&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-06b6d4?style=flat-square&logo=tailwindcss&logoColor=white)
![HTML5 Canvas](https://img.shields.io/badge/Renderer-Canvas_2D-000000?style=flat-square)
![License](https://img.shields.io/badge/License-MIT-93f1f7?style=flat-square)

<br />

<img src="docs/screenshots/title-screen.png" alt="Starfront: Evo Title Screen & Campaign Save Slots" width="900" />

</div>

---

## Overview

**STARFRONT: EVO** is a real-time 2D three-lane fleet tug-of-war strategy game built from the ground up with React 19, TypeScript, Tailwind CSS v4, custom HTML5 Canvas 2D vector ship & VFX rendering, and zero-dependency Web Audio synthesized SFX.

Command six specialized starship classes across Top, Mid, and Bot orbital lanes, manage reactor energy scaling during combat, evolve your hangar along branching **Apex A / Apex B** hull trees, equip fused Command Modules, and break enemy strongholds across three hostile star sectors.

---

## Screenshots

<table>
  <tr>
    <td width="50%">
      <strong>Star Map & Boss Operations</strong><br />
      <sub>15 stages across 3 sectors plus Endless Frontier gauntlet, enemy signature previews, and tactical fleet power briefings.</sub><br /><br />
      <img src="docs/screenshots/star-map.png" alt="Star Map and Tactical Briefing" />
    </td>
    <td width="50%">
      <strong>Branching Fleet Evolution Matrix</strong><br />
      <sub>36 evolved hulls across 6 classes (Tier 1 &rarr; Tier 2 &rarr; Branch A / Branch B through Apex Tier 4).</sub><br /><br />
      <img src="docs/screenshots/fleet-evolution.png" alt="Branching Fleet Evolution Tree" />
    </td>
  </tr>
  <tr>
    <td colspan="2">
      <strong>Real-Time Three-Lane Battle & Live Admin Sandbox</strong><br />
      <sub>Vector-rendered fleets, orbital beams, reactor energy management, and an interactive F9 / ` QA sandbox drawer.</sub><br /><br />
      <img src="docs/screenshots/battle-sandbox.png" alt="Three-Lane Battle HUD and Admin Sandbox Drawer" />
    </td>
  </tr>
</table>

---

## Core Features

- **Three-Lane Tactical Combat** — Deploy starships dynamically into **TOP**, **MID**, **BOT**, or **AUTO** lanes, upgrade your in-battle Reactor (Lv. 1–6), toggle **1x / 2x** simulation speed, and shatter the enemy Stronghold before your Mothership falls.
- **36-Hull Branching Evolution Tree** — Unlock and level 6 distinct ship classes (`Scout`, `Fighter`, `Corvette`, `Frigate`, `Support`, `Gunship`). Each class advances from Tier 1 &rarr; Tier 2 &rarr; splits into specialized **Branch A** or **Branch B** paths at Tier 3 and **Apex Tier 4**.
- **15 Campaign Operations + Endless Mode** — Battle through Sector I (*Scrap Belt* — Rust Raiders), Sector II (*Crimson Nebula* — Bio-Swarm), and Sector III (*Obsidian Core* — Imperial Star Armada) to earn up to **45★**, then push your limit in **∞ Endless Frontier**.
- **Command Module Grid** — Customize 5 active Mothership bays across **12 module templates** and **4 rarity tiers** (`Common`, `Rare`, `Epic`, `Legendary`) with Credits-based level upgrades and 3-to-1 rarity fusion.
- **Mothership Systems & Super Weapons** — Upgrade persistent **Hull**, **Defense Turret**, and **Energy Core** systems alongside three active orbital skills: **Orbital Ion Beam** (`Z`), **EMP Shockwave** (`X`), and **Fleet Overdrive** (`C`).
- **3-Slot Campaign Save Profiles** — Maintain three independent local profiles (`localStorage`) displaying last-played timestamp, cumulative playtime, Stage/Star level %, Evolution % (`X/36`), and fleet power, with inline rename, copy-to-slot, and reset controls.
- **Built-In Admin & QA Control Panel (`F9` or `` ` ``)** — Accessible from the Title Screen, Hangar, and live Battle as a modal or side sandbox drawer (`Levels`, `Fleet`, `Skills`, and `Battle` tabs) supporting presets, resource grants, full evolution unlocks, **God Mode**, **Infinite Energy**, **0s Cooldown**, instant super weapon firing, and arbitrary ally/enemy/boss lane spawning.

---

## Fleet Evolution Matrix

Every starship class starts at Tier 1, unifies at Tier 2, and forks into two distinct **Tier 3 &rarr; Apex Tier 4** combat doctrines:

| Class | Tier 1 (Base) | Tier 2 (Unified) | Branch A (Tier 3 &rarr; Apex T4) | Branch B (Tier 3 &rarr; Apex T4) |
| :--- | :--- | :--- | :--- | :--- |
| **1. Scout** | Scout Drone | Twin Interceptor | Phantom Striker &rarr; **Phantom Wraith** | Swarm Carrier &rarr; **Hive Sovereign** |
| **2. Fighter** | Laser Fighter | Plasma Raider | Beam Lancer &rarr; **Hyperion Lance** | Rapid Vulcan &rarr; **Gatling Tempest** |
| **3. Corvette** | Shield Corvette | Aegis Bastion | Reflector Wall &rarr; **Citadel Mirror** | Gravity Ram &rarr; **Singularity Juggernaut** |
| **4. Frigate** | Missile Frigate | Salvo Cruiser | Cluster Bomber &rarr; **Cataclysm Barrage** | Cryo Torpedo &rarr; **Absolute Zero** |
| **5. Support** | Repair Tug | Nanite Tender | Shield Weaver &rarr; **Astral Sanctuary** | Overclock Relay &rarr; **Chrono Spire** |
| **6. Gunship** | Siege Gunship | Railgun Destroyer | Nova Dreadnought &rarr; **Supernova Titan** | Tesla Tempest &rarr; **Arc Leviathan** |

---

## Controls & Hotkeys

### In-Battle Controls
| Key | Action |
| :--- | :--- |
| `1` – `6` | Deploy Starship Class 1–6 into the active lane |
| `Q` / `W` / `E` | Target **TOP** / **MID** / **BOT** lane |
| `A` | Enable **AUTO** smart lane rotation |
| `R` | Upgrade in-battle **Reactor** (Lv. 1–6) |
| `Z` / `X` / `C` | Trigger **Orbital Ion Beam** / **EMP Shockwave** / **Fleet Overdrive** |
| `F` | Toggle **1x / 2x** simulation speed |
| `Space` | Pause / Resume battle |

### Global QA Controls
| Key | Action |
| :--- | :--- |
| `F9` or `` ` `` | Toggle **Admin & QA Control Panel** (Modal in Menu/Hangar, Side Drawer in Battle) |

---

## Tech Stack & Project Structure

- **UI & State**: React 19, TypeScript 5.8, Tailwind CSS v4, Lucide React
- **Simulation & Rendering**: Fixed-clamp delta simulation (`BattleEngine`), 60 FPS HTML5 Canvas 2D vector sprites (`shipSprites.ts`, `vfxRenderer.ts`, `spaceBackdrop.ts`), procedural Web Audio synthesizer (`audio.ts`)
- **Tooling**: Vite 6

```text
starfront-evo/
├── docs/screenshots/          # Verified UI & gameplay showcase captures
├── index.html                 # Entry HTML, Google Fonts (Epilogue / JetBrains Mono), inline SVG favicon
├── package.json               # Project manifest & scripts
├── src/
│   ├── App.tsx                # Root screen orchestrator, multi-slot state, playtime & F9 hotkey listener
│   ├── index.css              # Tailwind v4 theme tokens & custom scrollbars/utilities
│   ├── main.tsx               # React root mount
│   ├── components/            # TitleScreen, HangarLayout, StarMapView, FleetEvolutionView,
│   │                          # ModuleGridView, MothershipView, BattleHud, BattleResultModal, AdminPanel
│   ├── data/                  # Balanced specs for ships (36 nodes), stages (15 + endless), modules (12), mothership
│   ├── engine/                # battleEngine.ts, useBattleLoop.ts, audio.ts
│   ├── renderer/              # battleCanvas.tsx, ShipPreviewCanvas.tsx, shipSprites.ts, vfxRenderer.ts, spaceBackdrop.ts
│   ├── state/                 # progression.ts (unlock/evo/fusion math) & saveStore.ts (3-slot localStorage store)
│   └── types/                 # Shared TypeScript interfaces (game.ts)
└── vite.config.ts             # Vite + React + Tailwind v4 configuration
```

---

## Getting Started

### Prerequisites
- **Node.js 18+** and **npm**

### Local Development

```bash
# Clone the repository
git clone https://github.com/athysan/starfront-evo.git
cd starfront-evo

# Install dependencies
npm install

# Start the Vite development server
npm run dev
```

### Available Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Start Vite local development server with HMR |
| `npm run typecheck` | Run TypeScript static type checking (`tsc --noEmit`) |
| `npm run build` | Typecheck (`tsc -b`) and build production bundle to `dist/` |
| `npm run preview` | Preview the production build locally |

---

## License

Released under the [MIT License](./LICENSE).

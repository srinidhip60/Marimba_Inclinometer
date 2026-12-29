# MARIMBA INCLINOMETER

A precision musical physics and balance puzzle game built with **HTML5 Canvas**, **CSS3**, **Vanilla JavaScript**, and the **Web Audio API**. Styled in a midnight navy, luminous teal, and burnished gold conservatory aesthetic.

## Features

- **5 Handcrafted Campaign Levels**: Progress from a gentle 3-rail tutorial (`Dawn Calibration`) through steeper switchbacks, restricted capacities, mixed-charge puzzles, and the 6-rail, 7-node Grand Finale (`Twilight Spirit`).
- **Percussion Amphitheater Canvas (`1280×720` Logical)**: Responsive 16:9 high-DPI rendering featuring architectural arches, side galleries, sweeping volumetric teal & gold stage lighting, curved musical staffs, glowing particles, and audio-synced stage pulses.
- **Interactive Mallet-Pitch Inclinometer**: Rotating needle dial, graduated degree markings (`−30°` to `+30°`), safe angle limit bands, damped brass plumb-bob pendulum, spirit bubble, and live digital readout.
- **Interconnected Switchback Rails**: Unique rail IDs, rounded capsule geometry, traveling highlight beads, curved turn connectors, and upright angle markings.
- **Positive (Teal) & Negative (Gold) Charged Nodes**: Mouse/pointer drag-and-drop between connected rails with same-charge rail exclusion, rail-capacity checks, collision detection, and conflict warnings.
- **Load Distribution & Stability System**: Real-time balance percentage (`0–100%`), per-rail overload detection, live HUD status, and completion gating when the network is unstable or conflicted.
- **Off-Beat Acoustic Dampener**: Delta-time (`dt`) rhythm tracker with animated timing window indicators, accuracy scoring, and hit/dampened feedback.
- **Synthesized Web Audio Marimba & Percussion Music**: Procedural rosewood marimba harmonics, mallet attack, warm hall delay, original pentatonic percussion ostinato, node placement chimes, warning tones, rhythm pulses, and victory fanfares.
- **Progression, Achievements & Persistence**: Sequential level unlocking (`1 → 5`), 1–3 star ratings, best scores, performance achievements (`Virtuoso`, `Off-Beat Master`, `Steady Hand`, `Grand Finale`), and full `localStorage` persistence.
- **Live HUD & Settings**: Real-time Stage, Target, Score, Tilt, Balance/Stability, Nodes, Moves, Rhythm Accuracy, and Resonance bar, plus saved Master Volume, Music Volume, SFX/Mute, Tilt Sensitivity, Input Mode (`Hybrid` / `Keys` / `Drag`), Invert Tilt, Note Labels, Guide Arc, and Reduced Motion settings.

## Controls

| Action | Input |
| --- | --- |
| Tilt Marimba Beam | `A` / `D`, `←` / `→`, horizontal drag, or on-screen Tilt buttons |
| Perfect Strike / Hop | `Space`, `W`, `↑`, quick tap, or `Strike` button |
| Move Charged Nodes | Click/touch and drag `+` (teal) or `−` (gold) nodes to a connected rail |
| Pause / Resume | `P` or `Esc` |
| Restart Stage | `R` |

## Project Structure

```text
Marimba Inclinometer/
├── index.html                    # Main entry point & all UI screens
├── README.md                     # Project documentation
├── assets/
│   └── icons/favicon.svg         # Custom SVG icon
├── css/
│   ├── variables.css             # Midnight navy, teal & gold design tokens
│   ├── base.css                  # Reset, shell & reduced-motion rules
│   ├── components.css            # Buttons, panels, sliders, toggles & badges
│   └── screens.css               # Responsive layouts for Menu, HUD & overlays
└── js/
    ├── main.js                   # Application bootstrap
    ├── config/
    │   ├── constants.js          # Physics, scoring, colors & default settings
    │   └── levels.js             # Level definitions, scales & star thresholds
    ├── audio/
    │   └── marimbaAudio.js       # Procedural Web Audio marimba & percussion BGM
    ├── core/
    │   ├── storage.js            # localStorage persistence (unlocks, scores, settings)
    │   ├── stateMachine.js       # 6-state FSM (MENU, LEVEL_SELECT, GAMEPLAY, PAUSED, VICTORY, GAME_OVER)
    │   ├── input.js              # Unified keyboard, pointer & touch input
    │   └── particles.js          # Acoustic ripples, sparks, popups & ambient motes
    ├── game/
    │   ├── entities.js           # Marimba bars, mallet pearl, gems & angle gates
    │   ├── rails.js              # Interconnected switchback rails & drawing helpers
    │   ├── nodes.js              # Charged nodes, validation & collision detection
    │   ├── stability.js          # Load distribution, capacity & balance math
    │   ├── dampener.js           # Off-beat acoustic dampener rhythm tracker
    │   ├── physics.js            # Inclined-plane & pendulum physics
    │   ├── amphitheater.js       # Animated amphitheater canvas backdrop
    │   ├── inclinometer.js       # Rotating mallet-pitch inclinometer dial
    │   ├── renderer.js           # High-DPI 1280×720 Canvas renderer
    │   └── engine.js             # Main simulation loop & state orchestrator
    └── ui/
        ├── menuScene.js          # Interactive menu chime helper
        └── uiController.js       # State-driven DOM UI & HUD controller
```

## Technologies

- **HTML5** & **Canvas 2D API** (DPR-scaled logical `1280×720`)
- **CSS3** (Custom Properties, Grid, Flexbox, Container Queries, backdrop-filter)
- **Vanilla JavaScript (ES6+)** — zero external frameworks or build steps
- **Web Audio API** (procedural marimba synthesis & percussion background loop)
- **Web Storage API (`localStorage`)**

## Setup & Running Locally

No build tools or package installation are required.

1. Open [index.html](index.html) directly in any modern browser (Chrome, Edge, Firefox, or Safari).
2. *(Optional)* Serve locally via any static HTTP server, for example:
   ```bash
   npx serve .
   ```
   and visit the displayed localhost URL.

# Cosmic Gems Pinball

An original 1280x800 cosmic arcade pinball game built with pure HTML5 Canvas 2D, sub-stepped 2D pinball physics, and procedural WebAudio synthesis—with zero external images, fonts, or network requests.

## Gameplay & Features

- **Landscape 1280x800 Cosmic Cabinet**: Deep-space nebula backdrop, distant spiral galaxies, twinkling starfield, metallic bezel, glowing neon rails, and telemetry side panels.
- **Ringed Planet & Star Bumpers**: 3 ringed planets (`SOLARIS`, `NEBULA`, `AZURE`) and 2 crystal star bumpers (`ICE STAR`, `NOVA STAR`) with expanding shockwaves and gem drops.
- **Wormhole Bonus & Cosmic Multiball**: Black-hole vortex at top center that warps the ball, awards `+5,000` bonus, and unleashes 2-ball **Cosmic Multiball**.
- **Nebula Loop & Comet Ramp**: Elevated neon rail tracks with alternating crossover combos (`1X`–`4X`).
- **5-Gem Drop Target Matrix & Side Gems**: Clearing all 5 center gems lights Wormhole Multiball, re-arms Ball Save, and awards `+5,000`.
- **G-E-M Rollover Lanes & Skill Shot**: Flipper-shiftable top lanes advance the score multiplier (`1X`–`5X`); hitting the blinking Skill Shot target right after launch awards `+3,000`.
- **Spring Plunger with Power Meter**: Weak launches fall back into the lane for relaunching; strong launches clear the top arch into play.
- **3-Ball Arcade Flow**: Ball Save, Extra Ball award, end-of-ball gem bonus tally, pause, mute, restart, title screen, and game-over screen.

## Controls

| Key / Input | Action |
| --- | --- |
| `Enter` | Start / Play Again |
| `Space` (hold & release) | Charge & Release Spring Plunger |
| `Left` / `Right` Arrow | Flippers & Top Lane Shift |
| `Up` Arrow | Table Nudge |
| `P` | Pause / Resume |
| `M` | Mute / Unmute WebAudio |
| `R` | Restart Game |

## Files

- `main.ts` — Node 22+ entry runner copying `game/` and `screenshots/` and generating `dossier.json` via `vendor/makefun-game.ts`.
- `vendor/makefun-game.ts` — Unmodified make.fun dossier library.
- `game/index.html` — Static entry page.
- `game/style.css` — Responsive cabinet viewport layout.
- `game/table.js` — Table walls, rails, bumpers, targets, ramps, and flippers.
- `game/physics.js` — Sub-stepped 2D physics, flipper impulse, ramp spline traversal, wormhole warp, and ball-to-ball collisions.
- `game/rules.js` — Game state, scoring, combos, stages, skill shot, ball save, bonus tally, and effects.
- `game/audio.js` — Procedural WebAudio synthesizer.
- `game/render.js` — Procedural Canvas 2D artwork, HUD, side telemetry, and overlays.
- `game/main.js` — Main loop and keyboard/pointer input controller.

## Build Dossier Locally

```bash
MAKEFUN_OUTPUT_DIR=out node main.ts
```

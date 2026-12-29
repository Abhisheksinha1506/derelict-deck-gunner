# Derelict Deck Gunner

![Concept art: Down a derelict space corridor, a pulse gun fires at drones guarding a towering warlord.](docs/concept-art.svg)

Top-down sci-fi shooter: five weapons, scarce ammo and alien-filled wrecks across three sectors.

> Inspired by an older game. It is not affiliated with or endorsed by that game's creators or rights holders.

**Play it:** https://derelict-deck-gunner.vercel.app

![derelict-deck-gunner Architecture](docs/architecture.svg)

<details>
<summary>Technical Architecture &amp; Audit Flowchart (Mermaid)</summary>

```mermaid
flowchart TB
    subgraph Entry["1. Entry & Interface (JavaScript/HTML)"]
        UI["render.js, sim.js"]
    end
    subgraph Core["2. Audited Code Modules"]
        Logic["stageOf, wall, paintDeck, deck"]
    end
    subgraph Data["3. State, Assets & Integrations"]
        Store["Stripe"]
        Audit["[AUDIT] No CI/CD workflow (.github/workflows)"]
    end
    UI -->|"Invokes / Events"| Logic
    Logic -->|"Reads / Writes"| Store
    Logic -.->|"Audit Finding"| Audit
```

</details>

## What the source told us
`design notes` enumerates exactly five weapon types: `BULLET`, `SHELL`, `MISSILE`, `MINE`, and `ENERGY`. Seven bonus items exist: `BON_HEALTH`, `BON_BULLETAMMO`, `BON_MISSILEAMMO`, `BON_ENERGYAMMO`, `BON_MINEAMMO`, `BON_BODYARMOR`, and `BON_WEAPON`. `NAMES.H` maps sprite pic IDs — enemies carry separate fire/pain/die/gore animation sets (`ENEMY1PIC=3883`, `ENEMY2PIC=1786`). Wall lo-tags are grid-based door/stairs/crusher tags.

## Features
- **5 weapon types** matching the source enums: Pulse Gun (bullet), Scattergun
  (shell spread), Seeker (homing missile), Plasma Mine (placed charge), and
  Arc Whip (piercing energy).
- **Ammo economy** per weapon class with pickups for each type — mirroring
  the six ammo bonus items in the source.
- **Bonus pickups**: medkits, body armor, ammo bundles, and a random weapon
  grant — the `BON_*` set from `design notes`.
- **3 sector missions** culminating in the Warlord Core boss fight.
- Headless-testable sim core: `game/js/sim.js` runs under Node for smoke tests.

## How to play
Open `game/index.html` in any modern browser (no build step, no dependencies).

- **WASD / Arrow keys** — move through the corridors
- **J / Z / Space / X** — fire the current weapon
- **Q / E** — cycle owned weapons
- **Enter** — start / return to title

Each sector requires eliminating all hostiles. Watch your ammo — missiles and
mines are scarce. Armor absorbs damage before health. Clear all three sectors
to win.

## Getting started

```bash
# play
open game/index.html            # macOS
# or serve statically:
python3 -m http.server -d game 8000

# verify
node game/tests/smoke.js
```

## Game content
Three hand-authored sectors — Derelict Belt, Hive Approach, and Warlord Core —
with escalating enemy mixes. Enemy AI: drones strafe and fire plasma bolts,
brutes chase and melee, the Warlord combines both at higher cadence. Projectiles
collide with walls; mines arm after a delay and detonate on proximity.

## Project structure

```
game/js/data.js    — weapons, ammo, pickups, enemies, sector maps (from source enums)
game/js/sim.js     — pure simulation core (movement, combat, AI, missions)
game/js/render.js  — canvas renderer + icon-bar HUD
game/js/game.js    — input + main loop
game/tests/smoke.js— 18 headless checks
docs/              — build plan, known issues, playtest notes
```

## Roadmap / known issues
Original sprites/audio are absent — all visuals are vector-drawn.

## Credits

- Code, art and text in this repository: the project author, with AI assistance.

## License

MIT, see [LICENSE](LICENSE). It covers this project's own code, art and text.

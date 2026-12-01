# Statblock Forge

A form-based D&D 5e creature builder for Obsidian with auto-calculation, modeled on the [tetra-cube statblock generator](https://tetra-cube.com/dnd/dnd-statblock.html).

Each creature is saved as a regular note with **Fantasy Statblocks** frontmatter, so it shows up in the bestiary automatically, and from there in **Initiative Tracker**.

```
Form → .md note (statblock: true + 5e fields) → Fantasy Statblocks bestiary → Initiative Tracker
```

## Requirements

- [Fantasy Statblocks](https://github.com/obsidian-ttrpg-community/fantasy-statblocks) v4+. In its settings, enable **Automatically Parse Frontmatter for Creatures**. If you use bestiary folders, add the Statblock Forge creature folder to them.
- [Initiative Tracker](https://github.com/obsidian-ttrpg-community/initiative-tracker) (optional).

## Usage

- Ribbon icon or the command **Statblock Forge: New creature**.
- To edit a creature, open its note and run **Edit creature in current note**, or use the file context menu.
- The form's source data is stored under the `forge` frontmatter key. The note body and your own keys (`image`, `layout`, …) are left untouched.

### Auto-calculation (every value can be overridden)

Ability modifiers, proficiency bonus and XP from CR, HP from hit dice (die size by creature size), AC from armor type (+shield), saving throws and skills (proficiency / expertise), passive Perception, initiative modifier (`modifier`, used by Initiative Tracker).

### Text codes in abilities

| Code | Result |
|---|---|
| `[MON]` / `[MONS]` | short name / plural |
| `[STR]` | modifier, `+3` |
| `[STR ATK]` | attack bonus (mod + PB) |
| `[STR SAVE]` | save DC (8 + mod + PB) |
| `[STR 2D6]` | `10 (2d6 + 3)` |
| `[2D6]` | `7 (2d6)` |
| `[DEX ATK + 1]` | any code with an adjustment |

## Building

```
npm install
npm test
npm run build
```

GitHub Actions builds the plugin on every push. `main.js`, `manifest.json` and `styles.css` are in the `statblock-forge` artifact on the run page. Pushing a tag creates a release, which lets you install the plugin with BRAT.

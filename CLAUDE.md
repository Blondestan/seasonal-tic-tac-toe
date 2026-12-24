# Seasonal tic-tac-toe

A static Three.js and TypeScript game. No framework, server, storage or network requests. Dave's personal page links to it in the same tab, and its "Main page" link leads back. It must also keep working in `<iframe sandbox="allow-scripts">`.

## Commands

- `npm run dev`, `npm run build`, `npm run lint`, `npm test`, `npm run test:tools`, `npm run test:e2e`
- `python3 tools/generate_southern_zones.py` refreshes the time zones south of the equator (needs `/usr/share/zoneinfo`).
- `npm run layouts` after changing `tools/generate_layouts.py`. Commit the JSON it writes, because CI compares them.
- If Playwright's own browser is missing, set `CHROMIUM_PATH` to an installed Chromium.

## Structure

- `src/game`: `rules`, `opponent` and `match` are pure logic. `game.ts` connects everything.
- `src/world`: the 3D scene. `model.ts` bakes low-poly parts, `props.ts` holds scenery, `themes.ts` holds colours.
- `src/world/terrain.ts`: ground heights and island shores. `characters.ts` holds the player, the boat and the rivals.
- `src/season.ts`: the season from the address, or from the month and hemisphere.
- `src/ui`: the scroll and the nine real buttons that lie over the 3D plots.
- `src/words.ts`: all seasonal text.

## Rules

- Season months, fonts and palettes match the personal page (`Blondestan/Blondestan.github.io`). Change both together.
- Scenery variety comes from the Python generator. To add a prop, write a builder in `props.ts` and name it in a recipe.
- Keep the content security policy in `vite.config.ts` strict. No inline scripts or styles, HTML parsing, outside hosts or storage.
- Treat address options as hostile. Compare them with a fixed list.
- Sandboxed frames never submit forms, so use plain buttons.
- Every bug fix comes with a test that fails without it. Don't duplicate code.
- Pin GitHub Actions to commit hashes. Use small commits with clear messages.

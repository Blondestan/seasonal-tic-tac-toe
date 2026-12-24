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
- `src/daylight.ts` and `src/world/lighting.ts`: the light for the time of day, with the same rules and values as the personal page. Preview with `?time=21:30`.
- `src/world/lamps.ts` bakes lamp light into shapes when it first gets dark. `nightlights.ts` holds the lanterns of each season.
- `src/ui`: the scroll and the nine real buttons that lie over the 3D plots.
- `src/words.ts`: all seasonal text.

## Rules for this project

- Season months, fonts and palettes match the personal page (`Blondestan/Blondestan.github.io`). Change both together.
- Scenery variety comes from the Python generator. To add a prop, write a builder in `props.ts` and name it in a recipe.
- Keep the content security policy in `vite.config.ts` strict. No inline scripts or styles, HTML parsing, outside hosts or storage.
- Treat address options as hostile. Compare them with a fixed list.
- Sandboxed frames never submit forms, so use plain buttons.

## Dave's standing rules

The same in all four repositories. Change them together.

- One look: the season picks the scenery, the scroll and the colours. New projects get names without a season.
- Every feature gets tests, and every bug fix a test that fails without it. All of them run in CI.
- Check every change for security problems. Never commit private details such as a phone number, a home or email address, or a key.
- Before publishing a larger change, have separate agents review the code, try to break it and judge the design.
- Every push to `main` is tested and then goes live. Never skip a failing check. Pin GitHub Actions to a commit and give each job only the permissions it needs.
- Don't duplicate code. Keep it clean, and keep pages fast on a phone.
- Save cost: Python scripts for whatever can be generated, small models for simple work.
- Small commits with short messages in the imperative.
- Dave's copy is in `D:\Programiranje\seasonal-tic-tac-toe`. Bring it up to date after publishing; don't ask Dave to pull.
- Keep this file short and true. Update it in the commit that changes what it describes.

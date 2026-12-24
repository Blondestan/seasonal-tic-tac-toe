# Seasonal tic-tac-toe

A 3D tic-tac-toe game that changes with the seasons. You walk through a spring meadow, sail between summer islands, harvest an autumn vineyard or ski through a snowy Christmas, and try to get three in a row.

You can play against an easy opponent, an unbeatable one, or a friend on the same device. It works with a mouse, touch or keyboard, and falls back to a plain board when 3D is unavailable.

## Run it

You need Node.js 22.13 or newer. Python 3 is only needed to change the scenery.

```sh
npm ci
npm run dev
```

## Address options

| Option | Values | Without it |
| --- | --- | --- |
| `season` | `spring`, `summer`, `autumn`, `winter`, `auto` | `auto`, which follows the month and the hemisphere of the device's time zone |
| `time` | A time such as `21:30` | Follows the clock, so winter days get dark early |
| `layout` | `0`, `1`, `2` | A random layout on each visit |

## Tests

```sh
npm run lint
npm test                          # rules, opponent, seasons
npm run test:tools                # scenery generator
npx playwright install chromium   # once
npm run test:e2e                  # the built game in a real browser
```

## Publishing

Every push to `main` runs all checks, and then publishes to GitHub Pages if they pass. To switch publishing on, make the repository public, open **Settings > Pages** and choose **GitHub Actions** as the source. Then run the **Test and deploy** workflow once from the **Actions** tab.

The build is a folder of static files with relative paths, so any static host can serve `dist/`.

## Security

The game has no server, accounts, storage or network requests. A content security policy in the page blocks inline scripts and everything from other hosts. The game can be embedded with `<iframe sandbox="allow-scripts">`.

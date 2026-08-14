# template-gambo-starter-ts

A starter template for building games with Gambo. Based on Phaser 3 + TypeScript,
bundled with Vite, styled with Tailwind, and tested with Vitest.

## Controls (Level1)

- `A` / `D` or `←` / `→` — move
- `Space` / `W` / `↑` — jump
- Reach the right edge of the level to complete it
- Falling out of bounds costs a life / ends the level

## Development

```bash
npm install
npm run dev       # start Vite dev server on port 8080
npm run build     # production build
npm run test      # run Vitest tests
```

## Project structure

- `src/main.ts` — game bootstrap, config, scene registration
- `src/scenes/` — Preloader, TitleScreen, level scenes, and UI overlay scenes
- `src/utils.ts` — shared helpers (scaling, colliders, triggers, DOM UI)
- `src/LevelManager.ts` — level order and navigation
- `public/assets/asset-pack.json` — asset manifest loaded by the Preloader

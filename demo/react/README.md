# React + TS + Vite

React has no `?use` / `?view` loader, so this demo reaches the sprite through
`virtual:spritemap` and a small `Icon` component (`src/Icon.tsx`), typed by the
`Icons` union the plugin generates.

## Setup

> You need to build the project before using the demo. To do that, run `pnpm build` at the root of the project and after run the following commands in the `demo/react/` folder.

### Development

```bash
pnpm dev
```

### Building

To create a production version of your app:

```bash
pnpm build
```

You can preview the production build with `pnpm preview`.

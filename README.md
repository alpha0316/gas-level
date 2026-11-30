# Gas Level

A one-screen app that shows how much cooking gas is left in a 12 kg cylinder, then lets the customer order or schedule a refill.
Built with React 18, TypeScript and Vite. The cylinder is drawn in three.js.

## Run it

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # production files go to dist/
npm run preview    # serve dist/ locally
```

To view it on a phone on the same Wi-Fi, run `npm run dev` and open the `Network` URL it prints.
Phones only share motion over **https**. To test tilt, run `npm run dev:phone`, open its `https` Network URL, accept the self-signed certificate warning, then tap **Turn on motion** (iPhone).

## Deploy

- **Vercel:** import the repo, or run `npx vercel` in this folder. Use a lowercase project name such as `gas-level`. Vercel detects Vite: the build command is `npm run build` and the output is `dist`.
- **Netlify:** `netlify.toml` is included. Drag the `dist` folder onto app.netlify.com/drop, or connect the repo.
- **Any static host:** upload the contents of `dist/`. Paths are relative (`base: './'`), so a subfolder works too.

## Where things are

| Path | What it does |
| --- | --- |
| `src/App.tsx` | Screen layout, the level state, the full view and which sheet is open |
| `src/engine/cylinder.ts` | three.js scene: glass, valve, liquid shader, slosh and bubbles. Typed `CylinderEngine` interface on top |
| `src/components/Cylinder.tsx` | Mounts the engine on a canvas. Handles resize, pauses off-screen, eases toward the level |
| `src/components/ExpandedCylinder.tsx` | The full view: grows out of the card, shrinks back, swipe down to close |
| `src/components/Cards.tsx` | Usage slider, This Week bars, kg per day gauge |
| `src/sheets/` | Bottom sheet shell, Order, Schedule, Help, and the Done confirmation |
| `src/lib/gas.ts` | Capacity, price, usage maths and date formats (Tue 1 Dec 2026) |
| `src/lib/tilt.ts` | Phone tilt, drag-to-tilt with a spring back, and the iOS permission |

Prices and capacity are constants at the top of `src/lib/gas.ts` (12 kg, ₵31.25 per kg, ₵10 delivery). Swap them for real API data when you connect a backend.

## Layout

On phones the app fills the screen and respects the notch and home bar.
From 600 px wide it sits in a centred, rounded column, so it also reads well on a laptop.
# gas-level

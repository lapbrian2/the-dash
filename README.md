# The Dash

Developer command center with 3D commit terrain visualization, activity charts, and live WebSocket data.

## Quick Start

```bash
npm install
npm start
# Open http://localhost:8093
```

## What's Included

- **3D Commit Terrain** — Three.js visualization of your git activity. Bars rise with commit count, glow red at peak days. Mouse tracking moves the camera.
- **Activity Chart** — 30-day bar chart with tooltips showing date and count.
- **Project Cards** — Left panel for your active projects.
- **Action Tiles** — Right panel for quick-launch workflows (hook up your own prompts).
- **Live Data** — WebSocket pushes fresh git data every 30 seconds.
- **Count-Up Animations** — Stats animate when they change.
- **Demo Fallback** — Works without a git repo using generated sample data.

## Customization

### Projects
Edit the `PROJECTS` array in `index.html` to list your own repos.

### Actions
Edit the `ACTIONS` array to define your workflow tiles. Each tile can trigger whatever you want — terminal commands, prompts, URLs.

### Colors
All colors are CSS custom properties in `:root`. Change `--accent` from red to whatever suits you.

### Data Source
`server.js` reads git log from the current working directory. Point it at your monorepo or change `cwd` in `getGitData()`.

## Stack

- Single `index.html` (~400 lines) — no build step
- Three.js r128 via CDN
- Express + WebSocket server
- Vanilla JS, no framework

## License

MIT — do whatever you want with it.

# Squiggle

A hand-drawn style whiteboard that runs entirely in your browser. Sketch diagrams, annotate ideas, and share a board with a single link. No account, no server, nothing uploaded.

<!-- Add a screenshot here: ![Squiggle screenshot](docs/screenshot.png) -->

> Squiggle is a learning project inspired by [Excalidraw](https://excalidraw.com). It is not affiliated with Excalidraw.

## Features

**Drawing**

- Rectangle, diamond, ellipse, line, arrow, freehand pencil and text
- Hand-drawn look powered by rough.js, with adjustable sloppiness
- Smooth, pressure-style pencil strokes
- Eraser that previews what it will remove before you let go

**Editing**

- Select, move and delete, with Shift+click multi-select and Select all
- Resize and rotate handles (Shift keeps proportions and snaps rotation to 15°)
- Draggable endpoints for lines and arrows
- Style panel: stroke color, background, stroke width, sloppiness and opacity
- Undo and redo for every action (last 100 steps)

**Canvas**

- Infinite canvas: pan with Space + drag, middle mouse, the hand tool or the scroll wheel
- Zoom toward the cursor (10% to 3000%), zoom to fit
- "Scroll back to content" button with a smooth glide when you wander off

**Saving and sharing**

- Autosave to your browser's local storage
- Save and open boards as `.json` files
- Export as PNG
- Share link: the whole board is stored inside the link
- Opening a shared link asks before it replaces your board, and offers back-up options first

**Command palette** (`Ctrl/Cmd + K`): a searchable list of every command and shortcut. Click one, or press Enter, to run it.

## Getting started

**Requirements:** Node.js 20 or newer and npm.

```bash
git clone https://github.com/ratnesh2507/Squiggle.git
cd Squiggle
npm install
npm run dev
```

Open the URL Vite prints (usually http://localhost:5173).

| Script              | What it does                                        |
| ------------------- | --------------------------------------------------- |
| `npm run dev`       | Start the dev server with hot reload                |
| `npm run build`     | Type-check and create a production build in `dist/` |
| `npm run preview`   | Serve the production build locally                  |
| `npm run typecheck` | Type-check without building                         |
| `npm run lint`      | Run ESLint (this also enforces the import layering) |
| `npm test`          | Run the unit tests (Vitest)                         |

If something looks stale after a big edit, restart the dev server and hard-refresh the page (Ctrl+Shift+R). Hot reload can keep old modules alive.

## Using Squiggle

Press a key to pick a tool, then drag on the canvas.

| Key | Tool       | Key | Tool   |
| --- | ---------- | --- | ------ |
| `V` | Select     | `A` | Arrow  |
| `H` | Hand (pan) | `L` | Line   |
| `R` | Rectangle  | `P` | Pencil |
| `D` | Diamond    | `T` | Text   |
| `O` | Ellipse    | `E` | Eraser |

Useful extras: `Ctrl+Z` undo, `Ctrl+Shift+Z` redo, `Delete` remove, `Ctrl+A` select all, `Ctrl+S` save, `Ctrl+O` open, `Shift+1` zoom to fit, `Ctrl+K` command palette.

The full list is in [docs/SHORTCUTS.md](docs/SHORTCUTS.md), and the command palette shows it in the app.

### Sharing a board

1. Click **Share** and copy the link.
2. Send it to someone.
3. When they open it, Squiggle asks whether to load your board over theirs. They can back up their own board first (Save to disk or Export as image) before choosing **Replace my content**.
4. If their board is empty, your board loads straight away.

**How this works, and what to know about privacy:** the board is compressed into the part of the link after `#`. Browsers never send that part to a server, so nothing is uploaded anywhere. The flip side is that **anyone who has the link can read the whole board**, and very large boards (long pencil sessions) make very long links that some chat apps cut off. For those, use **Save to disk** and send the file instead.

## Tech stack

| Area             | Choice                                                                  |
| ---------------- | ----------------------------------------------------------------------- |
| UI and build     | React, TypeScript, Vite                                                 |
| Drawing          | HTML Canvas 2D                                                          |
| Hand-drawn style | [rough.js](https://roughjs.com)                                         |
| Pencil strokes   | [perfect-freehand](https://github.com/steveruizok/perfect-freehand)     |
| State            | [Zustand](https://zustand-demo.pmnd.rs)                                 |
| Share links      | [lz-string](https://github.com/pieroxy/lz-string)                       |
| Styling          | Tailwind CSS                                                            |
| Icons            | lucide-react                                                            |
| Font             | Caveat (SIL Open Font License) via [Fontsource](https://fontsource.org) |

There is no backend.

## Project structure

```
src/
├── canvas/      Canvas component, render loop, pointer interaction
├── math/        Coordinates, geometry, hit-testing, handles, viewport
├── elements/    Creating, transforming and measuring elements
├── store/       Zustand stores: board state, history, UI, text editing
├── share/       Link encoding, decoding and validation
├── export/      JSON and PNG import and export
├── commands/    Command registry used by the palette and shortcuts
├── components/  Toolbar, style panel, dialogs, palette
├── hooks/       Keyboard shortcuts, autosave, wheel guard
├── utils/       Ids, debounce, platform detection
└── storage/     localStorage autosave and the replaced-board backup
```

[ARCHITECTURE.md](ARCHITECTURE.md) explains how the pieces fit together and why. The saved data format is documented in [docs/SCENE_FORMAT.md](docs/SCENE_FORMAT.md).

## Deploying

Squiggle is a static site, so any static host works.

- **Vercel or Netlify:** build command `npm run build`, output directory `dist`.
- **GitHub Pages:** set `base: "/Squiggle/"` in `vite.config.ts` (use your repository name), build, and publish `dist/`. Share links use the page's own address, so they work on whatever URL you deploy to.

## Browser support

Current versions of Chrome, Edge, Firefox and Safari. Squiggle needs Pointer Events, `Path2D` and the CSS Font Loading API. Copying the share link needs a secure context (HTTPS or localhost).

## Known limitations

- Pencil strokes use simulated pressure, not real pen pressure (that would need a third value per point in the saved format).
- There is no drag-to-select box or group resize, and no copy and paste yet.
- Everything lives in your browser. Clearing site data erases the autosaved board, so save important boards to a file.

See [docs/ROADMAP.md](docs/ROADMAP.md) for known issues and planned work.

## Documentation

- [ARCHITECTURE.md](ARCHITECTURE.md): how the app is built
- [docs/SCENE_FORMAT.md](docs/SCENE_FORMAT.md): the board data format, share link format and validation rules
- [docs/SHORTCUTS.md](docs/SHORTCUTS.md): every shortcut and modifier
- [docs/ROADMAP.md](docs/ROADMAP.md): known issues and ideas

## Acknowledgements

Inspired by [Excalidraw](https://excalidraw.com). Built with rough.js, perfect-freehand, Zustand, lz-string and the Caveat font.

## License

No license has been chosen yet. Add a `LICENSE` file and replace this section (MIT is a common choice for personal projects).

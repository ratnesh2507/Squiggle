# Architecture

This document explains how Squiggle is put together and why. For the data format see [docs/SCENE_FORMAT.md](docs/SCENE_FORMAT.md).

## Contents

1. [Overview](#1-overview)
2. [Code layout and layering](#2-code-layout-and-layering)
3. [Core concepts](#3-core-concepts)
4. [State](#4-state)
5. [Rendering](#5-rendering)
6. [Interaction](#6-interaction)
7. [Hit-testing and handles](#7-hit-testing-and-handles)
8. [Resize and rotate math](#8-resize-and-rotate-math)
9. [Undo and redo](#9-undo-and-redo)
10. [Text editing](#10-text-editing)
11. [Persistence](#11-persistence)
12. [Sharing](#12-sharing)
13. [Commands and shortcuts](#13-commands-and-shortcuts)
14. [Security model](#14-security-model)
15. [Design decisions](#15-design-decisions)
16. [Extending Squiggle](#16-extending-squiggle)

## 1. Overview

Squiggle is a single-page, client-only app. React draws the interface (toolbar, panels, dialogs). The drawing itself is **not** React: it is imperative code that paints onto one full-screen `<canvas>`.

```
 pointer / keyboard events
          │
          ▼
 pointerHandlers.ts ──► Zustand store ──► subscribe ──► requestAnimationFrame ──► renderScene
 (interaction logic)    (elements, camera)                                        (paints canvas)
          │                    ▲
          └── history, text editing, UI stores
```

The goals that shaped the design:

- **Fast drawing:** dragging a shape updates the store dozens of times a second, so the canvas redraws outside React's render cycle.
- **One source of truth:** the board is a plain data structure (the _scene_). Saving, undo, export and sharing all work on that same structure.
- **Safe loading:** anything that comes from outside (localStorage, files, links) is validated before it can touch the app.

## 2. Code layout and layering

```
src/
├── main.tsx, App.tsx, index.css
├── types.ts            All shared types (SketchElement, Scene, ToolType, Camera)
├── constants.ts        Limits, defaults, tool shortcuts, font
├── utils/              id.ts, debounce.ts, platform.ts
├── math/
│   ├── coords.ts       screenToWorld, worldToScreen, zoomAtPoint
│   ├── geometry.ts     Bounds, rotation, segment distance, point-in-polygon
│   ├── hitTest.ts      Which element is under a point
│   ├── handles.ts      Resize/rotate/endpoint handle positions and cursors
│   ├── viewport.ts     Viewport bounds, off-screen test, fit and center cameras
│   └── gesture.ts      pinchCamera: two-finger pinch and pan
├── elements/
│   ├── newElement.ts   Factories for each element kind
│   ├── mutateElement.ts  normalizeShape, setLinearEnd, finalizeFreeDraw
│   ├── transform.ts    resizeElement (with flipping), getRotatedAngle, moveLinearPoint
│   ├── freedraw.ts     perfect-freehand outline to a cached Path2D, decimatePoints
│   └── text.ts         measureText
├── store/
│   ├── useStore.ts     Main store: elements, camera, tool, selection
│   ├── history.ts      Undo/redo (its own store)
│   ├── ui.ts           Dialog and toast state
│   ├── scene.ts        getScene, applyScene, clearCanvas, hasContent
│   ├── textEditing.ts  Start, update and commit text editing
│   └── style.ts        applyStyle and which properties apply to which element
├── canvas/
│   ├── Canvas.tsx      <canvas>, frame scheduling, event wiring
│   ├── renderScene.ts  One frame: background, elements, selection
│   ├── renderElement.ts  Draws one element
│   ├── renderSelection.ts  Dashed boxes and handles
│   └── pointerHandlers.ts  Interaction state machine, wheel, double-click
├── share/              encodeScene, decodeScene, validateScene, sharedLink
├── export/             exportJson, importJson, exportPng
├── storage/            localStorage.ts
├── commands/           commands.ts (registry + shared actions)
├── hooks/              useKeyboardShortcuts, useAutosave, useWheelGuard
└── components/         Toolbar, StylePanel, TextEditor, dialogs, palette, ...
```

### Dependency rules

Imports flow one way, from the bottom of this list upward:

```
types, constants
      ↓
utils · math · elements      pure functions: no React, no store
      ↓
store                        state and the functions that change it
      ↓
canvas · share · export · storage · commands
      ↓
hooks · components
      ↓
App, main
```

The reason is testability and sanity: the rotation and hit-testing math can be reasoned about (and unit-tested) without any UI, and a UI component can never be imported by the math.

The rule is enforced by ESLint (`no-restricted-imports`, configured per folder in `eslint.config.js`), so a bad import fails `npm run lint`. The camera glide lives in `store/animateCamera.ts` because it reads and writes the store.

## 3. Core concepts

### World space and screen space

Elements live in **world coordinates**. Panning and zooming only change the **camera**; they never touch elements. The camera is `{ scrollX, scrollY, zoom }` and the mapping is:

```
screen = world × zoom + scroll
world  = (screen − scroll) / zoom
```

`math/coords.ts` has the only implementations (`screenToWorld`, `worldToScreen`). Every pointer position goes through `screenToWorld` first.

Sizes that should look constant on screen (handle size, hit tolerance, selection padding) are stored in screen pixels and **divided by zoom** when used in world space.

### Elements

Every element shares a base: `id`, `type`, `x`, `y`, `width`, `height`, `angle`, style fields, `seed`, `isDeleted`. Details:

- **Rotation** is stored as `angle` (radians) around the center of the element's bounds. The element itself is stored unrotated; rotation is applied when drawing, and undone for the pointer when hit-testing.
- **`points`** (lines, arrows, pencil strokes) are relative to `x, y`, so moving an element only changes `x, y`.
- **Bounds** for shapes come from `width/height`; for lines and strokes they are computed from `points` (`getElementBounds`).
- **`seed`** is passed to rough.js so the wobble of a shape is identical on every redraw.
- **`isDeleted`** is a soft delete. Deleting, erasing and clearing all set the flag, which is what makes undo trivial.
- **Immutability:** elements and the `elements` array are never mutated in place. Every change creates new objects. Undo snapshots, React updates and the freehand cache all depend on this.

## 4. State

There are three Zustand stores plus one piece of module-level state.

| Store        | Holds                                                                                                                          | Persisted? |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------ | ---------- |
| `useStore`   | `elements`, camera (`scrollX/scrollY/zoom`), `viewBackgroundColor`                                                             | Yes        |
| `useStore`   | `activeTool`, `selectedElementIds`, `draggingElement`, `erasingIds`, `editingText`, `isPanning`, `isSpaceHeld`, `currentStyle` | No         |
| `useHistory` | `past`, `present`, `future` snapshots of `elements`                                                                            | No         |
| `useUI`      | `incoming` (link/file waiting for a choice), `linkError`, `shareOpen`, `paletteOpen`, `toast`                                  | No         |

Autosave, JSON export and share links only serialize the persisted part (see `getScene()` in `store/scene.ts`).

**Interaction state is not in a store.** The current pointer interaction (`idle`, `drawing`, `moving`, ...) lives in a module variable in `pointerHandlers.ts`. It changes on every mouse move and nothing in React needs to re-render because of it. Anything the UI does need to know (for example `isPanning` for the cursor) is mirrored into the store deliberately.

## 5. Rendering

```
store change ──► schedule() ──► requestAnimationFrame ──► draw() ──► renderScene()
```

`Canvas.tsx` subscribes to the store. A change only _schedules_ a frame; many changes in one frame produce one redraw. React is not involved in drawing.

### One frame (`renderScene.ts`)

1. Reset the transform and fill the background in raw device pixels.
2. Apply the camera and device-pixel-ratio in one matrix:
   `setTransform(dpr·zoom, 0, 0, dpr·zoom, dpr·scrollX, dpr·scrollY)`.
3. Draw every live element that touches the viewport (plus a margin), in world coordinates and array order (later = on top). Each element is drawn inside a `try/catch`, so one bad element cannot stop the others.
   - Elements under the eraser are drawn at 25% opacity as a preview.
   - The text currently being edited is skipped (the `<textarea>` shows it).
4. Draw the element that is being drawn right now (`draggingElement`).
5. Draw selection boxes and handles on top.

### Per element (`renderElement.ts`)

Rotation is applied around the bounds center, then a `switch` on `type`:

- **rectangle / ellipse / diamond:** rough.js shapes (diamond is a polygon). Fill uses rough's hachure style when a background is set, or a plain solid fill when the shape is larger than `HACHURE_MAX_EXTENT` (hachure lines are expensive).
- **line / arrow:** a rough.js line; the arrowhead is two extra short lines at the end point.

rough.js drawings are generated once and cached (`renderElement.ts`). They are built in the element's local space, so moving never invalidates them; shapes are keyed by size and style, lines and arrows by their `points` array.

- **freedraw:** `perfect-freehand` turns the points into an outline polygon, which is built into a `Path2D` and **filled** (that is what gives variable thickness). The path is cached in a `WeakMap` keyed by the `points` array, so moving a stroke reuses it.
- **text:** `fillText` per line, using the Caveat font.

### Selection overlay (`renderSelection.ts`)

Drawn in world space with every size divided by zoom. One selected element gets resize handles (corners only for text), a rotation handle above the box, or for lines and arrows two endpoint handles. Several selected elements get only dashed boxes.

## 6. Interaction

All pointer logic is in `canvas/pointerHandlers.ts` as a small state machine:

```mermaid
stateDiagram-v2
    [*] --> idle
    idle --> panning: hand tool, Space, middle mouse
    idle --> drawing: shape / line / arrow / pencil tool
    idle --> erasing: eraser tool
    idle --> moving: select tool, press on an element
    idle --> resizing: select tool, press on a resize handle
    idle --> rotating: select tool, press on the rotate handle
    idle --> editingPoint: select tool, press on a line endpoint
    panning --> idle: pointer up
    drawing --> idle: pointer up (commit) or Esc (discard)
    erasing --> idle: pointer up (delete) or Esc (restore)
    moving --> idle: pointer up (commit) or Esc (put back)
    resizing --> idle: pointer up or Esc
    rotating --> idle: pointer up or Esc
    editingPoint --> idle: pointer up or Esc
```

Points worth knowing:

- **Pointer capture** is set on the canvas on pointer down, so the release is always received even if the cursor leaves the window.
- **Dead zone:** a press only becomes a move after 3 screen pixels, so a plain click never nudges a shape.
- **Commit points:** the store is updated continuously while dragging, but history is committed once, on pointer up. One drag is one undo step.
- **Cancel:** `cancelInteraction()` aborts whatever is in progress and restores the original element (for moves, resizes and rotations). It is triggered by Escape and by switching tools mid-drag.
- **Safety net:** `pointermove` with no buttons pressed means the drag is over (the release was missed), so the interaction is cancelled.
- **Hover cursor:** set directly on the canvas element (not through React) so hovering never re-renders anything.
- **Wheel:** attached natively with `{ passive: false }` so `preventDefault` can stop browser zoom. Ctrl/Cmd + wheel (and trackpad pinch) zooms toward the cursor; a plain wheel pans. `useWheelGuard` cancels Ctrl/Cmd + wheel everywhere else, so the page never zooms over the panels.
- **Touch:** fingers are tracked in a map. A second finger cancels whatever the first started and switches to a two-finger pinch and pan (`math/gesture.ts`); a third finger is ignored.
- **Pencil:** coalesced pointer events are used, so fast strokes keep every sample.
- **After drawing a shape, line or arrow,** the new element is selected and the tool returns to Select. The pencil stays active for repeated strokes.

## 7. Hit-testing and handles

`math/hitTest.ts` answers "which element is under this world point?", checking from the top of the stack down.

1. Un-rotate the pointer around the element's center, so every test is axis-aligned.
2. Test by type:
   - **Unfilled rectangle, ellipse, diamond:** only near the outline, like Excalidraw. Filled shapes respond anywhere inside.
   - **Line, arrow, pencil:** distance to the segments (`distanceToSegment`), plus half the stroke width for pencil.
   - **Text:** its bounding box.
3. Tolerance is `HIT_THRESHOLD / zoom`, so it is 6 screen pixels at any zoom.

`math/handles.ts` provides handle positions in the element's local frame and `getHandleAt`. It is checked before element hit-testing, so handles win over the element underneath. Resize cursors rotate with the element.

The eraser uses the same hit-test, and samples points along the whole path between mouse events so fast swipes do not skip elements.

## 8. Resize and rotate math

`elements/transform.ts`. Resizing a rotated shape is done in the shape's own frame, so the opposite side stays still on screen:

1. Rotate the pointer into the element's unrotated frame (`-angle` around the old center).
2. Subtract the _grab offset_ (how far inside the handle padding you grabbed), so the shape does not jump.
3. Move only the dragged edges. Dragging an edge past the opposite one flips the element over it (strokes and lines are mirrored); otherwise it stops at a minimum size. Text and Shift-resized corners do not flip.
4. For corners with Shift (and always for text), scale uniformly. Text also scales `fontSize` and is re-measured.
5. Take the new center, rotate it back by `+angle` around the **old** center, and recompute `x, y` from it.
6. Lines and strokes also remap their `points` into the new box.

While a long pencil stroke (over 300 points) is being resized, a light copy with the same bounds is used so each frame stays cheap; the exact result is computed when you let go.

**Rotation** uses the change in angle between the pointer at drag start and now, so there is no jump when you grab the handle. Shift snaps to 15°.

**Line endpoints** move one end in world space (Shift snaps the angle relative to the other end), then `x, y` and `points` are recomputed so the first point is `[0, 0]`.

## 9. Undo and redo

`store/history.ts` keeps `past[]`, `present` and `future[]`, each an `elements` array.

- A snapshot is a **reference**, not a copy. This is safe because elements are never mutated.
- `commitHistory()` runs when an action **finishes**. If `elements` is the same reference as `present`, it does nothing, so no-op actions never create empty undo steps.
- Committing clears `future`. Undo and redo move references between the three slots. History is capped at 100.
- `resetHistory(elements)` is called whenever a whole board is loaded (file, link, startup), so undo can never walk back into the previous board.
- Undo and redo are ignored while an interaction is in progress.
- Selection is not part of history; after undo or redo, selected ids that no longer exist are dropped.
- Style slider drags are merged into one step with a short debounce.

## 10. Text editing

Canvas has no text input, so editing uses a floating `<textarea>`:

- `editingText` in the store holds the element, whether it is new, and the current text.
- `TextEditor.tsx` positions the textarea at `world × zoom + scroll` with a font size scaled by zoom, so it lines up with the canvas at any zoom or pan.
- While editing an existing text, the canvas skips drawing it (`hiddenElementId`), so you never see doubled text.
- **Commit** happens on blur, Escape, or Ctrl/Cmd+Enter. It is idempotent (it clears `editingText` first), so overlapping events are harmless.
  - New and non-empty: added to the board.
  - Existing and changed: updated and re-measured.
  - Empty: a new text is discarded; an existing text is deleted.
  - One undo step either way.
- A click on the canvas while the editor is open only commits. This avoids the browser moving focus after `pointerdown` and closing a freshly opened editor.
- `isTyping()` in the keyboard hook stops tool shortcuts while a textarea has focus.

## 11. Persistence

- **Autosave** (`hooks/useAutosave.ts`): a store subscription watches only the persisted fields. A change schedules a save 500 ms later (debounced); the save is also flushed when the tab is hidden or closed. It saves through `getSceneForSave()`, which also includes text that is still being typed, so closing the tab mid-edit loses nothing. When the tab regains focus it checks whether another tab saved a newer board (`takeSceneFromOtherTab`) and, if so, adopts that drawing while keeping its own pan and zoom.
- **Startup order** (`main.tsx`): load the saved board, apply it, then look at the URL hash for a shared link. The order matters because "is the board empty?" decides whether the link shows a dialog.
- **Corruption:** if the saved data fails validation, the raw text is copied to `board:scene:corrupt` and the app starts empty instead of crashing or silently overwriting it.
- Only live elements are saved; soft-deleted ones are dropped.

## 12. Sharing

Encoding (`share/encodeScene.ts`): JSON, with `isDeleted`, `fontFamily` and the camera removed and numbers rounded to 3 decimals, then lz-string `compressToEncodedURIComponent`. The result goes after `#data=`.

Decoding (`share/decodeScene.ts` + `validateScene.ts`) is the reverse, followed by full validation.

```mermaid
flowchart TD
    A["Open URL with #data=..."] --> B["decodeScene: decompress + parse"]
    B -- fails --> E["Error dialog, board untouched"]
    B --> C["validateScene"]
    C -- fails --> E
    C --> D{"Does the visitor's board have content?"}
    D -- no --> F["loadScene directly + toast"]
    D -- yes --> G["Load from link dialog"]
    G -- "Replace my content" --> F
    G -- "Cancel / Esc / backdrop" --> H["Clear hash, keep board"]
    F --> I["Fit board to window, reset history, clear hash"]
```

Details:

- The hash is parsed by hand (`#data=` prefix) because `URLSearchParams` would turn the `+` characters lz-string uses into spaces.
- The hash is cleared (`history.replaceState`) after any decision, so a refresh does not prompt again. If you refresh _before_ deciding, the prompt returns.
- The `hashchange` listener handles a second link pasted into the same tab.
- Before a load replaces a non-empty board, the old board is kept in `localStorage` (`storage/backup.ts`) and the confirmation toast offers **Undo load**. Undoing swaps the two boards, so the toast then offers **Redo load**.
- The camera is not shared. A loaded link is **fit to the visitor's window** instead.
- The dialog's backup buttons save _the visitor's current_ board, not the incoming one.
- The same dialog is used when opening a `.json` file.

## 13. Commands and shortcuts

`commands/commands.ts` is the single registry behind the command palette. Each entry has a label, section, key caps to display, optional search keywords, a `run` function and an optional `enabled` check. Entries without `run` are information rows (for example "Pan the canvas").

The action functions in that file (`undoAction`, `selectAll`, `zoomBy`, ...) are also called by `hooks/useKeyboardShortcuts.ts`, so a shortcut and its palette entry cannot drift apart. The keyboard hook is the only place keys are mapped; the registry only displays them.

While any dialog is open, shortcuts are disabled (`isModalOpen()`), so Delete cannot remove shapes behind a modal.

## 14. Security model

All data from outside is untrusted: localStorage, files and links. It passes through `validateScene` before it can reach the store.

`validateScene` checks the version, rebuilds every element field by field (so unknown fields never get through), clamps numbers to safe ranges, rejects non-finite values, caps element, point and text counts, accepts only hex, `rgb()`/`hsl()` and plain named colors, forces `fontFamily` back to the bundled font, and drops unknown element types. Limits are listed in [docs/SCENE_FORMAT.md](docs/SCENE_FORMAT.md).

No user content is ever inserted as HTML. Text is drawn on the canvas or placed in a textarea's value.

Cost limits: element, point and total-point caps keep loading bounded; filled shapes above `HACHURE_MAX_EXTENT` fall back to a solid fill; and share links are decoded with a bounded decoder (`share/boundedDecompress.ts`) that stops once the decoded text passes 6,000,000 characters, because lz-string's own decoder has no output limit. A link on an empty board still loads without a prompt: with these limits its cost is bounded.

Remaining ideas are tracked in [docs/ROADMAP.md](docs/ROADMAP.md).

## 15. Design decisions

| Decision                                  | Why                                                           | Trade-off                                                                 |
| ----------------------------------------- | ------------------------------------------------------------- | ------------------------------------------------------------------------- |
| Canvas instead of SVG or DOM              | Many elements stay fast; full control of hand-drawn rendering | Hit-testing, text input and accessibility must be built by hand           |
| Interaction state outside the store       | Changes on every mouse move; React does not need it           | Not visible to devtools; the UI-relevant bits are mirrored on purpose     |
| Snapshot history (references)             | Simple and hard to get wrong; cheap because data is immutable | More memory than diffs for huge boards; capped at 100 steps               |
| Soft delete (`isDeleted`)                 | Makes undo, erase preview and delete one mechanism            | Deleted elements stay in memory until save; they are filtered when saving |
| Share link in the URL hash                | No server, no cost, nothing uploaded                          | Link length limits; anyone with the link can read the board               |
| Handles shown only for a single selection | Keeps resize and rotate math simple                           | No group resize or group rotate                                           |
| Unfilled shapes hit only near the outline | Matches Excalidraw; lets you click through empty shapes       | Surprises people who expect to click inside                               |
| Pencil outline filled, not stroked        | Gives variable thickness                                      | A different code path from other shapes                                   |
| One `validateScene` for every input       | One trust boundary to audit                                   | Must be updated whenever the format changes                               |

## 16. Extending Squiggle

### Add a new element type

1. `types.ts`: add the element type to the union (and to `ToolType` if it has a tool).
2. `elements/newElement.ts`: add a factory.
3. `canvas/renderElement.ts`: draw it.
4. `math/geometry.ts` `getElementBounds`: only if its bounds do not come from `width/height`.
5. `math/hitTest.ts`: add a case.
6. `share/validateScene.ts` `parseElement`: accept and clamp its fields. **Do not skip this**, or saved boards and links will drop it.
7. `store/style.ts` `styleAppliesToType`: say which style properties apply.
8. Update [docs/SCENE_FORMAT.md](docs/SCENE_FORMAT.md).

### Add a new tool

1. `constants.ts` `TOOL_SHORTCUTS`, `components/Toolbar.tsx`, and `TOOL_LABELS` in `commands/commands.ts`.
2. In `pointerHandlers.ts`: add a mode to the `Interaction` union, handle it in `onPointerDown`, `onPointerMove` and `onPointerUp`, restore state in `cancelInteraction`, and call `commitHistory()` when the action finishes.

### Add a command

Add an entry to `getCommands()`. If it has a shortcut, add the key branch in `useKeyboardShortcuts.ts` and have both call the same action function.

### Change the saved format

Bump `SCENE_VERSION`, add a migration step in `validateScene` for older versions, and update [docs/SCENE_FORMAT.md](docs/SCENE_FORMAT.md). Old boards in users' browsers and old links must keep loading.

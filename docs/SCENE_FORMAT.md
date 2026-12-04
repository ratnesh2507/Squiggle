# Scene format

A **scene** is the saved form of a board. The same structure is used for autosave, `.json` files and share links. Everything loaded from outside is checked by `validateScene` (`src/share/validateScene.ts`) before it is used.

## Example

```json
{
  "version": 1,
  "elements": [
    {
      "id": "V1StGXR8_Z",
      "type": "rectangle",
      "x": 120,
      "y": 80,
      "width": 220,
      "height": 120,
      "angle": 0,
      "strokeColor": "#e3e3e3",
      "backgroundColor": "transparent",
      "strokeWidth": 2,
      "roughness": 1,
      "opacity": 100,
      "seed": 1830442197
    },
    {
      "id": "kT3pQ9aLmB",
      "type": "arrow",
      "x": 340,
      "y": 140,
      "width": 160,
      "height": 40,
      "angle": 0,
      "strokeColor": "#e3e3e3",
      "backgroundColor": "transparent",
      "strokeWidth": 2,
      "roughness": 1,
      "opacity": 100,
      "seed": 774120931,
      "points": [
        [0, 0],
        [160, 40]
      ]
    }
  ],
  "appState": {
    "scrollX": 0,
    "scrollY": 0,
    "zoom": 1,
    "viewBackgroundColor": "#121212"
  }
}
```

## Top level

| Field      | Type   | Notes                                                                      |
| ---------- | ------ | -------------------------------------------------------------------------- |
| `version`  | number | Currently `1`. A higher number is rejected as "made with a newer version". |
| `elements` | array  | Drawing elements, in paint order (last is on top).                         |
| `appState` | object | Camera and background. Missing fields fall back to defaults.               |

## Elements

### Common fields (every element)

| Field             | Type    | Meaning                                                                                                                    |
| ----------------- | ------- | -------------------------------------------------------------------------------------------------------------------------- |
| `id`              | string  | Unique, 1 to 64 characters. Elements with a duplicate id are dropped.                                                      |
| `type`            | string  | `rectangle`, `diamond`, `ellipse`, `line`, `arrow`, `freedraw` or `text`.                                                  |
| `x`, `y`          | number  | Position in **world** coordinates. Top-left of the box for shapes, strokes and text; the start point for lines and arrows. |
| `width`, `height` | number  | Size of the box in world units.                                                                                            |
| `angle`           | number  | Rotation in radians around the center of the element's bounds.                                                             |
| `strokeColor`     | string  | Stroke color, and the text color for text.                                                                                 |
| `backgroundColor` | string  | Fill color, or `"transparent"`. Only shapes use it.                                                                        |
| `strokeWidth`     | number  | Stroke width.                                                                                                              |
| `roughness`       | number  | 0 is straight (Architect), 1 is natural (Artist), 2 is wobbly (Cartoonist).                                                |
| `opacity`         | number  | 0 to 100.                                                                                                                  |
| `seed`            | integer | Keeps the hand-drawn wobble identical on every redraw.                                                                     |
| `isDeleted`       | boolean | Soft delete flag. Never saved; any element marked deleted is skipped on load.                                              |

### Extra fields by type

| Type                              | Extra fields                                                                                                                       |
| --------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `rectangle`, `diamond`, `ellipse` | none                                                                                                                               |
| `line`, `arrow`                   | `points`: array of `[x, y]`, relative to `x, y`. Two points today: `[[0, 0], [dx, dy]]`. The arrowhead is drawn at the last point. |
| `freedraw`                        | `points`: array of `[x, y]`, relative to `x, y`. Pressure is simulated, not stored.                                                |
| `text`                            | `text` (string, may contain `\n`), `fontSize` (number), `fontFamily` (string, always reset to the bundled font on load)            |

### Conventions

- `points` are relative, so moving an element only changes `x, y`.
- Shapes are stored with positive `width` and `height` (normalized after drawing).
- For lines, arrows and strokes, `width` and `height` mirror the bounding box of `points`; the real bounds are computed from `points`.
- A pencil stroke's `x, y` is the top-left of its bounds after drawing finishes.

## appState

| Field                 | Type   | Default   | Notes                                                          |
| --------------------- | ------ | --------- | -------------------------------------------------------------- |
| `scrollX`, `scrollY`  | number | 0         | Camera pan in screen pixels. `screen = world × zoom + scroll`. |
| `zoom`                | number | 1         | Clamped to 0.1 to 30.                                          |
| `viewBackgroundColor` | string | `#121212` | Canvas background.                                             |

Share links carry only `viewBackgroundColor`. The camera is recomputed on load (fit to the window).

## Validation rules

`validateScene` rebuilds each element field by field and never copies unknown fields. A bad element is dropped; a file where **nothing** could be read is rejected, so a broken file cannot wipe a board.

| Rule                                                        | Limit                                                                                                                                                                                                       |
| ----------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Elements per scene                                          | 10,000                                                                                                                                                                                                      |
| Points per element                                          | 10,000 (`line` and `arrow` need at least 2, `freedraw` at least 1)                                                                                                                                          |
| Points per scene (all elements together)                    | 200,000                                                                                                                                                                                                     |
| Text length                                                 | 10,000 characters                                                                                                                                                                                           |
| Coordinates and sizes (`x`, `y`, `width`, `height`, points) | clamped to ±1,000,000; must be finite numbers                                                                                                                                                               |
| `angle`                                                     | clamped to ±10,000                                                                                                                                                                                          |
| `strokeWidth`                                               | 0.5 to 20 (default 2)                                                                                                                                                                                       |
| `roughness`                                                 | 0 to 3 (default 1)                                                                                                                                                                                          |
| `opacity`                                                   | 0 to 100 (default 100)                                                                                                                                                                                      |
| `seed`                                                      | integer, 0 to 2³¹                                                                                                                                                                                           |
| `fontSize`                                                  | 4 to 400                                                                                                                                                                                                    |
| `zoom`                                                      | 0.1 to 30                                                                                                                                                                                                   |
| Colors                                                      | at most 64 characters: `transparent` or a plain name, hex (`#rgb`, `#rgba`, `#rrggbb`, `#rrggbbaa`), or `rgb()`, `rgba()`, `hsl()`, `hsla()` with plain numbers. `url()`, `var()` and the like are rejected |
| Ids                                                         | non-empty string, at most 64 characters, unique                                                                                                                                                             |

Error messages are written to be shown to the user. Unreadable JSON, a missing `version`, a newer `version`, a missing `elements` array, too many elements, or no readable elements all throw a `SceneError`.

## Where scenes are stored

| Place          | Format                                                                                                              |
| -------------- | ------------------------------------------------------------------------------------------------------------------- |
| Autosave       | `localStorage["board:scene"]`, the full scene as JSON (live elements only)                                          |
| Corrupt backup | `localStorage["board:scene:corrupt"]`, the raw text of a save that failed validation                                |
| Replaced board | `localStorage["board:scene:backup"]`, the board that "Replace my content" replaced, kept for the "Undo load" button |
| File           | `squiggle-YYYY-MM-DD.json`, the full scene as JSON                                                                  |
| Share link     | see below                                                                                                           |

## Share link format

```
https://<host>/<path>#data=<payload>
```

`payload` is built like this:

1. Take `{ version, elements, appState: { viewBackgroundColor } }`.
2. Serialize to JSON, **omitting** `isDeleted` and `fontFamily`, and rounding every number to 3 decimals.
3. Compress with lz-string `compressToEncodedURIComponent`. Its alphabet is `A-Z a-z 0-9 + - $`, which is safe to put in a URL hash.

Decoding reverses this, then runs the normal `validateScene`. A payload longer than 400,000 characters is rejected, and so is one that would decode to more than 6,000,000 characters (checked while decoding, not afterwards). If the link contains `%`, it is percent-decoded first (some chat apps encode links). Links over about 8,000 characters trigger a warning in the Share dialog because many apps cut off long links.

The `#data=` prefix is parsed manually, not with `URLSearchParams`, because `+` must not be turned into a space.

## Changing the format

1. Bump `SCENE_VERSION` in `src/constants.ts`.
2. In `validateScene`, add a step that upgrades each older version to the new shape.
3. Keep reading old files and links; they exist in users' browsers and chats.
4. Update this document.

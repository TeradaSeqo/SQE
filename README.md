# SQE

**SQE** is a Windows-first, node-based vector composition editor. It builds scalable divider compositions from a procedural recipe graph and exports the resulting artboards as SVG or PNG.

**Current release:** 0.1.0 — **Bonsai**

## What SQE does

SQE turns a composition into a small, editable execution graph instead of a fixed drawing. Numeric values, geometry operations, transforms and output channels are connected independently, so the order of operations and the values they consume remain explicit.

### Node graph

- **Canvas** nodes define independent artboards in pixel dimensions. Presets cover A0–A5 and common UHD display sizes; custom dimensions are also supported.
- **Value** nodes provide reusable numeric values without creating geometry or joining the operation sequence.
- **Math** nodes expose 41 Blender-style operations in five groups, with dynamic inputs and optional clamping.
- **Divider** nodes create horizontal or vertical geometry. Pixel Perfect snaps coordinates to integer pixels; Flipped creates the mirrored divider.
- **Mapping** nodes apply cumulative X/Y offsets to selected spatial entities. They can move an artboard or the geometry contained inside it.
- **Join** merges two Flow branches into one spatial history, allowing a later Mapping node to transform the combined result.
- **Output** exposes one independent Flow input per Canvas. Each connected input defines the operation channel exported for that artboard.

### Execution model

SQE uses two deliberately separate kinds of connection:

- **Flow** defines execution order. It supports branching and Join, and determines which operations reach each Output channel.
- **Value** carries numeric dependencies between supported sockets. It does not itself define Flow order.

The evaluator calculates the graph in deterministic order, reports invalid numeric dependencies locally and preserves unrelated valid branches.

### Workspace

- Two independent editor areas. Each can display a 2D Viewport or Node Editor.
- Preview supports pan and zoom and displays multiple Canvas artboards.
- Node Editor supports node placement, drag, duplication, deletion, wiring, rerouting and graph navigation.
- Heatmap overlays the graph by execution order, from the first source/operation to Output.
- The theme editor includes shared semantic colors, node-category colors and a five-stop Heatmap gradient. Theme changes apply live and persist between launches.
- Undo/Redo keeps up to 50 editing steps.

### Export and documents

- New, Open, Save and Save As for JSON recipe files.
- Local recipe autosave.
- SVG vector export and PNG raster export.
- Export dialog lets you choose which connected Output Canvas channels to include and select the output format.
- Older recipes using millimeters and DPI are migrated to pixel dimensions while preserving their previous raster size.

### Desktop window

- Frameless Electron window with SQE's own title bar and window controls.
- Native Windows resizing and maximize/restore behavior.
- Starts maximized.
- Open/Save dialogs remember the last recipe folder.
- Renderer runs with context isolation, sandboxing and Node integration disabled. A narrow preload bridge handles desktop operations.

## Quick start (Windows)

### Requirements

- Windows 10 or later.
- Node.js 22 or later and npm.
- Git (for development).

### Install and run

From the project directory:

```powershell
npm ci
npm start
```

Or double-click `SQE.bat` after installing dependencies with `npm ci`.

The Electron runtime is installed as a project development dependency. SQE does not depend on the neighbouring SQR project or its `node_modules`.

## Development

Run syntax checks and the full test suite:

```powershell
npm run validate
```

Run only the tests:

```powershell
npm test
```

Tests use Node's built-in test runner; no separate test framework is required. GitHub Actions runs the same validation on pushes and pull requests.

## Project structure

```text
SQE/
├── .github/workflows/ci.yml   CI validation
├── examples/                  Sample recipe graphs
├── src/
│   ├── app.js                 Renderer, workspace and interactions
│   ├── connections.js         Socket validation and rewiring
│   ├── engine.js              Graph evaluation and SVG generation
│   ├── heatmap.js             Execution ordering and Heatmap colors
│   ├── history.js             Undo/Redo history
│   ├── migration.js           Legacy recipe migration
│   └── theme.js               Theme tokens and color groups
├── tests/                     Automated engine and UI-logic tests
├── index.html                 Application shell
├── main.cjs                   Electron main process
├── preload.cjs                Isolated desktop API bridge
├── styles.css                 Workspace and window styling
├── SQE.bat                    Windows launcher
└── package.json               Scripts and pinned Electron version
```

## User data

For compatibility with existing Grid Recipe work, SQE currently reuses the established Electron profile directory:

```text
%APPDATA%\Grid Recipe
```

Recipe autosave and the theme are stored in the Electron profile; the last-used Open/Save folder is stored in `preferences.json` there. This is separate from the Git working tree and is not included in commits.

## Release notes

See [CHANGELOG.md](CHANGELOG.md) for the 0.1.0 Bonsai release summary.

## Scope and known limitations

- 0.1.0 Bonsai is a source release; it does not include a signed Windows installer.
- Windows 11 Snap Layout hover integration for the custom maximize button is not implemented yet.
- The application currently targets Windows and uses a frameless native desktop window.
- No open-source license is granted by this repository.

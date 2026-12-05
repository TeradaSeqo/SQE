# Changelog

All notable changes to SQE are recorded here.

## 0.1.0 — Bonsai

First private repository release. This release consolidates the Grid Recipe MVP into the standalone **SQE** project.

### Composition graph and evaluator

- Introduced a node-based composition workflow with Canvas, Value, Math, Divider, Mapping, Join and Output nodes.
- Added deterministic Flow evaluation with branching, Join merging and separate per-Canvas Output channels.
- Kept numeric Value dependencies independent from Flow execution order.
- Added 41 Blender-style Math operations, dynamic operation sockets and optional clamping.
- Added Mapping transforms with cumulative X/Y offsets, entity-range selection and negative offsets.
- Added validation for invalid coordinates, numeric dependency cycles and invalid socket connections.
- Added legacy recipe migration from millimeter/DPI dimensions to direct pixel coordinates.

### Canvas and preview

- Added per-Canvas pixel dimensions, A0–A5 and UHD presets, custom sizes, square mode and flipped orientation.
- Added independent 2D Viewport and Node Editor modes for both editor areas.
- Added multi-artboard preview, pan and zoom.
- Added SVG clipping per Canvas and per-channel SVG/PNG export.
- Added an export dialog that selects connected Output Canvas channels and format.

### Node editor

- Added Flow and Value wiring, directional Flow arrows, branching and two-input Join.
- Added safe input-side wire rerouting and connection validation.
- Added node duplication, deletion, placement, selection stacking and graph navigation.
- Added execution-order Heatmap with configurable five-stop gradient.
- Added category colors for Inputs, Geometry, Math, Flow and Output.

### Desktop experience

- Replaced the Windows system frame with a custom frameless SQE window.
- Added a centered SQE title, custom minimize/maximize/restore/close controls and native resize behavior.
- Set the default launch state to maximized.
- Fixed menu hover highlighting and editor splitter cursor feedback.
- Added a live-editing theme palette with shared semantic colors, node-category colors and Heatmap stops.
- Added a persistent last-used recipe folder for Open, Save and Save As.
- Added 50-step Undo/Redo history.
- Kept renderer Node integration disabled and exposed desktop actions through an isolated preload bridge.

### Project and developer workflow

- Created a standalone Electron package with Electron 45.4.1 pinned in the lockfile.
- Added a Windows launcher, EditorConfig, Git ignore rules and GitHub Actions validation.
- Documented architecture, setup, features, user-data location and current limitations.
- Added automated regression tests for custom themes, Heatmap gradients and per-Canvas SVG export.

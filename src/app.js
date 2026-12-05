import { PRESETS, MATH_GROUPS, MATH_OPERATIONS, mathInputDefinitions, defaultRecipe, divider, calculate, rasterSize, squareCanvasSize, setCanvasSquare, canvasPresetSize, svgFor, evaluate, validate, makeId } from "./engine.js";
import { migrateRecipe } from "./migration.js";
import { createHistory } from "./history.js";
import { connectNodes, rewireConnection } from "./connections.js";
import { THEME_DEFAULTS, THEME_STORAGE_KEY, THEME_COLOR_GROUPS, THEME_EXTRA_COLOR_SECTIONS, unifyThemeColors } from "./theme.js";
import { createHeatmapSequence } from "./heatmap.js";

const $ = id => document.getElementById(id);
const all = (selector, root = document) => Array.from(root.querySelectorAll(selector));
const editorArea = side => document.querySelector('[data-editor-area="' + side + '"]');
const previewArea = side => editorArea(side)?.querySelector(".preview-area");
const paperSvg = side => previewArea(side)?.querySelector(".paper-svg");
const nodeEditor = side => editorArea(side)?.querySelector(".node-editor-surface");
const graphViewport = side => editorArea(side)?.querySelector(".graph-viewport");
const graphWorld = side => graphViewport(side)?.querySelector(".graph-world");
const wiresSvg = side => graphViewport(side)?.querySelector(".wires");
const graphNodes = side => graphViewport(side)?.querySelector(".graph-nodes");
const storageKey = "grid-recipe-mvp-v1";
let r = defaultRecipe(), fmt = "A4", selected = null;
let hasStoredRecipe = false;
let graphEvaluation = null;
let drag = null, pan = null, pendingConnection = null, pendingPlacement = null;
let graphViews = {
  left: { x: 90, y: 70, scale: .86 },
  right: { x: 90, y: 70, scale: .86 }
};
let previewViews = {
  left: { zoom: 1, pan: { x: 0, y: 0 }, fitScale: null, origin: null },
  right: { zoom: 1, pan: { x: 0, y: 0 }, fitScale: null, origin: null }
};
let previewDrag = null, activeAppMenu = null;
let selectionOrder = [];
let editorTypes = { left: "viewport", right: "nodes" };
let heatmapModes = { left: false, right: false };
let editorSplitRatio = .38;
let resizingEditors = false, contextMenuAnchor = null;
let history = null;
let activeTheme = { ...THEME_DEFAULTS };
const HISTORY_LIMIT = 50;
const PREVIEW_ZOOM_MIN = .25, NODE_ZOOM_MIN = .41;
const GRID_BASE_STEP = 16, GRID_BASE_DOT = .65;

const num = x => Number(x.toFixed(3)).toString();
const esc = x => String(x).replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
function applyTheme() {
  for (const [id, color] of Object.entries(activeTheme)) {
    document.documentElement.style.setProperty("--theme-" + id, color);
  }
}
function persistTheme() {
  try { localStorage.setItem(THEME_STORAGE_KEY, JSON.stringify(activeTheme)); } catch {}
}
function themeColorRow(id, label, description, color, groupId = null) {
  const inputId = "theme-color-" + (groupId || id);
  const inputAttributes = groupId
    ? 'data-theme-color-group="' + groupId + '" data-theme-ids="' +
      THEME_COLOR_GROUPS.find(group => group.id === groupId).items.map(item => item.id).join(",") + '"'
    : 'data-theme-extra-color="' + id + '"';
  return '<label class="theme-color-row" for="' + inputId + '">' +
    '<span class="theme-color-copy"><strong>' + esc(label) + '</strong>' +
    '<small>' + esc(description) + '</small>' +
    '<code data-theme-value="' + (groupId || id) + '">' + color.toUpperCase() + '</code></span>' +
    '<input type="color" id="' + inputId + '" ' + inputAttributes +
    ' value="' + color + '" aria-label="' + esc(label) + '">' +
  '</label>';
}
function renderThemePalette() {
  const shared = '<section class="theme-group theme-shared-colors"><h3>Shared Theme Colors</h3>' +
    THEME_COLOR_GROUPS.map(group => themeColorRow(
      group.items[0].id, group.label,
      group.items.map(item => item.label).join(" · "),
      activeTheme[group.items[0].id], group.id
    )).join("") + '</section>';
  const extras = THEME_EXTRA_COLOR_SECTIONS.map(section =>
    '<section class="theme-group theme-extra-colors"><h3>' + esc(section.title) + '</h3>' +
    section.items.map(([id, label, , description]) =>
      themeColorRow(id, label, description, activeTheme[id])
    ).join("") + '</section>'
  ).join("");
  $("themePalette").innerHTML = shared + extras;
}
function initializeTheme() {
  try {
    activeTheme = unifyThemeColors(JSON.parse(localStorage.getItem(THEME_STORAGE_KEY)));
  } catch {
    activeTheme = unifyThemeColors(THEME_DEFAULTS);
  }
  applyTheme();
  persistTheme();
  renderThemePalette();
}
function updateThemeColor(groupId, color) {
  const group = THEME_COLOR_GROUPS.find(item => item.id === groupId);
  if (!group || !/^#[0-9a-f]{6}$/i.test(color)) return;
  const normalizedColor = color.toLowerCase();
  for (const item of group.items) {
    activeTheme[item.id] = normalizedColor;
    document.documentElement.style.setProperty("--theme-" + item.id, normalizedColor);
  }
  const value = document.querySelector('[data-theme-value="' + groupId + '"]');
  if (value) value.textContent = normalizedColor.toUpperCase();
  persistTheme();
}
function updateExtraThemeColor(id, color) {
  if (!Object.hasOwn(activeTheme, id) || !/^#[0-9a-f]{6}$/i.test(color)) return;
  const normalizedColor = color.toLowerCase();
  activeTheme[id] = normalizedColor;
  document.documentElement.style.setProperty("--theme-" + id, normalizedColor);
  const value = document.querySelector('[data-theme-value="' + id + '"]');
  if (value) value.textContent = normalizedColor.toUpperCase();
  persistTheme();
  if (id.startsWith("heatmap-") && Object.values(heatmapModes).some(Boolean)) renderGraph();
}
function openPreferences() {
  hideAppMenus();
  $("preferencesOverlay").classList.remove("hidden");
  $("themeTab").focus();
}
function closePreferences() {
  $("preferencesOverlay").classList.add("hidden");
}
function saveLocal() { try { localStorage.setItem(storageKey, JSON.stringify(r)); } catch {} }
function updateHistoryAvailability() {
  if (!$("undoAction") || !$("redoAction")) return;
  $("undoAction").disabled = !history?.canUndo;
  $("redoAction").disabled = !history?.canRedo;
}
function resetHistory() {
  history = createHistory(r, HISTORY_LIMIT);
  updateHistoryAvailability();
}
function recordHistory() {
  if (!history) return;
  history.record(r);
  updateHistoryAvailability();
}
function restoreHistoryState(snapshot) {
  if (!snapshot) return false;
  r = snapshot;
  fmt = Object.keys(PRESETS).find(key =>
    (PRESETS[key][0] === r.canvas.width && PRESETS[key][1] === r.canvas.height) ||
    (PRESETS[key][1] === r.canvas.width && PRESETS[key][0] === r.canvas.height)) || "CUSTOM";
  selected = null;
  selectionOrder = [];
  drag = null;
  pan = null;
  pendingConnection = null;
  pendingPlacement = null;
  hideContextMenu();
  hideAddMenu();
  saveLocal();
  $("statusMessage").textContent = "Updated";
  $("statusMessage").classList.remove("hidden");
  render();
  updateHistoryAvailability();
  return true;
}
function undo() {
  if (!history?.canUndo) return false;
  return restoreHistoryState(history.undo());
}
function redo() {
  if (!history?.canRedo) return false;
  return restoreHistoryState(history.redo());
}
function dirty(trackHistory = true) {
  saveLocal();
  if (trackHistory) recordHistory();
  $("statusMessage").textContent = "Updated";
}
function pos(node, index) {
  if (!node.ui) node.ui = { x: 270 + (index % 3) * 350, y: 170 + Math.floor(index / 3) * 300 };
  return node.ui;
}
function makeValueNode() {
  return { id: makeId().replace("div_", "val_"), type: "value", name: "Value",
    params: { value: 12 }, ui: { x: 270 + (r.nodes.length % 3) * 350, y: 170 + Math.floor(r.nodes.length / 3) * 300 } };
}
function makeCanvasNode() {
  return { id: makeId().replace("div_", "can_"), type: "canvas", name: "Canvas",
    params: { width: r.canvas.width, height: r.canvas.height, previewX: 0, previewY: 0, square: false, flipped: false },
    ui: { x: 45 + (r.nodes.length % 3) * 350, y: 45 + Math.floor(r.nodes.length / 3) * 300 } };
}
function makeMappingNode() {
  return { id: makeId().replace("div_", "map_"), type: "mapping", name: "Mapping",
    params: { x: 0, y: 0, affectedCount: null },
    ui: { x: 420 + (r.nodes.length % 3) * 350, y: 170 + Math.floor(r.nodes.length / 3) * 300 } };
}
function makeOutputNode() {
  return { id: makeId().replace("div_", "out_"), type: "output", name: "Output",
    ui: { x: 620 + (r.nodes.length % 3) * 350, y: 170 + Math.floor(r.nodes.length / 3) * 300 } };
}
function makeJoinNode() {
  return { id: makeId().replace("div_", "join_"), type: "join", name: "Join",
    ui: { x: 420 + (r.nodes.length % 3) * 350, y: 170 + Math.floor(r.nodes.length / 3) * 300 } };
}
function ensureCanvasNode() {
  if (!r.nodes.some(node => node.type === "canvas")) {
    r.nodes.unshift({ id: "canvas_main", type: "canvas", name: "Canvas", params: { width: r.canvas.width, height: r.canvas.height, previewX: 0, previewY: 0, square: false, flipped: false }, ui: { x: 45, y: 45 } });
  }
}
function makeMathNode() {
  return { id: makeId().replace("div_", "math_"), type: "math", name: "Math",
    params: { operation: "ADD", inputs: { a: 0, b: 0, c: 0 }, useClamp: false },
    ui: { x: 270 + (r.nodes.length % 3) * 350, y: 170 + Math.floor(r.nodes.length / 3) * 300 } };
}
function hasIncomingConnection(nodeId, socketName, kind) {
  return (r.links || []).some(link => link.kind === kind &&
    link.to?.nodeId === nodeId && link.to?.socket === socketName);
}
function hasOutgoingConnection(nodeId, socketName, kind) {
  return (r.links || []).some(link => link.kind === kind &&
    link.from?.nodeId === nodeId && link.from?.socket === socketName);
}
function hasCyclicValueInput(nodeId, socketName) {
  const linkIndex = (r.links || []).findIndex(link => link.kind === "value" &&
    link.to?.nodeId === nodeId && link.to?.socket === socketName);
  return linkIndex >= 0 && (graphEvaluation?.cyclicValueLinks || []).includes(linkIndex);
}
function linkedValue(nodeId, inputSocket, evaluation) {
  const linkIndex = (r.links || []).findIndex(item => item.kind === "value" &&
    item.to.nodeId === nodeId && item.to.socket === inputSocket);
  if (linkIndex < 0 || (graphEvaluation?.cyclicValueLinks || []).includes(linkIndex)) return undefined;
  const link = r.links[linkIndex];
  const output = evaluation.values[link.from.nodeId];
  const value = output && typeof output === "object" ? output[link.from.socket] : output;
  return Number.isFinite(value) ? Number(value) : undefined;
}
function applyPreviewView(side) {
  const area = previewArea(side), svg = paperSvg(side), state = previewViews[side];
  if (!area || !svg) return;
  const gridZoom = state.zoom / PREVIEW_ZOOM_MIN;
  const gridStep = GRID_BASE_STEP * gridZoom;
  const gridDot = GRID_BASE_DOT * gridZoom;
  area.style.backgroundSize = gridStep + "px " + gridStep + "px";
  area.style.backgroundPosition = state.pan.x + "px " + state.pan.y + "px";
  area.style.setProperty("--preview-grid-dot", gridDot + "px");
  svg.style.transform = "translate(" + state.pan.x + "px," + state.pan.y + "px)";
  area.classList.toggle("panning", Boolean(previewDrag?.side === side));
}
function renderPreview(side) {
  const area = previewArea(side), svg = paperSvg(side);
  if (!area || !svg || area.hidden) return;
  const evaluation = calculate(r);
  const layouts = Object.values(evaluation.previewCanvasLayouts || {});
  const state = previewViews[side];
  if (!Number.isFinite(state.fitScale)) {
    const referenceCanvas = r.nodes.find(node => node.type === "canvas");
    const referenceSize = rasterSize({
      width: referenceCanvas?.params?.width ?? r.canvas?.width ?? 2480,
      height: referenceCanvas?.params?.height ?? r.canvas?.height ?? 3508
    });
    state.fitScale = Math.max(.001, Math.min(
      (Math.max(1, area.clientWidth) - 70) / referenceSize.width,
      (Math.max(1, area.clientHeight) - 70) / referenceSize.height
    ));
    state.origin = {
      x: (area.clientWidth - referenceSize.width * state.fitScale) / 2,
      y: (area.clientHeight - referenceSize.height * state.fitScale) / 2
    };
  }
  if (!layouts.length) {
    svg.innerHTML = "";
    svg.style.display = "none";
    applyPreviewView(side);
    return;
  }
  svg.style.display = "block";
  const minX = Math.min(...layouts.map(item => item.x));
  const minY = Math.min(...layouts.map(item => item.y));
  const maxX = Math.max(...layouts.map(item => item.x + item.width));
  const maxY = Math.max(...layouts.map(item => item.y + item.height));
  const world = { x: minX, y: minY, width: Math.max(1, maxX - minX), height: Math.max(1, maxY - minY) };
  const scale = state.fitScale * state.zoom;
  const width = Math.max(1, world.width * scale);
  const height = Math.max(1, world.height * scale);
  svg.style.width = width + "px";
  svg.style.height = height + "px";
  svg.style.position = "absolute";
  svg.style.left = (state.origin.x + world.x * scale) + "px";
  svg.style.top = (state.origin.y + world.y * scale) + "px";
  svg.setAttribute("viewBox", world.x + " " + world.y + " " + world.width + " " + world.height);
  svg.innerHTML = layouts.map((layout, index) => {
    const clipId = "preview-clip-" + side + "-" + index;
    const pixelGrid = scale >= 2.5
      ? '<path d="' +
        Array.from({ length: Math.max(0, layout.width - 1) }, (_, i) => "M" + (i + 1) + " 0V" + layout.height)
          .concat(Array.from({ length: Math.max(0, layout.height - 1) }, (_, i) => "M0 " + (i + 1) + "H" + layout.width)).join(" ") +
        '" fill="none" stroke="var(--theme-pixel-grid)" stroke-opacity=".42" stroke-width=".075"/>'
      : "";
    const lines = (layout.lines || []).map(line =>
      '<line x1="' + line.x1 + '" y1="' + line.y1 + '" x2="' + line.x2 + '" y2="' + line.y2 +
      '" stroke="var(--theme-output-text)" stroke-opacity=".85" stroke-width="' + line.strokeWidthPx + '"/>'
    ).join("");
    return '<defs><clipPath id="' + clipId + '"><rect width="' + layout.width + '" height="' + layout.height + '"/></clipPath></defs>' +
      '<g transform="translate(' + layout.x + " " + layout.y + ')">' +
      '<rect width="' + layout.width + '" height="' + layout.height + '" fill="var(--theme-paper-bg)"/>' +
      pixelGrid + '<g clip-path="url(#' + clipId + ')">' + lines + '</g>' +
      '<rect x="1.25" y="1.25" width="' + Math.max(0, layout.width - 2.5) + '" height="' +
      Math.max(0, layout.height - 2.5) + '" fill="none" stroke="var(--theme-paper-outline)" stroke-width="2.5"/>' +
      '</g>';
  }).join("");
  applyPreviewView(side);
}
function preview() {
  for (const side of ["left", "right"]) {
    if (editorTypes[side] === "viewport") renderPreview(side);
  }
}
function dividerMarkup(node, index, evaluation) {
  const p = node.params, value = linkedValue(node.id, "value", evaluation);
  const nodeError = evaluation.errors.find(error => error.nodeId === node.id);
  const linkedInput = hasIncomingConnection(node.id, "value", "value") &&
    !hasCyclicValueInput(node.id, "value");
  const inputValue = value !== undefined ? value : linkedInput ? "" : (p.value ?? 0);
  return '<article class="node divider-node' + (nodeError ? " invalid" : "") + ' ' + (node.id === selected ? "selected" : "") +
    '" data-node="' + node.id + '" style="left:' + pos(node, index).x + 'px;top:' + pos(node, index).y + 'px">' +
    '<div class="node-header" data-drag="' + node.id + '"><strong>Divider</strong></div>' +
    '<div class="node-ports">' +
      '<div class="node-port previous-port"><span class="socket flow-in' + (hasIncomingConnection(node.id, "input", "flow") ? " connected" : "") + '" data-node-id="' + node.id + '" data-socket="input" data-kind="flow" data-direction="input"></span><span>Previous</span></div>' +
      '<div class="node-port next-port"><span>Next</span><span class="socket flow-out' +
        (hasOutgoingConnection(node.id, "output", "flow") ? " connected" : "") +
        '" data-node-id="' + node.id + '" data-socket="output" data-kind="flow" data-direction="output" title="Next"></span></div>' +
    '</div><div class="node-field value-output-field"><span>Value output</span><output>' +
      (Number.isFinite(evaluation.values[node.id]) ? esc(num(evaluation.values[node.id])) : "—") +
      '</output><span class="socket value-output' + (hasOutgoingConnection(node.id, "value-output", "value") ? " connected" : "") + '" data-node-id="' + node.id + '" data-socket="value-output" data-kind="value" data-direction="output" title="Value output"></span></div>' +
    '<div class="node-content">' +
      '<div class="node-field value-field"><span>Value</span><input data-k="value" type="number" step="any" value="' + esc(inputValue) + '"' +
        (linkedInput ? " disabled" : "") + '>' +
        '<span class="socket value-in' + (hasCyclicValueInput(node.id, "value") ? " error" : hasIncomingConnection(node.id, "value", "value") ? " connected" : "") + '" data-node-id="' + node.id + '" data-socket="value" data-kind="value" data-direction="input" title="Value input"></span></div>' +
      (nodeError ? '<div class="node-validation-error" role="status">' + esc(nodeError.message) + '</div>' : '') +
      '<div class="node-field"><span>Orientation</span><select data-k="orientation">' +
        '<option value="vertical" ' + (p.orientation === "vertical" ? "selected" : "") + '>Vertical</option>' +
        '<option value="horizontal" ' + (p.orientation === "horizontal" ? "selected" : "") + '>Horizontal</option>' +
      '</select></div>' +
      '<div class="node-divider"></div>' +
      '<label class="node-toggle">Flipped <input data-k="flipped" type="checkbox" ' + (p.flipped ? "checked" : "") + '></label>' +
      '<label class="node-toggle">Pixel Perfect <input data-k="pixelPerfect" type="checkbox" ' + (p.pixelPerfect ? "checked" : "") + '></label>' +
    '</div></article>';
}
function mathMarkup(node, index, evaluation) {
  const p = node.params || {}, operation = MATH_OPERATIONS[p.operation] ? p.operation : "ADD";
  const operationOptions = MATH_GROUPS.map(group =>
    '<optgroup label="' + group.label + '">' +
    group.operations.map(key => '<option value="' + key + '" ' + (operation === key ? "selected" : "") + '>' +
      esc(MATH_OPERATIONS[key].label) + '</option>').join("") + '</optgroup>'
  ).join("");
  const inputRows = mathInputDefinitions(operation).map(def => {
    const socket = "input-" + def.key;
    const linked = linkedValue(node.id, socket, evaluation);
    const linkedInput = hasIncomingConnection(node.id, socket, "value") &&
      !hasCyclicValueInput(node.id, socket);
    const value = linked !== undefined ? linked : linkedInput ? "" : Number(p.inputs?.[def.key] ?? 0);
    return '<div class="node-field math-input-field"><span>' + esc(def.label) + '</span>' +
      '<input data-k="' + socket + '" type="number" step="any" value="' + esc(value) + '"' +
      (linkedInput ? " disabled" : "") + '>' +
      '<span class="socket value-in' + (hasCyclicValueInput(node.id, "input-" + def.key) ? " error" : hasIncomingConnection(node.id, "input-" + def.key, "value") ? " connected" : "") + '" data-node-id="' + node.id + '" data-socket="input-' + def.key +
      '" data-kind="value" data-direction="input" title="' + esc(def.label) + ' input"></span></div>';
  }).join("");
  const output = evaluation.values[node.id];
  return '<article class="node math-node ' + (node.id === selected ? "selected" : "") +
    '" data-node="' + node.id + '" style="left:' + pos(node, index).x + 'px;top:' + pos(node, index).y + 'px">' +
    '<div class="node-header" data-drag="' + node.id + '"><strong>Math</strong></div>' +
    '<div class="node-ports">' +
      '<div class="node-port previous-port"><span class="socket flow-in' + (hasIncomingConnection(node.id, "input", "flow") ? " connected" : "") + '" data-node-id="' + node.id + '" data-socket="input" data-kind="flow" data-direction="input"></span><span>Previous</span></div>' +
      '<div class="node-port next-port"><span>Next</span><span class="socket flow-out' +
        (hasOutgoingConnection(node.id, "output", "flow") ? " connected" : "") +
        '" data-node-id="' + node.id + '" data-socket="output" data-kind="flow" data-direction="output" title="Next"></span></div>' +
    '</div><div class="node-content math-node-content">' +
      '<div class="node-field math-operation-field"><span>Operation</span><select data-k="operation">' +
        operationOptions + '</select></div>' +
      inputRows +
      '<div class="node-field math-output-field"><span>Value</span><output>' +
        (Number.isFinite(output) ? esc(num(output)) : "—") +
        '</output><span class="socket value-output' + (hasOutgoingConnection(node.id, "output", "value") ? " connected" : "") + '" data-node-id="' + node.id + '" data-socket="output" data-kind="value" data-direction="output" title="Math output"></span></div>' +
      '<label class="node-toggle">Clamp <input data-k="useClamp" type="checkbox" ' + (p.useClamp ? "checked" : "") + '></label>' +
    '</div></article>';
}
function valueMarkup(node, index) {
  return '<article class="node value-node ' + (node.id === selected ? "selected" : "") +
    '" data-node="' + node.id + '" style="left:' + pos(node, index).x + 'px;top:' + pos(node, index).y + 'px">' +
    '<div class="node-header" data-drag="' + node.id + '"><strong>Value</strong></div>' +
    '<div class="node-content value-node-content">' +
      '<div class="node-field value-source-field"><span>Value</span><input data-k="value" type="number" step="any" value="' + esc(node.params.value) + '">' +
        '<span class="socket value-output' + (hasOutgoingConnection(node.id, "output", "value") ? " connected" : "") + '" data-node-id="' + node.id + '" data-socket="output" data-kind="value" data-direction="output" title="Value output"></span></div>' +
    '</div></article>';
}
function canvasMarkup(node, index, evaluation) {
  const settings = node.params || {};
  const size = rasterSize({ width: settings.width ?? r.canvas.width, height: settings.height ?? r.canvas.height });
  const presetSize = settings.square && settings.squareRestore ? settings.squareRestore : size;
  const presetEntry = Object.entries(PRESETS).find(([, dimensions]) =>
    (dimensions[0] === presetSize.width && dimensions[1] === presetSize.height) ||
    (dimensions[1] === presetSize.width && dimensions[0] === presetSize.height));
  const format = presetEntry?.[0] || "CUSTOM";
  const flipped = typeof settings.flipped === "boolean"
    ? settings.flipped
    : presetEntry ? (presetSize.width === presetEntry[1][1] && presetSize.height === presetEntry[1][0])
      : presetSize.width > presetSize.height;
  const presetOptions = Object.keys(PRESETS).map(key =>
    '<option value="' + esc(key) + '" ' + (format === key ? "selected" : "") + '>' + esc(key) + '</option>'
  ).join("");
  return '<article class="node canvas-node ' + (node.id === selected ? "selected" : "") +
    '" data-node="' + node.id + '" style="left:' + pos(node, index).x + 'px;top:' + pos(node, index).y + 'px">' +
    '<div class="node-header" data-drag="' + node.id + '"><strong>Canvas</strong></div>' +
    '<div class="node-ports"><div class="node-port next-port"><span>Next</span><span class="socket flow-out' +
      (hasOutgoingConnection(node.id, "output", "flow") ? " connected" : "") +
      '" data-node-id="' + node.id + '" data-socket="output" data-kind="flow" data-direction="output" title="Next"></span></div></div>' +
    '<div class="node-content canvas-node-content">' +
      '<div class="node-field canvas-setting-field"><span>Preset</span><select data-k="canvasFormat">' +
        presetOptions +
        '<option value="CUSTOM" ' + (format === "CUSTOM" ? "selected" : "") + '>Custom</option></select></div>' +
      '<div class="node-field canvas-setting-field"><span>Width</span><input data-k="canvasWidth" type="number" min="1" step="1" value="' + size.width + '"></div>' +
      '<div class="node-field canvas-setting-field"><span>Height</span><input data-k="canvasHeight" type="number" min="1" step="1" value="' + size.height + '"></div>' +
      '<label class="node-toggle canvas-toggle">Square Canvas <input data-k="canvasSquare" type="checkbox" ' + (settings.square ? "checked" : "") + '></label>' +
      '<label class="node-toggle canvas-toggle">Flipped <input data-k="canvasFlipped" type="checkbox" ' + (flipped ? "checked" : "") + '></label>' +
      '<div class="node-divider"></div>' +
      '<div class="node-field canvas-output-field"><span>Height</span><output>' + esc(num(size.height)) + ' px</output>' +
        '<span class="socket value-output' + (hasOutgoingConnection(node.id, "height", "value") ? " connected" : "") + '" data-node-id="' + node.id + '" data-socket="height" data-kind="value" data-direction="output" title="Height output"></span></div>' +
      '<div class="node-field canvas-output-field"><span>Width</span><output>' + esc(num(size.width)) + ' px</output>' +
        '<span class="socket value-output' + (hasOutgoingConnection(node.id, "width", "value") ? " connected" : "") + '" data-node-id="' + node.id + '" data-socket="width" data-kind="value" data-direction="output" title="Width output"></span></div>' +
    '</div></article>';
}
function joinMarkup(node, index) {
  return '<article class="node join-node ' + (node.id === selected ? "selected" : "") +
    '" data-node="' + node.id + '" style="left:' + pos(node, index).x + 'px;top:' + pos(node, index).y + 'px">' +
    '<div class="node-header" data-drag="' + node.id + '"><strong>Join</strong></div>' +
    '<div class="node-ports join-node-ports"><div class="join-inputs">' +
      '<div class="node-port previous-port"><span class="socket flow-in' +
        (hasIncomingConnection(node.id, "input-a", "flow") ? " connected" : "") +
        '" data-node-id="' + node.id + '" data-socket="input-a" data-kind="flow" data-direction="input" title="Branch A"></span><span>A</span></div>' +
      '<div class="node-port previous-port"><span class="socket flow-in' +
        (hasIncomingConnection(node.id, "input-b", "flow") ? " connected" : "") +
        '" data-node-id="' + node.id + '" data-socket="input-b" data-kind="flow" data-direction="input" title="Branch B"></span><span>B</span></div>' +
    '</div><div class="node-port next-port"><span>Next</span><span class="socket flow-out' +
      (hasOutgoingConnection(node.id, "output", "flow") ? " connected" : "") +
      '" data-node-id="' + node.id + '" data-socket="output" data-kind="flow" data-direction="output" title="Joined Flow"></span></div></div>' +
    '</article>';
}
function outputMarkup(node, index, evaluation) {
  const canvases = r.nodes.filter(item => item.type === "canvas");
  const ports = canvases.map((canvas, canvasIndex) =>
    '<div class="node-port previous-port output-canvas-port"><span class="socket flow-in' +
      (hasIncomingConnection(node.id, "canvas:" + canvas.id, "flow") ? " connected" : "") +
      '" data-node-id="' + node.id + '" data-socket="canvas:' + canvas.id +
      '" data-kind="flow" data-direction="input" title="Canvas ' + (canvasIndex + 1) + '"></span><span>Canvas ' +
      (canvasIndex + 1) + '</span></div>').join("");
  const operationCount = evaluation.results[node.id]
    ? evaluation.results[node.id].operations.length : "—";
  return '<article class="node output-node ' + (node.id === selected ? "selected" : "") +
    '" data-node="' + node.id + '" style="left:' + pos(node, index).x + 'px;top:' + pos(node, index).y + 'px">' +
    '<div class="node-header" data-drag="' + node.id + '"><strong>Output</strong></div>' +
    '<div class="node-ports output-canvas-ports">' + (ports || '<span class="output-no-canvas">Add a Canvas</span>') + '</div>' +
    '<div class="node-content output-node-content"><div class="node-field output-value-field">' +
      '<span>Operations</span><output>' + esc(operationCount) + '</output>' +
    '</div></div></article>';
}
function mappingMarkup(node, index, evaluation) {
  const p = node.params || {}, range = evaluation.mappingRanges?.[node.id] || { max: 0, value: 0 };
  const max = Math.max(1, range.max), value = range.max ? range.value : 0;
  const input = (axis, value) =>
    '<div class="node-field mapping-value-field"><span>' + axis + '</span><input data-k="' + axis.toLowerCase() +
    '" type="number" step="any" value="' + esc(Number.isFinite(Number(value)) ? Number(value) : 0) +
    '"><span class="socket value-in' +
    (hasCyclicValueInput(node.id, "input-" + axis.toLowerCase()) ? " error" :
      hasIncomingConnection(node.id, "input-" + axis.toLowerCase(), "value") ? " connected" : "") +
    '" data-node-id="' + node.id + '" data-socket="input-' + axis.toLowerCase() +
    '" data-kind="value" data-direction="input" title="' + axis + ' Value input"></span></div>';
  const nodeError = evaluation.errors.find(error => error.nodeId === node.id);
  return '<article class="node mapping-node ' + (node.id === selected ? "selected" : "") +
    (nodeError ? " invalid" : "") + '" data-node="' + node.id + '" style="left:' + pos(node, index).x +
    'px;top:' + pos(node, index).y + 'px">' +
    '<div class="node-header" data-drag="' + node.id + '"><strong>Mapping</strong></div>' +
    '<div class="node-ports"><div class="node-port previous-port"><span class="socket flow-in' +
      (hasIncomingConnection(node.id, "input", "flow") ? " connected" : "") +
      '" data-node-id="' + node.id + '" data-socket="input" data-kind="flow" data-direction="input"></span><span>Previous</span></div>' +
      '<div class="node-port next-port"><span>Next</span><span class="socket flow-out' +
      (hasOutgoingConnection(node.id, "output", "flow") ? " connected" : "") +
      '" data-node-id="' + node.id + '" data-socket="output" data-kind="flow" data-direction="output"></span></div></div>' +
    '<div class="node-content mapping-node-content">' + input("X", p.x) +
      input("Y", p.y) +
      '<div class="node-divider"></div><div class="mapping-range-heading"><span>Affected entities</span><output>' +
      (range.max ? value + " / " + range.max : "—") + '</output></div>' +
      '<input class="mapping-range" data-k="affectedCount" type="range" min="0" max="' + max +
      '" step="1" value="' + value + '"' + (range.max ? "" : " disabled") + '>' +
      (nodeError ? '<div class="node-validation-error" role="status">' + esc(nodeError.message) + '</div>' : '') +
    '</div></article>';
}
function nodeMarkup(node, index, evaluation) {
  if (node.type === "value") return valueMarkup(node, index);
  if (node.type === "canvas") return canvasMarkup(node, index, evaluation);
  if (node.type === "math") return mathMarkup(node, index, evaluation);
  if (node.type === "join") return joinMarkup(node, index);
  if (node.type === "mapping") return mappingMarkup(node, index, evaluation);
  if (node.type === "output") return outputMarkup(node, index, evaluation);
  return dividerMarkup(node, index, evaluation);
}
function applyNodeLayers() {
  const elements = Array.from(document.querySelectorAll(".node:not(.placement-pending)"));
  const ids = elements.map(el => el.dataset.node);
  selectionOrder = selectionOrder.filter(id => ids.includes(id));
  elements.forEach(el => {
    if (!selectionOrder.includes(el.dataset.node)) selectionOrder.push(el.dataset.node);
  });
  elements.forEach(el => {
    el.style.zIndex = String(selectionOrder.indexOf(el.dataset.node) + 1);
  });
  const pending = document.querySelector(".node.placement-pending");
  if (pending) pending.style.zIndex = String(selectionOrder.length + 1);
}
function selectNode(id) {
  selected = id;
  if (id) {
    selectionOrder = selectionOrder.filter(nodeId => nodeId !== id);
    selectionOrder.push(id);
  }
  document.querySelectorAll(".node").forEach(el => el.classList.toggle("selected", el.dataset.node === id));
  applyNodeLayers();
}
function socketPoint(side, nodeId, socketName, kind) {
  const viewport = graphViewport(side);
  if (!viewport) return null;
  const socket = all(".socket[data-node-id]", viewport)
    .find(el => el.dataset.nodeId === nodeId && el.dataset.socket === socketName &&
      (!kind || el.dataset.kind === kind));
  if (!socket) return null;
  const rect = socket.getBoundingClientRect(), bounds = viewport.getBoundingClientRect(), view = graphViews[side];
  return { x: (rect.left + rect.width / 2 - bounds.left - view.x) / view.scale,
    y: (rect.top + rect.height / 2 - bounds.top - view.y) / view.scale };
}
function wireCurve(a, b) {
  // Horizontal handles follow the signed distance and remain continuous
  // when nodes pass one another.
  const deltaX = b.x - a.x;
  const handle = Math.max(-180, Math.min(180, deltaX * .45));
  const c1 = { x: a.x + handle, y: a.y };
  const c2 = { x: b.x - handle, y: b.y };
  const pointAt = t => {
    const mt = 1 - t;
    return {
      x: mt * mt * mt * a.x + 3 * mt * mt * t * c1.x + 3 * mt * t * t * c2.x + t * t * t * b.x,
      y: mt * mt * mt * a.y + 3 * mt * mt * t * c1.y + 3 * mt * t * t * c2.y + t * t * t * b.y
    };
  };
  const tangentAt = t => {
    const mt = 1 - t;
    return {
      x: 3 * mt * mt * (c1.x - a.x) + 6 * mt * t * (c2.x - c1.x) + 3 * t * t * (b.x - c2.x),
      y: 3 * mt * mt * (c1.y - a.y) + 6 * mt * t * (c2.y - c1.y) + 3 * t * t * (b.y - c2.y)
    };
  };
  return {
    d: "M " + a.x + " " + a.y + " C " + c1.x + " " + c1.y + " " +
      c2.x + " " + c2.y + " " + b.x + " " + b.y,
    pointAt,
    tangentAt
  };
}
function pathBetween(a, b) {
  return wireCurve(a, b).d;
}
function wireArrowMarkup(a, b, color) {
  const curve = wireCurve(a, b), point = curve.pointAt(.58), tangent = curve.tangentAt(.58);
  const length = Math.hypot(tangent.x, tangent.y);
  if (length < .001) return "";
  const ux = tangent.x / length, uy = tangent.y / length;
  const nx = -uy, ny = ux;
  const tip = { x: point.x + ux * 7, y: point.y + uy * 7 };
  const base = { x: point.x - ux * 4.5, y: point.y - uy * 4.5 };
  const left = { x: base.x + nx * 4.5, y: base.y + ny * 4.5 };
  const right = { x: base.x - nx * 4.5, y: base.y - ny * 4.5 };
  const points = [tip, left, right].map(p => num(p.x) + "," + num(p.y)).join(" ");
  return '<polygon class="wire-direction-arrow" points="' + points + '" fill="' + color + '"/>';
}
function linkIndexForPort(port) {
  if (port.direction !== "input") return -1;
  return (r.links || []).findIndex(link => link.kind === port.kind &&
    link.to.nodeId === port.nodeId && link.to.socket === port.socket);
}
function renderWiresForSide(side) {
  const svg = wiresSvg(side);
  if (!svg) return;
  const flowPaths = [];
  const errorPaths = [];
  const valuePaths = [];
  const gradients = [];
  const heatmapColors = heatmapModes[side]
    ? new Map(Array.from(graphNodes(side)?.querySelectorAll(".node") || [])
        .map(element => [element.dataset.node, element.style.getPropertyValue("--heatmap-color")]))
    : null;
  const cyclicLinks = new Set(graphEvaluation?.cyclicValueLinks || []);
  const connection = pendingConnection?.side === side ? pendingConnection : null;
  const activeIndex = connection && connection.linkedIndex >= 0 ? connection.linkedIndex : -1;
  (r.links || []).forEach((link, index) => {
    if (index === activeIndex) return;
    const a = socketPoint(side, link.from.nodeId, link.from.socket, link.kind);
    const b = socketPoint(side, link.to.nodeId, link.to.socket, link.kind);
    const cyclic = cyclicLinks.has(index);
    const color = cyclic ? "var(--theme-danger)" :
      link.kind === "value" ? "var(--theme-value-accent)" : "var(--theme-flow-accent)";
    let wireColor = color;
    if (a && b && link.kind === "flow" && heatmapColors) {
      const fromColor = heatmapColors.get(link.from.nodeId);
      const toColor = heatmapColors.get(link.to.nodeId);
      if (fromColor && toColor) {
        const gradientId = "flow-heatmap-" + side + "-" + index;
        gradients.push('<linearGradient id="' + gradientId + '" gradientUnits="userSpaceOnUse"' +
          ' x1="' + num(a.x) + '" y1="' + num(a.y) + '" x2="' + num(b.x) + '" y2="' + num(b.y) + '">' +
          '<stop offset="0%" stop-color="' + fromColor + '"/>' +
          '<stop offset="100%" stop-color="' + toColor + '"/>' +
          '</linearGradient>');
        wireColor = "url(#" + gradientId + ")";
      }
    }
    if (a && b) {
      const wireClasses = [
        cyclic ? "wire-error" : "",
        link.kind === "value" ? "value-wire" : "flow-wire"
      ].filter(Boolean).join(" ");
      const layerPaths = cyclic ? errorPaths : link.kind === "flow" ? flowPaths : valuePaths;
      layerPaths.push('<path' + (wireClasses ? ' class="' + wireClasses + '"' : '') + ' data-link-index="' + index + '" d="' + pathBetween(a, b) +
        '" fill="none" stroke="' + wireColor + '" stroke-width="' + (cyclic ? "3" : "2.4") +
        '" stroke-linecap="round">' + (cyclic ? '<title>Value dependency cycle — connection ignored during calculation</title>' : '') + '</path>');
      if (link.kind === "flow") layerPaths.push(wireArrowMarkup(a, b, wireColor));
    }
  });
  if (connection) {
    const port = connection.port;
    const activeLink = activeIndex >= 0 ? r.links[activeIndex] : null;
    const fixedPort = activeLink ? (port.direction === "input" ? activeLink.from : activeLink.to) : null;
    const fixed = fixedPort ? socketPoint(side, fixedPort.nodeId, fixedPort.socket, port.kind) : null;
    const socket = socketPoint(side, port.nodeId, port.socket, port.kind);
    const start = activeLink
      ? (port.direction === "input" ? fixed : connection.point)
      : (port.direction === "input" ? connection.point : socket);
    const end = activeLink
      ? (port.direction === "input" ? connection.point : fixed)
      : (port.direction === "input" ? socket : connection.point);
    if (start && end) {
      const connectionLayer = port.kind === "flow" ? flowPaths : valuePaths;
      connectionLayer.push('<path d="' + pathBetween(start, end) +
        '" fill="none" stroke="var(--theme-output-text)" stroke-width="2.4" stroke-linecap="round" stroke-dasharray="5 5"/>');
      if (port.kind === "flow") connectionLayer.push(wireArrowMarkup(start, end, "var(--theme-output-text)"));
    }
  }
  const layers =
    '<g class="wire-layer wire-layer-value">' + valuePaths.join("") + '</g>' +
    '<g class="wire-layer wire-layer-errors">' + errorPaths.join("") + '</g>' +
    '<g class="wire-layer wire-layer-flow">' + flowPaths.join("") + '</g>';
  svg.innerHTML = (gradients.length ? "<defs>" + gradients.join("") + "</defs>" : "") + layers;
}
function renderWires(side) {
  for (const editorSide of (side ? [side] : ["left", "right"])) renderWiresForSide(editorSide);
}
function disconnectLink(index) {
  if (!Number.isInteger(index) || index < 0 || index >= (r.links || []).length) return false;
  r.links.splice(index, 1);
  dirty();
  return true;
}
function applyView(side) {
  const view = graphViews[side], world = graphWorld(side), viewport = graphViewport(side);
  if (!view || !world || !viewport) return;
  world.style.transform = "translate(" + view.x + "px," + view.y + "px) scale(" + view.scale + ")";
  const gridZoom = view.scale / NODE_ZOOM_MIN;
  const gridStep = GRID_BASE_STEP * gridZoom;
  const gridDot = GRID_BASE_DOT * gridZoom;
  viewport.style.backgroundSize = gridStep + "px " + gridStep + "px";
  viewport.style.backgroundPosition = view.x + "px " + view.y + "px";
  viewport.style.setProperty("--grid-dot", gridDot + "px");
}
function bindNodes(side) {
  const viewportEl = graphViewport(side);
  all(".node:not(.placement-pending)", graphNodes(side)).forEach(el => {
    el.addEventListener("pointerdown", event => {
      if (pendingPlacement || event.button !== 0) return;
      const socket = event.target.closest(".socket");
      selectNode(el.dataset.node);
      if (socket) {
        const port = { nodeId: socket.dataset.nodeId, socket: socket.dataset.socket,
          kind: socket.dataset.kind, direction: socket.dataset.direction };
        const linkedIndex = port.direction === "input" ? linkIndexForPort(port) : -1;
        pendingConnection = { side, port, linkedIndex,
          point: socketPoint(side, socket.dataset.nodeId, socket.dataset.socket, socket.dataset.kind) };
        if (linkedIndex >= 0) document.body.classList.add("rewiring-connection");
        viewportEl.setPointerCapture(event.pointerId);
        renderWires(side);
        event.preventDefault();
        event.stopPropagation();
        return;
      }
      if (event.target.closest("button,input,select")) return;
      if (event.target.closest(".node-header")) {
        const node = r.nodes.find(item => item.id === el.dataset.node), p = pos(node, r.nodes.indexOf(node));
        const bounds = viewportEl.getBoundingClientRect(), view = graphViews[side];
        const wx = (event.clientX - bounds.left - view.x) / view.scale;
        const wy = (event.clientY - bounds.top - view.y) / view.scale;
        drag = { side, id: node.id, dx: wx - p.x, dy: wy - p.y };
        document.body.classList.add("dragging-node");
        viewportEl.setPointerCapture(event.pointerId);
        event.preventDefault();
      }
    });
    el.addEventListener("change", event => {
      const key = event.target.dataset.k;
      if (!key) return;
      const node = r.nodes.find(item => item.id === el.dataset.node);
      if (node.type === "value" && key === "value") {
        node.params.value = Number(event.target.value);
      } else if (node.type === "canvas") {
        node.params ||= {};
        const size = rasterSize({ width: node.params.width ?? r.canvas.width, height: node.params.height ?? r.canvas.height });
        const presetEntry = Object.entries(PRESETS).find(([, dimensions]) =>
          (dimensions[0] === size.width && dimensions[1] === size.height) ||
          (dimensions[1] === size.width && dimensions[0] === size.height));
        const currentFlipped = typeof node.params.flipped === "boolean"
          ? node.params.flipped
          : presetEntry ? (size.width === presetEntry[1][1] && size.height === presetEntry[1][0])
            : size.width > size.height;
        node.params.flipped = currentFlipped;
        if (key === "canvasFormat" && PRESETS[event.target.value]) {
          const presetSize = canvasPresetSize(event.target.value, { flipped: currentFlipped });
          if (node.params.square) node.params.squareRestore = { ...presetSize };
          const nextSize = node.params.square ? squareCanvasSize(presetSize) : presetSize;
          node.params.width = nextSize.width;
          node.params.height = nextSize.height;
        } else if (key === "canvasWidth") {
          node.params.width = Math.max(1, Math.round(Number(event.target.value) || 1));
          if (node.params.square) Object.assign(node.params, squareCanvasSize(node.params));
        } else if (key === "canvasHeight") {
          node.params.height = Math.max(1, Math.round(Number(event.target.value) || 1));
          if (node.params.square) Object.assign(node.params, squareCanvasSize(node.params));
        } else if (key === "canvasSquare") {
          const nextSize = setCanvasSquare(size, node.params, event.target.checked);
          node.params.width = nextSize.width;
          node.params.height = nextSize.height;
        } else if (key === "canvasFlipped") {
          const nextFlipped = event.target.checked;
          if (nextFlipped !== currentFlipped) {
            [node.params.width, node.params.height] = [node.params.height, node.params.width];
            if (node.params.squareRestore) {
              [node.params.squareRestore.width, node.params.squareRestore.height] =
                [node.params.squareRestore.height, node.params.squareRestore.width];
            }
          }
          node.params.flipped = nextFlipped;
        }
      } else if (node.type === "mapping") {
        node.params ||= { x: 0, y: 0, affectedCount: null };
        if (key === "x" || key === "y") node.params[key] = Number(event.target.value);
        else if (key === "affectedCount") node.params.affectedCount = Number(event.target.value);
      } else if (node.type === "math") {
        node.params ||= { operation: "ADD", inputs: { a: 0, b: 0, c: 0 }, useClamp: false };
        if (key === "operation") {
          node.params.operation = event.target.value;
          const activeInputs = new Set(mathInputDefinitions(node.params.operation).map(def => "input-" + def.key));
          r.links = (r.links || []).filter(link =>
            link.to.nodeId !== node.id || link.kind !== "value" || activeInputs.has(link.to.socket));
        } else if (key.startsWith("input-")) {
          node.params.inputs ||= { a: 0, b: 0, c: 0 };
          node.params.inputs[key.slice(6)] = Number(event.target.value);
        } else if (key === "useClamp") {
          node.params.useClamp = event.target.checked;
        }
      } else if (node.type === "divider" && key === "value") {
        node.params.value = Number(event.target.value);
      } else if (node.type === "divider" && (key === "flipped" || key === "pixelPerfect")) {
        node.params[key] = event.target.checked;
      } else if (node.type === "divider" && key === "orientation") {
        node.params.orientation = event.target.value;
      } else {
        node.params[key] = event.target.value;
      }
      dirty();
      renderGraph();
      preview();
    });
  });
}
function applyHeatmap(side, evaluation) {
  const enabled = Boolean(heatmapModes[side]);
  const heatmapStops = ["heatmap-1", "heatmap-2", "heatmap-3", "heatmap-4", "heatmap-5"]
    .map(token => activeTheme[token]);
  const entries = enabled
    ? createHeatmapSequence(r.nodes, evaluation.executionOrder, r.links, heatmapStops)
    : [];
  const byNodeId = new Map(entries.map(entry => [entry.nodeId, entry]));
  const viewport = graphViewport(side);
  viewport?.classList.toggle("heatmap-mode", enabled);
  const legend = viewport?.querySelector(".heatmap-legend");
  if (legend) {
    legend.hidden = !enabled;
    legend.setAttribute("aria-hidden", String(!enabled));
  }
  const button = editorArea(side)?.querySelector("[data-heatmap-toggle]");
  if (button) {
    button.setAttribute("aria-pressed", String(enabled));
    button.classList.toggle("active", enabled);
  }
  all(".node", graphNodes(side)).forEach(element => {
    const entry = byNodeId.get(element.dataset.node);
    element.classList.toggle("heatmap-active", Boolean(entry));
    if (entry) {
      element.style.setProperty("--heatmap-color", entry.color);
      element.title = "Heatmap · step " + (entry.index + 1) + " of " + entry.total;
    } else {
      element.style.removeProperty("--heatmap-color");
      element.removeAttribute("title");
    }
  });
}
function renderGraph() {
  const evaluation = calculate(r);
  graphEvaluation = evaluation;
  const committed = r.nodes.map((node, index) => nodeMarkup(node, index, evaluation)).join("");
  for (const side of ["left", "right"]) {
    const placement = pendingPlacement?.side === side
      ? nodeMarkup(pendingPlacement.node, r.nodes.length, evaluation)
          .replace('class="node ', 'class="node placement-pending ')
      : "";
    graphNodes(side).innerHTML = committed + placement;
    applyHeatmap(side, evaluation);
    bindNodes(side);
    applyView(side);
    renderWires(side);
  }
  applyNodeLayers();
}
function applyEditorTypes() {
  for (const side of ["left", "right"]) {
    const type = editorTypes[side];
    const select = editorArea(side).querySelector("[data-editor-select]");
    select.value = type;
    previewArea(side).hidden = type !== "viewport";
    nodeEditor(side).hidden = type !== "nodes";
    editorArea(side).querySelector("[data-add-wrap]").hidden = type !== "nodes";
    editorArea(side).querySelector("[data-heatmap-toggle]").hidden = type !== "nodes";
  }
}
function setEditorType(side, type) {
  if (!["left", "right"].includes(side) || !["viewport", "nodes"].includes(type)) return;
  editorTypes[side] = type;
  if (pendingPlacement?.side === side) cancelNodePlacement();
  hideAddMenu();
  try { localStorage.setItem("grid-recipe-editor-types-v1", JSON.stringify(editorTypes)); } catch {}
  applyEditorTypes();
  preview();
  renderGraph();
}
function applyEditorSplit() {
  const ratio = Math.max(.25, Math.min(.75, editorSplitRatio));
  editorSplitRatio = ratio;
  const split = document.querySelector(".split");
  split.style.setProperty("--left-editor-fr", (ratio * 100) + "fr");
  split.style.setProperty("--right-editor-fr", ((1 - ratio) * 100) + "fr");
}
function updateEditorSplit(clientX) {
  const split = document.querySelector(".split"), bounds = split.getBoundingClientRect();
  const gutter = document.querySelector(".editor-splitter").offsetWidth || 6;
  const usable = Math.max(1, bounds.width - gutter);
  const minLeft = Math.min(260, usable * .45);
  const minRight = Math.min(280, usable * .45);
  const leftWidth = Math.max(minLeft, Math.min(clientX - bounds.left, usable - minRight));
  editorSplitRatio = leftWidth / usable;
  applyEditorSplit();
  repositionOpenMenus();
}
function finishEditorResize() {
  if (!resizingEditors) return;
  resizingEditors = false;
  document.body.classList.remove("resizing-editors");
  try { localStorage.setItem("grid-recipe-editor-split-v1", String(editorSplitRatio)); } catch {}
  preview();
}

function render() {
  preview();
  renderGraph();
}
function graphPoint(side, clientX, clientY) {
  const rect = graphViewport(side).getBoundingClientRect(), view = graphViews[side];
  return { x: (clientX - rect.left - view.x) / view.scale,
    y: (clientY - rect.top - view.y) / view.scale };
}
function startNodePlacement(type, side, clientX, clientY) {
  let node;
  const uniqueType = ["output"].includes(type) ? type : null;
  if (uniqueType && r.nodes.some(item => item.type === uniqueType)) {
    selected = r.nodes.find(item => item.type === uniqueType).id;
    renderGraph();
    hideAddMenu();
    return;
  }
  if (type === "value") node = makeValueNode();
  else if (type === "canvas") node = makeCanvasNode();
  else if (type === "output") node = makeOutputNode();
  else if (type === "math") node = makeMathNode();
  else if (type === "join") node = makeJoinNode();
  else if (type === "mapping") node = makeMappingNode();
  else node = divider(r.nodes.filter(item => item.type === "divider").length + 1);
  node.ui = graphPoint(side, clientX, clientY);
  pendingPlacement = { node, side };
  selected = null;
  renderGraph();
  hideAddMenu();
}
function updateNodePlacement(side, clientX, clientY) {
  if (!pendingPlacement || pendingPlacement.side !== side) return;
  pendingPlacement.node.ui = graphPoint(side, clientX, clientY);
  const el = graphNodes(side).querySelector(".placement-pending");
  if (el) {
    el.style.left = pendingPlacement.node.ui.x + "px";
    el.style.top = pendingPlacement.node.ui.y + "px";
  }
}
function cancelNodePlacement() {
  if (!pendingPlacement) return;
  pendingPlacement = null;
  renderGraph();
}
function commitNodePlacement() {
  if (!pendingPlacement) return false;
  const node = pendingPlacement.node;
  pendingPlacement = null;
  r.nodes.push(node);
  dirty();
  renderGraph();
  selectNode(node.id);
  preview();
  return true;
}
function deleteNode(id) {
  r.nodes = r.nodes.filter(node => node.id !== id);
  r.links = (r.links || []).filter(link => link.from.nodeId !== id && link.to.nodeId !== id);
  selectionOrder = selectionOrder.filter(nodeId => nodeId !== id);
  if (selected === id) selected = null;
  dirty();
  hideContextMenu();
  renderGraph();
  preview();
}
function duplicateNode(id) {
  const source = r.nodes.find(node => node.id === id);
  if (!source) return;
  if (source.type === "output") { hideContextMenu(); return; }
  const copy = JSON.parse(JSON.stringify(source));
  const prefix = copy.type === "value" ? "val_" : copy.type === "canvas" ? "can_" :
    copy.type === "math" ? "math_" : copy.type === "output" ? "out_" :
      copy.type === "join" ? "join_" : copy.type === "mapping" ? "map_" : "div_";
  copy.id = makeId().replace("div_", prefix);
  const index = r.nodes.indexOf(source);
  copy.ui = { x: pos(source, index).x + 65, y: pos(source, index).y + 85 };
  if (copy.type === "canvas") {
    copy.params ||= {};
    copy.params.previewX = 0;
    copy.params.previewY = 0;
  }
  r.nodes.splice(index + 1, 0, copy);
  dirty();
  hideContextMenu();
  renderGraph();
  selectNode(copy.id);
  preview();
}
function positionContextMenu() {
  const menu = $("contextMenu");
  if (!contextMenuAnchor || menu.classList.contains("hidden")) return;
  const margin = 8, width = menu.offsetWidth, height = menu.offsetHeight;
  const left = Math.max(margin, Math.min(contextMenuAnchor.x, window.innerWidth - width - margin));
  const belowTop = contextMenuAnchor.y;
  const top = belowTop + height <= window.innerHeight - margin
    ? belowTop
    : Math.max(margin, contextMenuAnchor.y - height);
  menu.style.left = left + "px";
  menu.style.top = top + "px";
}
function showContextMenu(x, y, id) {
  selectNode(id);
  contextMenuAnchor = { x, y };
  const menu = $("contextMenu");
  menu.classList.remove("hidden");
  positionContextMenu();
}
function hideContextMenu() {
  $("contextMenu").classList.add("hidden");
  contextMenuAnchor = null;
}
function hideAppMenus() {
  document.querySelectorAll(".menu-popover,.menu-submenu").forEach(menu => menu.classList.add("hidden"));
  document.querySelectorAll(".menu-trigger").forEach(button => button.classList.remove("active"));
  activeAppMenu = null;
}
function toggleAppMenu(name, trigger) {
  const menu = $(name + "Menu");
  const shouldOpen = menu.classList.contains("hidden") || activeAppMenu !== name;
  hideAppMenus();
  if (shouldOpen) {
    menu.classList.remove("hidden");
    trigger.classList.add("active");
    activeAppMenu = name;
  }
}
function hideAddMenu() {
  all("[data-add-menu],[data-add-submenu]").forEach(menu => menu.classList.add("hidden"));
}
function positionAddMenu(side) {
  const area = editorArea(side), trigger = area.querySelector("[data-add-button]");
  const menu = area.querySelector("[data-add-menu]");
  const anchor = trigger.getBoundingClientRect(), margin = 8;
  const width = menu.offsetWidth, height = menu.offsetHeight;
  const left = Math.max(margin, Math.min(anchor.right - width, window.innerWidth - width - margin));
  const belowTop = anchor.bottom + 4;
  const top = belowTop + height <= window.innerHeight - margin
    ? belowTop
    : Math.max(margin, anchor.top - height - 4);
  menu.style.position = "fixed";
  menu.style.left = left + "px";
  menu.style.right = "auto";
  menu.style.top = top + "px";
}
function positionAddSubmenu(side, categoryButton) {
  const area = editorArea(side), menu = area.querySelector("[data-add-menu]");
  const submenu = area.querySelector("[data-add-submenu]");
  const root = menu.getBoundingClientRect(), anchor = categoryButton.getBoundingClientRect();
  const margin = 8, gap = 3, width = submenu.offsetWidth, height = submenu.offsetHeight;
  const freeRight = window.innerWidth - root.right - margin;
  const freeLeft = root.left - margin;
  const openRight = freeRight >= width + gap || freeRight >= freeLeft;
  let left = openRight ? root.right + gap : root.left - width - gap;
  left = Math.max(margin, Math.min(left, window.innerWidth - width - margin));
  const top = Math.max(margin, Math.min(anchor.top, window.innerHeight - height - margin));
  submenu.style.position = "fixed";
  submenu.style.left = left + "px";
  submenu.style.right = "auto";
  submenu.style.top = top + "px";
}
function repositionOpenMenus() {
  for (const side of ["left", "right"]) {
    const area = editorArea(side), menu = area.querySelector("[data-add-menu]");
    if (menu.classList.contains("hidden")) continue;
    positionAddMenu(side);
    const submenu = area.querySelector("[data-add-submenu]");
    const activeCategory = menu.querySelector("[data-category].active");
    if (!submenu.classList.contains("hidden") && activeCategory) {
      positionAddSubmenu(side, activeCategory);
    }
  }
  positionContextMenu();
}
function addCategory(side, category, categoryButton) {
  const submenu = editorArea(side).querySelector("[data-add-submenu]");
  const menu = editorArea(side).querySelector("[data-add-menu]");
  const items = category === "geometry" ? [{ type: "divider", label: "Divider" }] :
    category === "math" ? [{ type: "math", label: "Math" }] :
    category === "flow" ? [{ type: "join", label: "Join" }, { type: "mapping", label: "Mapping" }] :
    category === "output" ? [{ type: "output", label: "Output" }] :
    [{ type: "canvas", label: "Canvas" }, { type: "value", label: "Value" }];
  submenu.innerHTML = items.map(item => '<button data-add-type="' + item.type + '">' + item.label + '</button>').join("");
  submenu.classList.remove("hidden");
  menu.querySelectorAll("[data-category]").forEach(button =>
    button.classList.toggle("active", button.dataset.category === category));
  positionAddSubmenu(side, categoryButton);
}
function commitConnection(first, second, replacingIndex = -1) {
  const changed = connectNodes(r, first, second, replacingIndex);
  if (changed) dirty();
  return changed;
}
function download(name, blob) {
  const anchor = document.createElement("a"), url = URL.createObjectURL(blob);
  anchor.href = url; anchor.download = name; anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function filename() { return (r.name || "grid-recipe").toLowerCase().replace(/[^a-z0-9-_]+/g, "-"); }
async function saveJson(saveAs = false) {
  try {
    const result = await window.sqe.saveRecipe({
      content: JSON.stringify(r, null, 2),
      defaultName: filename() + ".gridrecipe.json",
      saveAs
    });
    if (result?.saved) {
      $("statusMessage").textContent = "Saved";
      $("statusMessage").classList.remove("hidden");
    }
  } catch (error) {
    alert(error.message || "Could not save the recipe.");
  }
}
async function openRecipeFile() {
  try {
    const opened = await window.sqe.openRecipe();
    if (!opened || opened.canceled) return;
    try {
      const recipe = JSON.parse(opened.content), errors = validate(recipe);
      if (errors.length) throw Error(errors.join(", "));
      r = migrateRecipe(recipe);
      resetHistory();
      selected = null;
      selectionOrder = [];
      pendingConnection = null;
      pendingPlacement = null;
      fmt = Object.keys(PRESETS).find(key =>
        (PRESETS[key][0] === r.canvas.width && PRESETS[key][1] === r.canvas.height) ||
        (PRESETS[key][1] === r.canvas.width && PRESETS[key][0] === r.canvas.height)) || "CUSTOM";
      dirty(false);
      render();
    } catch (error) {
      await window.sqe.newRecipe();
      throw error;
    }
  } catch (error) {
    alert(error.message || "Could not open the recipe.");
  }
}
async function newRecipe() {
  try {
    await window.sqe.newRecipe();
    r = defaultRecipe();
    ensureCanvasNode();
    resetHistory();
    fmt = "A4";
    selected = null;
    selectionOrder = [];
    drag = null;
    pan = null;
    pendingConnection = null;
    pendingPlacement = null;
    hideContextMenu();
    hideAddMenu();
    dirty(false);
    render();
  } catch (error) {
    alert(error.message || "Could not create a new recipe.");
  }
}
function getExportChannels() {
  const output = r.nodes.find(node => node.type === "output");
  if (!output) return [];
  const evaluation = calculate(r);
  const available = new Set(Object.keys(evaluation.previewCanvasLayouts || {}));
  let index = 0;
  const channels = r.nodes.filter(node => node.type === "canvas" && available.has(node.id)).map(node => {
    const size = rasterSize({
      width: node.params?.width ?? r.canvas.width,
      height: node.params?.height ?? r.canvas.height
    });
    index++;
    return {
      id: node.id,
      index,
      width: size.width,
      height: size.height,
      label: "Canvas " + index,
      dimensions: size.width + " × " + size.height + " px"
    };
  });
  if (!channels.length && available.has("__legacy_canvas__")) {
    const size = rasterSize(r.canvas || { width: 2480, height: 3508 });
    channels.push({
      id: "__legacy_canvas__",
      index: 1,
      width: size.width,
      height: size.height,
      label: "Canvas",
      dimensions: size.width + " × " + size.height + " px"
    });
  }
  return channels;
}
function updateExportSummary() {
  const selected = all("[data-export-canvas]:checked", $("exportChannels"));
  const total = all("[data-export-canvas]", $("exportChannels")).length;
  $("exportSummary").textContent = selected.length + " of " + total + " channels selected";
  $("startExport").disabled = selected.length === 0;
}
function openExportDialog() {
  hideAppMenus();
  const channels = getExportChannels();
  $("exportChannels").innerHTML = channels.length
    ? channels.map(channel =>
        '<label class="export-channel-option">' +
          '<input type="checkbox" data-export-canvas="' + esc(channel.id) + '" checked>' +
          '<span><strong>' + esc(channel.label) + '</strong>' +
          '<small>' + esc(channel.dimensions) + '</small></span>' +
        '</label>'
      ).join("")
    : '<div class="export-empty">No connected Canvas channels found in Output.</div>';
  $("startExport").disabled = channels.length === 0;
  updateExportSummary();
  $("exportOverlay").classList.remove("hidden");
  $("closeExport").focus();
}
function closeExportDialog() {
  $("exportOverlay").classList.add("hidden");
}
function exportPng(svgMarkup, outputName) {
  const image = new Image();
  const url = URL.createObjectURL(new Blob([svgMarkup], { type: "image/svg+xml" }));
  image.onload = () => {
    const width = image.naturalWidth || image.width;
    const height = image.naturalHeight || image.height;
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) {
      URL.revokeObjectURL(url);
      alert("Could not create the PNG export canvas.");
      return;
    }
    context.drawImage(image, 0, 0, width, height);
    canvas.toBlob(blob => {
      if (blob) download(outputName, blob);
      else alert("Could not encode the PNG export.");
      URL.revokeObjectURL(url);
    }, "image/png");
  };
  image.onerror = () => {
    URL.revokeObjectURL(url);
    alert("Could not render the SVG for PNG export.");
  };
  image.src = url;
}
function performExport() {
  const selectedCanvasIds = all("[data-export-canvas]:checked", $("exportChannels"))
    .map(input => input.dataset.exportCanvas);
  if (!selectedCanvasIds.length) return;
  const format = $("exportFormat").value === "png" ? "png" : "svg";
  const svgMarkup = svgFor(r, { canvasIds: selectedCanvasIds });
  const outputName = filename() + "-export." + format;
  closeExportDialog();
  if (format === "svg") {
    download(outputName, new Blob([svgMarkup], { type: "image/svg+xml" }));
  } else {
    exportPng(svgMarkup, outputName);
  }
}
all("[data-add-button]").forEach(button => {
  button.onclick = () => {
    const side = button.dataset.addButton;
    const menu = editorArea(side).querySelector("[data-add-menu]");
    if (!menu.classList.contains("hidden")) { hideAddMenu(); return; }
    hideAddMenu();
    menu.classList.remove("hidden");
    positionAddMenu(side);
  };
});
all("[data-heatmap-toggle]").forEach(button => {
  button.onclick = () => {
    const side = button.dataset.heatmapToggle;
    heatmapModes[side] = !heatmapModes[side];
    button.setAttribute("aria-pressed", String(heatmapModes[side]));
    button.classList.toggle("active", heatmapModes[side]);
    renderGraph();
  };
});
all("[data-add-menu]").forEach(menu => {
  const side = menu.dataset.addMenu;
  menu.querySelectorAll("[data-category]").forEach(button =>
    button.onclick = () => addCategory(side, button.dataset.category, button));
});
all("[data-add-submenu]").forEach(submenu => {
  const side = submenu.dataset.addSubmenu;
  submenu.onclick = event => {
    const button = event.target.closest("[data-add-type]");
    if (button) startNodePlacement(button.dataset.addType, side, event.clientX, event.clientY);
  };
});
$("contextMenu").onclick = event => {
  const command = event.target.closest("[data-command]")?.dataset.command;
  if (command === "delete") deleteNode(selected);
  if (command === "duplicate") duplicateNode(selected);
};
document.querySelectorAll("[data-menu-toggle]").forEach(trigger => {
  trigger.onclick = () => toggleAppMenu(trigger.dataset.menuToggle, trigger);
});
$("undoAction").onclick = () => { undo(); hideAppMenus(); };
$("redoAction").onclick = () => { redo(); hideAppMenus(); };
$("preferencesAction").onclick = openPreferences;
$("closePreferences").onclick = closePreferences;

const windowTitleElement = document.querySelector("[data-window-title]");
const maximizeControl = document.querySelector('[data-window-action="maximize"]');
function applyWindowState(state) {
  if (!state || !maximizeControl) return;
  const maximized = Boolean(state.maximized || state.fullscreen);
  maximizeControl.querySelector('[data-window-icon="maximize"]').hidden = maximized;
  maximizeControl.querySelector('[data-window-icon="restore"]').hidden = !maximized;
  maximizeControl.title = maximized ? "Restore" : "Maximize";
  maximizeControl.setAttribute("aria-label", maximized ? "Restore window" : "Maximize window");
  maximizeControl.setAttribute("aria-pressed", String(maximized));
}
all("[data-window-action]").forEach(button => {
  button.addEventListener("click", () => {
    const action = button.dataset.windowAction;
    const request = action === "minimize" ? window.sqe.minimizeWindow :
      action === "maximize" ? window.sqe.toggleMaximizeWindow :
      action === "close" ? window.sqe.closeWindow : null;
    if (request) request().catch(error => console.error("Window control failed:", error));
  });
});
window.sqe.onWindowStateChanged(applyWindowState);
window.sqe.onWindowTitleChanged(title => {
  if (windowTitleElement) {
    windowTitleElement.textContent = title;
    windowTitleElement.title = title;
  }
});
window.sqe.getWindowState().then(applyWindowState).catch(error =>
  console.error("Could not read window state:", error));
$("preferencesOverlay").addEventListener("pointerdown", event => {
  if (event.target === $("preferencesOverlay")) closePreferences();
});
$("themePalette").addEventListener("input", event => {
  const input = event.target.closest("[data-theme-color-group],[data-theme-extra-color]");
  if (!input) return;
  if (input.dataset.themeColorGroup) updateThemeColor(input.dataset.themeColorGroup, input.value);
  else updateExtraThemeColor(input.dataset.themeExtraColor, input.value);
});
updateHistoryAvailability();
$("newRecipe").onclick = () => { hideAppMenus(); newRecipe(); };
$("openRecipe").onclick = () => { hideAppMenus(); openRecipeFile(); };
$("saveRecipe").onclick = () => { hideAppMenus(); saveJson(false); };
$("saveAsRecipe").onclick = () => { hideAppMenus(); saveJson(true); };
$("quitApp").onclick = () => { hideAppMenus(); window.sqe.quit(); };
$("exportAction").onclick = openExportDialog;
$("closeExport").onclick = closeExportDialog;
$("cancelExport").onclick = closeExportDialog;
$("startExport").onclick = performExport;
$("exportChannels").addEventListener("change", updateExportSummary);
$("exportOverlay").addEventListener("pointerdown", event => {
  if (event.target === $("exportOverlay")) closeExportDialog();
});
$("fileMenu").addEventListener("click", event => {
  if (event.target.closest(".menu-item")) hideAppMenus();
});
$("saveRecipe").setAttribute("title", "Save the current recipe");
$("saveAsRecipe").setAttribute("title", "Save the recipe to a new file");
document.addEventListener("pointerdown", event => {
  if (!event.target.closest("#contextMenu")) hideContextMenu();
  if (!event.target.closest(".add-wrap")) hideAddMenu();
}, true);
document.addEventListener("click", event => {
  if (!event.target.closest(".menu-group")) hideAppMenus();
  if (!event.target.closest(".add-wrap")) hideAddMenu();
  if (!event.target.closest("#contextMenu")) hideContextMenu();
}, true);
document.addEventListener("contextmenu", event => {
  if (pendingPlacement) {
    event.preventDefault();
    cancelNodePlacement();
  }
});
all("[data-graph-viewport]").forEach(viewportEl => {
  const side = viewportEl.dataset.graphViewport;
  viewportEl.addEventListener("contextmenu", event => {
    event.preventDefault();
    if (pendingPlacement?.side === side) { cancelNodePlacement(); return; }
    const node = event.target.closest(".node");
    const wire = event.target.closest("[data-link-index]");
    if (wire) return;
    if (node) showContextMenu(event.clientX, event.clientY, node.dataset.node);
    else hideContextMenu();
  });
  viewportEl.addEventListener("pointerdown", event => {
    if (pendingPlacement) { event.preventDefault(); return; }
    if (event.button === 1 || event.target === viewportEl) {
      if (event.button === 0) selectNode(null);
      pan = { side, lastX: event.clientX, lastY: event.clientY };
      viewportEl.setPointerCapture(event.pointerId);
      viewportEl.classList.add("panning");
      event.preventDefault();
    }
  });
  viewportEl.addEventListener("pointermove", event => {
    const bounds = viewportEl.getBoundingClientRect();
    if (pendingPlacement?.side === side) updateNodePlacement(side, event.clientX, event.clientY);
    if (drag?.side === side) {
      const node = r.nodes.find(item => item.id === drag.id), view = graphViews[side];
      node.ui.x = (event.clientX - bounds.left - view.x) / view.scale - drag.dx;
      node.ui.y = (event.clientY - bounds.top - view.y) / view.scale - drag.dy;
      all('.node[data-node="' + drag.id + '"]').forEach(element => {
        element.style.left = node.ui.x + "px";
        element.style.top = node.ui.y + "px";
      });
      renderWires();
    }
    if (pan?.side === side) {
      const view = graphViews[side];
      view.x += event.clientX - pan.lastX;
      view.y += event.clientY - pan.lastY;
      pan.lastX = event.clientX;
      pan.lastY = event.clientY;
      applyView(side);
      renderWires(side);
    }
    if (pendingConnection?.side === side) {
      const view = graphViews[side];
      pendingConnection.point = {
        x: (event.clientX - bounds.left - view.x) / view.scale,
        y: (event.clientY - bounds.top - view.y) / view.scale
      };
      renderWires(side);
    }
  });
  viewportEl.addEventListener("pointerup", event => {
    if (pendingPlacement?.side === side && event.button === 0) {
      const bounds = viewportEl.getBoundingClientRect();
      if (event.clientX >= bounds.left && event.clientX <= bounds.right &&
          event.clientY >= bounds.top && event.clientY <= bounds.bottom) {
        updateNodePlacement(side, event.clientX, event.clientY);
        commitNodePlacement();
      }
      return;
    }
    let changed = false;
    if (pendingConnection?.side === side) {
      const pending = pendingConnection;
      const candidate = document.elementFromPoint(event.clientX, event.clientY)?.closest(".socket[data-node-id]");
      const target = candidate && viewportEl.contains(candidate) ? candidate : null;
      if (target) {
        const second = { nodeId: target.dataset.nodeId, socket: target.dataset.socket,
          kind: target.dataset.kind, direction: target.dataset.direction };
        if (pending.linkedIndex >= 0) {
          changed = rewireConnection(r, pending.linkedIndex, pending.port, second);
          if (changed) dirty();
        } else {
          changed = commitConnection(pending.port, second);
        }
      } else if (pending.linkedIndex >= 0) {
        changed = disconnectLink(pending.linkedIndex);
      }
      pendingConnection = null;
      document.body.classList.remove("rewiring-connection");
    }
    if (drag?.side === side) { drag = null; dirty(); }
    document.body.classList.remove("dragging-node");
    if (pan?.side === side) pan = null;
    viewportEl.classList.remove("panning");
    if (changed) { renderGraph(); preview(); }
    else renderWires();
  });
  viewportEl.addEventListener("pointercancel", () => {
    if (drag?.side === side) { dirty(); drag = null; }
    if (pan?.side === side) pan = null;
    if (pendingConnection?.side === side) pendingConnection = null;
    document.body.classList.remove("rewiring-connection");
    document.body.classList.remove("dragging-node");
    viewportEl.classList.remove("panning");
    renderWires(side);
  });
  viewportEl.addEventListener("wheel", event => {
    event.preventDefault();
    const bounds = viewportEl.getBoundingClientRect(), view = graphViews[side];
    const mx = event.clientX - bounds.left, my = event.clientY - bounds.top, old = view.scale;
    view.scale = Math.max(NODE_ZOOM_MIN, Math.min(1.7, view.scale * (event.deltaY < 0 ? 1.1 : 1 / 1.1)));
    view.x = mx - (mx - view.x) * view.scale / old;
    view.y = my - (my - view.y) * view.scale / old;
    applyView(side);
    renderWires(side);
  }, { passive: false });
});
all("[data-preview-area]").forEach(area => {
  const side = area.dataset.previewArea;
  area.addEventListener("pointerdown", event => {
    if (event.button !== 1 && event.button !== 0) return;
    if (event.button === 0) {
      const paper = paperSvg(side).getBoundingClientRect();
      const overPaper = event.clientX >= paper.left && event.clientX <= paper.right &&
        event.clientY >= paper.top && event.clientY <= paper.bottom;
      if (overPaper) return;
    }
    previewDrag = { side, lastX: event.clientX, lastY: event.clientY };
    area.setPointerCapture(event.pointerId);
    applyPreviewView(side);
    event.preventDefault();
  });
  area.addEventListener("auxclick", event => {
    if (event.button === 1) event.preventDefault();
  });
  area.addEventListener("pointermove", event => {
    if (previewDrag?.side !== side) return;
    const state = previewViews[side];
    state.pan.x += event.clientX - previewDrag.lastX;
    state.pan.y += event.clientY - previewDrag.lastY;
    previewDrag.lastX = event.clientX;
    previewDrag.lastY = event.clientY;
    applyPreviewView(side);
  });
  const endPreviewDrag = () => {
    if (previewDrag?.side !== side) return;
    previewDrag = null;
    applyPreviewView(side);
  };
  area.addEventListener("pointerup", endPreviewDrag);
  area.addEventListener("pointercancel", endPreviewDrag);
  area.addEventListener("wheel", event => {
    event.preventDefault();
    const bounds = area.getBoundingClientRect(), state = previewViews[side];
    const layouts = Object.values(calculate(r).previewCanvasLayouts || {});
    const worldX = layouts.length ? Math.min(...layouts.map(item => item.x)) : 0;
    const worldY = layouts.length ? Math.min(...layouts.map(item => item.y)) : 0;
    const currentScale = (state.fitScale || 1) * state.zoom;
    const baseLeft = (state.origin?.x || 0) + worldX * currentScale;
    const baseTop = (state.origin?.y || 0) + worldY * currentScale;
    const mx = event.clientX - bounds.left - baseLeft;
    const my = event.clientY - bounds.top - baseTop;
    const previous = state.zoom;
    const next = Math.max(PREVIEW_ZOOM_MIN, Math.min(32, previous * (event.deltaY < 0 ? 1.1 : 1 / 1.1)));
    if (next === previous) return;
    const ratio = next / previous;
    state.pan.x = mx - (mx - state.pan.x) * ratio;
    state.pan.y = my - (my - state.pan.y) * ratio;
    state.zoom = next;
    renderPreview(side);
  }, { passive: false });
});
const editorSplitter = document.querySelector(".editor-splitter");
editorSplitter.addEventListener("pointerdown", event => {
  if (event.button !== 0) return;
  resizingEditors = true;
  editorSplitter.setPointerCapture(event.pointerId);
  document.body.classList.add("resizing-editors");
  updateEditorSplit(event.clientX);
  event.preventDefault();
});
editorSplitter.addEventListener("pointermove", event => {
  if (resizingEditors) updateEditorSplit(event.clientX);
});
editorSplitter.addEventListener("pointerup", finishEditorResize);
editorSplitter.addEventListener("pointercancel", finishEditorResize);
editorSplitter.addEventListener("keydown", event => {
  if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
  event.preventDefault();
  const bounds = document.querySelector(".split").getBoundingClientRect();
  const step = event.shiftKey ? 40 : 16;
  const leftWidth = (bounds.width - 6) * editorSplitRatio +
    (event.key === "ArrowRight" ? step : -step);
  updateEditorSplit(bounds.left + leftWidth);
  try { localStorage.setItem("grid-recipe-editor-split-v1", String(editorSplitRatio)); } catch {}
});
document.querySelectorAll("[data-editor-select]").forEach(select => {
  select.onchange = event => setEditorType(event.target.dataset.editorSelect, event.target.value);
});

window.addEventListener("resize", () => {
  preview();
  repositionOpenMenus();
});
window.addEventListener("keydown", event => {
  if (event.key === "Escape" && !$("exportOverlay").classList.contains("hidden")) {
    closeExportDialog();
    return;
  }
  if (event.key === "Escape" && !$("preferencesOverlay").classList.contains("hidden")) {
    closePreferences();
    return;
  }
  if ((event.ctrlKey || event.metaKey) && event.key === ",") {
    event.preventDefault();
    openPreferences();
    return;
  }
  const editing = event.target.matches("input,select,textarea");
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "s") { event.preventDefault(); saveJson(); return; }
  if (editing) return;
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "z") {
    event.preventDefault();
    if (event.shiftKey) redo(); else undo();
    return;
  }
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "y") {
    event.preventDefault();
    redo();
    return;
  }
  if (event.key === "Delete" && selected) { event.preventDefault(); deleteNode(selected); }
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "d" && selected) {
    event.preventDefault();
    duplicateNode(selected);
  }
  if (event.key === "Escape") {
    hideAddMenu(); hideContextMenu(); pendingConnection = null;
    cancelNodePlacement(); renderWires();
  }
});
try {
  const stored = JSON.parse(localStorage.getItem(storageKey));
  if (!validate(stored).length) {
    r = migrateRecipe(stored); hasStoredRecipe = true; selectionOrder = [];
    const removedDefaults = new Set(["divider_vertical", "divider_horizontal"]);
    r.nodes = r.nodes.filter(node => !removedDefaults.has(node.id));
    r.links = r.links.filter(link => !removedDefaults.has(link.from.nodeId) && !removedDefaults.has(link.to.nodeId));
    fmt = Object.keys(PRESETS).find(key => (PRESETS[key][0] === r.canvas.width && PRESETS[key][1] === r.canvas.height) || (PRESETS[key][1] === r.canvas.width && PRESETS[key][0] === r.canvas.height)) || "CUSTOM";
    saveLocal();
  }
} catch {}
try {
  const savedEditors = JSON.parse(localStorage.getItem("grid-recipe-editor-types-v1"));
  if (savedEditors && ["viewport", "nodes"].includes(savedEditors.left) &&
      ["viewport", "nodes"].includes(savedEditors.right)) {
    editorTypes = savedEditors;
  }
} catch {}
try {
  const savedSplit = Number(localStorage.getItem("grid-recipe-editor-split-v1"));
  if (Number.isFinite(savedSplit) && savedSplit >= .25 && savedSplit <= .75) {
    editorSplitRatio = savedSplit;
  }
} catch {}
if (!hasStoredRecipe) ensureCanvasNode();
resetHistory();
initializeTheme();
applyEditorTypes();
applyEditorSplit();
render();

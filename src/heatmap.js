const NODE_TYPES = new Set(["canvas", "value", "math", "divider", "join", "mapping", "output"]);
const SOURCE_TYPES = new Set(["canvas", "value"]);
const TARGET_TYPES = new Set(["math", "divider", "mapping"]);
const COLOR_STOPS = [
  [0x69, 0x3D, 0xAD],
  [0x39, 0x7F, 0xEA],
  [0x18, 0xBF, 0xEA],
  [0x36, 0xD9, 0x8E],
  [0xFF, 0xF0, 0x71]
];

function relativeLuminance(color) {
  const channels = color.match(/[0-9a-f]{2}/gi)?.map(value => parseInt(value, 16) / 255);
  if (!channels || channels.length !== 3) return 0;
  const linear = channels.map(value =>
    value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
}

export function orderedNodeIds(nodes, executionOrder, links = []) {
  const types = new Map((nodes || []).map(node => [node.id, node.type]));
  const ordered = [];
  const seen = new Set();
  for (const id of executionOrder || []) {
    if (!NODE_TYPES.has(types.get(id)) || seen.has(id)) continue;
    ordered.push(id);
    seen.add(id);
  }

  // Numeric-only sources do not appear in Flow executionOrder. Insert each
  // used source immediately before its first consumer so it is still visible
  // as an upstream step in the same sequence.
  const sourcePositions = new Map();
  for (const link of links || []) {
    if (link.kind !== "value") continue;
    const sourceId = link.from?.nodeId, targetId = link.to?.nodeId;
    if (!SOURCE_TYPES.has(types.get(sourceId)) || !TARGET_TYPES.has(types.get(targetId)) ||
        seen.has(sourceId)) continue;
    const targetIndex = ordered.indexOf(targetId);
    if (targetIndex < 0) continue;
    const previous = sourcePositions.get(sourceId);
    if (previous === undefined || targetIndex < previous) sourcePositions.set(sourceId, targetIndex);
  }

  const insertions = new Map();
  for (const [sourceId, targetIndex] of sourcePositions) {
    if (!insertions.has(targetIndex)) insertions.set(targetIndex, []);
    insertions.get(targetIndex).push(sourceId);
  }
  const result = [];
  const unplacedSources = (nodes || [])
    .filter(node => SOURCE_TYPES.has(node.type) && !seen.has(node.id) && !sourcePositions.has(node.id))
    .map(node => node.id);
  result.push(...unplacedSources);
  unplacedSources.forEach(id => seen.add(id));

  ordered.forEach((id, index) => {
    for (const sourceId of insertions.get(index) || []) {
      if (!seen.has(sourceId)) {
        result.push(sourceId);
        seen.add(sourceId);
      }
    }
    result.push(id);
  });

  // Keep every remaining node visible in the heatmap as well. A disconnected
  // Output is still the terminal node, so place it after the rest of the graph.
  const remaining = (nodes || []).filter(node => NODE_TYPES.has(node.type) && !seen.has(node.id));
  result.push(...remaining.filter(node => node.type !== "output").map(node => node.id));
  result.push(...remaining.filter(node => node.type === "output").map(node => node.id));
  return result;
}

export function heatmapColor(index, count, customStops = null) {
  const stops = Array.isArray(customStops) && customStops.length >= 2
    ? customStops.map(color => String(color).match(/[0-9a-f]{2}/gi)?.map(value => parseInt(value, 16)))
      .filter(rgb => rgb?.length === 3)
    : COLOR_STOPS;
  const palette = stops.length >= 2 ? stops : COLOR_STOPS;
  const total = Math.max(0, Number(count) || 0);
  const position = total <= 1 ? 0 : Math.max(0, Math.min(1, Number(index) / (total - 1)));
  const scaled = position * (palette.length - 1);
  const segment = Math.min(palette.length - 2, Math.floor(scaled));
  const amount = scaled - segment;
  const rgb = palette[segment].map((channel, channelIndex) =>
    Math.round(channel + (palette[segment + 1][channelIndex] - channel) * amount));
  return "#" + rgb.map(channel => channel.toString(16).padStart(2, "0")).join("").toUpperCase();
}

export function heatmapTextColor(background) {
  return relativeLuminance(background) > 0.179 ? "#0D1117" : "#F0F6FC";
}

export function createHeatmapSequence(nodes, executionOrder, links = [], colorStops = null) {
  const ids = orderedNodeIds(nodes, executionOrder, links);
  return ids.map((nodeId, index) => {
    const color = heatmapColor(index, ids.length, colorStops);
    return {
      nodeId,
      index,
      total: ids.length,
      color,
      textColor: heatmapTextColor(color)
    };
  });
}

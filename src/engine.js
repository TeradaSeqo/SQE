export const PRESETS = { A0: [9933, 14043], A1: [7016, 9933], A2: [4961, 7016], A3: [3508, 4961], A4: [2480, 3508], A5: [1748, 2480], "1K FHD": [1920, 1080], "2K QHD": [2560, 1440], "4K UHD": [3840, 2160] };
export const makeId = () => "div_" + Math.random().toString(36).slice(2, 9);

export const MATH_GROUPS = [
  { label: "Functions", operations: ["ADD", "SUBTRACT", "MULTIPLY", "DIVIDE", "MULTIPLY_ADD", "POWER", "LOGARITHM", "SQRT", "INVERSE_SQRT", "ABSOLUTE", "EXPONENT"] },
  { label: "Comparison", operations: ["MINIMUM", "MAXIMUM", "LESS_THAN", "GREATER_THAN", "SIGN", "COMPARE", "SMOOTH_MIN", "SMOOTH_MAX"] },
  { label: "Rounding", operations: ["ROUND", "FLOOR", "CEIL", "TRUNC", "FRACT", "MODULO", "FLOORED_MODULO", "WRAP", "SNAP", "PINGPONG"] },
  { label: "Trigonometric", operations: ["SINE", "COSINE", "TANGENT", "ARCSINE", "ARCCOSINE", "ARCTANGENT", "ARCTAN2", "SINH", "COSH", "TANH"] },
  { label: "Conversion", operations: ["RADIANS", "DEGREES"] }
];

const input = (key, label) => ({ key, label });
export const MATH_OPERATIONS = {
  ADD: { label: "Add", inputs: [input("a", "Value"), input("b", "Value")] },
  SUBTRACT: { label: "Subtract", inputs: [input("a", "Value"), input("b", "Value")] },
  MULTIPLY: { label: "Multiply", inputs: [input("a", "Value"), input("b", "Value")] },
  DIVIDE: { label: "Divide", inputs: [input("a", "Value"), input("b", "Value")] },
  MULTIPLY_ADD: { label: "Multiply Add", inputs: [input("a", "Value"), input("b", "Multiplier"), input("c", "Addend")] },
  POWER: { label: "Power", inputs: [input("a", "Base"), input("b", "Exponent")] },
  LOGARITHM: { label: "Logarithm", inputs: [input("a", "Value"), input("b", "Base")] },
  SQRT: { label: "Square Root", inputs: [input("a", "Value")] },
  INVERSE_SQRT: { label: "Inverse Square Root", inputs: [input("a", "Value")] },
  ABSOLUTE: { label: "Absolute", inputs: [input("a", "Value")] },
  EXPONENT: { label: "Exponent", inputs: [input("a", "Value")] },
  MINIMUM: { label: "Minimum", inputs: [input("a", "Value"), input("b", "Value")] },
  MAXIMUM: { label: "Maximum", inputs: [input("a", "Value"), input("b", "Value")] },
  LESS_THAN: { label: "Less Than", inputs: [input("a", "Value"), input("b", "Threshold")] },
  GREATER_THAN: { label: "Greater Than", inputs: [input("a", "Value"), input("b", "Threshold")] },
  SIGN: { label: "Sign", inputs: [input("a", "Value")] },
  COMPARE: { label: "Compare", inputs: [input("a", "Value"), input("b", "Value"), input("c", "Epsilon")] },
  SMOOTH_MIN: { label: "Smooth Minimum", inputs: [input("a", "Value"), input("b", "Value"), input("c", "Distance")] },
  SMOOTH_MAX: { label: "Smooth Maximum", inputs: [input("a", "Value"), input("b", "Value"), input("c", "Distance")] },
  ROUND: { label: "Round", inputs: [input("a", "Value")] },
  FLOOR: { label: "Floor", inputs: [input("a", "Value")] },
  CEIL: { label: "Ceil", inputs: [input("a", "Value")] },
  TRUNC: { label: "Truncate", inputs: [input("a", "Value")] },
  FRACT: { label: "Fraction", inputs: [input("a", "Value")] },
  MODULO: { label: "Modulo", inputs: [input("a", "Value"), input("b", "Value")] },
  FLOORED_MODULO: { label: "Floored Modulo", inputs: [input("a", "Value"), input("b", "Value")] },
  WRAP: { label: "Wrap", inputs: [input("a", "Value"), input("b", "Min"), input("c", "Max")] },
  SNAP: { label: "Snap", inputs: [input("a", "Value"), input("b", "Increment")] },
  PINGPONG: { label: "Ping-Pong", inputs: [input("a", "Value"), input("b", "Scale")] },
  SINE: { label: "Sine", inputs: [input("a", "Value")] },
  COSINE: { label: "Cosine", inputs: [input("a", "Value")] },
  TANGENT: { label: "Tangent", inputs: [input("a", "Value")] },
  ARCSINE: { label: "Arcsine", inputs: [input("a", "Value")] },
  ARCCOSINE: { label: "Arccosine", inputs: [input("a", "Value")] },
  ARCTANGENT: { label: "Arctangent", inputs: [input("a", "Value")] },
  ARCTAN2: { label: "Arctan2", inputs: [input("a", "Value"), input("b", "Value")] },
  SINH: { label: "Hyperbolic Sine", inputs: [input("a", "Value")] },
  COSH: { label: "Hyperbolic Cosine", inputs: [input("a", "Value")] },
  TANH: { label: "Hyperbolic Tangent", inputs: [input("a", "Value")] },
  RADIANS: { label: "To Radians", inputs: [input("a", "Degrees")] },
  DEGREES: { label: "To Degrees", inputs: [input("a", "Radians")] }
};

export function mathInputDefinitions(operation) {
  return MATH_OPERATIONS[operation]?.inputs || MATH_OPERATIONS.ADD.inputs;
}

export function evaluateMath(operation, inputs = {}, useClamp = false) {
  const a = Number(inputs.a ?? 0), b = Number(inputs.b ?? 0), c = Number(inputs.c ?? 0);
  if (![a, b, c].every(Number.isFinite)) throw new Error("Math inputs must be finite numbers.");
  let result;
  const mod = (value, divisor) => divisor === 0 ? 0 : ((value % divisor) + divisor) % divisor;
  switch (operation) {
    case "ADD": result = a + b; break;
    case "SUBTRACT": result = a - b; break;
    case "MULTIPLY": result = a * b; break;
    case "DIVIDE": result = b === 0 ? 0 : a / b; break;
    case "MULTIPLY_ADD": result = a * b + c; break;
    case "POWER": result = Math.pow(a, b); break;
    case "LOGARITHM": result = a > 0 && b > 0 && b !== 1 ? Math.log(a) / Math.log(b) : 0; break;
    case "SQRT": result = a >= 0 ? Math.sqrt(a) : 0; break;
    case "INVERSE_SQRT": result = a > 0 ? 1 / Math.sqrt(a) : 0; break;
    case "ABSOLUTE": result = Math.abs(a); break;
    case "EXPONENT": result = Math.exp(a); break;
    case "MINIMUM": result = Math.min(a, b); break;
    case "MAXIMUM": result = Math.max(a, b); break;
    case "LESS_THAN": result = a < b ? 1 : 0; break;
    case "GREATER_THAN": result = a > b ? 1 : 0; break;
    case "SIGN": result = Math.sign(a); break;
    case "COMPARE": result = Math.abs(a - b) <= Math.abs(c) ? 1 : 0; break;
    case "SMOOTH_MIN": {
      const k = Math.abs(c);
      if (k === 0) result = Math.min(a, b);
      else { const h = Math.max(k - Math.abs(a - b), 0) / k; result = Math.min(a, b) - h * h * k * .25; }
      break;
    }
    case "SMOOTH_MAX": {
      const k = Math.abs(c);
      if (k === 0) result = Math.max(a, b);
      else { const h = Math.max(k - Math.abs(a - b), 0) / k; result = Math.max(a, b) + h * h * k * .25; }
      break;
    }
    case "ROUND": result = Math.floor(a + .5); break;
    case "FLOOR": result = Math.floor(a); break;
    case "CEIL": result = Math.ceil(a); break;
    case "TRUNC": result = Math.trunc(a); break;
    case "FRACT": result = a - Math.floor(a); break;
    case "MODULO": result = b === 0 ? 0 : a % b; break;
    case "FLOORED_MODULO": result = b === 0 ? 0 : mod(a, b); break;
    case "WRAP": {
      const range = c - b;
      result = range === 0 ? b : b + mod(a - b, range);
      break;
    }
    case "SNAP": result = b === 0 ? 0 : Math.floor(a / b) * b; break;
    case "PINGPONG": {
      const scale = Math.abs(b), period = scale * 2;
      result = scale === 0 ? 0 : scale - Math.abs(mod(a, period) - scale);
      break;
    }
    case "SINE": result = Math.sin(a); break;
    case "COSINE": result = Math.cos(a); break;
    case "TANGENT": result = Math.tan(a); break;
    case "ARCSINE": result = Math.asin(a); break;
    case "ARCCOSINE": result = Math.acos(a); break;
    case "ARCTANGENT": result = Math.atan(a); break;
    case "ARCTAN2": result = Math.atan2(a, b); break;
    case "SINH": result = Math.sinh(a); break;
    case "COSH": result = Math.cosh(a); break;
    case "TANH": result = Math.tanh(a); break;
    case "RADIANS": result = a * Math.PI / 180; break;
    case "DEGREES": result = a * 180 / Math.PI; break;
    default: throw new Error("Unknown Math operation: " + operation);
  }
  if (!Number.isFinite(result)) result = 0;
  if (useClamp) result = Math.min(1, Math.max(0, result));
  return result;
}

export function divider(index = 1) {
  return { id: makeId(), type: "divider",
    params: { orientation: "vertical", value: 0, flipped: true, pixelPerfect: true } };
}

export function defaultRecipe() {
  return { version: 1, name: "SQR / A4 Base",
    canvas: { width: 2480, height: 3508 }, nodes: [], links: [] };
}

export function rasterSize(canvas) {
  return { width: Math.round(Number(canvas.width)), height: Math.round(Number(canvas.height)) };
}

export function squareCanvasSize(canvas) {
  const size = rasterSize(canvas);
  const side = Math.max(size.width, size.height);
  return { width: side, height: side };
}

export function setCanvasSquare(canvas, params, enabled) {
  const size = rasterSize(canvas);
  if (enabled) {
    if (!params.square) params.squareRestore = { ...size };
    params.square = true;
    return squareCanvasSize(size);
  }
  params.square = false;
  const restore = params.squareRestore;
  delete params.squareRestore;
  if (restore && Number.isFinite(Number(restore.width)) && Number.isFinite(Number(restore.height)) &&
      Number(restore.width) > 0 && Number(restore.height) > 0) {
    return rasterSize(restore);
  }
  return size;
}

export function canvasPresetSize(preset, { flipped = false, square = false } = {}) {
  const dimensions = PRESETS[preset];
  if (!dimensions) throw new Error("Unknown canvas preset: " + preset);
  let [width, height] = dimensions;
  if (flipped) [width, height] = [height, width];
  if (square) width = height = Math.max(width, height);
  return { width, height };
}

export function evaluateDivider(node, canvas, valueOverride, hasCanvasDependency = true) {
  const p = node.params;
  const vertical = p.orientation === "vertical";
  if (!vertical && p.orientation !== "horizontal") throw new Error("Invalid orientation.");
  const raster = rasterSize(canvas);
  const axisPixels = vertical ? raster.width : raster.height;
  const raw = Number(valueOverride === undefined ? (p.value ?? 0) : valueOverride);
  if (!Number.isFinite(raw)) throw new Error("Divider offset must be a finite number.");
  if (raw < 0) throw new Error("Divider offset cannot be negative.");
  if (hasCanvasDependency && raw > axisPixels) {
    const axisName = vertical ? "Canvas width" : "Canvas height";
    throw new Error("Divider offset exceeds " + axisName + " (" + axisPixels + " px).");
  }
  const position = p.pixelPerfect ? Math.round(raw) : raw;
  const positions = [position];
  if (p.flipped) {
    const mirrored = p.pixelPerfect ? Math.round(axisPixels - position) : axisPixels - position;
    if (Math.abs(mirrored - position) > 1e-8) positions.push(mirrored);
  }
  return { raw, offset: position, positions, strokeWidthPx: 1, axisPixels };
}

/** Flow is a directed graph. Join collapses its incoming spatial history into one Entity. */
export function calculateRecipe(recipe) {
  const nodes = recipe.nodes || [];
  const links = recipe.links || [];
  const nodesById = new Map(nodes.map(node => [node.id, node]));
  const values = Object.create(null), results = Object.create(null);
  const errors = [], cyclicValueLinks = [], linkErrors = [];
  const canvases = nodes.filter(node => node.type === "canvas");
  const outputs = nodes.filter(node => node.type === "output");
  const operationNodes = nodes.filter(node => ["math", "divider", "mapping"].includes(node.type));
  const supportedTypes = new Set(["canvas", "value", "math", "divider", "join", "mapping", "output"]);
  const canvasSize = node => rasterSize({
    width: node?.params?.width ?? recipe.canvas?.width ?? 2480,
    height: node?.params?.height ?? recipe.canvas?.height ?? 3508
  });
  const canvasSocket = id => "canvas:" + id;

  if (nodes.length === 0) {
    return { lines: [], errors, values, results, executionOrder: [], evaluationOrder: [],
      cyclicValueLinks, linkErrors, mappingRanges: {}, canvasLayouts: {}, previewCanvasLayouts: {} };
  }

  for (const canvas of canvases) {
    const size = canvasSize(canvas);
    values[canvas.id] = { height: size.height, width: size.width };
  }
  for (const node of nodes.filter(item => item.type === "value")) {
    const value = Number(node.params?.value);
    values[node.id] = Number.isFinite(value) ? value : Number.NaN;
  }

  const flowLinks = links.filter(link => link.kind === "flow").map(link => {
    if (link.to?.socket === "input" && nodesById.get(link.to?.nodeId)?.type === "output" &&
        canvases.length > 0) {
      return { ...link, to: { ...link.to, socket: canvasSocket(canvases[0].id) } };
    }
    return link;
  });
  const flowCanvasIds = new Set();
  for (const link of flowLinks) {
    if (nodesById.get(link.from?.nodeId)?.type === "canvas") flowCanvasIds.add(link.from.nodeId);
    if (nodesById.get(link.to?.nodeId)?.type === "canvas") flowCanvasIds.add(link.to.nodeId);
  }
  const flowNodes = nodes.filter(node =>
    ["math", "divider", "join", "mapping", "output"].includes(node.type) ||
    (node.type === "canvas" && flowCanvasIds.has(node.id)));
  const flowNodeIds = new Set(flowNodes.map(node => node.id));
  const flowOutgoing = new Map(flowNodes.map(node => [node.id, []]));
  const flowIncoming = new Map(flowNodes.map(node => [node.id, []]));

  const invalidFlowLink = flowLinks.some(link => {
    const source = nodesById.get(link.from?.nodeId);
    const target = nodesById.get(link.to?.nodeId);
    const validOutput = source && flowNodeIds.has(source.id) &&
      ["canvas", "math", "divider", "join", "mapping"].includes(source.type) &&
      link.from?.socket === "output";
    let validInput = false;
    if (target?.type === "join") validInput = ["input-a", "input-b"].includes(link.to?.socket);
    else if (target?.type === "output") {
      const targetCanvasId = String(link.to?.socket || "").startsWith("canvas:")
        ? link.to.socket.slice(7) : null;
      validInput = (targetCanvasId && canvases.some(canvas => canvas.id === targetCanvasId)) ||
        link.to?.socket === "input";
    } else if (["canvas", "math", "divider", "mapping"].includes(target?.type)) {
      validInput = link.to?.socket === "input";
    }
    return !validOutput || !validInput;
  });

  let sequenceError = null;
  if (outputs.length > 1) sequenceError = "A recipe can contain only one Output node.";
  else if (nodes.some(node => !supportedTypes.has(node.type)) || invalidFlowLink) {
    sequenceError = invalidFlowLink
      ? "Flow connections must run from a spatial or operation output to a compatible Flow input."
      : "The recipe contains an unsupported node.";
  }

  for (const link of flowLinks) {
    if (!flowOutgoing.has(link.from?.nodeId) || !flowIncoming.has(link.to?.nodeId)) continue;
    flowOutgoing.get(link.from.nodeId).push(link);
    flowIncoming.get(link.to.nodeId).push(link);
  }

  for (const node of flowNodes.filter(item =>
    ["canvas", "math", "divider", "mapping"].includes(item.type))) {
    if ((flowIncoming.get(node.id) || []).length > 1) {
      sequenceError ||= "Canvas, Math, Divider, and Mapping nodes can have only one Previous connection.";
    }
  }
  for (const node of flowNodes.filter(item => item.type === "join")) {
    const sockets = (flowIncoming.get(node.id) || []).map(link => link.to.socket);
    if (sockets.some(socket => !["input-a", "input-b"].includes(socket)) ||
        new Set(sockets).size !== sockets.length) {
      sequenceError ||= "Each Join input can have only one incoming Flow connection.";
    }
  }
  if (outputs.length === 1) {
    const sockets = (flowIncoming.get(outputs[0].id) || []).map(link => link.to.socket);
    const canvasSockets = sockets.map(socket => socket.startsWith("canvas:") ? socket.slice(7) : socket);
    if (new Set(canvasSockets).size !== canvasSockets.length) {
      sequenceError ||= "Output accepts one Flow connection per Canvas. Use a Join node to merge branches.";
    }
    if ((flowOutgoing.get(outputs[0].id) || []).length !== 0) {
      sequenceError ||= "Output is the end of the Flow sequence and has no Next connection.";
    }
  }

  // Kahn ordering makes each Join wait for all connected branches.
  const nodeOrder = new Map(flowNodes.map((node, index) => [node.id, index]));
  const remainingInputs = new Map(flowNodes.map(node => [
    node.id, (flowIncoming.get(node.id) || []).length
  ]));
  const ready = flowNodes.filter(node => remainingInputs.get(node.id) === 0);
  const orderedFlowNodes = [];
  while (ready.length) {
    ready.sort((a, b) => nodeOrder.get(a.id) - nodeOrder.get(b.id));
    const current = ready.shift();
    orderedFlowNodes.push(current);
    for (const link of flowOutgoing.get(current.id) || []) {
      const targetId = link.to.nodeId;
      const nextCount = (remainingInputs.get(targetId) || 0) - 1;
      remainingInputs.set(targetId, nextCount);
      if (nextCount === 0) {
        const target = nodesById.get(targetId);
        if (target) ready.push(target);
      }
    }
  }
  const unresolvedFlowNodes = flowNodes.filter(node =>
    !orderedFlowNodes.some(ordered => ordered.id === node.id));
  if (unresolvedFlowNodes.length) sequenceError ||= "Flow connections cannot contain cycles.";

  const executionNodes = orderedFlowNodes
    .filter(node => node.type !== "output")
    .concat(unresolvedFlowNodes.filter(node => node.type !== "output"));
  const outputIncoming = outputs.length === 1 ? (flowIncoming.get(outputs[0].id) || []) : [];
  const outputConnected = outputs.length === 1 && outputIncoming.length > 0;

  // Value links are independent of Flow, but their sources must already be evaluated.
  const valueInputs = new Map();
  const seenValueInputs = new Set();
  const dependencies = new Map(operationNodes.map(node => [node.id, new Set()]));
  const numericSourceSocket = (source, socket) =>
    (source?.type === "canvas" && ["height", "width"].includes(socket)) ||
    (source?.type === "value" && socket === "output") ||
    (source?.type === "math" && socket === "output") ||
    (source?.type === "divider" && socket === "value-output");
  const numericTargetSocket = (target, socket) =>
    (target?.type === "divider" && socket === "value") ||
    (target?.type === "mapping" && ["input-x", "input-y"].includes(socket)) ||
    (target?.type === "math" && mathInputDefinitions(target.params?.operation || "ADD")
      .some(def => socket === "input-" + def.key));
  const hasDependencyPath = (startId, targetId) => {
    const stack = [startId], visited = new Set();
    while (stack.length) {
      const current = stack.pop();
      if (current === targetId) return true;
      if (visited.has(current)) continue;
      visited.add(current);
      for (const next of dependencies.get(current) || []) stack.push(next);
    }
    return false;
  };

  for (let linkIndex = 0; linkIndex < links.length; linkIndex++) {
    const link = links[linkIndex];
    if (link.kind !== "value") continue;
    const source = nodesById.get(link.from?.nodeId);
    const target = nodesById.get(link.to?.nodeId);
    if (!source || !dependencies.has(target?.id) ||
        !numericSourceSocket(source, link.from?.socket) || !numericTargetSocket(target, link.to?.socket)) {
      errors.push({ nodeId: target?.id || null, message: "The numeric connection uses an invalid Value socket." });
      continue;
    }
    const inputKey = target.id + ":" + link.to.socket;
    if (seenValueInputs.has(inputKey)) {
      errors.push({ nodeId: target.id, message: "A Value input can have only one connection." });
      continue;
    }
    seenValueInputs.add(inputKey);
    if (dependencies.has(source.id) && hasDependencyPath(target.id, source.id)) {
      cyclicValueLinks.push(linkIndex);
      linkErrors.push({
        linkIndex,
        nodeId: target.id,
        message: "Value dependency cycle. This connection is ignored during calculation."
      });
      continue;
    }
    valueInputs.set(inputKey, link);
    if (dependencies.has(source.id)) dependencies.get(source.id).add(target.id);
  }

  const readInput = (targetNode, targetSocket, fallback) => {
    const link = valueInputs.get(targetNode.id + ":" + targetSocket);
    if (!link) return fallback;
    const source = nodesById.get(link.from.nodeId);
    let value;
    if (source.type === "canvas") value = values[source.id]?.[link.from.socket];
    else if (source.type === "value" || source.type === "math" || source.type === "divider") {
      value = values[source.id];
    }
    if (!Number.isFinite(value)) {
      throw new Error("The connected Value source has not been calculated earlier in the Flow sequence.");
    }
    return Number(value);
  };

  const inputCanvasSource = (targetNode, targetSocket, visited = new Set()) => {
    const key = targetNode.id + ":" + targetSocket;
    if (visited.has(key)) return null;
    visited.add(key);
    const link = valueInputs.get(key);
    if (!link) return null;
    const source = nodesById.get(link.from.nodeId);
    if (source?.type === "canvas") return source;
    if (source?.type === "math") {
      for (const def of mathInputDefinitions(source.params?.operation || "ADD")) {
        const found = inputCanvasSource(source, "input-" + def.key, visited);
        if (found) return found;
      }
    }
    if (source?.type === "divider") return inputCanvasSource(source, "value", visited);
    return null;
  };

  const flowStates = new Map();
  const spatialOffsets = new Map();
  const mappingRanges = Object.create(null);
  const orderedEvaluationNodes = [];
  for (const node of executionNodes) {
    if (node.type === "math" || node.type === "divider") orderedEvaluationNodes.push(node);
    const incoming = (flowIncoming.get(node.id) || []).slice()
      .sort((a, b) => String(a.to.socket).localeCompare(String(b.to.socket)));
    let entities = [];
    if (node.type === "join") {
      const members = [];
      const seenMembers = new Set();
      for (const link of incoming) {
        const state = flowStates.get(link.from.nodeId);
        for (const entity of state?.entities || []) {
          for (const memberId of entity.members) {
            if (!seenMembers.has(memberId)) {
              seenMembers.add(memberId);
              members.push(memberId);
            }
          }
        }
      }
      if (members.length) entities = [{ id: "join:" + node.id, members }];
    } else if (incoming.length) {
      entities = (flowStates.get(incoming[0].from.nodeId)?.entities || [])
        .map(entity => ({ id: entity.id, members: [...entity.members] }));
    }

    try {
      if (node.type === "math") {
        const operation = node.params?.operation || "ADD";
        const inputs = {};
        for (const def of mathInputDefinitions(operation)) {
          const fallback = Number(node.params?.inputs?.[def.key] ?? 0);
          const incomingValue = readInput(node, "input-" + def.key, fallback);
          if (!Number.isFinite(incomingValue)) throw new Error("Math input " + def.label + " is not numeric.");
          inputs[def.key] = incomingValue;
        }
        values[node.id] = evaluateMath(operation, inputs, Boolean(node.params?.useClamp));
        results[node.id] = { value: values[node.id] };
      } else if (node.type === "divider") {
        const incomingValue = readInput(node, "value", Number(node.params?.value ?? 0));
        const sourceCanvas = inputCanvasSource(node, "value");
        const boundsCanvas = sourceCanvas ? canvasSize(sourceCanvas) :
          rasterSize(recipe.canvas || { width: 2480, height: 3508 });
        const result = evaluateDivider(node, boundsCanvas, incomingValue, Boolean(sourceCanvas));
        results[node.id] = result;
        values[node.id] = result.offset;
      } else if (node.type === "mapping") {
        const x = readInput(node, "input-x", Number(node.params?.x ?? 0));
        const y = readInput(node, "input-y", Number(node.params?.y ?? 0));
        if (![x, y].every(Number.isFinite)) throw new Error("Mapping offsets must be finite numbers.");
        const max = entities.length;
        const savedCount = node.params?.affectedCount;
        const count = max === 0 ? 0 : savedCount === null || savedCount === undefined
          ? max : Math.max(0, Math.min(max, Math.round(Number(savedCount) || 0)));
        mappingRanges[node.id] = { max, value: count, x, y };
        for (const entity of entities.slice(Math.max(0, entities.length - count))) {
          for (const memberId of entity.members) {
            const previous = spatialOffsets.get(memberId) || { x: 0, y: 0 };
            spatialOffsets.set(memberId, { x: previous.x + x, y: previous.y + y });
          }
        }
        results[node.id] = { x, y, affectedEntities: count, availableEntities: max };
      }
    } catch (error) {
      errors.push({ nodeId: node.id, message: error.message || "Node evaluation failed." });
    }

    if (node.type === "canvas" || node.type === "divider") {
      entities.push({ id: node.id, members: [node.id] });
    }
    flowStates.set(node.id, { entities });
  }

  const ancestorsFor = sourceId => {
    const visited = new Set(), stack = [sourceId];
    while (stack.length) {
      const currentId = stack.pop();
      if (visited.has(currentId)) continue;
      visited.add(currentId);
      for (const link of flowIncoming.get(currentId) || []) stack.push(link.from.nodeId);
    }
    return visited;
  };

  const outputTargetLinks = outputIncoming.map(link => {
    const socket = String(link.to.socket || "");
    const canvasId = socket.startsWith("canvas:") ? socket.slice(7) :
      (canvases[0]?.id || "__legacy_canvas__");
    return { link, canvasId };
  });
  const outputCanvasIds = new Set();
  for (const target of outputTargetLinks) {
    const sourceState = flowStates.get(target.link.from.nodeId);
    const canvas = nodesById.get(target.canvasId);
    if (canvas?.type === "canvas" &&
        sourceState?.entities?.some(entity => entity.members.includes(canvas.id))) {
      outputCanvasIds.add(canvas.id);
    }
  }

  const canvasLayouts = Object.create(null);
  for (const canvas of canvases) {
    const size = canvasSize(canvas);
    const offset = spatialOffsets.get(canvas.id) || { x: 0, y: 0 };
    canvasLayouts[canvas.id] = {
      id: canvas.id, width: size.width, height: size.height,
      x: offset.x, y: offset.y, lines: [], operations: []
    };
  }

  const legacyCanvas = {
    id: "__legacy_canvas__",
    width: Number(recipe.canvas?.width) || 2480,
    height: Number(recipe.canvas?.height) || 3508,
    params: { previewX: 0, previewY: 0 }
  };
  if (outputTargetLinks.some(target => target.canvasId === "__legacy_canvas__")) {
    const size = canvasSize(legacyCanvas);
    canvasLayouts.__legacy_canvas__ = {
      id: "__legacy_canvas__", width: size.width, height: size.height,
      x: 0, y: 0, lines: [], operations: []
    };
  }

  const previewCanvasLayouts = Object.create(null);
  for (const canvasId of outputCanvasIds) {
    if (canvasLayouts[canvasId]) previewCanvasLayouts[canvasId] = canvasLayouts[canvasId];
  }

  const allLines = [];
  const outputOperations = new Map();
  for (const target of outputTargetLinks) {
    const layout = canvasLayouts[target.canvasId];
    if (!layout) continue;
    const ancestors = ancestorsFor(target.link.from.nodeId);
    const sourceState = flowStates.get(target.link.from.nodeId);
    const dividerIds = new Set();
    for (const entity of sourceState?.entities || []) {
      for (const memberId of entity.members) {
        if (nodesById.get(memberId)?.type === "divider" && results[memberId]) dividerIds.add(memberId);
      }
    }
    const orderedDividers = executionNodes.filter(node => dividerIds.has(node.id) && node.type === "divider");
    const operations = executionNodes.filter(node =>
      ancestors.has(node.id) && ["math", "divider"].includes(node.type));
    layout.operations = operations.map(node => ({
      nodeId: node.id, type: node.type, result: results[node.id]
    }));
    for (const operation of operations) {
      if (!outputOperations.has(operation.id)) {
        outputOperations.set(operation.id, { nodeId: operation.id, type: operation.type, result: results[operation.id] });
      }
    }

    const canvasDim = { width: layout.width, height: layout.height };
    for (const dividerNode of orderedDividers) {
      const result = results[dividerNode.id];
      if (!result) continue;
      const orientation = dividerNode.params?.orientation || "vertical";
      const offset = spatialOffsets.get(dividerNode.id) || { x: 0, y: 0 };
      const axisShift = orientation === "vertical" ? offset.x : offset.y;
      const axisPixels = orientation === "vertical" ? canvasDim.width : canvasDim.height;
      const positions = [result.offset + axisShift];
      if (dividerNode.params?.flipped) {
        const mirrored = axisPixels - result.offset + axisShift;
        if (Math.abs(mirrored - positions[0]) > 1e-8) positions.push(mirrored);
      }
      if (dividerNode.params?.pixelPerfect) {
        for (let index = 0; index < positions.length; index++) positions[index] = Math.round(positions[index]);
      }
      for (let index = 0; index < positions.length; index++) {
        const coordinate = positions[index];
        const line = {
          id: dividerNode.id + "_" + index + "_" + target.canvasId,
          nodeId: dividerNode.id, canvasId: target.canvasId,
          nodeIndex: executionNodes.findIndex(item => item.id === dividerNode.id),
          orientation,
          x1: orientation === "vertical" ? coordinate : offset.x,
          y1: orientation === "vertical" ? offset.y : coordinate,
          x2: orientation === "vertical" ? coordinate : canvasDim.width + offset.x,
          y2: orientation === "vertical" ? canvasDim.height + offset.y : coordinate,
          position: coordinate, mirrored: index > 0,
          pixelPerfect: Boolean(dividerNode.params?.pixelPerfect),
          strokeWidthPx: 1, stroke: 1
        };
        layout.lines.push(line);
        allLines.push(line);
      }
    }
  }

  const outputHasErrors = outputTargetLinks.some(target => {
    const ancestors = ancestorsFor(target.link.from.nodeId);
    return errors.some(error => error.nodeId === null || ancestors.has(error.nodeId));
  });
  if (outputs.length === 1 && outputConnected && !sequenceError && !outputHasErrors) {
    const output = outputs[0];
    const operations = [...outputOperations.values()];
    results[output.id] = {
      operations,
      lines: allLines,
      canvases: Object.fromEntries(Object.entries(canvasLayouts)
        .filter(([id]) => id !== "__legacy_canvas__")
        .map(([id, layout]) => [id, {
          operations: layout.operations, lines: layout.lines,
          width: layout.width, height: layout.height
        }]))
    };
    values[output.id] = results[output.id];
  }
  if (sequenceError) errors.push({ nodeId: outputs[0]?.id || null, message: sequenceError });

  return {
    lines: allLines,
    errors,
    values,
    results,
    executionOrder: executionNodes.map(node => node.id)
      .concat(outputConnected ? [outputs[0].id] : []),
    evaluationOrder: orderedEvaluationNodes.filter(node => node.type === "math" || node.type === "divider")
      .map(node => node.id),
    mappingOrder: orderedEvaluationNodes.filter(node => node.type === "mapping").map(node => node.id),
    mappingRanges,
    canvasLayouts,
    previewCanvasLayouts,
    cyclicValueLinks,
    linkErrors
  };
}

export function validateRecipe(recipe) {
  const errors = [];
  if (!recipe || recipe.version !== 1) errors.push("Unsupported recipe version.");
  if (!recipe.canvas || !Number.isFinite(Number(recipe.canvas.width)) || !Number.isFinite(Number(recipe.canvas.height)) ||
      !(Number(recipe.canvas.width) > 0) || !(Number(recipe.canvas.height) > 0))
    errors.push("Canvas width and height in pixels must be positive numbers.");
  if (!Array.isArray(recipe.nodes)) errors.push("Nodes must be an array.");
  return errors;
}

export function renderSvg(recipe, options = {}) {
  const evaluation = calculateRecipe(recipe);
  const selectedCanvasIds = Array.isArray(options.canvasIds)
    ? new Set(options.canvasIds.map(String))
    : null;
  const layouts = Object.values(evaluation.canvasLayouts || {})
    .filter(layout => !selectedCanvasIds || selectedCanvasIds.has(String(layout.id)));
  if (!layouts.length) {
    const size = rasterSize(recipe.canvas || { width: 2480, height: 3508 });
    return '<svg xmlns="http://www.w3.org/2000/svg" width="' + size.width + 'px" height="' + size.height +
      'px" viewBox="0 0 ' + size.width + ' ' + size.height + '\"></svg>';
  }
  const minX = Math.min(...layouts.map(item => item.x));
  const minY = Math.min(...layouts.map(item => item.y));
  const maxX = Math.max(...layouts.map(item => item.x + item.width));
  const maxY = Math.max(...layouts.map(item => item.y + item.height));
  const padding = 0;
  const left = minX - padding, top = minY - padding;
  const width = Math.max(1, maxX - minX + padding * 2);
  const height = Math.max(1, maxY - minY + padding * 2);
  const background = options.transparent ? "" :
    '<rect x="' + left + '" y="' + top + '" width="' + width + '" height="' + height + '" fill="#0b0c0e"/>';
  const content = layouts.map((layout, index) => {
    const clipId = "canvas-clip-" + index;
    const frame = options.frame === false ? "" :
      '<rect x=".5" y=".5" width="' + Math.max(0, layout.width - 1) + '" height="' +
      Math.max(0, layout.height - 1) + '" fill="none" stroke="#52595d" stroke-width="1"/>';
    const lines = layout.lines.map(line =>
      '<line x1="' + line.x1 + '" y1="' + line.y1 + '" x2="' + line.x2 + '" y2="' + line.y2 +
      '" stroke="#c7d0d5" stroke-opacity=".72" stroke-width="' + line.strokeWidthPx + '"/>'
    ).join("");
    return '<clipPath id="' + clipId + '"><rect width="' + layout.width + '" height="' + layout.height + '"/></clipPath>' +
      '<g transform="translate(' + layout.x + ' ' + layout.y + ')">' +
      '<rect width="' + layout.width + '" height="' + layout.height + '" fill="' +
      (options.transparent ? "none" : "#0b0c0e") + '"/>' +
      '<g clip-path="url(#' + clipId + ')">' + lines + '</g>' + frame + '</g>';
  }).join("");
  return '<svg xmlns="http://www.w3.org/2000/svg" width="' + width + 'px" height="' + height +
    'px" viewBox="' + left + ' ' + top + ' ' + width + ' ' + height +
    '" shape-rendering="geometricPrecision"><defs>' + content.match(/<clipPath[\s\S]*?<\/clipPath>/g)?.join("") +
    '</defs>' + background + content.replace(/<clipPath[\s\S]*?<\/clipPath>/g, "") + '</svg>';
}
export function evaluate(node, canvas, valueOverride) { return evaluateDivider(node, canvas, valueOverride); }
export const calculate = calculateRecipe;
export const validate = validateRecipe;
export const svgFor = renderSvg;

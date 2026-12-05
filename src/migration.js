import { makeId } from "./engine.js";

/** Upgrade legacy Divider modifiers into standalone Math and Canvas nodes. */
export function migrateRecipe(recipe) {
  recipe.nodes ||= [];
  recipe.links ||= [];
  const addedNodes = [];

  // Convert legacy physical dimensions to their existing raster size once.
  if (recipe.canvas) {
    const canvas = recipe.canvas;
    const legacyDpi = Number(canvas.dpi);
    const legacyMillimeters = canvas.unit === "mm" ||
      (canvas.unit !== "px" && Number.isFinite(legacyDpi));
    if (legacyMillimeters) {
      const dpi = Number.isFinite(legacyDpi) && legacyDpi > 0 ? legacyDpi : 300;
      canvas.width = Math.round(Number(canvas.width) * dpi / 25.4);
      canvas.height = Math.round(Number(canvas.height) * dpi / 25.4);
    } else {
      canvas.width = Math.round(Number(canvas.width));
      canvas.height = Math.round(Number(canvas.height));
    }
    delete canvas.unit;
    delete canvas.dpi;
  }
  let canvasNode = recipe.nodes.find(node => node.type === "canvas");
  for (const canvas of recipe.nodes.filter(node => node.type === "canvas")) {
    canvas.params ||= {};
    if (!Number.isFinite(Number(canvas.params.width)) || Number(canvas.params.width) <= 0) {
      canvas.params.width = Number(recipe.canvas?.width) || 2480;
    }
    if (!Number.isFinite(Number(canvas.params.height)) || Number(canvas.params.height) <= 0) {
      canvas.params.height = Number(recipe.canvas?.height) || 3508;
    }
    canvas.params.square ??= false;
    canvas.params.flipped ??= false;
  }
  const legacyOperations = { divide: "DIVIDE", multiply: "MULTIPLY", add: "ADD", subtract: "SUBTRACT" };

  Array.from(recipe.nodes).forEach((node, index) => {
    node.params ||= {};
    delete node.enabled;
    delete node.params.function;
    delete node.params.source;
    if (node.type !== "divider") return;

    const legacy = node.params.modifier;
    if (legacy) {
      const incomingIndex = recipe.links.findIndex(link =>
        link.kind === "value" && link.to?.nodeId === node.id && link.to?.socket === "value");
      const incoming = incomingIndex >= 0 ? recipe.links.splice(incomingIndex, 1)[0] : null;
      const operation = String(legacy.operation || "divide").toLowerCase();
      if (operation === "equal" || !legacyOperations[operation]) {
        node.params.value = Number.isFinite(Number(legacy.value)) ? Number(legacy.value) : 0;
        if (incoming) recipe.links.push(incoming);
      } else {
        const p = node.ui || (node.ui = { x: 270 + (index % 3) * 350, y: 170 + Math.floor(index / 3) * 300 });
        const mathId = makeId().replace("div_", "math_");
        const mathNode = {
          id: mathId, type: "math", name: "Math",
          params: {
            operation: legacyOperations[operation],
            inputs: { a: 0, b: Number.isFinite(Number(legacy.value)) ? Number(legacy.value) : 0, c: 0 },
            useClamp: false
          },
          ui: { x: p.x - 280, y: p.y }
        };
        if (incoming) {
          incoming.to = { nodeId: mathId, socket: "input-b" };
          recipe.links.push(incoming);
        }
        if (!canvasNode) {
          canvasNode = {
            id: makeId().replace("div_", "can_"), type: "canvas", name: "Canvas",
            params: { width: recipe.canvas?.width || 2480, height: recipe.canvas?.height || 3508, square: false, flipped: false },
            ui: { x: p.x - 560, y: p.y }
          };
          addedNodes.push(canvasNode);
        }
        const axisSocket = node.params.orientation === "horizontal" ? "height" : "width";
        recipe.links.push(
          { from: { nodeId: canvasNode.id, socket: axisSocket },
            to: { nodeId: mathId, socket: "input-a" }, kind: "value" },
          { from: { nodeId: mathId, socket: "output" },
            to: { nodeId: node.id, socket: "value" }, kind: "value" }
        );
        addedNodes.push(mathNode);
      }
      delete node.params.modifier;
    }
    if (!Number.isFinite(Number(node.params.value))) node.params.value = 0;
  });

  recipe.nodes.push(...addedNodes);

  // Remove Canvas/Value from legacy Flow chains while preserving operation order.
  const legacyFlowLinks = recipe.links.filter(link => link.kind === "flow");
  if (legacyFlowLinks.length) {
    const incoming = new Set(legacyFlowLinks.map(link => link.to?.nodeId));
    const outgoing = new Map();
    const flowNodeIds = new Set(legacyFlowLinks.flatMap(link => [link.from?.nodeId, link.to?.nodeId]));
    for (const link of legacyFlowLinks) {
      if (!outgoing.has(link.from?.nodeId)) outgoing.set(link.from?.nodeId, []);
      outgoing.get(link.from.nodeId).push(link);
    }
    const starts = recipe.nodes.filter(node => flowNodeIds.has(node.id) && !incoming.has(node.id));
    const start = starts.find(node => node.type === "canvas") ||
      starts.find(node => node.type === "value") ||
      starts.find(node => ["math", "divider"].includes(node.type));
    const orderedOperations = [];
    let terminalOutput = null;
    const visited = new Set();
    let current = start;
    while (current && !visited.has(current.id)) {
      visited.add(current.id);
      if (["math", "divider"].includes(current.type)) orderedOperations.push(current);
      if (current.type === "output") {
        terminalOutput = current;
        break;
      }
      const nextLinks = outgoing.get(current.id) || [];
      if (nextLinks.length !== 1) break;
      current = recipe.nodes.find(node => node.id === nextLinks[0].to?.nodeId);
    }
    const allOperations = recipe.nodes.filter(node => ["math", "divider"].includes(node.type));
    const hasModernSpatialFlow = legacyFlowLinks.some(link =>
      recipe.nodes.find(node => node.id === link.from?.nodeId)?.type === "canvas" &&
      recipe.nodes.find(node => node.id === link.to?.nodeId)?.type !== "value"
    );
    if (terminalOutput && orderedOperations.length === allOperations.length && allOperations.length &&
        !recipe.nodes.some(node => ["join", "mapping"].includes(node.type)) && !hasModernSpatialFlow) {
      recipe.links = recipe.links.filter(link => link.kind !== "flow");
      const sequence = [...orderedOperations, terminalOutput];
      for (let index = 0; index < sequence.length - 1; index++) {
        recipe.links.push({
          from: { nodeId: sequence[index].id, socket: "output" },
          to: { nodeId: sequence[index + 1].id, socket: "input" },
          kind: "flow"
        });
      }
    }
  }

  const migratedCanvases = recipe.nodes.filter(node => node.type === "canvas");
  if (migratedCanvases.length > 0) {
    const canvasId = migratedCanvases[0].id;
    recipe.links = recipe.links.map(link =>
      link.kind === "flow" && link.to?.socket === "input" &&
      recipe.nodes.find(node => node.id === link.to?.nodeId)?.type === "output"
        ? { ...link, to: { ...link.to, socket: "canvas:" + canvasId } }
        : link
    );
  }

  const nodeById = new Map(recipe.nodes.map(node => [node.id, node]));
  recipe.links = recipe.links.filter(link => {
    if (link.kind === "flow") {
      const source = nodeById.get(link.from?.nodeId);
      const target = nodeById.get(link.to?.nodeId);
      const validSource = ["canvas", "math", "divider", "join", "mapping"].includes(source?.type) &&
        link.from?.socket === "output";
      const validTarget = (["math", "divider", "mapping"].includes(target?.type) &&
        link.to?.socket === "input") ||
        (target?.type === "output" && (link.to?.socket === "input" || String(link.to?.socket).startsWith("canvas:"))) ||
        (target?.type === "join" && ["input-a", "input-b"].includes(link.to?.socket));
      return validSource && validTarget;
    }
    if (link.kind !== "value") return true;
    const source = nodeById.get(link.from?.nodeId);
    const target = nodeById.get(link.to?.nodeId);
    if (!["math", "divider", "mapping"].includes(target?.type)) return false;
    return (source?.type === "value" && link.from.socket === "output") ||
      (source?.type === "divider" && link.from.socket === "value-output") ||
      (source?.type === "canvas" && ["height", "width"].includes(link.from.socket)) ||
      (source?.type === "math" && link.from.socket === "output");
  });
  return recipe;
}

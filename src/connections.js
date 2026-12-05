import { mathInputDefinitions } from "./engine.js";

export function connectionFromPorts(first, second) {
  let from, to;
  if (first?.direction === "output" && second?.direction === "input") {
    from = first;
    to = second;
  } else if (second?.direction === "output" && first?.direction === "input") {
    from = second;
    to = first;
  } else {
    return null;
  }

  if (!from.nodeId || !to.nodeId || from.nodeId === to.nodeId || from.kind !== to.kind) return null;
  return {
    from: { nodeId: from.nodeId, socket: from.socket },
    to: { nodeId: to.nodeId, socket: to.socket },
    kind: from.kind
  };
}

export function canConnect(recipe, candidate) {
  if (!candidate) return false;
  const source = recipe.nodes.find(node => node.id === candidate.from.nodeId);
  const target = recipe.nodes.find(node => node.id === candidate.to.nodeId);
  if (!source || !target) return false;

  if (candidate.kind === "flow") {
    const validOutput =
      (["canvas", "math", "divider", "join", "mapping"].includes(source.type) &&
        candidate.from.socket === "output");
    const canvasId = candidate.to.socket?.startsWith("canvas:")
      ? candidate.to.socket.slice(7) : null;
    const validCanvasInput = target.type === "output" && canvasId &&
      recipe.nodes.some(node => node.id === canvasId && node.type === "canvas");
    const validInput =
      (["math", "divider", "mapping"].includes(target.type) &&
        candidate.to.socket === "input") ||
      (target.type === "join" && ["input-a", "input-b"].includes(candidate.to.socket)) ||
      validCanvasInput ||
      // Legacy single-input Output socket is retained for old recipes and tests.
      (target.type === "output" && candidate.to.socket === "input");
    if (!validOutput || !validInput) return false;
  } else if (candidate.kind === "value") {
    const validOutput =
      (source.type === "value" && candidate.from.socket === "output") ||
      (source.type === "divider" && candidate.from.socket === "value-output") ||
      (source.type === "canvas" && ["height", "width"].includes(candidate.from.socket)) ||
      (source.type === "math" && candidate.from.socket === "output");
    const validInput =
      (target.type === "divider" && candidate.to.socket === "value") ||
      (target.type === "mapping" && ["input-x", "input-y"].includes(candidate.to.socket)) ||
      (target.type === "math" && mathInputDefinitions(target.params?.operation || "ADD")
        .some(def => candidate.to.socket === "input-" + def.key));
    if (!validOutput || !validInput) return false;
  } else {
    return false;
  }
  return true;
}

export function connectNodes(recipe, first, second, replacingIndex = -1) {
  const candidate = connectionFromPorts(first, second);
  if (!canConnect(recipe, candidate)) return false;

  recipe.links = (recipe.links || []).filter((link, index) => {
    if (index === replacingIndex) return false;
    return !(link.kind === candidate.kind &&
      link.to.nodeId === candidate.to.nodeId &&
      link.to.socket === candidate.to.socket);
  });
  recipe.links.push(candidate);
  return true;
}

/** Existing wires can be reassigned only from their input end. */
export function rewireConnection(recipe, linkIndex, endpoint, replacement) {
  const link = recipe.links?.[linkIndex];
  if (!link || endpoint?.direction !== "input" || !replacement ||
      endpoint.kind !== link.kind || replacement.kind !== link.kind ||
      link.to.nodeId !== endpoint.nodeId || link.to.socket !== endpoint.socket ||
      !["input", "output"].includes(replacement.direction)) return false;
  if (endpoint.nodeId === replacement.nodeId && endpoint.socket === replacement.socket) return false;

  const from = { ...link.from, kind: link.kind, direction: "output" };
  const to = { ...link.to, kind: link.kind, direction: "input" };
  const first = replacement.direction === "output" ? replacement : from;
  const second = replacement.direction === "input" ? replacement : to;
  return connectNodes(recipe, first, second, linkIndex);
}

import test from "node:test";
import assert from "node:assert/strict";
import { canConnect, connectNodes, rewireConnection } from "../src/connections.js";

function port(nodeId, socket, kind, direction) {
  return { nodeId, socket, kind, direction };
}
function recipe() {
  return {
    nodes: [
      { id: "math-a", type: "math", params: { operation: "ADD" } },
      { id: "math-b", type: "math", params: { operation: "ADD" } },
      { id: "math-c", type: "math", params: { operation: "ADD" } },
      { id: "value-a", type: "value" },
      { id: "value-b", type: "value" },
      { id: "divider", type: "divider" },
      { id: "canvas", type: "canvas" },
      { id: "mapping", type: "mapping" },
      { id: "join", type: "join" },
      { id: "output", type: "output" }
    ],
    links: []
  };
}

test("connected input can be rerouted to another input on the same node", () => {
  const graph = recipe();
  graph.links = [{
    from: { nodeId: "value-a", socket: "output" },
    to: { nodeId: "math-a", socket: "input-a" },
    kind: "value"
  }];

  assert.equal(rewireConnection(graph, 0,
    port("math-a", "input-a", "value", "input"),
    port("math-a", "input-b", "value", "input")), true);
  assert.deepEqual(graph.links, [{
    from: { nodeId: "value-a", socket: "output" },
    to: { nodeId: "math-a", socket: "input-b" },
    kind: "value"
  }]);
});

test("connected input can be rerouted to another node input", () => {
  const graph = recipe();
  graph.links = [{
    from: { nodeId: "value-a", socket: "output" },
    to: { nodeId: "math-a", socket: "input-a" },
    kind: "value"
  }];

  assert.equal(rewireConnection(graph, 0,
    port("math-a", "input-a", "value", "input"),
    port("math-b", "input-b", "value", "input")), true);
  assert.equal(graph.links[0].to.nodeId, "math-b");
  assert.equal(graph.links[0].to.socket, "input-b");
  assert.equal(graph.links[0].from.nodeId, "value-a");
});

test("connected input can be rerouted to a different source output", () => {
  const graph = recipe();
  graph.links = [{
    from: { nodeId: "value-a", socket: "output" },
    to: { nodeId: "math-a", socket: "input-a" },
    kind: "value"
  }];

  assert.equal(rewireConnection(graph, 0,
    port("math-a", "input-a", "value", "input"),
    port("value-b", "output", "value", "output")), true);
  assert.equal(graph.links[0].from.nodeId, "value-b");
  assert.equal(graph.links[0].to.nodeId, "math-a");
});

test("connected output cannot be used to reroute an existing wire", () => {
  const graph = recipe();
  graph.links = [{
    from: { nodeId: "math-a", socket: "output" },
    to: { nodeId: "math-b", socket: "input" },
    kind: "flow"
  }];
  const before = structuredClone(graph.links);

  assert.equal(rewireConnection(graph, 0,
    port("math-a", "output", "flow", "output"),
    port("math-c", "output", "flow", "output")), false);
  assert.deepEqual(graph.links, before);
});

test("invalid rewires preserve the original connection", () => {
  const graph = recipe();
  graph.links = [{
    from: { nodeId: "value-a", socket: "output" },
    to: { nodeId: "math-a", socket: "input-a" },
    kind: "value"
  }];
  const before = structuredClone(graph.links);

  assert.equal(rewireConnection(graph, 0,
    port("math-a", "input-a", "value", "input"),
    port("divider", "output", "flow", "output")), false);
  assert.deepEqual(graph.links, before);
});

test("Flow outputs can branch to multiple operation inputs", () => {
  const graph = recipe();
  assert.equal(connectNodes(graph,
    port("math-a", "output", "flow", "output"),
    port("math-b", "input", "flow", "input")), true);
  assert.equal(connectNodes(graph,
    port("math-a", "output", "flow", "output"),
    port("math-c", "input", "flow", "input")), true);
  assert.equal(graph.links.length, 2);
  assert.deepEqual(graph.links.map(link => link.from.nodeId), ["math-a", "math-a"]);
});

test("Join has two independent Flow inputs", () => {
  const graph = recipe();
  assert.equal(connectNodes(graph,
    port("math-a", "output", "flow", "output"),
    port("join", "input-a", "flow", "input")), true);
  assert.equal(connectNodes(graph,
    port("math-b", "output", "flow", "output"),
    port("join", "input-b", "flow", "input")), true);
  assert.equal(graph.links.length, 2);
});

test("each Join input remains single-source", () => {
  const graph = recipe();
  connectNodes(graph,
    port("math-a", "output", "flow", "output"),
    port("join", "input-a", "flow", "input"));
  assert.equal(canConnect(graph, {
    from: { nodeId: "math-b", socket: "output" },
    to: { nodeId: "join", socket: "input-a" },
    kind: "flow"
  }), true);
  connectNodes(graph,
    port("math-b", "output", "flow", "output"),
    port("join", "input-a", "flow", "input"));
  assert.equal(graph.links.length, 1);
  assert.equal(graph.links[0].from.nodeId, "math-b");
});

test("Output has one Flow input; a new connection replaces its current source", () => {
  const graph = recipe();
  connectNodes(graph,
    port("math-a", "output", "flow", "output"),
    port("output", "input", "flow", "input"));
  connectNodes(graph,
    port("math-b", "output", "flow", "output"),
    port("output", "input", "flow", "input"));
  assert.equal(graph.links.length, 1);
  assert.equal(graph.links[0].from.nodeId, "math-b");
});

test("Canvas starts Flow and Mapping accepts X/Y Value inputs", () => {
  const graph = recipe();
  assert.equal(connectNodes(graph,
    port("canvas", "output", "flow", "output"),
    port("mapping", "input", "flow", "input")), true);
  assert.equal(connectNodes(graph,
    port("value-a", "output", "value", "output"),
    port("mapping", "input-x", "value", "input")), true);
  assert.equal(connectNodes(graph,
    port("math-a", "output", "value", "output"),
    port("mapping", "input-y", "value", "input")), true);
  assert.equal(graph.links.length, 3);
});

test("Output has one independent Flow input for every Canvas", () => {
  const graph = recipe();
  assert.equal(connectNodes(graph,
    port("math-a", "output", "flow", "output"),
    port("output", "canvas:canvas", "flow", "input")), true);
  assert.equal(connectNodes(graph,
    port("math-b", "output", "flow", "output"),
    port("output", "canvas:canvas", "flow", "input")), true);
  assert.equal(graph.links.length, 1);
  assert.equal(graph.links[0].from.nodeId, "math-b");
});

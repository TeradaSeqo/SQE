import test from "node:test";
import assert from "node:assert/strict";
import {
  createHeatmapSequence, heatmapColor, heatmapTextColor, orderedNodeIds
} from "../src/heatmap.js";

test("heatmap follows Flow execution order and includes operation, Join, and Output nodes", () => {
  const nodes = [
    { id: "canvas", type: "canvas" },
    { id: "divider", type: "divider" },
    { id: "value", type: "value" },
    { id: "join", type: "join" },
    { id: "math", type: "math" },
    { id: "mapping", type: "mapping" },
    { id: "output", type: "output" }
  ];
  assert.deepEqual(
    orderedNodeIds(nodes, ["canvas", "math", "join", "divider", "mapping", "output", "math"]),
    ["value", "canvas", "math", "join", "divider", "mapping", "output"]
  );
});

test("numeric Value and Canvas sources are inserted before their first Flow consumer", () => {
  const nodes = [
    { id: "value", type: "value" },
    { id: "canvas", type: "canvas" },
    { id: "math", type: "math" },
    { id: "divider", type: "divider" },
    { id: "mapping", type: "mapping" },
    { id: "join", type: "join" },
    { id: "output", type: "output" }
  ];
  const links = [
    { kind: "value", from: { nodeId: "value", socket: "output" }, to: { nodeId: "math", socket: "input-a" } },
    { kind: "value", from: { nodeId: "canvas", socket: "width" }, to: { nodeId: "divider", socket: "value" } },
    { kind: "value", from: { nodeId: "value", socket: "output" }, to: { nodeId: "mapping", socket: "input-x" } }
  ];
  assert.deepEqual(
    orderedNodeIds(nodes, ["math", "join", "divider", "mapping", "output"], links),
    ["value", "math", "join", "canvas", "divider", "mapping", "output"]
  );
});

test("a source used by several nodes appears only once before its earliest consumer", () => {
  const nodes = [
    { id: "value", type: "value" },
    { id: "first", type: "math" },
    { id: "second", type: "divider" }
  ];
  const links = [
    { kind: "value", from: { nodeId: "value" }, to: { nodeId: "first" } },
    { kind: "value", from: { nodeId: "value" }, to: { nodeId: "second" } }
  ];
  assert.deepEqual(orderedNodeIds(nodes, ["first", "second"], links), ["value", "first", "second"]);
});

test("all source nodes appear at the beginning even before any links are created", () => {
  const nodes = [
    { id: "unused", type: "value" },
    { id: "canvas", type: "canvas" },
    { id: "math", type: "math" }
  ];
  assert.deepEqual(orderedNodeIds(nodes, ["math"]), ["unused", "canvas", "math"]);
});

test("heatmap colors move from the darkest first node to the brightest last", () => {
  assert.equal(heatmapColor(0, 4), "#693DAD");
  assert.equal(heatmapColor(3, 4), "#FFF071");
  assert.equal(heatmapColor(0, 1), "#693DAD");
  assert.equal(heatmapColor(-5, 4), "#693DAD");
  assert.equal(heatmapColor(20, 4), "#FFF071");
});

test("intermediate heatmap shades progress in brightness", () => {
  const brightness = Array.from({ length: 13 }, (_, index) => {
    const color = heatmapColor(index, 13);
    const channels = color.slice(1).match(/.{2}/g).map(value => parseInt(value, 16) / 255);
    const linear = channels.map(value =>
      value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
    return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
  });
  assert.ok(brightness.every((value, index) => index === 0 || value > brightness[index - 1]));
});

test("heatmap text switches between light and dark for readable contrast", () => {
  assert.equal(heatmapTextColor("#693DAD"), "#F0F6FC");
  assert.equal(heatmapTextColor("#FFF071"), "#0D1117");
});

test("heatmap sequence assigns every participating node its index and overlay color", () => {
  const nodes = [
    { id: "canvas", type: "canvas" },
    { id: "value", type: "value" },
    { id: "math", type: "math" },
    { id: "join", type: "join" },
    { id: "output", type: "output" }
  ];
  const links = [
    { kind: "value", from: { nodeId: "value" }, to: { nodeId: "math" } }
  ];
  const sequence = createHeatmapSequence(nodes, ["canvas", "math", "join", "output"], links);
  assert.deepEqual(sequence.map(item => [item.nodeId, item.index, item.total]), [
    ["canvas", 0, 5], ["value", 1, 5], ["math", 2, 5], ["join", 3, 5], ["output", 4, 5]
  ]);
  assert.equal(sequence[0].color, "#693DAD");
  assert.equal(sequence[4].color, "#FFF071");
});

test("Heatmap accepts custom gradient stops", () => {
  const stops = ["#010203", "#405060", "#A0B0C0"];
  assert.equal(heatmapColor(0, 3, stops), "#010203");
  assert.equal(heatmapColor(1, 3, stops), "#405060");
  assert.equal(heatmapColor(2, 3, stops), "#A0B0C0");
});

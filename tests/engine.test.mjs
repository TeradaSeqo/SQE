import test from "node:test";
import assert from "node:assert/strict";
import {
  PRESETS, defaultRecipe, divider, rasterSize, squareCanvasSize, setCanvasSquare, canvasPresetSize, evaluateDivider,
  calculateRecipe, validateRecipe, renderSvg,
  MATH_GROUPS, MATH_OPERATIONS, mathInputDefinitions, evaluateMath
} from "../src/engine.js";
import { migrateRecipe } from "../src/migration.js";

function completeFlow(recipe, orderedNodes) {
  const output = recipe.nodes.find(node => node.type === "output") ||
    { id: "output", type: "output" };
  if (!recipe.nodes.includes(output)) recipe.nodes.push(output);
  const sequence = [...orderedNodes.filter(node => ["math", "divider"].includes(node.type)), output];
  for (let index = 0; index < sequence.length - 1; index++) {
    recipe.links.push({
      from: { nodeId: sequence[index].id, socket: "output" },
      to: { nodeId: sequence[index + 1].id, socket: "input" },
      kind: "flow"
    });
  }
  return output;
}


test("new recipe starts with an empty node graph", () => {
  const recipe = defaultRecipe();
  assert.equal(validateRecipe(recipe).length, 0);
  assert.deepEqual(recipe.nodes, []);
  assert.deepEqual(recipe.links, []);
  assert.equal(calculateRecipe(recipe).lines.length, 0);
});

test("A4 canvas is stored directly in pixels without DPI", () => {
  const recipe = defaultRecipe();
  assert.deepEqual(recipe.canvas, { width: 2480, height: 3508 });
  assert.deepEqual(rasterSize(recipe.canvas), { width: 2480, height: 3508 });
  assert.equal(validateRecipe(recipe).length, 0);
});

test("Canvas includes A0-A5 and current UHD display presets without a standalone 2K preset", () => {
  assert.deepEqual(PRESETS.A0, [9933, 14043]);
  assert.deepEqual(PRESETS.A1, [7016, 9933]);
  assert.deepEqual(PRESETS.A2, [4961, 7016]);
  assert.deepEqual(PRESETS.A3, [3508, 4961]);
  assert.deepEqual(PRESETS.A4, [2480, 3508]);
  assert.deepEqual(PRESETS.A5, [1748, 2480]);
  assert.deepEqual(PRESETS["1K FHD"], [1920, 1080]);
  assert.deepEqual(PRESETS["2K QHD"], [2560, 1440]);
  assert.deepEqual(PRESETS["4K UHD"], [3840, 2160]);
  assert.equal(Object.hasOwn(PRESETS, "2K"), false);
});

test("Canvas preset Flipped swaps dimensions and Square Canvas uses the larger side", () => {
  assert.deepEqual(canvasPresetSize("1K FHD"), { width: 1920, height: 1080 });
  assert.deepEqual(canvasPresetSize("1K FHD", { flipped: true }), { width: 1080, height: 1920 });
  assert.deepEqual(canvasPresetSize("A4", { square: true }), { width: 3508, height: 3508 });
  assert.deepEqual(canvasPresetSize("4K UHD", { flipped: true, square: true }), { width: 3840, height: 3840 });
  assert.deepEqual(squareCanvasSize({ width: 1920, height: 2560 }), { width: 2560, height: 2560 });
  assert.deepEqual(squareCanvasSize({ width: 3508, height: 2480 }), { width: 3508, height: 3508 });
});

test("disabling Square Canvas restores the exact dimensions from before enabling it", () => {
  const canvas = { width: 1920, height: 1080 };
  const params = { square: false };

  const enabled = setCanvasSquare(canvas, params, true);
  assert.deepEqual(enabled, { width: 1920, height: 1920 });
  assert.deepEqual(params.squareRestore, { width: 1920, height: 1080 });

  const stillEnabled = setCanvasSquare(enabled, params, true);
  assert.deepEqual(stillEnabled, { width: 1920, height: 1920 });
  assert.deepEqual(params.squareRestore, { width: 1920, height: 1080 });

  const restored = setCanvasSquare(stillEnabled, params, false);
  assert.deepEqual(restored, { width: 1920, height: 1080 });
  assert.equal(params.square, false);
  assert.equal(Object.hasOwn(params, "squareRestore"), false);
});

test("disabling Square Canvas restores the original landscape or portrait ratio", () => {
  const landscape = { width: 2560, height: 1440 };
  const landscapeParams = { square: false };
  assert.deepEqual(setCanvasSquare(landscape, landscapeParams, true), { width: 2560, height: 2560 });
  assert.deepEqual(setCanvasSquare({ width: 2560, height: 2560 }, landscapeParams, false), landscape);

  const portrait = { width: 4961, height: 7016 };
  const portraitParams = { square: false };
  assert.deepEqual(setCanvasSquare(portrait, portraitParams, true), { width: 7016, height: 7016 });
  assert.deepEqual(setCanvasSquare({ width: 7016, height: 7016 }, portraitParams, false), portrait);
});

test("Pixel canvas dimensions are used directly without scaling", () => {
  assert.deepEqual(rasterSize({ width: 1024, height: 768 }), { width: 1024, height: 768 });
});

test("Legacy millimeter canvas migrates to pixels preserving its old raster size", () => {
  const recipe = defaultRecipe();
  recipe.canvas = { width: 210, height: 297, unit: "mm", dpi: 300 };
  migrateRecipe(recipe);
  assert.deepEqual(recipe.canvas, { width: 2480, height: 3508 });
  assert.equal(validateRecipe(recipe).length, 0);
});

test("positive Divider Values are used directly as pixel coordinates", () => {
  const recipe = defaultRecipe(), node = divider();
  node.params.value = 321.4;
  node.params.pixelPerfect = false;
  node.params.flipped = false;
  const result = evaluateDivider(node, recipe.canvas);
  assert.equal(result.raw, 321.4);
  assert.equal(result.offset, 321.4);
  assert.deepEqual(result.positions, [321.4]);
});

test("Divider negative-offset errors do not mention the dynamic upper bound", () => {
  const recipe = defaultRecipe();
  const node = divider();
  node.params.value = -6;
  node.params.flipped = false;
  assert.throws(() => evaluateDivider(node, recipe.canvas), /Divider offset cannot be negative/);
});

test("Divider upper bound is enforced when the calculation has a Canvas dependency", () => {
  const recipe = defaultRecipe();
  const node = divider();
  node.params.value = recipe.canvas.width + 10;
  node.params.flipped = false;
  assert.throws(() => evaluateDivider(node, recipe.canvas, undefined, true),
    /exceeds Canvas width/);
  const withoutCanvas = evaluateDivider(node, recipe.canvas, undefined, false);
  assert.equal(withoutCanvas.offset, recipe.canvas.width + 10);
});

test("Divider upper bound follows active Canvas dependencies and clears after disconnect", () => {
  const recipe = defaultRecipe();
  const canvas = { id: "canvas", type: "canvas" };
  const math = { id: "math", type: "math", params: {
    operation: "ADD", inputs: { a: recipe.canvas.width, b: 10 }, useClamp: false
  } };
  const node = divider();
  node.id = "divider";
  node.params.value = 0;
  node.params.flipped = false;
  recipe.nodes.push(canvas, math, node);
  recipe.links.push(
    { from: { nodeId: canvas.id, socket: "width" }, to: { nodeId: math.id, socket: "input-a" }, kind: "value" },
    { from: { nodeId: math.id, socket: "output" }, to: { nodeId: node.id, socket: "value" }, kind: "value" },
    { from: { nodeId: math.id, socket: "output" }, to: { nodeId: node.id, socket: "input" }, kind: "flow" }
  );

  const connected = calculateRecipe(recipe);
  assert.equal(connected.values[math.id], recipe.canvas.width + 10);
  assert.equal(connected.errors.length, 1);
  assert.equal(connected.errors[0].nodeId, node.id);
  assert.match(connected.errors[0].message, /Canvas width/);

  recipe.links = recipe.links.filter(link =>
    !(link.kind === "value" && link.from.nodeId === canvas.id));
  const disconnected = calculateRecipe(recipe);
  assert.equal(disconnected.errors.length, 0);
  assert.equal(disconnected.values[math.id], recipe.canvas.width + 10);
  assert.equal(disconnected.values[node.id], recipe.canvas.width + 10);
});

test("Math may produce a negative value while Divider reports a local range error", () => {
  const recipe = defaultRecipe();
  const canvas = { id: "canvas", type: "canvas" };
  const two = { id: "two", type: "value", params: { value: 2 } };
  const eight = { id: "eight", type: "value", params: { value: 8 } };
  const math = { id: "math", type: "math", params: {
    operation: "SUBTRACT", inputs: { a: 0, b: 0 }, useClamp: false
  } };
  const node = divider();
  node.id = "divider";
  node.params.flipped = false;
  recipe.nodes.push(canvas, two, eight, math, node);
  recipe.links.push(
    { from: { nodeId: two.id, socket: "output" }, to: { nodeId: math.id, socket: "input-a" }, kind: "value" },
    { from: { nodeId: eight.id, socket: "output" }, to: { nodeId: math.id, socket: "input-b" }, kind: "value" },
    { from: { nodeId: math.id, socket: "output" }, to: { nodeId: node.id, socket: "value" }, kind: "value" }
  );
  completeFlow(recipe, [canvas, math, node]);

  const result = calculateRecipe(recipe);
  assert.equal(result.values[math.id], -6);
  assert.ok(result.errors.some(error =>
    error.nodeId === node.id && error.message === "Divider offset cannot be negative."));
  assert.equal(result.values[node.id], undefined);
  assert.equal(result.results[node.id], undefined);
});

test("Divider snaps values to whole pixels and mirrors across the selected axis", () => {
  const recipe = defaultRecipe(), node = divider();
  node.params.value = 123.6;
  const result = evaluateDivider(node, recipe.canvas);
  assert.equal(result.offset, 124);
  assert.equal(result.strokeWidthPx, 1);
  assert.equal(result.positions[1], rasterSize(recipe.canvas).width - 124);
});

test("horizontal Divider uses canvas height as its axis", () => {
  const recipe = defaultRecipe(), node = divider();
  node.params.orientation = "horizontal";
  node.params.value = 321.6;
  node.params.flipped = false;
  const result = evaluateDivider(node, recipe.canvas);
  assert.equal(result.axisPixels, rasterSize(recipe.canvas).height);
  assert.equal(result.offset, 322);
});

test("Blender Math node exposes all 41 operations in five groups", () => {
  const operations = MATH_GROUPS.flatMap(group => group.operations);
  assert.equal(operations.length, 41);
  assert.equal(new Set(operations).size, 41);
  assert.deepEqual(Object.keys(MATH_OPERATIONS).sort(), [...operations].sort());
});

test("Math operation sockets are dynamic and operation-specific", () => {
  assert.equal(mathInputDefinitions("SQRT").length, 1);
  assert.equal(mathInputDefinitions("ADD").length, 2);
  assert.equal(mathInputDefinitions("MULTIPLY_ADD").length, 3);
  assert.deepEqual(mathInputDefinitions("POWER").map(input => input.label), ["Base", "Exponent"]);
  assert.deepEqual(mathInputDefinitions("WRAP").map(input => input.label), ["Value", "Min", "Max"]);
  assert.deepEqual(mathInputDefinitions("COMPARE").map(input => input.label), ["Value", "Value", "Epsilon"]);
});

test("Math basic arithmetic and Multiply Add match Blender formulas", () => {
  assert.equal(evaluateMath("ADD", { a: 12, b: 5 }), 17);
  assert.equal(evaluateMath("SUBTRACT", { a: 12, b: 5 }), 7);
  assert.equal(evaluateMath("MULTIPLY", { a: 12, b: 5 }), 60);
  assert.equal(evaluateMath("DIVIDE", { a: 12, b: 5 }), 2.4);
  assert.equal(evaluateMath("MULTIPLY_ADD", { a: 12, b: 5, c: 3 }), 63);
  assert.equal(evaluateMath("DIVIDE", { a: 12, b: 0 }), 0);
});

test("Math functions, powers, logarithms and roots evaluate", () => {
  assert.equal(evaluateMath("POWER", { a: 3, b: 4 }), 81);
  assert.equal(evaluateMath("LOGARITHM", { a: 8, b: 2 }), 3);
  assert.equal(evaluateMath("SQRT", { a: 81 }), 9);
  assert.equal(evaluateMath("INVERSE_SQRT", { a: 4 }), .5);
  assert.equal(evaluateMath("ABSOLUTE", { a: -7 }), 7);
  assert.equal(evaluateMath("EXPONENT", { a: 0 }), 1);
});

test("Math comparison, sign and smooth min/max evaluate", () => {
  assert.equal(evaluateMath("MINIMUM", { a: 3, b: 5 }), 3);
  assert.equal(evaluateMath("MAXIMUM", { a: 3, b: 5 }), 5);
  assert.equal(evaluateMath("LESS_THAN", { a: 2, b: 5 }), 1);
  assert.equal(evaluateMath("GREATER_THAN", { a: 5, b: 2 }), 1);
  assert.equal(evaluateMath("SIGN", { a: -9 }), -1);
  assert.equal(evaluateMath("COMPARE", { a: 1, b: 1.01, c: .02 }), 1);
  assert.equal(evaluateMath("SMOOTH_MIN", { a: 0, b: 0, c: 2 }), -.5);
  assert.equal(evaluateMath("SMOOTH_MAX", { a: 0, b: 0, c: 2 }), .5);
});

test("Math rounding and range operations evaluate", () => {
  assert.equal(evaluateMath("ROUND", { a: 2.5 }), 3);
  assert.equal(evaluateMath("FLOOR", { a: 2.9 }), 2);
  assert.equal(evaluateMath("CEIL", { a: 2.1 }), 3);
  assert.equal(evaluateMath("TRUNC", { a: -2.9 }), -2);
  assert.equal(evaluateMath("FRACT", { a: 2.25 }), .25);
  assert.equal(evaluateMath("MODULO", { a: -5, b: 3 }), -2);
  assert.equal(evaluateMath("FLOORED_MODULO", { a: -5, b: 3 }), 1);
  assert.equal(evaluateMath("WRAP", { a: 12, b: 2, c: 7 }), 2);
  assert.equal(evaluateMath("SNAP", { a: 13, b: 5 }), 10);
  assert.equal(evaluateMath("PINGPONG", { a: 13, b: 10 }), 7);
});

test("Math trigonometric and conversion operations use radians", () => {
  assert.ok(Math.abs(evaluateMath("SINE", { a: Math.PI / 2 }) - 1) < 1e-10);
  assert.ok(Math.abs(evaluateMath("COSINE", { a: 0 }) - 1) < 1e-10);
  assert.ok(Math.abs(evaluateMath("ARCTAN2", { a: 1, b: 0 }) - Math.PI / 2) < 1e-10);
  assert.ok(Math.abs(evaluateMath("RADIANS", { a: 180 }) - Math.PI) < 1e-10);
  assert.ok(Math.abs(evaluateMath("DEGREES", { a: Math.PI }) - 180) < 1e-10);
  assert.equal(evaluateMath("TANH", { a: 0 }), 0);
});

test("every Blender Math operation returns a finite result for valid inputs", () => {
  for (const operation of Object.values(MATH_GROUPS).flatMap(group => group.operations)) {
    const result = evaluateMath(operation, { a: 1, b: 2, c: 3 });
    assert.ok(Number.isFinite(result), operation + " did not return a finite result");
  }
});

test("Math Clamp limits output to the zero-to-one range", () => {
  assert.equal(evaluateMath("MULTIPLY", { a: 2, b: 3 }, true), 1);
  assert.equal(evaluateMath("SUBTRACT", { a: 1, b: 3 }, true), 0);
  assert.equal(evaluateMath("ADD", { a: .2, b: .3 }, true), .5);
});

test("Canvas and Value are independent numeric sources outside the Flow sequence", () => {
  const recipe = defaultRecipe();
  const canvas = { id: "canvas", type: "canvas" };
  const value = { id: "constant", type: "value", params: { value: 17.5 } };
  const math = { id: "math", type: "math", params: {
    operation: "ADD", inputs: { a: 0, b: 0, c: 0 }, useClamp: false
  } };
  recipe.nodes.push(canvas, value, math);
  recipe.links.push(
    { from: { nodeId: canvas.id, socket: "width" }, to: { nodeId: math.id, socket: "input-a" }, kind: "value" },
    { from: { nodeId: value.id, socket: "output" }, to: { nodeId: math.id, socket: "input-b" }, kind: "value" }
  );
  completeFlow(recipe, [canvas, value, math]);
  const result = calculateRecipe(recipe);
  assert.equal(result.errors.length, 0);
  assert.equal(result.values[value.id], 17.5);
  assert.equal(result.values[canvas.id].width, 2480);
  assert.equal(result.values[math.id], 2497.5);
  assert.deepEqual(result.executionOrder, [math.id, "output"]);
  assert.deepEqual(result.results.output.operations.map(item => item.nodeId), [math.id]);
});

test("Canvas and Value sources feed a Divider through the operation-only Flow chain", () => {
  const recipe = defaultRecipe();
  const canvas = { id: "canvas", type: "canvas" };
  const value = { id: "divisor", type: "value", params: { value: 10 } };
  const math = { id: "math", type: "math", params: {
    operation: "DIVIDE", inputs: { a: 0, b: 1, c: 0 }, useClamp: false
  } };
  const node = divider();
  node.params.value = 0;
  node.params.flipped = false;
  recipe.nodes.push(canvas, value, math, node);
  recipe.links.push(
    { from: { nodeId: canvas.id, socket: "width" }, to: { nodeId: math.id, socket: "input-a" }, kind: "value" },
    { from: { nodeId: value.id, socket: "output" }, to: { nodeId: math.id, socket: "input-b" }, kind: "value" },
    { from: { nodeId: math.id, socket: "output" }, to: { nodeId: node.id, socket: "value" }, kind: "value" }
  );
  completeFlow(recipe, [canvas, value, math, node]);
  const result = calculateRecipe(recipe);
  assert.equal(result.errors.length, 0);
  assert.equal(result.values[canvas.id].width, 2480);
  assert.equal(result.values[math.id], 248);
  assert.equal(result.values[node.id], 248);
  assert.equal(result.lines.length, 1);
  assert.deepEqual(Object.keys(result.previewCanvasLayouts), []);
  assert.deepEqual(Object.keys(result.canvasLayouts), ["canvas"]);
  assert.deepEqual(result.executionOrder, [math.id, node.id, "output"]);
});

test("Canvas numeric outputs reach Math while Flow connections define execution order independently of node array order", () => {
  const recipe = defaultRecipe();
  const canvas = { id: "canvas", type: "canvas" };
  const math = { id: "math", type: "math", params: {
    operation: "DIVIDE", inputs: { a: 0, b: 2, c: 0 }, useClamp: false
  } };
  const node = divider();
  const output = { id: "output", type: "output" };
  node.params.value = 0;
  node.params.flipped = false;
  recipe.nodes.push(output, node, math, canvas);
  recipe.links.push(
    { from: { nodeId: canvas.id, socket: "width" }, to: { nodeId: math.id, socket: "input-a" }, kind: "value" },
    { from: { nodeId: math.id, socket: "output" }, to: { nodeId: node.id, socket: "value" }, kind: "value" },
    { from: { nodeId: canvas.id, socket: "output" }, to: { nodeId: math.id, socket: "input" }, kind: "flow" }
  );
  completeFlow(recipe, [canvas, math, node]);
  const result = calculateRecipe(recipe);
  assert.deepEqual(result.executionOrder, [canvas.id, math.id, node.id, "output"]);
  assert.equal(result.errors.length, 0);
  assert.equal(result.values[canvas.id].width, 2480);
  assert.equal(result.values[math.id], 1240);
  assert.equal(result.values[node.id], 1240);
  assert.equal(result.lines[0].position, 1240);
});

test("Math output can feed another Math node", () => {
  const recipe = defaultRecipe();
  const first = { id: "first", type: "math", params: {
    operation: "ADD", inputs: { a: 20, b: 22, c: 0 }, useClamp: false
  } };
  const second = { id: "second", type: "math", params: {
    operation: "MULTIPLY", inputs: { a: 0, b: 2, c: 0 }, useClamp: false
  } };
  recipe.nodes.push(first, second);
  recipe.links.push({
    from: { nodeId: first.id, socket: "output" },
    to: { nodeId: second.id, socket: "input-a" }, kind: "value"
  });
  const canvas = { id: "canvas", type: "canvas" };
  recipe.nodes.push(canvas);
  completeFlow(recipe, [canvas, first, second]);
  const result = calculateRecipe(recipe);
  assert.equal(result.errors.length, 0);
  assert.equal(result.values[first.id], 42);
  assert.equal(result.values[second.id], 84);
  assert.deepEqual(result.executionOrder, [first.id, second.id, "output"]);
});

test("one numeric Output can feed multiple operation Inputs", () => {
  const recipe = defaultRecipe();
  const math = { id: "math", type: "math", params: {
    operation: "ADD", inputs: { a: 20, b: 22, c: 0 }, useClamp: false
  } };
  const first = divider(), second = divider();
  first.params.value = 0;
  second.params.value = 0;
  first.params.flipped = false;
  second.params.flipped = false;
  const canvas = { id: "canvas", type: "canvas" };
  recipe.nodes.push(canvas, math, first, second);
  recipe.links.push(
    { from: { nodeId: math.id, socket: "output" }, to: { nodeId: first.id, socket: "value" }, kind: "value" },
    { from: { nodeId: math.id, socket: "output" }, to: { nodeId: second.id, socket: "value" }, kind: "value" },
    { from: { nodeId: canvas.id, socket: "output" }, to: { nodeId: math.id, socket: "input" }, kind: "flow" }
  );
  completeFlow(recipe, [canvas, math, first, second]);
  const result = calculateRecipe(recipe);
  assert.equal(result.errors.length, 0);
  assert.equal(result.values[math.id], 42);
  assert.equal(result.values[first.id], 42);
  assert.equal(result.values[second.id], 42);
  assert.equal(result.lines.length, 2);
  assert.deepEqual(result.executionOrder, [canvas.id, math.id, first.id, second.id, "output"]);
});

test("Flow strictly controls calculation order; a future Value source is not executed early", () => {
  const recipe = defaultRecipe();
  const first = { id: "first", type: "math", params: { operation: "ADD", inputs: { a: 0, b: 1 } } };
  const second = { id: "second", type: "math", params: { operation: "ADD", inputs: { a: 0, b: 1 } } };
  const canvas = { id: "canvas", type: "canvas" };
  recipe.nodes.push(canvas, first, second);
  completeFlow(recipe, [canvas, first, second]);
  recipe.links.push({
    from: { nodeId: second.id, socket: "output" },
    to: { nodeId: first.id, socket: "input-a" }, kind: "value"
  });

  const firstOrder = calculateRecipe(recipe);
  assert.deepEqual(firstOrder.executionOrder, [first.id, second.id, "output"]);
  assert.deepEqual(firstOrder.evaluationOrder, [first.id, second.id]);
  assert.equal(firstOrder.values[first.id], undefined);
  assert.equal(firstOrder.values[second.id], 1);
  assert.ok(firstOrder.errors.some(error =>
    error.nodeId === first.id && error.message.includes("earlier in the Flow sequence")));
  assert.equal(firstOrder.results.output, undefined);
  assert.equal(recipe.links.some(link => link.kind === "value" &&
    link.from.nodeId === second.id && link.to.nodeId === first.id), true);

  recipe.links = recipe.links.filter(link => link.kind !== "flow");
  completeFlow(recipe, [canvas, second, first]);
  const reversedOrder = calculateRecipe(recipe);
  assert.equal(reversedOrder.errors.length, 0);
  assert.deepEqual(reversedOrder.executionOrder, [second.id, first.id, "output"]);
  assert.deepEqual(reversedOrder.evaluationOrder, [second.id, first.id]);
  assert.equal(reversedOrder.values[second.id], 1);
  assert.equal(reversedOrder.values[first.id], 2);
  assert.deepEqual(reversedOrder.results.output.operations.map(item => item.nodeId), [second.id, first.id]);
});

test("Cyclic Value link is retained but ignored; the rest of the graph still reaches Output", () => {
  const recipe = defaultRecipe();
  const canvas = { id: "canvas", type: "canvas" };
  const a = { id: "a", type: "math", params: { operation: "ADD", inputs: { a: 10, b: 1 } } };
  const b = { id: "b", type: "math", params: { operation: "MULTIPLY", inputs: { a: 20, b: 2 } } };
  const c = { id: "c", type: "math", params: { operation: "SUBTRACT", inputs: { a: 30, b: 3 } } };
  const dependent = { id: "dependent", type: "math", params: { operation: "ADD", inputs: { a: 0, b: 1 } } };
  const independent = { id: "independent", type: "math", params: { operation: "ADD", inputs: { a: 4, b: 5 } } };
  const line = divider();
  line.params.value = 0;
  line.params.flipped = false;
  recipe.nodes.push(canvas, a, b, c, dependent, independent, line);
  recipe.links.push(
    { from: { nodeId: canvas.id, socket: "output" }, to: { nodeId: c.id, socket: "input" }, kind: "flow" },
    { from: { nodeId: b.id, socket: "output" }, to: { nodeId: a.id, socket: "input-a" }, kind: "value" },
    { from: { nodeId: c.id, socket: "output" }, to: { nodeId: b.id, socket: "input-a" }, kind: "value" },
    { from: { nodeId: a.id, socket: "output" }, to: { nodeId: c.id, socket: "input-a" }, kind: "value" },
    { from: { nodeId: a.id, socket: "output" }, to: { nodeId: dependent.id, socket: "input-a" }, kind: "value" },
    { from: { nodeId: independent.id, socket: "output" }, to: { nodeId: line.id, socket: "value" }, kind: "value" }
  );
  completeFlow(recipe, [canvas, c, b, a, dependent, independent, line]);

  const result = calculateRecipe(recipe);
  assert.deepEqual(result.cyclicValueLinks, [3]);
  assert.equal(result.linkErrors.length, 1);
  assert.ok(result.linkErrors[0].message.includes("ignored during calculation"));
  assert.equal(result.errors.length, 0);
  assert.equal(recipe.links.filter(link => link.kind === "value").length, 5);
  assert.deepEqual(result.evaluationOrder, [c.id, b.id, a.id, dependent.id, independent.id, line.id]);
  assert.equal(result.values[c.id], 27);
  assert.equal(result.values[b.id], 54);
  assert.equal(result.values[a.id], 55);
  assert.equal(result.values[dependent.id], 56);
  assert.equal(result.values[independent.id], 9);
  assert.equal(result.values[line.id], 9);
  assert.deepEqual(result.lines.map(item => item.nodeId), [line.id]);
  assert.equal(result.results.output.operations.length, 6);
});

test("Disconnecting Flow does not block standalone Math or its Value consumers", () => {
  const recipe = defaultRecipe();
  const canvas = { id: "canvas", type: "canvas" };
  const value = { id: "value", type: "value", params: { value: 12 } };
  const math = { id: "math", type: "math", params: { operation: "MULTIPLY", inputs: { a: 0, b: 3 } } };
  const node = divider();
  node.params.value = 0;
  node.params.flipped = false;
  const output = { id: "output", type: "output" };
  recipe.nodes.push(canvas, value, math, node, output);
  recipe.links.push(
    { from: { nodeId: value.id, socket: "output" }, to: { nodeId: math.id, socket: "input-a" }, kind: "value" },
    { from: { nodeId: math.id, socket: "output" }, to: { nodeId: node.id, socket: "value" }, kind: "value" },
    { from: { nodeId: canvas.id, socket: "output" }, to: { nodeId: math.id, socket: "input" }, kind: "flow" }
  );
  completeFlow(recipe, [canvas, value, math, node]);
  const flowLinkIndex = recipe.links.findIndex(link => link.kind === "flow" &&
    link.from.nodeId === math.id && link.to.nodeId === node.id);
  assert.notEqual(flowLinkIndex, -1);
  recipe.links.splice(flowLinkIndex, 1);

  const disconnected = calculateRecipe(recipe);
  assert.equal(disconnected.errors.length, 0);
  assert.equal(disconnected.values[math.id], 36);
  assert.equal(disconnected.values[node.id], 36);
  assert.equal(disconnected.lines.length, 1);
  assert.deepEqual(Object.keys(disconnected.previewCanvasLayouts), []);
  assert.equal(disconnected.results[output.id].operations.length, 1);
  assert.equal(disconnected.results[output.id].operations[0].nodeId, node.id);

  recipe.links.push({
    from: { nodeId: math.id, socket: "output" },
    to: { nodeId: node.id, socket: "input" }, kind: "flow"
  });
  const reconnected = calculateRecipe(recipe);
  assert.equal(reconnected.errors.length, 0);
  assert.equal(reconnected.values[math.id], 36);
  assert.equal(reconnected.values[node.id], 36);
  assert.deepEqual(reconnected.executionOrder, [canvas.id, math.id, node.id, output.id]);
  assert.equal(reconnected.lines.length, 1);
  assert.equal(reconnected.results[output.id].operations.length, 2);
});

test("Previous and Next carry the complete ordered operation sequence into Output", () => {
  const recipe = defaultRecipe();
  const canvas = { id: "canvas", type: "canvas" };
  const first = divider(), second = divider();
  const output = { id: "output", type: "output" };
  first.params.value = 248;
  second.params.value = 496;
  first.params.flipped = false;
  second.params.flipped = false;
  recipe.nodes.push(output, second, first, canvas);
  recipe.links.push(
    { from: { nodeId: canvas.id, socket: "output" }, to: { nodeId: first.id, socket: "input" }, kind: "flow" },
    { from: { nodeId: first.id, socket: "output" }, to: { nodeId: second.id, socket: "input" }, kind: "flow" },
    { from: { nodeId: second.id, socket: "output" }, to: { nodeId: output.id, socket: "input" }, kind: "flow" }
  );
  const result = calculateRecipe(recipe);
  assert.equal(result.errors.length, 0);
  assert.deepEqual(result.executionOrder, [canvas.id, first.id, second.id, output.id]);
  assert.deepEqual(result.lines.map(line => line.nodeId), [first.id, second.id]);
  assert.equal(result.values[first.id], 248);
  assert.equal(result.values[second.id], 496);
  assert.equal(result.results[output.id].operations.length, 2);
  assert.deepEqual(result.results[output.id].lines, result.lines);
});

test("Output receives the aggregate of the Flow sequence and has no numeric Value input", () => {
  const recipe = defaultRecipe();
  const canvas = { id: "canvas", type: "canvas" };
  const value = { id: "constant", type: "value", params: { value: 73 } };
  const math = { id: "math", type: "math", params: {
    operation: "MULTIPLY", inputs: { a: 0, b: 2, c: 0 }, useClamp: false
  } };
  const node = divider();
  node.params.value = 0;
  node.params.flipped = false;
  const output = { id: "output", type: "output" };
  recipe.nodes.push(output, value, canvas, math, node);
  recipe.links.push(
    { from: { nodeId: value.id, socket: "output" }, to: { nodeId: math.id, socket: "input-a" }, kind: "value" },
    { from: { nodeId: math.id, socket: "output" }, to: { nodeId: node.id, socket: "value" }, kind: "value" },
    { from: { nodeId: canvas.id, socket: "output" }, to: { nodeId: math.id, socket: "input" }, kind: "flow" }
  );
  completeFlow(recipe, [canvas, value, math, node]);
  const result = calculateRecipe(recipe);
  assert.equal(result.errors.length, 0);
  assert.deepEqual(result.executionOrder, [canvas.id, math.id, node.id, output.id]);
  assert.equal(result.values[math.id], 146);
  assert.equal(result.values[node.id], 146);
  assert.equal(result.results[output.id].operations.length, 2);
  assert.equal(result.results[output.id].lines.length, 1);
});

test("standalone Math calculates directly without Canvas, Flow, or Output", () => {
  const recipe = defaultRecipe();
  const math = { id: "standalone-math", type: "math", params: {
    operation: "SUBTRACT", inputs: { a: 8, b: 2, c: 0 }, useClamp: false
  } };
  recipe.nodes.push(math);

  const result = calculateRecipe(recipe);
  assert.equal(result.errors.length, 0);
  assert.equal(result.values[math.id], 6);
  assert.deepEqual(result.executionOrder, [math.id]);
  assert.deepEqual(result.evaluationOrder, [math.id]);
  assert.equal(result.results.output, undefined);
});

test("open Flow chains calculate without being connected to Output", () => {
  const recipe = defaultRecipe();
  const first = { id: "first", type: "math", params: {
    operation: "SUBTRACT", inputs: { a: 8, b: 2 }, useClamp: false
  } };
  const second = { id: "second", type: "math", params: {
    operation: "SUBTRACT", inputs: { a: 2, b: 8 }, useClamp: false
  } };
  recipe.nodes.push(first, second);
  recipe.links.push({
    from: { nodeId: first.id, socket: "output" },
    to: { nodeId: second.id, socket: "input" }, kind: "flow"
  });

  const result = calculateRecipe(recipe);
  assert.equal(result.errors.length, 0);
  assert.deepEqual(result.executionOrder, [first.id, second.id]);
  assert.deepEqual([result.values[first.id], result.values[second.id]], [6, -6]);
  assert.equal(result.results.output, undefined);
});

test("Flow branches merge through Join; branches that do not reach Output are not counted", () => {
  const recipe = defaultRecipe();
  const math = (id, operation, a, b) => ({
    id, type: "math", params: { operation, inputs: { a, b }, useClamp: false }
  });
  const seed = math("seed", "ADD", 1, 2);
  const branchA = math("branch-a", "ADD", 3, 4);
  const branchB = math("branch-b", "MULTIPLY", 5, 6);
  const unused = divider();
  const canvas = { id: "canvas", type: "canvas" };
  unused.id = "unused-branch";
  unused.params.value = -5;
  unused.params.flipped = false;
  const join = { id: "join", type: "join" };
  const tail = divider();
  tail.id = "tail";
  tail.params.value = 320;
  tail.params.flipped = false;
  const output = { id: "output", type: "output" };
  recipe.nodes.push(canvas, seed, branchA, branchB, unused, join, tail, output);

  const flow = (from, to, socket = "input") => recipe.links.push({
    from: { nodeId: from.id, socket: "output" },
    to: { nodeId: to.id, socket }, kind: "flow"
  });
  flow(canvas, seed);
  flow(seed, branchA);
  flow(seed, branchB);
  flow(seed, unused);
  flow(branchA, join, "input-a");
  flow(branchB, join, "input-b");
  flow(join, tail);
  flow(tail, output);

  const result = calculateRecipe(recipe);
  assert.deepEqual(result.executionOrder, [
    "canvas", "seed", "branch-a", "branch-b", "unused-branch", "join", "tail", "output"
  ]);
  assert.equal(result.values.seed, 3);
  assert.equal(result.values["branch-a"], 7);
  assert.equal(result.values["branch-b"], 30);
  assert.ok(result.errors.some(error => error.nodeId === "unused-branch"));
  assert.equal(result.results.output.operations.length, 4);
  assert.deepEqual(result.results.output.operations.map(item => item.nodeId),
    ["seed", "branch-a", "branch-b", "tail"]);
  assert.deepEqual(result.results.output.lines.map(line => line.nodeId), ["tail"]);
});

test("Output rejects multiple direct Flow inputs; use Join to combine branches", () => {
  const recipe = defaultRecipe();
  const first = { id: "first", type: "math", params: { operation: "ADD", inputs: { a: 1, b: 2 } } };
  const second = { id: "second", type: "math", params: { operation: "ADD", inputs: { a: 3, b: 4 } } };
  const output = { id: "output", type: "output" };
  recipe.nodes.push(first, second, output);
  recipe.links.push(
    { from: { nodeId: first.id, socket: "output" }, to: { nodeId: output.id, socket: "input" }, kind: "flow" },
    { from: { nodeId: second.id, socket: "output" }, to: { nodeId: output.id, socket: "input" }, kind: "flow" }
  );

  const result = calculateRecipe(recipe);
  assert.ok(result.errors.some(error => error.message.includes("Use a Join node")));
  assert.equal(result.results.output, undefined);
});

test("Divider Value output drives another Divider numeric input", () => {
  const recipe = defaultRecipe();
  const first = divider(), second = divider();
  first.params.value = 240;
  first.params.flipped = false;
  second.params.value = 0;
  second.params.flipped = false;
  const canvas = { id: "canvas", type: "canvas" };
  recipe.nodes.push(canvas, first, second);
  recipe.links.push({
    from: { nodeId: first.id, socket: "value-output" },
    to: { nodeId: second.id, socket: "value" },
    kind: "value"
  });
  completeFlow(recipe, [canvas, first, second]);
  const result = calculateRecipe(recipe);
  assert.equal(result.errors.length, 0);
  assert.equal(result.values[first.id], 240);
  assert.equal(result.values[second.id], 240);
});

test("Value source nodes do not emit geometry or join the Flow sequence", () => {
  const recipe = defaultRecipe();
  const canvas = { id: "canvas", type: "canvas" };
  const value = { id: "v", type: "value", params: { value: 8 } };
  const math = { id: "math", type: "math", params: { operation: "ADD", inputs: { a: 0, b: 1 } } };
  recipe.nodes.push(canvas, value, math);
  recipe.links.push({
    from: { nodeId: value.id, socket: "output" },
    to: { nodeId: math.id, socket: "input-a" }, kind: "value"
  });
  completeFlow(recipe, [canvas, value, math]);
  const result = calculateRecipe(recipe);
  assert.equal(result.lines.length, 0);
  assert.equal(result.values[value.id], 8);
  assert.equal(result.values[math.id], 9);
  assert.deepEqual(result.executionOrder, [math.id, "output"]);
  assert.equal(result.errors.length, 0);
});

test("Canvas can begin a Flow sequence; Value remains a numeric-only source", () => {
  const recipe = defaultRecipe();
  const canvas = { id: "canvas", type: "canvas", params: { width: 1200, height: 800 } };
  const value = { id: "constant", type: "value", params: { value: 10 } };
  const math = { id: "math", type: "math", params: { operation: "ADD", inputs: { a: 1, b: 2 } } };
  const output = { id: "output", type: "output" };
  recipe.nodes.push(canvas, value, math, output);
  recipe.links.push(
    { from: { nodeId: canvas.id, socket: "output" }, to: { nodeId: math.id, socket: "input" }, kind: "flow" },
    { from: { nodeId: math.id, socket: "output" }, to: { nodeId: output.id, socket: "canvas:canvas" }, kind: "flow" }
  );
  assert.equal(calculateRecipe(recipe).errors.length, 0);

  recipe.links = recipe.links.filter(link => link.from.nodeId !== canvas.id);
  recipe.links.push({
    from: { nodeId: value.id, socket: "output" },
    to: { nodeId: math.id, socket: "input" }, kind: "flow"
  });
  assert.ok(calculateRecipe(recipe).errors.some(error => error.message.includes("Flow connections")));
});

test("Canvas preview requires a Flow path from the Canvas to its Output input", () => {
  const recipe = defaultRecipe();
  const canvas = { id: "canvas", type: "canvas" };
  const dividerNode = { id: "divider", type: "divider", params: {
    orientation: "vertical", value: 80, flipped: false, pixelPerfect: false
  } };
  const output = { id: "output", type: "output" };
  recipe.nodes.push(canvas, dividerNode, output);
  const canvasToDivider = {
    from: { nodeId: canvas.id, socket: "output" },
    to: { nodeId: dividerNode.id, socket: "input" }, kind: "flow"
  };
  const dividerToOutput = {
    from: { nodeId: dividerNode.id, socket: "output" },
    to: { nodeId: output.id, socket: "canvas:canvas" }, kind: "flow"
  };

  recipe.links.push(dividerToOutput);
  let result = calculateRecipe(recipe);
  assert.deepEqual(Object.keys(result.previewCanvasLayouts), []);
  assert.deepEqual(Object.keys(result.canvasLayouts), ["canvas"]);
  assert.equal(result.results.output.operations.length, 1);

  recipe.links.push(canvasToDivider);
  result = calculateRecipe(recipe);
  assert.deepEqual(Object.keys(result.previewCanvasLayouts), ["canvas"]);
  assert.deepEqual(result.previewCanvasLayouts.canvas.lines.map(line => line.nodeId), ["divider"]);

  recipe.links = recipe.links.filter(link => link !== dividerToOutput);
  result = calculateRecipe(recipe);
  assert.deepEqual(Object.keys(result.previewCanvasLayouts), []);
  assert.deepEqual(Object.keys(result.canvasLayouts), ["canvas"]);
  assert.equal(result.results.output, undefined);
});

test("Only Canvas branches connected to their Output inputs are previewed", () => {
  const recipe = defaultRecipe();
  const canvasA = { id: "canvas-a", type: "canvas" };
  const canvasB = { id: "canvas-b", type: "canvas" };
  const dividerA = { id: "divider-a", type: "divider", params: {
    orientation: "vertical", value: 80, flipped: false, pixelPerfect: false
  } };
  const dividerB = { id: "divider-b", type: "divider", params: {
    orientation: "vertical", value: 120, flipped: false, pixelPerfect: false
  } };
  const output = { id: "output", type: "output" };
  recipe.nodes.push(canvasA, canvasB, dividerA, dividerB, output);
  recipe.links.push(
    { from: { nodeId: canvasA.id, socket: "output" }, to: { nodeId: dividerA.id, socket: "input" }, kind: "flow" },
    { from: { nodeId: dividerA.id, socket: "output" }, to: { nodeId: output.id, socket: "canvas:canvas-a" }, kind: "flow" },
    { from: { nodeId: canvasB.id, socket: "output" }, to: { nodeId: dividerB.id, socket: "input" }, kind: "flow" }
  );

  const result = calculateRecipe(recipe);
  assert.deepEqual(Object.keys(result.canvasLayouts), ["canvas-a", "canvas-b"]);
  assert.deepEqual(Object.keys(result.previewCanvasLayouts), ["canvas-a"]);
  assert.deepEqual(result.previewCanvasLayouts["canvas-a"].lines.map(line => line.nodeId), ["divider-a"]);
  assert.deepEqual(result.canvasLayouts["canvas-b"].lines, []);
});

test("Recipe migration preserves explicit Join nodes and their Flow links", () => {
  const recipe = defaultRecipe();
  const math = { id: "math", type: "math", params: {
    operation: "ADD", inputs: { a: 1, b: 2 }, useClamp: false
  } };
  const join = { id: "join", type: "join" };
  const output = { id: "output", type: "output" };
  recipe.nodes.push(math, join, output);
  recipe.links.push(
    { from: { nodeId: math.id, socket: "output" }, to: { nodeId: join.id, socket: "input-a" }, kind: "flow" },
    { from: { nodeId: join.id, socket: "output" }, to: { nodeId: output.id, socket: "input" }, kind: "flow" }
  );
  const before = structuredClone(recipe.links);

  migrateRecipe(recipe);
  assert.deepEqual(recipe.links, before);
  const result = calculateRecipe(recipe);
  assert.equal(result.errors.length, 0);
  assert.deepEqual(result.executionOrder, ["math", "join", "output"]);
});

test("legacy Divider modifiers migrate to Canvas + Math + Divider", () => {
  const recipe = defaultRecipe();
  const node = {
    id: "legacy-divider", type: "divider",
    params: { orientation: "vertical", modifier: { operation: "divide", value: 10 },
      flipped: false, pixelPerfect: false }
  };
  recipe.nodes.push(node);
  migrateRecipe(recipe);
  const math = recipe.nodes.find(item => item.type === "math");
  const canvas = recipe.nodes.find(item => item.type === "canvas");
  assert.ok(math);
  assert.ok(canvas);
  assert.equal(node.params.modifier, undefined);
  assert.equal(node.params.value, 0);
  assert.ok(recipe.links.some(link => link.from.nodeId === canvas.id &&
    link.to.nodeId === math.id && link.to.socket === "input-a"));
  assert.ok(recipe.links.some(link => link.from.nodeId === math.id &&
    link.to.nodeId === node.id && link.to.socket === "value"));
  completeFlow(recipe, [canvas, math, node]);
  const result = calculateRecipe(recipe);
  assert.equal(result.errors.length, 0);
  assert.equal(result.values[node.id], 248);
});

test("legacy linked Divider modifier input moves to the Math second socket", () => {
  const recipe = defaultRecipe();
  const value = { id: "legacy-value", type: "value", params: { value: 10 } };
  const node = {
    id: "legacy-linked-divider", type: "divider",
    params: { orientation: "vertical", modifier: { operation: "divide", value: 12 },
      flipped: false, pixelPerfect: false }
  };
  recipe.nodes.push(value, node);
  recipe.links.push({
    from: { nodeId: value.id, socket: "output" },
    to: { nodeId: node.id, socket: "value" }, kind: "value"
  });
  migrateRecipe(recipe);
  const math = recipe.nodes.find(item => item.type === "math");
  const canvas = recipe.nodes.find(item => item.type === "canvas");
  assert.ok(recipe.links.some(link => link.from.nodeId === value.id &&
    link.to.nodeId === math.id && link.to.socket === "input-b"));
  completeFlow(recipe, [canvas, value, math, node]);
  const result = calculateRecipe(recipe);
  assert.equal(result.errors.length, 0);
  assert.equal(result.values[node.id], 248);
});

test("legacy Equal modifier migrates to the Divider Value without adding Math", () => {
  const recipe = defaultRecipe();
  const node = {
    id: "legacy-equal-divider", type: "divider",
    params: { orientation: "vertical", modifier: { operation: "equal", value: 321 },
      flipped: false, pixelPerfect: false }
  };
  recipe.nodes.push(node);
  migrateRecipe(recipe);
  const canvas = { id: "canvas", type: "canvas" };
  recipe.nodes.unshift(canvas);
  completeFlow(recipe, [canvas, node]);
  assert.equal(node.params.value, 321);
  assert.equal(recipe.nodes.some(item => item.type === "math"), false);
  assert.equal(calculateRecipe(recipe).values[node.id], 321);
});

test("legacy Canvas and Value Flow sockets migrate to the operation-only bus", () => {
  const recipe = defaultRecipe();
  const canvas = { id: "canvas", type: "canvas", params: {} };
  const value = { id: "constant", type: "value", params: { value: 2 } };
  const math = { id: "math", type: "math", params: {
    operation: "SUBTRACT", inputs: { a: 0, b: 0, c: 0 }, useClamp: false
  } };
  const node = divider();
  node.params.value = 0;
  node.params.flipped = false;
  const output = { id: "output", type: "output" };
  recipe.nodes.push(canvas, value, math, node, output);
  recipe.links.push(
    { from: { nodeId: canvas.id, socket: "output" }, to: { nodeId: value.id, socket: "input" }, kind: "flow" },
    { from: { nodeId: value.id, socket: "output" }, to: { nodeId: math.id, socket: "input" }, kind: "flow" },
    { from: { nodeId: math.id, socket: "output" }, to: { nodeId: node.id, socket: "input" }, kind: "flow" },
    { from: { nodeId: node.id, socket: "output" }, to: { nodeId: output.id, socket: "input" }, kind: "flow" },
    { from: { nodeId: canvas.id, socket: "width" }, to: { nodeId: math.id, socket: "input-a" }, kind: "value" },
    { from: { nodeId: value.id, socket: "output" }, to: { nodeId: math.id, socket: "input-b" }, kind: "value" },
    { from: { nodeId: math.id, socket: "output" }, to: { nodeId: node.id, socket: "value" }, kind: "value" },
    { from: { nodeId: node.id, socket: "value-output" }, to: { nodeId: output.id, socket: "value" }, kind: "value" }
  );
  migrateRecipe(recipe);
  const flowLinks = recipe.links.filter(link => link.kind === "flow");
  assert.deepEqual(flowLinks.map(link => [link.from.nodeId, link.to.nodeId]), [
    [math.id, node.id], [node.id, output.id]
  ]);
  assert.equal(recipe.links.some(link => link.kind === "value" && link.to.nodeId === output.id), false);
  assert.equal(recipe.links.some(link => link.kind === "flow" &&
    [canvas.id, value.id].includes(link.from.nodeId)), false);
  const result = calculateRecipe(recipe);
  assert.equal(result.errors.length, 0);
  assert.deepEqual(result.executionOrder, [math.id, node.id, output.id]);
  assert.equal(result.values[node.id], 2478);
});

test("Two independent Flow branches merge through Join; negative Math output is rejected only by its Divider", () => {
  const recipe = defaultRecipe();
  const eight = { id: "eight", type: "value", params: { value: 8 } };
  const two = { id: "two", type: "value", params: { value: 2 } };
  const math = id => ({ id, type: "math", params: {
    operation: "SUBTRACT", inputs: { a: 0, b: 0 }, useClamp: false
  } });
  const a1 = math("a1"), b1 = math("b1"), a2 = math("a2"), b2 = math("b2");
  const canvas = { id: "canvas", type: "canvas" };
  const d1 = divider(), d2 = divider();
  d1.id = "d1";
  d2.id = "d2";
  d1.params.flipped = false;
  d2.params.flipped = false;
  const join = { id: "join", type: "join" };
  const output = { id: "output", type: "output" };
  recipe.nodes.push(canvas, eight, two, a1, b1, d1, b2, a2, d2, join, output);
  const value = (source, target, socket) => recipe.links.push({
    from: { nodeId: source.id, socket: "output" },
    to: { nodeId: target.id, socket }, kind: "value"
  });
  for (const node of [a1, a2]) {
    value(eight, node, "input-a");
    value(two, node, "input-b");
  }
  for (const node of [b1, b2]) {
    value(two, node, "input-a");
    value(eight, node, "input-b");
  }
  value(b1, d1, "value");
  value(a2, d2, "value");
  const flow = (from, to, socket = "input") => recipe.links.push({
    from: { nodeId: from.id, socket: "output" },
    to: { nodeId: to.id, socket }, kind: "flow"
  });
  flow(canvas, a1); flow(canvas, b2);
  flow(a1, b1); flow(b1, d1); flow(d1, join, "input-a");
  flow(b2, a2); flow(a2, d2); flow(d2, join, "input-b");
  flow(join, output);

  const result = calculateRecipe(recipe);
  assert.equal(result.errors.length, 1);
  assert.equal(result.errors[0].nodeId, d1.id);
  assert.equal(result.errors[0].message, "Divider offset cannot be negative.");
  assert.deepEqual(result.executionOrder, ["canvas", "a1", "b1", "d1", "b2", "a2", "d2", "join", "output"]);
  assert.deepEqual([result.values.a1, result.values.b1, result.values.b2, result.values.a2], [6, -6, -6, 6]);
  assert.equal(result.values.d1, undefined);
  assert.equal(result.values.d2, 6);
  assert.deepEqual(result.lines.map(line => [line.nodeId, line.position]), [["d2", 6]]);
  assert.equal(result.results.output, undefined);
  assert.equal(recipe.nodes.filter(node => node.type === "value").length, 2);
});

test("Migration preserves Canvas-to-Mapping Flow and Mapping Value sockets", () => {
  const recipe = defaultRecipe();
  const canvas = { id: "canvas", type: "canvas" };
  const dividerNode = divider();
  dividerNode.id = "divider";
  const mapping = { id: "mapping", type: "mapping", params: { x: 0, y: 0, affectedCount: null } };
  const value = { id: "value", type: "value", params: { value: -12 } };
  const output = { id: "output", type: "output" };
  recipe.nodes.push(canvas, dividerNode, mapping, value, output);
  recipe.links.push(
    { from: { nodeId: canvas.id, socket: "output" }, to: { nodeId: dividerNode.id, socket: "input" }, kind: "flow" },
    { from: { nodeId: dividerNode.id, socket: "output" }, to: { nodeId: mapping.id, socket: "input" }, kind: "flow" },
    { from: { nodeId: mapping.id, socket: "output" }, to: { nodeId: output.id, socket: "canvas:canvas" }, kind: "flow" },
    { from: { nodeId: value.id, socket: "output" }, to: { nodeId: mapping.id, socket: "input-x" }, kind: "value" }
  );
  migrateRecipe(recipe);
  assert.ok(recipe.links.some(link => link.kind === "flow" && link.from.nodeId === canvas.id));
  assert.ok(recipe.links.some(link => link.kind === "value" && link.to.nodeId === mapping.id && link.to.socket === "input-x"));
  assert.equal(canvas.params.width, recipe.canvas.width);
  assert.equal(canvas.params.height, recipe.canvas.height);
});

test("Mapping accepts negative offsets and numeric Value inputs", () => {
  const recipe = defaultRecipe();
  const canvas = { id: "canvas", type: "canvas", params: { width: 900, height: 600, previewX: 0, previewY: 0 } };
  const x = { id: "x", type: "value", params: { value: -45 } };
  const y = { id: "y", type: "value", params: { value: 27 } };
  const mapping = { id: "mapping", type: "mapping", params: { x: 0, y: 0, affectedCount: null } };
  const output = { id: "output", type: "output" };
  recipe.nodes.push(canvas, x, y, mapping, output);
  recipe.links.push(
    { from: { nodeId: canvas.id, socket: "output" }, to: { nodeId: mapping.id, socket: "input" }, kind: "flow" },
    { from: { nodeId: x.id, socket: "output" }, to: { nodeId: mapping.id, socket: "input-x" }, kind: "value" },
    { from: { nodeId: y.id, socket: "output" }, to: { nodeId: mapping.id, socket: "input-y" }, kind: "value" },
    { from: { nodeId: mapping.id, socket: "output" }, to: { nodeId: output.id, socket: "canvas:canvas" }, kind: "flow" }
  );
  const result = calculateRecipe(recipe);
  assert.equal(result.errors.length, 0);
  assert.deepEqual(result.mappingRanges.mapping, { max: 1, value: 1, x: -45, y: 27 });
  assert.deepEqual(result.canvasLayouts.canvas && {
    x: result.canvasLayouts.canvas.x, y: result.canvasLayouts.canvas.y
  }, { x: -45, y: 27 });
});

test("Canvas nodes share zero base coordinates regardless of legacy preview positions", () => {
  const recipe = defaultRecipe();
  const canvasA = { id: "canvas-a", type: "canvas", params: { width: 1000, height: 800, previewX: 1200, previewY: 350 } };
  const canvasB = { id: "canvas-b", type: "canvas", params: { width: 600, height: 600, previewX: -500, previewY: 900 } };
  const output = { id: "output", type: "output" };
  recipe.nodes.push(canvasA, canvasB, output);
  recipe.links.push(
    { from: { nodeId: canvasA.id, socket: "output" }, to: { nodeId: output.id, socket: "canvas:canvas-a" }, kind: "flow" },
    { from: { nodeId: canvasB.id, socket: "output" }, to: { nodeId: output.id, socket: "canvas:canvas-b" }, kind: "flow" }
  );
  const result = calculateRecipe(recipe);
  assert.deepEqual([result.canvasLayouts["canvas-a"].x, result.canvasLayouts["canvas-a"].y], [0, 0]);
  assert.deepEqual([result.canvasLayouts["canvas-b"].x, result.canvasLayouts["canvas-b"].y], [0, 0]);
});

test("Join collapses all incoming branches into one Mapping entity", () => {
  const recipe = defaultRecipe();
  const canvasA = { id: "canvas-a", type: "canvas", params: { width: 1000, height: 800 } };
  const canvasB = { id: "canvas-b", type: "canvas", params: { width: 600, height: 600 } };
  const dividerA = { id: "divider-a", type: "divider", params: { orientation: "vertical", value: 30, flipped: false, pixelPerfect: false } };
  const dividerB = { id: "divider-b", type: "divider", params: { orientation: "vertical", value: 50, flipped: false, pixelPerfect: false } };
  const join = { id: "join", type: "join" };
  const mapping = { id: "mapping", type: "mapping", params: { x: -20, y: 15, affectedCount: 1 } };
  const output = { id: "output", type: "output" };
  recipe.nodes.push(canvasA, canvasB, dividerA, dividerB, join, mapping, output);
  const flow = (from, to, socket = "input") => recipe.links.push({
    from: { nodeId: from.id, socket: "output" }, to: { nodeId: to.id, socket }, kind: "flow"
  });
  flow(canvasA, dividerA); flow(canvasB, dividerB);
  flow(dividerA, join, "input-a"); flow(dividerB, join, "input-b");
  flow(join, mapping);
  flow(mapping, output, "canvas:canvas-a");
  flow(mapping, output, "canvas:canvas-b");
  const result = calculateRecipe(recipe);
  assert.equal(result.errors.length, 0);
  assert.equal(result.mappingRanges.mapping.max, 1);
  assert.equal(result.mappingRanges.mapping.value, 1);
  assert.deepEqual([result.canvasLayouts["canvas-a"].x, result.canvasLayouts["canvas-a"].y], [-20, 15]);
  assert.deepEqual([result.canvasLayouts["canvas-b"].x, result.canvasLayouts["canvas-b"].y], [-20, 15]);
  assert.deepEqual(result.canvasLayouts["canvas-a"].lines.map(line => line.nodeId).sort(), ["divider-a", "divider-b"]);
  assert.deepEqual(result.canvasLayouts["canvas-b"].lines.map(line => line.nodeId).sort(), ["divider-a", "divider-b"]);
});

test("Mapping range targets only the latest spatial entity and transforms accumulate", () => {
  const recipe = defaultRecipe();
  const canvas = { id: "canvas", type: "canvas", params: { width: 400, height: 300, previewX: 0, previewY: 0 } };
  const first = { id: "first", type: "divider", params: { orientation: "vertical", value: 40, flipped: false, pixelPerfect: false } };
  const second = { id: "second", type: "divider", params: { orientation: "vertical", value: 90, flipped: false, pixelPerfect: false } };
  const mapA = { id: "map-a", type: "mapping", params: { x: -10, y: 0, affectedCount: 1 } };
  const mapB = { id: "map-b", type: "mapping", params: { x: 4, y: -3, affectedCount: 1 } };
  const output = { id: "output", type: "output" };
  recipe.nodes.push(canvas, first, second, mapA, mapB, output);
  const flow = (from, to, socket = "input") => recipe.links.push({
    from: { nodeId: from.id, socket: "output" }, to: { nodeId: to.id, socket }, kind: "flow"
  });
  flow(canvas, first); flow(first, second); flow(second, mapA); flow(mapA, mapB);
  flow(mapB, output, "canvas:canvas");
  const result = calculateRecipe(recipe);
  assert.equal(result.errors.length, 0);
  assert.equal(result.mappingRanges["map-a"].max, 3);
  assert.equal(result.mappingRanges["map-a"].value, 1);
  assert.deepEqual(result.canvasLayouts.canvas.lines.map(line => [line.nodeId, line.position]), [
    ["first", 40], ["second", 84]
  ]);
  assert.equal(result.canvasLayouts.canvas.lines[0].y1, 0);
  assert.equal(result.canvasLayouts.canvas.lines[1].y1, -3);
});

test("Mapping range can affect zero entities", () => {
  const recipe = defaultRecipe();
  const canvas = { id: "canvas", type: "canvas", params: { width: 400, height: 300, previewX: 0, previewY: 0 } };
  const dividerNode = { id: "divider", type: "divider", params: { orientation: "vertical", value: 40, flipped: false, pixelPerfect: false } };
  const mapping = { id: "mapping", type: "mapping", params: { x: 25, y: -10, affectedCount: 0 } };
  const output = { id: "output", type: "output" };
  recipe.nodes.push(canvas, dividerNode, mapping, output);
  recipe.links.push(
    { from: { nodeId: canvas.id, socket: "output" }, to: { nodeId: dividerNode.id, socket: "input" }, kind: "flow" },
    { from: { nodeId: dividerNode.id, socket: "output" }, to: { nodeId: mapping.id, socket: "input" }, kind: "flow" },
    { from: { nodeId: mapping.id, socket: "output" }, to: { nodeId: output.id, socket: "canvas:canvas" }, kind: "flow" }
  );
  const result = calculateRecipe(recipe);
  assert.equal(result.errors.length, 0);
  assert.equal(result.mappingRanges.mapping.max, 2);
  assert.equal(result.mappingRanges.mapping.value, 0);
  assert.equal(result.canvasLayouts.canvas.x, 0);
  assert.equal(result.canvasLayouts.canvas.lines[0].position, 40);
});

test("SVG export clips lines to each independent Canvas", () => {
  const recipe = defaultRecipe();
  const canvas = { id: "canvas", type: "canvas", params: { width: 120, height: 80 } };
  const dividerNode = { id: "divider", type: "divider", params: {
    orientation: "vertical", value: 10, flipped: false, pixelPerfect: false
  } };
  const mapping = { id: "mapping", type: "mapping", params: { x: -30, y: 0, affectedCount: null } };
  const output = { id: "output", type: "output" };
  recipe.nodes.push(canvas, dividerNode, mapping, output);
  recipe.links.push(
    { from: { nodeId: canvas.id, socket: "output" }, to: { nodeId: dividerNode.id, socket: "input" }, kind: "flow" },
    { from: { nodeId: dividerNode.id, socket: "output" }, to: { nodeId: mapping.id, socket: "input" }, kind: "flow" },
    { from: { nodeId: mapping.id, socket: "output" }, to: { nodeId: output.id, socket: "canvas:canvas" }, kind: "flow" }
  );
  const svg = renderSvg(recipe);
  assert.match(svg, /clipPath/);
  assert.match(svg, /width="120px"/);
  assert.match(svg, /x1="-20"/);
});

test("SVG export dimensions and coordinates use pixels", () => {
  const svg = renderSvg(defaultRecipe());
  assert.match(svg, /width="2480px"/);
  assert.match(svg, /height="3508px"/);
  assert.match(svg, /viewBox="0 0 2480 3508"/);
});

test("SVG export can be limited to selected Output Canvas channels", () => {
  const recipe = defaultRecipe();
  const canvasA = {
    id: "canvas_a", type: "canvas",
    params: { width: 100, height: 80, square: false, flipped: false }
  };
  const canvasB = {
    id: "canvas_b", type: "canvas",
    params: { width: 200, height: 120, square: false, flipped: false }
  };
  const output = { id: "output", type: "output", params: {} };
  recipe.nodes.push(canvasA, canvasB, output);
  recipe.links.push(
    { kind: "flow", from: { nodeId: canvasA.id, socket: "output" },
      to: { nodeId: output.id, socket: "canvas:" + canvasA.id } },
    { kind: "flow", from: { nodeId: canvasB.id, socket: "output" },
      to: { nodeId: output.id, socket: "canvas:" + canvasB.id } }
  );

  const allChannels = renderSvg(recipe);
  const channelA = renderSvg(recipe, { canvasIds: [canvasA.id] });
  const channelB = renderSvg(recipe, { canvasIds: [canvasB.id] });

  assert.match(allChannels, /width="200px"/);
  assert.match(allChannels, /height="120px"/);
  assert.match(channelA, /width="100px"/);
  assert.match(channelA, /height="80px"/);
  assert.match(channelB, /width="200px"/);
  assert.match(channelB, /height="120px"/);
});

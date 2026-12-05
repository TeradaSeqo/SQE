import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { calculateRecipe } from "../src/engine.js";
import { migrateRecipe } from "../src/migration.js";

const path = new URL("../examples/02-cycles-order-and-flow-join.gridrecipe.json", import.meta.url);

test("demonstration recipe shows a Value cycle, order-dependent Math pairs, and Flow Join", () => {
  const recipe = migrateRecipe(JSON.parse(fs.readFileSync(path, "utf8")));
  const result = calculateRecipe(recipe);

  assert.equal(result.cyclicValueLinks.length, 1);
  assert.match(result.linkErrors[0].message, /dependency cycle/i);
  assert.equal(result.values.cycle_a, 1);
  assert.equal(result.values.cycle_b, 3);

  assert.deepEqual(
    [result.values.pair1_a, result.values.pair1_b, result.values.pair2_b, result.values.pair2_a],
    [6, -6, -6, 6]
  );

  assert.ok(recipe.nodes.some(node => node.type === "join"));
  assert.deepEqual(
    result.results.output.operations.map(operation => operation.nodeId),
    ["pair1_a", "pair1_b", "pair2_b", "pair2_a"]
  );
  assert.equal(result.executionOrder.at(-2), "join");
  assert.equal(result.executionOrder.at(-1), "output");
});

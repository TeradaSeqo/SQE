import test from "node:test";
import assert from "node:assert/strict";
import { createHistory } from "../src/history.js";

test("history starts with no undo or redo steps", () => {
  const history = createHistory({ value: 1 });
  assert.equal(history.canUndo, false);
  assert.equal(history.canRedo, false);
  assert.equal(history.undoSteps, 0);
  assert.equal(history.redoSteps, 0);
});

test("records snapshots and restores them in both directions", () => {
  const history = createHistory({ value: 1 });
  history.record({ value: 2 });
  history.record({ value: 3 });

  assert.deepEqual(history.undo(), { value: 2 });
  assert.deepEqual(history.undo(), { value: 1 });
  assert.equal(history.canUndo, false);
  assert.deepEqual(history.redo(), { value: 2 });
  assert.deepEqual(history.redo(), { value: 3 });
  assert.equal(history.canRedo, false);
});

test("does not add duplicate snapshots", () => {
  const history = createHistory({ value: 1 });
  assert.equal(history.record({ value: 1 }), false);
  assert.equal(history.undoSteps, 0);
});

test("a new edit after undo discards the redo branch", () => {
  const history = createHistory({ value: 1 });
  history.record({ value: 2 });
  history.record({ value: 3 });
  history.undo();

  assert.equal(history.record({ value: 4 }), true);
  assert.equal(history.canRedo, false);
  assert.deepEqual(history.undo(), { value: 2 });
  assert.deepEqual(history.redo(), { value: 4 });
});

test("keeps up to 50 undoable steps", () => {
  const history = createHistory({ value: 0 }, 50);
  for (let value = 1; value <= 75; value += 1) {
    history.record({ value });
  }

  assert.equal(history.undoSteps, 50);
  for (let value = 74; value >= 25; value -= 1) {
    assert.deepEqual(history.undo(), { value });
  }
  assert.equal(history.canUndo, false);
  assert.deepEqual(history.undo(), null);
  assert.deepEqual(history.redo(), { value: 26 });
});

test("returns independent snapshots rather than mutable history references", () => {
  const initial = { nested: { value: 1 } };
  const history = createHistory(initial);
  const loaded = history.undo();
  assert.equal(loaded, null);

  history.record({ nested: { value: 2 } });
  const undone = history.undo();
  undone.nested.value = 999;
  assert.deepEqual(history.redo(), { nested: { value: 2 } });
  assert.deepEqual(history.undo(), { nested: { value: 1 } });
});

test("reset starts a clean history for an opened or new document", () => {
  const history = createHistory({ name: "first" });
  history.record({ name: "edited" });
  history.reset({ name: "opened" });

  assert.equal(history.canUndo, false);
  assert.equal(history.canRedo, false);
  assert.deepEqual(history.undo(), null);
});

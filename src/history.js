export function createHistory(initialState, limit = 50) {
  if (!Number.isInteger(limit) || limit < 1) {
    throw new TypeError("History limit must be a positive integer");
  }

  let entries = [JSON.stringify(initialState)];
  let index = 0;

  const read = position => JSON.parse(entries[position]);

  return {
    record(state) {
      const snapshot = JSON.stringify(state);
      if (snapshot === entries[index]) return false;

      entries = entries.slice(0, index + 1);
      entries.push(snapshot);
      if (entries.length > limit + 1) entries.shift();
      index = entries.length - 1;
      return true;
    },

    undo() {
      if (index === 0) return null;
      index -= 1;
      return read(index);
    },

    redo() {
      if (index >= entries.length - 1) return null;
      index += 1;
      return read(index);
    },

    reset(state) {
      entries = [JSON.stringify(state)];
      index = 0;
    },

    get canUndo() {
      return index > 0;
    },

    get canRedo() {
      return index < entries.length - 1;
    },

    get undoSteps() {
      return index;
    },

    get redoSteps() {
      return entries.length - index - 1;
    },

    get limit() {
      return limit;
    }
  };
}

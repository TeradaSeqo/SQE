import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { THEME_SECTIONS, THEME_DEFAULTS, THEME_COLOR_GROUPS, THEME_EXTRA_COLOR_SECTIONS, normalizeTheme, unifyThemeColors } from "../src/theme.js";

test("theme palette merges all 59 elements into 13 shared color controls", () => {
  const entries = THEME_SECTIONS.flatMap(section => section.items);
  assert.equal(entries.length, 59);
  assert.equal(THEME_COLOR_GROUPS.length, 13);
  assert.equal(new Set(entries.map(([id]) => id)).size, entries.length);
  assert.deepEqual(new Set(entries.map(([, , color]) => color.toUpperCase())), new Set([
    "#0D1117", "#151B23", "#212830", "#3D444D", "#F0F6FC", "#9198A1",
    "#656C76", "#58A6FF", "#BE8FFF", "#3FB950", "#D29922", "#FF7B72", "#F0883E"
  ]));
  const groupedIds = THEME_COLOR_GROUPS.flatMap(group => group.items.map(item => item.id));
  assert.equal(groupedIds.length, entries.length);
  assert.deepEqual(new Set(groupedIds), new Set(entries.map(([id]) => id)));
  assert.equal(new Set(THEME_COLOR_GROUPS.map(group => group.color)).size, 13);
  for (const [id, label, color, description] of entries) {
    assert.ok(id && label && description);
    assert.match(color, /^#[0-9a-f]{6}$/i);
    assert.equal(THEME_DEFAULTS[id], color);
  }
});

test("unified theme color changes every element that shares the same palette color", () => {
  const theme = unifyThemeColors({
    "app-bg": "#ABCDEF",
    "editor-bg": "#123456",
    "viewport-bg": "#ABCDEF",
    "paper-bg": "#ABCDEF",
    shadow: "#ABCDEF"
  });
  for (const id of ["app-bg", "editor-bg", "viewport-bg", "paper-bg", "shadow"]) {
    assert.equal(theme[id], "#abcdef");
  }
  assert.equal(theme["topbar-bg"].toLowerCase(), "#151b23");
});

test("conflicting saved values merge using the most common value in each group", () => {
  const theme = unifyThemeColors({
    accent: "#123456",
    "value-accent": "#654321",
    "splitter-hover": "#123456"
  });
  assert.equal(theme.accent, "#123456");
  assert.equal(theme["value-accent"], "#123456");
  assert.equal(theme["splitter-hover"], "#123456");
});

test("every palette group has a matching CSS token", () => {
  const css = fs.readFileSync(path.join(process.cwd(), "styles.css"), "utf8");
  for (const id of Object.keys(THEME_DEFAULTS)) {
    assert.match(css, new RegExp("--theme-" + id + "\\s*:"));
  }
  const references = (css.match(/var[(]--theme-[a-z0-9-]+/g) || []).map(value => value.slice(12));
  const unknown = [...new Set(references)].filter(id => id !== "accent-ring" && !Object.hasOwn(THEME_DEFAULTS, id));
  assert.deepEqual(unknown, []);
});

test("normalizeTheme accepts only known tokens and six-digit colors", () => {
  const theme = normalizeTheme({
    accent: "#123ABC",
    "app-bg": "#ABCDEF",
    unknown: "#112233",
    text: "#fff",
    danger: "not-a-color"
  });
  assert.equal(theme.accent, "#123abc");
  assert.equal(theme["app-bg"], "#abcdef");
  assert.equal(theme.text, THEME_DEFAULTS.text);
  assert.equal(theme.danger, THEME_DEFAULTS.danger);
  assert.equal(Object.hasOwn(theme, "unknown"), false);
});

test("normalizeTheme safely handles invalid stored values", () => {
  assert.deepEqual(normalizeTheme(null), THEME_DEFAULTS);
  assert.deepEqual(normalizeTheme("invalid"), THEME_DEFAULTS);
  assert.deepEqual(normalizeTheme([]), THEME_DEFAULTS);
});

test("custom node category and Heatmap colors are independently persisted", () => {
  const extras = THEME_EXTRA_COLOR_SECTIONS.flatMap(section => section.items);
  assert.equal(extras.length, 10);
  const saved = unifyThemeColors({
    "node-inputs": "#123456",
    "heatmap-3": "#ABCDEF"
  });
  assert.equal(saved["node-inputs"], "#123456");
  assert.equal(saved["heatmap-3"], "#abcdef");
  assert.equal(saved["heatmap-1"], THEME_DEFAULTS["heatmap-1"]);
});

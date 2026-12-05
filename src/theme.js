export const THEME_SECTIONS = [
  {
    title: "Backgrounds",
    items: [
      ["app-bg", "Window background", "#0D1117", "Main application and workspace background"],
      ["topbar-bg", "Top bar", "#151B23", "Main menu background"],
      ["editor-bg", "Editor background", "#0D1117", "Shared background for editor areas"],
      ["preview-panel-bg", "Preview panel background", "#151B23", "Preview panel surface"],
      ["viewport-bg", "Viewport background", "#0D1117", "Preview workspace"],
      ["toolbar-bg", "Toolbar background", "#151B23", "Toolbars and headers"],
      ["editor-header-bg", "Editor Area header", "#151B23", "Top row of each editor area"],
      ["workspace-control-bg", "Editor divider background", "#212830", "Base background for the splitter and work areas"],
      ["control-bg", "Control background", "#212830", "Buttons and general controls"],
      ["surface-bg", "Card and menu background", "#212830", "Nodes, dropdown menus, and context menus"],
      ["node-header-bg", "Node header", "#212830", "Top bar of nodes"],
      ["node-ports-bg", "Node ports strip", "#151B23", "Previous / Next section"],
      ["title-field-bg", "Node text field background", "#0D1117", "Editable title fields"],
      ["field-bg", "Parameter field background", "#212830", "Numeric fields, lists, and outputs"],
      ["result-bg", "Node result background", "#151B23", "Internal result panel"]
    ]
  },
  {
    title: "Borders and Dividers",
    items: [
      ["border", "Main borders", "#3D444D", "Panel borders and dividers"],
      ["surface-border", "Card border", "#3D444D", "Node and dropdown menu borders"],
      ["select-border", "Select border", "#3D444D", "Editor Type and select borders"],
      ["field-border", "Field border", "#3D444D", "Value fields and outputs"],
      ["node-header-border", "Node header border", "#3D444D", "Line below the node header"],
      ["separator", "Inner separators", "#3D444D", "Dividers inside cards and menus"],
      ["ports-border", "Ports border", "#3D444D", "Node ports strip border"],
      ["result-border", "Result border", "#3D444D", "Result panel frame"]
    ]
  },
  {
    title: "Text",
    items: [
      ["text", "Primary text", "#F0F6FC", "Main text and labels"],
      ["menu-text", "Main menu text", "#9198A1", "File, Edit, Help, and menu labels"],
      ["panel-heading", "Panel headings", "#F0F6FC", "Panel and section heading text"],
      ["select-text", "Select text", "#F0F6FC", "Editor Type text"],
      ["field-label", "Parameter labels", "#9198A1", "Node field names"],
      ["port-label", "Port labels", "#9198A1", "Previous, Next, and port labels"],
      ["toggle-text", "Toggle labels", "#9198A1", "Flipped, Pixel Perfect, and Clamp"],
      ["tertiary-text", "Tertiary node text", "#656C76", "Small helper labels"],
      ["muted-text", "Muted text", "#9198A1", "Disabled and secondary labels"],
      ["category-hint", "Category hints", "#9198A1", "Labels in the Add menu"],
      ["shortcut-text", "Keyboard shortcut text", "#656C76", "Keyboard shortcut labels"],
      ["socket-label", "Socket labels", "#9198A1", "Socket labels"],
      ["result-text", "Result text", "#9198A1", "Secondary text inside result panels"]
    ]
  },
  {
    title: "Accents and Graphics",
    items: [
      ["accent", "Accent", "#BE8FFF", "Selection, focus, and active states"],
      ["primary", "Primary / Link", "#58A6FF", "Primary actions and links"],
      ["warning", "Warning", "#D29922", "Warnings and pending states"],
      ["severe", "Severe", "#F0883E", "High-priority and critical actions"],
      ["accent-contrast", "Text on accent", "#0D1117", "Text on accent buttons"],
      ["hover-border", "Hover border", "#58A6FF", "Highlight for interactive borders"],
      ["danger", "Error color", "#FF7B72", "Destructive actions and warnings"],
      ["danger-text", "Danger action accent", "#FF7B72", "Delete and destructive command text"],
      ["success", "Success", "#3FB950", "Successful states and positive results"],
      ["flow-accent", "Flow connection color", "#3FB950", "Flow sockets and wires"],
      ["value-accent", "Value connection color", "#BE8FFF", "Value sockets and wires"],
      ["value-socket-bg", "Value socket background", "#212830", "Inner fill of Value sockets"],
      ["socket-bg", "Input socket background", "#151B23", "Input sockets"],
      ["socket-outline", "Socket outline", "#3D444D", "Input socket outline"]
    ]
  },
  {
    title: "Grid and Canvas",
    items: [
      ["grid-dot", "Grid dots", "#3D444D", "Preview and Node Editor dot grids"],
      ["pixel-grid", "Pixel grid", "#9198A1", "Canvas pixel grid"],
      ["paper-bg", "Canvas background", "#0D1117", "Preview canvas fill"],
      ["paper-outline", "Canvas outline", "#3D444D", "Outer canvas outline"],
      ["output-text", "Lines and values", "#F0F6FC", "Output lines and displayed values"]
    ]
  },
  {
    title: "Interactive States",
    items: [
      ["menu-hover", "Menu item hover background", "#212830", "Active menu item and submenu"],
      ["trigger-hover", "Active menu background", "#212830", "File / Edit / Help button highlight"],
      ["splitter-hover", "Splitter highlight", "#BE8FFF", "Editor Area splitter hover state"]
    ]
  },
  {
    title: "Shadows and Overlay",
    items: [
      ["shadow", "Shadow color", "#0D1117", "Node and menu shadows, dialog backdrop"]
    ]
  }
];

export const THEME_EXTRA_COLOR_SECTIONS = [
  {
    title: "Node Categories",
    items: [
      ["node-inputs", "Inputs", "#A66B2E", "Canvas and Value node headers"],
      ["node-geometry", "Geometry", "#2D795A", "Divider node headers"],
      ["node-math", "Math", "#356F9D", "Math node headers"],
      ["node-flow", "Flow", "#267D84", "Join and Mapping node headers"],
      ["node-output", "Output", "#A94C50", "Output node headers"]
    ]
  },
  {
    title: "Heatmap Gradient",
    items: [
      ["heatmap-1", "First · Darkest", "#693DAD", "First node in execution order"],
      ["heatmap-2", "Early", "#397FEA", "Second gradient stop"],
      ["heatmap-3", "Middle", "#18BFEA", "Middle gradient stop"],
      ["heatmap-4", "Late", "#36D98E", "Fourth gradient stop"],
      ["heatmap-5", "Last · Brightest", "#FFF071", "Last node in execution order"]
    ]
  }
];

export const THEME_DEFAULTS = Object.fromEntries([
  ...THEME_SECTIONS.flatMap(section => section.items.map(([id, , color]) => [id, color])),
  ...THEME_EXTRA_COLOR_SECTIONS.flatMap(section => section.items.map(([id, , color]) => [id, color]))
]);

export const THEME_STORAGE_KEY = "grid-recipe-theme-v2";

const COLOR_GROUP_LABELS = {
  "#0d1117": "Background",
  "#151b23": "Surface",
  "#212830": "Elevated surface",
  "#3d444d": "Border",
  "#f0f6fc": "Primary text",
  "#9198a1": "Secondary text",
  "#656c76": "Tertiary text",
  "#58a6ff": "Primary / Link",
  "#be8fff": "Accent",
  "#3fb950": "Success",
  "#d29922": "Warning",
  "#ff7b72": "Danger / Error",
  "#f0883e": "Severe"
};

export const THEME_COLOR_GROUPS = (() => {
  const groups = new Map();
  for (const section of THEME_SECTIONS) {
    for (const [id, label, color, description] of section.items) {
      const key = color.toLowerCase();
      if (!groups.has(key)) {
        groups.set(key, { id: key.slice(1), color: key, label: COLOR_GROUP_LABELS[key] || key, items: [] });
      }
      groups.get(key).items.push({ id, label, description });
    }
  }
  return Array.from(groups.values());
})();

export function normalizeTheme(saved) {
  const theme = { ...THEME_DEFAULTS };
  if (!saved || typeof saved !== "object" || Array.isArray(saved)) return theme;
  for (const [id, color] of Object.entries(saved)) {
    if (Object.hasOwn(theme, id) && typeof color === "string" && /^#[0-9a-f]{6}$/i.test(color)) {
      theme[id] = color.toLowerCase();
    }
  }
  return theme;
}

export function unifyThemeColors(saved) {
  const theme = normalizeTheme(saved);
  for (const group of THEME_COLOR_GROUPS) {
    const counts = new Map();
    for (const item of group.items) {
      const color = theme[item.id];
      counts.set(color, (counts.get(color) || 0) + 1);
    }
    let chosen = theme[group.items[0].id];
    for (const item of group.items) {
      const color = theme[item.id];
      if (counts.get(color) > counts.get(chosen)) chosen = color;
    }
    for (const item of group.items) theme[item.id] = chosen;
  }
  return theme;
}

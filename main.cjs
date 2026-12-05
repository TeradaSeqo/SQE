const { app, BrowserWindow, Menu, dialog, ipcMain, shell } = require("electron");
const fs = require("node:fs/promises");
const path = require("node:path");

app.setName("SQE");
// Reuse the legacy profile folder so existing recipes, autosave and theme settings survive the rename.
app.setPath("userData", path.join(app.getPath("appData"), "Grid Recipe"));
app.setAppUserModelId("local.sqe.desktop");
Menu.setApplicationMenu(null);

let mainWindow = null;
let currentRecipePath = null;
let lastRecipeDirectory = null;
const preferencesPath = path.join(app.getPath("userData"), "preferences.json");

async function loadAppPreferences() {
  try {
    const saved = JSON.parse(await fs.readFile(preferencesPath, "utf8"));
    if (typeof saved.lastRecipeDirectory === "string" &&
        await fs.stat(saved.lastRecipeDirectory).then(info => info.isDirectory()).catch(() => false)) {
      lastRecipeDirectory = saved.lastRecipeDirectory;
    }
  } catch {}
}

async function rememberRecipeDirectory(filePath) {
  if (typeof filePath !== "string" || !filePath) return;
  lastRecipeDirectory = path.dirname(filePath);
  try {
    await fs.mkdir(path.dirname(preferencesPath), { recursive: true });
    await fs.writeFile(preferencesPath, JSON.stringify({
      lastRecipeDirectory
    }, null, 2), "utf8");
  } catch (error) {
    console.error("Could not save the last recipe folder:", error);
  }
}

function recipeDialogStartPath() {
  return lastRecipeDirectory || app.getPath("documents");
}

function publishWindowState() {
  if (!mainWindow || mainWindow.isDestroyed() || mainWindow.webContents.isDestroyed()) return;
  mainWindow.webContents.send("window:state-changed", {
    maximized: mainWindow.isMaximized(),
    fullscreen: mainWindow.isFullScreen()
  });
}

function updateWindowTitle() {
  const title = currentRecipePath
    ? "SQE — " + path.basename(currentRecipePath)
    : "SQE";
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.setTitle(title);
    if (!mainWindow.webContents.isDestroyed()) {
      mainWindow.webContents.send("window:title-changed", title);
    }
  }
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1540,
    height: 980,
    minWidth: 1050,
    minHeight: 680,
    show: false,
    frame: false,
    resizable: true,
    roundedCorners: true,
    thickFrame: true,
    autoHideMenuBar: true,
    backgroundColor: "#101113",
    title: "SQE",
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true
    }
  });
  mainWindow.once("ready-to-show", () => {
    mainWindow.maximize();
    mainWindow.show();
  });
  for (const eventName of ["maximize", "unmaximize", "enter-full-screen", "leave-full-screen"]) {
    mainWindow.on(eventName, publishWindowState);
  }
  mainWindow.on("closed", () => { mainWindow = null; });
  mainWindow.loadFile(path.join(__dirname, "index.html"));
  mainWindow.webContents.on("did-finish-load", () => {
    updateWindowTitle();
    publishWindowState();
  });
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith("https://")) shell.openExternal(url);
    return { action: "deny" };
  });
  mainWindow.webContents.on("will-navigate", (event, url) => {
    if (!url.startsWith("file://")) event.preventDefault();
  });
}

ipcMain.handle("recipe:open", async event => {
  const win = BrowserWindow.fromWebContents(event.sender);
  if (!win) return { canceled: true };
  const result = await dialog.showOpenDialog(win, {
    title: "Open SQE Recipe",
    defaultPath: recipeDialogStartPath(),
    properties: ["openFile"],
    filters: [{ name: "SQE Recipe", extensions: ["json"] }]
  });
  if (result.canceled || !result.filePaths[0]) return { canceled: true };
  const filePath = result.filePaths[0];
  const content = await fs.readFile(filePath, "utf8");
  currentRecipePath = filePath;
  await rememberRecipeDirectory(filePath);
  updateWindowTitle();
  return { canceled: false, filePath, content };
});

ipcMain.handle("recipe:save", async (event, payload = {}) => {
  const win = BrowserWindow.fromWebContents(event.sender);
  if (!win || typeof payload.content !== "string") {
    throw new Error("Invalid recipe save request");
  }
  let filePath = payload.saveAs ? null : currentRecipePath;
  if (!filePath) {
    const defaultName = path.basename(String(payload.defaultName || "sqe.gridrecipe.json"));
    const result = await dialog.showSaveDialog(win, {
      title: payload.saveAs ? "Save SQE Recipe As" : "Save SQE Recipe",
      defaultPath: path.join(recipeDialogStartPath(), defaultName),
      buttonLabel: "Save",
      filters: [{ name: "SQE Recipe", extensions: ["json"] }]
    });
    if (result.canceled || !result.filePath) return { canceled: true, saved: false };
    filePath = result.filePath;
  }
  await fs.writeFile(filePath, payload.content, "utf8");
  currentRecipePath = filePath;
  await rememberRecipeDirectory(filePath);
  updateWindowTitle();
  return { canceled: false, saved: true, filePath };
});

ipcMain.handle("recipe:new", event => {
  if (BrowserWindow.fromWebContents(event.sender)) {
    currentRecipePath = null;
    updateWindowTitle();
    return true;
  }
  return false;
});

ipcMain.handle("window:get-state", event => {
  const win = BrowserWindow.fromWebContents(event.sender);
  if (!win) return null;
  return { maximized: win.isMaximized(), fullscreen: win.isFullScreen() };
});

ipcMain.handle("window:minimize", event => {
  const win = BrowserWindow.fromWebContents(event.sender);
  if (!win) return false;
  win.minimize();
  return true;
});

ipcMain.handle("window:toggle-maximize", event => {
  const win = BrowserWindow.fromWebContents(event.sender);
  if (!win) return false;
  if (win.isMaximized()) win.unmaximize();
  else win.maximize();
  return true;
});

ipcMain.handle("window:close", event => {
  const win = BrowserWindow.fromWebContents(event.sender);
  if (!win) return false;
  win.close();
  return true;
});

ipcMain.handle("app:quit", event => {
  if (!BrowserWindow.fromWebContents(event.sender)) return false;
  app.quit();
  return true;
});

app.whenReady().then(async () => {
  await loadAppPreferences();
  createWindow();
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});
app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});

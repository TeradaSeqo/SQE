const { contextBridge, ipcRenderer } = require("electron");

function subscribe(channel, callback) {
  if (typeof callback !== "function") return () => {};
  const listener = (_event, value) => callback(value);
  ipcRenderer.on(channel, listener);
  return () => ipcRenderer.removeListener(channel, listener);
}

contextBridge.exposeInMainWorld("sqe", {
  openRecipe: () => ipcRenderer.invoke("recipe:open"),
  saveRecipe: payload => ipcRenderer.invoke("recipe:save", payload),
  newRecipe: () => ipcRenderer.invoke("recipe:new"),
  quit: () => ipcRenderer.invoke("app:quit"),
  getWindowState: () => ipcRenderer.invoke("window:get-state"),
  minimizeWindow: () => ipcRenderer.invoke("window:minimize"),
  toggleMaximizeWindow: () => ipcRenderer.invoke("window:toggle-maximize"),
  closeWindow: () => ipcRenderer.invoke("window:close"),
  onWindowStateChanged: callback => subscribe("window:state-changed", callback),
  onWindowTitleChanged: callback => subscribe("window:title-changed", callback)
});

import { app, BrowserWindow, ipcMain } from "electron";
import path from "node:path";
import { addHistory, clearHistory, readHistory } from "./history";
import { detectHardware } from "./hardware";
import { getGame, searchGames } from "./steam";
import { checkForUpdatesSilently, setupUpdates } from "./updates";

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) app.quit();

function iconPath(): string {
  return path.join(app.getAppPath(), "build", "icon.png");
}

function createWindow(): BrowserWindow {
  const win = new BrowserWindow({
    width: 1280,
    height: 840,
    minWidth: 1100,
    minHeight: 720,
    title: "FPS Check",
    backgroundColor: "#07080c",
    autoHideMenuBar: true,
    icon: iconPath(),
    webPreferences: {
      preload: path.join(__dirname, "../preload/index.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  const devUrl = process.env["ELECTRON_RENDERER_URL"];
  if (!app.isPackaged && devUrl) void win.loadURL(devUrl);
  else void win.loadFile(path.join(__dirname, "../renderer/index.html"));
  return win;
}

app.setName("FPS Check");
app.setAppUserModelId("com.fackusalvatierra.fpscheck");

let mainWindow: BrowserWindow | null = null;
setupUpdates(() => mainWindow);

app.whenReady().then(() => {
  ipcMain.handle("hardware:detect", () => detectHardware());
  ipcMain.handle("games:search", (_event, query: unknown) => searchGames(typeof query === "string" ? query : ""));
  ipcMain.handle("games:get", (_event, key: unknown) => getGame(typeof key === "string" ? key : ""));
  ipcMain.handle("history:get", () => readHistory());
  ipcMain.handle("history:add", (_event, entry: unknown) => addHistory(entry as never));
  ipcMain.handle("history:clear", () => clearHistory());

  const win = createWindow();
  mainWindow = win;
  win.webContents.on("did-finish-load", () => checkForUpdatesSilently());
  app.on("second-instance", () => {
    if (win.isMinimized()) win.restore();
    win.focus();
  });
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});

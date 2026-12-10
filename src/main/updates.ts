import { app, BrowserWindow, ipcMain } from "electron";
import { autoUpdater, type UpdateInfo } from "electron-updater";
import { appReleasesUrl, isPortableRuntime, type UpdateSnapshot } from "../shared/updateFeed";

const releasesUrl = appReleasesUrl;

autoUpdater.autoDownload = false;
autoUpdater.autoInstallOnAppQuit = false;

function notesOf(info: UpdateInfo | undefined): string {
  const notes = info?.releaseNotes;
  if (!notes) return "";
  if (typeof notes === "string") return notes;
  return notes.map((note) => note.note ?? "").filter(Boolean).join("\n\n");
}

export function setupUpdates(getWindow: () => BrowserWindow | null): void {
  let snapshot: UpdateSnapshot = {
    currentVersion: app.getVersion(),
    phase: "idle",
    releasesUrl,
  };

  const publish = (next: UpdateSnapshot) => {
    snapshot = next;
    getWindow()?.webContents.send("update:state", snapshot);
  };

  ipcMain.handle("update:get", () => ({
    ...snapshot,
    currentVersion: app.getVersion(),
    portable: isPortableRuntime(process.env),
    packaged: app.isPackaged,
  }));

  ipcMain.handle("update:check", async () => {
    if (isPortableRuntime(process.env)) {
      publish({
        currentVersion: app.getVersion(),
        phase: "portable",
        releasesUrl,
        message: "La versión portable no se actualiza sola. Bajá el instalador nuevo desde la página de releases.",
      });
      return snapshot;
    }
    if (!app.isPackaged) {
      publish({
        currentVersion: app.getVersion(),
        phase: "unsupported",
        releasesUrl,
        message: "Las actualizaciones automáticas funcionan en FPS Check instalado, no en el modo de desarrollo.",
      });
      return snapshot;
    }
    publish({ currentVersion: app.getVersion(), phase: "checking", releasesUrl });
    try {
      const result = await autoUpdater.checkForUpdates();
      const info = result?.updateInfo;
      if (!info || info.version === app.getVersion()) {
        publish({ currentVersion: app.getVersion(), phase: "none", releasesUrl, latestVersion: info?.version });
      }
      return snapshot;
    } catch (error) {
      publish({
        currentVersion: app.getVersion(),
        phase: "error",
        releasesUrl,
        message: error instanceof Error ? error.message : "No se pudo buscar actualizaciones.",
      });
      return snapshot;
    }
  });

  ipcMain.handle("update:download", async () => {
    publish({ ...snapshot, phase: "downloading", percent: snapshot.percent ?? 0 });
    await autoUpdater.downloadUpdate();
  });

  ipcMain.handle("update:install", () => {
    autoUpdater.quitAndInstall(false, true);
  });

  autoUpdater.on("update-available", (info) => {
    publish({
      currentVersion: app.getVersion(),
      phase: "available",
      latestVersion: info.version,
      notes: notesOf(info),
      releasesUrl,
    });
  });

  autoUpdater.on("update-not-available", () => {
    publish({ currentVersion: app.getVersion(), phase: "none", releasesUrl });
  });

  autoUpdater.on("download-progress", (progress) => {
    publish({
      ...snapshot,
      phase: "downloading",
      percent: Math.round(progress.percent),
      releasesUrl,
    });
  });

  autoUpdater.on("update-downloaded", (info) => {
    publish({
      currentVersion: app.getVersion(),
      phase: "ready",
      latestVersion: info.version,
      notes: notesOf(info) || snapshot.notes,
      percent: 100,
      releasesUrl,
    });
  });

  autoUpdater.on("error", (error) => {
    publish({
      currentVersion: app.getVersion(),
      phase: "error",
      releasesUrl,
      message: error.message,
      latestVersion: snapshot.latestVersion,
    });
  });
}

export function checkForUpdatesSilently(): void {
  if (!app.isPackaged || isPortableRuntime(process.env)) return;
  void autoUpdater.checkForUpdates().catch(() => undefined);
}

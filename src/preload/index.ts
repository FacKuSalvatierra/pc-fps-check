import { contextBridge, ipcRenderer } from "electron";
import type { GameDetails, GameSummary, HardwareProfile, HistoryEntry } from "../shared/types";
import type { UpdateSnapshot } from "../shared/updateFeed";

const api = {
  detectHardware: (): Promise<HardwareProfile> => ipcRenderer.invoke("hardware:detect"),
  searchGames: (query: string): Promise<GameSummary[]> => ipcRenderer.invoke("games:search", query),
  getGame: (key: string): Promise<GameDetails> => ipcRenderer.invoke("games:get", key),
  getHistory: (): Promise<HistoryEntry[]> => ipcRenderer.invoke("history:get"),
  addHistory: (entry: HistoryEntry): Promise<HistoryEntry[]> => ipcRenderer.invoke("history:add", entry),
  clearHistory: (): Promise<void> => ipcRenderer.invoke("history:clear"),
  getUpdate: (): Promise<UpdateSnapshot & { portable: boolean; packaged: boolean }> => ipcRenderer.invoke("update:get"),
  checkForUpdates: (): Promise<UpdateSnapshot> => ipcRenderer.invoke("update:check"),
  downloadUpdate: (): Promise<void> => ipcRenderer.invoke("update:download"),
  installUpdate: (): Promise<void> => ipcRenderer.invoke("update:install"),
  onUpdate: (callback: (snapshot: UpdateSnapshot) => void): void => {
    ipcRenderer.on("update:state", (_event, snapshot: UpdateSnapshot) => callback(snapshot));
  },
};

contextBridge.exposeInMainWorld("fpsCheck", api);

export type FpsCheckApi = typeof api;

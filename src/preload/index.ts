import { contextBridge, ipcRenderer } from "electron";
import type { GameDetails, GameSummary, HardwareProfile, HistoryEntry } from "../shared/types";

const api = {
  detectHardware: (): Promise<HardwareProfile> => ipcRenderer.invoke("hardware:detect"),
  searchGames: (query: string): Promise<GameSummary[]> => ipcRenderer.invoke("games:search", query),
  getGame: (key: string): Promise<GameDetails> => ipcRenderer.invoke("games:get", key),
  getHistory: (): Promise<HistoryEntry[]> => ipcRenderer.invoke("history:get"),
  addHistory: (entry: HistoryEntry): Promise<HistoryEntry[]> => ipcRenderer.invoke("history:add", entry),
  clearHistory: (): Promise<void> => ipcRenderer.invoke("history:clear"),
};

contextBridge.exposeInMainWorld("fpsCheck", api);

export type FpsCheckApi = typeof api;

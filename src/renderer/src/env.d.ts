/// <reference types="vite/client" />

import type { GameDetails, GameSummary, HardwareProfile, HistoryEntry } from "@shared/types";
import type { UpdateSnapshot } from "@shared/updateFeed";

export interface FpsCheckApi {
  detectHardware(): Promise<HardwareProfile>;
  searchGames(query: string): Promise<GameSummary[]>;
  getGame(key: string): Promise<GameDetails>;
  getHistory(): Promise<HistoryEntry[]>;
  addHistory(entry: HistoryEntry): Promise<HistoryEntry[]>;
  clearHistory(): Promise<void>;
  getUpdate(): Promise<UpdateSnapshot & { portable: boolean; packaged: boolean }>;
  checkForUpdates(): Promise<UpdateSnapshot>;
  downloadUpdate(): Promise<void>;
  installUpdate(): Promise<void>;
  onUpdate(callback: (snapshot: UpdateSnapshot) => void): void;
}

declare global {
  interface Window {
    fpsCheck?: FpsCheckApi;
  }
}

export {};

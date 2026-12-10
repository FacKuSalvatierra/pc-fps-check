/// <reference types="vite/client" />

import type { GameDetails, GameSummary, HardwareProfile, HistoryEntry } from "@shared/types";

export interface FpsCheckApi {
  detectHardware(): Promise<HardwareProfile>;
  searchGames(query: string): Promise<GameSummary[]>;
  getGame(key: string): Promise<GameDetails>;
  getHistory(): Promise<HistoryEntry[]>;
  addHistory(entry: HistoryEntry): Promise<HistoryEntry[]>;
  clearHistory(): Promise<void>;
}

declare global {
  interface Window {
    fpsCheck?: FpsCheckApi;
  }
}

export {};

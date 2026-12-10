import { app } from "electron";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import type { HistoryEntry, Light } from "../shared/types";

const LIGHTS = new Set<Light>(["rojo", "amarillo", "verde"]);

function file(): string {
  return path.join(app.getPath("userData"), "history.json");
}

export async function readHistory(): Promise<HistoryEntry[]> {
  try {
    const raw = await readFile(file(), "utf8");
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isEntry).slice(0, 12);
  } catch {
    return [];
  }
}

function isEntry(value: unknown): value is HistoryEntry {
  if (!value || typeof value !== "object") return false;
  const entry = value as HistoryEntry;
  return typeof entry.gameName === "string" && typeof entry.gameKey === "string" && LIGHTS.has(entry.light);
}

export async function addHistory(entry: HistoryEntry): Promise<HistoryEntry[]> {
  if (!isEntry(entry)) throw new Error("No se pudo guardar el historial.");
  const next = [entry, ...(await readHistory()).filter((item) => item.gameKey !== entry.gameKey)].slice(0, 12);
  await mkdir(path.dirname(file()), { recursive: true });
  await writeFile(file(), JSON.stringify(next, null, 2));
  return next;
}

export async function clearHistory(): Promise<void> {
  await mkdir(path.dirname(file()), { recursive: true });
  await writeFile(file(), "[]");
}

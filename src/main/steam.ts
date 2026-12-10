import { findBundledByName, getBundled, searchBundled } from "../shared/games";
import { parseRequirements } from "../shared/parseRequirements";
import type { EstimateAnchor, GameDetails, GameSummary } from "../shared/types";

interface SteamSearchItem {
  type?: string;
  name?: string;
  id?: number;
  tiny_image?: string;
  platforms?: { windows?: boolean };
}

interface SteamApp {
  type?: string;
  name?: string;
  header_image?: string;
  pc_requirements?: { minimum?: unknown; recommended?: unknown };
}

async function fetchJson(url: string): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: {
        Accept: "application/json",
        "User-Agent": "FPSCheck/0.1.0",
      },
    });
    if (!response.ok) throw new Error(`Steam respondió ${response.status}`);
    return await response.json();
  } finally {
    clearTimeout(timer);
  }
}

function anchorFor(hasRecommended: boolean): EstimateAnchor {
  if (hasRecommended) {
    return {
      fps: 60,
      preset: "high",
      note: "Tomamos el recomendado de Steam como unos 60 FPS en 1080p alto. Es lo habitual cuando el estudio no aclara el objetivo.",
    };
  }
  return {
    fps: 30,
    preset: "low",
    note: "Steam no publicó un recomendado. Anclamos el mínimo en unos 30 FPS y calidad baja.",
  };
}

export async function searchGames(query: string): Promise<GameSummary[]> {
  const local = searchBundled(query);
  const seen = new Set(local.map((game) => game.name.toLowerCase()));
  let remote: GameSummary[] = [];
  try {
    const url = `https://store.steampowered.com/api/storesearch/?term=${encodeURIComponent(query)}&l=spanish&cc=AR`;
    const data = (await fetchJson(url)) as { items?: SteamSearchItem[] };
    remote = (data.items ?? [])
      .filter((item) => item.type === "app" && item.id && item.name && item.platforms?.windows !== false)
      .filter((item) => !/soundtrack|wallpaper|\bdemo\b|\bost\b|trailer/i.test(item.name ?? ""))
      .filter((item) => !seen.has((item.name ?? "").toLowerCase()))
      .slice(0, 6)
      .map((item) => ({
        key: `steam:${item.id}`,
        name: item.name ?? "Juego",
        source: "steam" as const,
        steamAppId: item.id,
        image: item.tiny_image,
      }));
  } catch {
    remote = [];
  }
  return [...local, ...remote].slice(0, 8);
}

export async function getGame(key: string): Promise<GameDetails> {
  if (key.startsWith("bundled:")) {
    const game = getBundled(key);
    if (!game) throw new Error("Ese juego no está en la lista incluida.");
    return game;
  }
  if (!key.startsWith("steam:")) throw new Error("No encontramos ese juego.");
  const appId = Number(key.slice(6));
  if (!Number.isFinite(appId)) throw new Error("Identificador de Steam inválido.");
  const payload = (await fetchJson(`https://store.steampowered.com/api/appdetails?appids=${appId}&l=spanish&cc=AR`)) as Record<string, { success?: boolean; data?: SteamApp }>;
  const data = payload[String(appId)]?.data;
  if (!data?.name) throw new Error("Steam no devolvió la ficha de ese juego.");
  const bundled = findBundledByName(data.name);
  const requirements = parseRequirements(data.pc_requirements?.minimum, data.pc_requirements?.recommended);
  const readable = Boolean(requirements.minimum?.gpuNames.length || requirements.recommended?.gpuNames.length || requirements.minimum?.cpuNames.length);
  if (!readable && bundled) {
    return {
      ...bundled,
      image: data.header_image,
      sourceLabel: "Steam no publicó requisitos legibles. Usamos la ficha incluida.",
    };
  }
  const blob = `${requirements.minimum?.raw ?? ""} ${requirements.recommended?.raw ?? ""}`;
  return {
    key,
    name: data.name,
    source: "steam",
    steamAppId: appId,
    image: data.header_image,
    requirements,
    rayTracing: /ray\s*tracing/i.test(blob),
    anchor: anchorFor(Boolean(requirements.recommended?.gpuNames.length || requirements.recommended?.cpuNames.length)),
    sourceLabel: "Requisitos leídos de la ficha pública de Steam",
  };
}

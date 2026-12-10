import type { EstimateAnchor, GameDetails, GameSummary, ParsedRequirements, Preset, TierSpec } from "./types";
import { normalize } from "./normalize";

interface GameDraft {
  id: string;
  name: string;
  aliases: string[];
  steamAppId?: number;
  rayTracing?: boolean;
  anchor: EstimateAnchor;
  sourceLabel: string;
  minimum: TierSpec;
  recommended: TierSpec | null;
}

function tier(partial: Omit<TierSpec, "raw" | "wantsSsd" | "os" | "storageGb" | "vramGb"> & Partial<TierSpec>): TierSpec {
  return {
    cpuNames: partial.cpuNames,
    gpuNames: partial.gpuNames,
    ramGb: partial.ramGb,
    vramGb: partial.vramGb ?? null,
    storageGb: partial.storageGb ?? null,
    wantsSsd: partial.wantsSsd ?? false,
    os: partial.os ?? "Windows 10/11 64-bit",
    raw: partial.raw ?? "",
  };
}

const GAMES: GameDraft[] = [
  {
    id: "valorant",
    name: "Valorant",
    aliases: ["valorant"],
    rayTracing: false,
    sourceLabel: "Ficha incluida · requisitos de Riot (30 FPS mínimo, 60 FPS recomendado)",
    anchor: { fps: 60, preset: "high", note: "Riot publica el recomendado para unos 60 FPS." },
    minimum: tier({
      cpuNames: ["Intel Core i3-540", "AMD Athlon 200GE"],
      gpuNames: ["Intel HD 4000", "AMD Radeon R5 220"],
      ramGb: 4,
      vramGb: 1,
      storageGb: 40,
      os: "Windows 10 (build 19041) o Windows 11",
    }),
    recommended: tier({
      cpuNames: ["Intel Core i3-4150", "AMD Ryzen 3 1200"],
      gpuNames: ["NVIDIA GeForce GT 730", "AMD Radeon R7 240"],
      ramGb: 4,
      vramGb: 1,
      storageGb: 40,
    }),
  },
  {
    id: "lol",
    name: "League of Legends",
    aliases: ["lol", "league of legends", "league"],
    sourceLabel: "Ficha incluida · requisitos de Riot",
    anchor: { fps: 60, preset: "high", note: "El recomendado de Riot apunta a 1080p en alto." },
    minimum: tier({
      cpuNames: ["Intel Core i3-530", "AMD FX-4100"],
      gpuNames: ["NVIDIA GeForce 400", "AMD Radeon HD 6570", "Intel HD 4600"],
      ramGb: 2,
      vramGb: 1,
      storageGb: 16,
    }),
    recommended: tier({
      cpuNames: ["Intel Core i5-8250U", "AMD Ryzen 3 1200"],
      gpuNames: ["NVIDIA GeForce 560", "AMD Radeon HD 6950", "Intel UHD 630"],
      ramGb: 4,
      vramGb: 2,
      storageGb: 16,
      wantsSsd: true,
    }),
  },
  {
    id: "fortnite",
    name: "Fortnite",
    aliases: ["fortnite"],
    rayTracing: true,
    sourceLabel: "Ficha incluida · requisitos de Epic",
    anchor: { fps: 60, preset: "high", note: "El recomendado de Epic es para jugar cómodo, no en el preset Épico." },
    minimum: tier({
      cpuNames: ["Intel Core i3-3225"],
      gpuNames: ["Intel HD 4000", "AMD Radeon Vega 8"],
      ramGb: 8,
      vramGb: 1,
      storageGb: 90,
      os: "Windows 10 22H2 o Windows 11",
    }),
    recommended: tier({
      cpuNames: ["Intel Core i5-7300U", "AMD Ryzen 3 3300U"],
      gpuNames: ["NVIDIA GeForce GTX 960", "AMD Radeon R9 280"],
      ramGb: 16,
      vramGb: 2,
      storageGb: 90,
      wantsSsd: true,
    }),
  },
  {
    id: "gta5",
    name: "GTA V",
    aliases: ["gta v", "gta 5", "grand theft auto v", "grand theft auto 5", "gta"],
    rayTracing: true,
    sourceLabel: "Ficha incluida · GTA V Enhanced (Rockstar). Legacy pide menos.",
    anchor: { fps: 60, preset: "high", note: "Usamos la edición Enhanced. La Legacy corre en PCs más viejas." },
    minimum: tier({
      cpuNames: ["Intel Core i7-4770", "AMD FX-9590"],
      gpuNames: ["NVIDIA GeForce GTX 1630", "AMD Radeon RX 6400"],
      ramGb: 8,
      vramGb: 4,
      storageGb: 105,
      wantsSsd: true,
    }),
    recommended: tier({
      cpuNames: ["Intel Core i5-9600K", "AMD Ryzen 5 3600"],
      gpuNames: ["NVIDIA GeForce RTX 3060 8GB", "AMD Radeon RX 6600 XT"],
      ramGb: 16,
      vramGb: 8,
      storageGb: 105,
      wantsSsd: true,
    }),
  },
  {
    id: "cyberpunk",
    name: "Cyberpunk 2077",
    aliases: ["cyberpunk", "cyberpunk 2077", "cp2077"],
    steamAppId: 1091500,
    rayTracing: true,
    sourceLabel: "Ficha incluida · CD Projekt (sin ray tracing)",
    anchor: {
      fps: 60,
      preset: "high",
      note: "CDPR apunta el recomendado a 1080p alto y 60 FPS, sin ray tracing.",
    },
    minimum: tier({
      cpuNames: ["Intel Core i7-6700", "AMD Ryzen 5 1600"],
      gpuNames: ["NVIDIA GeForce GTX 1060 6GB", "AMD Radeon RX 580", "Intel Arc A380"],
      ramGb: 12,
      vramGb: 6,
      storageGb: 70,
      wantsSsd: true,
    }),
    recommended: tier({
      cpuNames: ["Intel Core i7-12700", "AMD Ryzen 7 7800X3D"],
      gpuNames: ["NVIDIA GeForce RTX 2060 Super", "AMD Radeon RX 5700 XT", "Intel Arc A770"],
      ramGb: 16,
      vramGb: 8,
      storageGb: 70,
      wantsSsd: true,
    }),
  },
  {
    id: "cs2",
    name: "Counter-Strike 2",
    aliases: ["cs2", "counter-strike 2", "counter strike 2", "cs 2"],
    steamAppId: 730,
    sourceLabel: "Ficha incluida · Valve solo publica mínimos. La GTX 1050 es un piso estimado para poder comparar.",
    anchor: {
      fps: 30,
      preset: "low" as Preset,
      note: "Valve no nombra una placa: pide 1 GB, DirectX 11 y Shader Model 5.0. Para estimar usamos una GTX 1050 como piso de 30 FPS en bajo.",
    },
    minimum: tier({
      cpuNames: ["Intel Core i5-750"],
      gpuNames: ["NVIDIA GeForce GTX 1050"],
      ramGb: 8,
      vramGb: 1,
      storageGb: 85,
      os: "Windows 10",
      raw: "Valve: placa DirectX 11 con Shader Model 5.0 y al menos 1 GB de VRAM. La GTX 1050 es nuestra referencia, no un requisito oficial.",
    }),
    recommended: null,
  },
  {
    id: "warzone",
    name: "Call of Duty: Warzone",
    aliases: ["warzone", "call of duty warzone", "cod warzone", "warzone 2"],
    rayTracing: true,
    sourceLabel: "Ficha incluida · Activision (recomendado: 60 FPS en alto)",
    anchor: { fps: 60, preset: "high", note: "Activision publica el recomendado para unos 60 FPS en alto." },
    minimum: tier({
      cpuNames: ["Intel Core i5-6600", "AMD Ryzen 5 1400"],
      gpuNames: ["NVIDIA GeForce GTX 970", "AMD Radeon RX 470", "Intel Arc A580"],
      ramGb: 8,
      vramGb: 3,
      storageGb: 116,
      wantsSsd: true,
    }),
    recommended: tier({
      cpuNames: ["Intel Core i7-6700K", "AMD Ryzen 5 1600X"],
      gpuNames: ["NVIDIA GeForce RTX 3060", "AMD Radeon RX 6600 XT", "Intel Arc B580"],
      ramGb: 12,
      vramGb: 8,
      storageGb: 116,
      wantsSsd: true,
    }),
  },
  {
    id: "eafc",
    name: "EA Sports FC 26",
    aliases: ["ea fc", "ea fc 26", "fc 26", "ea sports fc", "fifa"],
    sourceLabel: "Ficha incluida · EA Sports FC 26",
    anchor: { fps: 60, preset: "high", note: "Tomamos el recomendado de EA como unos 60 FPS en 1080p alto." },
    minimum: tier({
      cpuNames: ["Intel Core i5-6600K", "AMD Ryzen 5 1600"],
      gpuNames: ["NVIDIA GeForce GTX 1050 Ti", "AMD Radeon RX 570"],
      ramGb: 8,
      vramGb: 4,
      storageGb: 100,
    }),
    recommended: tier({
      cpuNames: ["Intel Core i7-6700", "AMD Ryzen 7 2700X"],
      gpuNames: ["NVIDIA GeForce GTX 1660", "AMD Radeon RX 5600 XT"],
      ramGb: 12,
      vramGb: 6,
      storageGb: 100,
    }),
  },
  {
    id: "minecraft",
    name: "Minecraft",
    aliases: ["minecraft", "minecraft java"],
    sourceLabel: "Ficha incluida · Minecraft Java (requisitos 2026, con Vulkan)",
    anchor: { fps: 60, preset: "high", note: "El recomendado de Mojang apunta a 1080p y 60 FPS en el preset Fancy." },
    minimum: tier({
      cpuNames: ["Intel Core i3-10100", "AMD Ryzen 3 3100"],
      gpuNames: ["NVIDIA GeForce GTX 950", "AMD Radeon RX 460", "Intel Arc A310"],
      ramGb: 8,
      vramGb: 2,
      storageGb: 4,
      os: "Windows 10 64-bit",
    }),
    recommended: tier({
      cpuNames: ["Intel Core i5-12400", "AMD Ryzen 5 5600"],
      gpuNames: ["NVIDIA GeForce RTX 2060", "AMD Radeon RX 5600 XT", "Intel Arc A580"],
      ramGb: 16,
      vramGb: 6,
      storageGb: 4,
      os: "Windows 11 64-bit",
    }),
  },
  {
    id: "elden",
    name: "Elden Ring",
    aliases: ["elden ring", "elden"],
    steamAppId: 1245620,
    sourceLabel: "Ficha incluida · FromSoftware / Bandai Namco",
    anchor: { fps: 60, preset: "high", note: "Tomamos el recomendado como unos 60 FPS en 1080p alto." },
    minimum: tier({
      cpuNames: ["Intel Core i5-8400", "AMD Ryzen 3 3300X"],
      gpuNames: ["NVIDIA GeForce GTX 1060 3GB", "AMD Radeon RX 580"],
      ramGb: 12,
      vramGb: 3,
      storageGb: 60,
    }),
    recommended: tier({
      cpuNames: ["Intel Core i7-8700K", "AMD Ryzen 5 3600X"],
      gpuNames: ["NVIDIA GeForce GTX 1070", "AMD Radeon RX Vega 56"],
      ramGb: 16,
      vramGb: 8,
      storageGb: 60,
    }),
  },
  {
    id: "rdr2",
    name: "Red Dead Redemption 2",
    aliases: ["rdr2", "red dead", "red dead redemption 2", "red dead redemption"],
    steamAppId: 1174180,
    sourceLabel: "Ficha incluida · Rockstar",
    anchor: { fps: 60, preset: "high", note: "Tomamos el recomendado de Rockstar como unos 60 FPS en 1080p alto." },
    minimum: tier({
      cpuNames: ["Intel Core i5-2500K", "AMD FX-6300"],
      gpuNames: ["NVIDIA GeForce GTX 770", "AMD Radeon R9 280"],
      ramGb: 8,
      vramGb: 2,
      storageGb: 150,
    }),
    recommended: tier({
      cpuNames: ["Intel Core i7-4770K", "AMD Ryzen 5 1500X"],
      gpuNames: ["NVIDIA GeForce GTX 1060 6GB", "AMD Radeon RX 480"],
      ramGb: 12,
      vramGb: 4,
      storageGb: 150,
    }),
  },
  {
    id: "forza",
    name: "Forza Horizon 5",
    aliases: ["forza", "forza horizon", "forza horizon 5", "fh5"],
    steamAppId: 1551360,
    sourceLabel: "Ficha incluida · Xbox Game Studios",
    anchor: { fps: 60, preset: "high", note: "Tomamos el recomendado como unos 60 FPS en 1080p alto." },
    minimum: tier({
      cpuNames: ["Intel Core i5-4460", "AMD Ryzen 3 1200"],
      gpuNames: ["NVIDIA GeForce GTX 970", "AMD Radeon RX 470", "Intel Arc A380"],
      ramGb: 8,
      vramGb: 4,
      storageGb: 110,
    }),
    recommended: tier({
      cpuNames: ["Intel Core i5-8400", "AMD Ryzen 5 1500X"],
      gpuNames: ["NVIDIA GeForce GTX 1070", "AMD Radeon RX 590", "Intel Arc A750"],
      ramGb: 16,
      vramGb: 8,
      storageGb: 110,
    }),
  },
];

function requirementsOf(game: GameDraft): ParsedRequirements {
  return { minimum: game.minimum, recommended: game.recommended };
}

export function bundledGames(): GameDraft[] {
  return GAMES;
}

export function toSummary(game: GameDraft): GameSummary {
  return {
    key: `bundled:${game.id}`,
    name: game.name,
    source: "bundled",
    steamAppId: game.steamAppId,
  };
}

export function toDetails(game: GameDraft): GameDetails {
  return {
    key: `bundled:${game.id}`,
    name: game.name,
    source: "bundled",
    steamAppId: game.steamAppId,
    requirements: requirementsOf(game),
    rayTracing: Boolean(game.rayTracing),
    anchor: game.anchor,
    sourceLabel: game.sourceLabel,
  };
}

export function getBundled(idOrKey: string): GameDetails | null {
  const id = idOrKey.replace(/^bundled:/, "");
  const game = GAMES.find((item) => item.id === id);
  return game ? toDetails(game) : null;
}

export function findBundledByName(name: string): GameDetails | null {
  const q = normalize(name);
  const game = GAMES.find((item) => normalize(item.name) === q || item.aliases.some((alias) => normalize(alias) === q));
  return game ? toDetails(game) : null;
}

function scoreQuery(game: GameDraft, query: string): number {
  const names = [game.name, ...game.aliases].map((name) => normalize(name));
  if (names.some((name) => name === query)) return 100;
  if (names.some((name) => name.startsWith(query))) return 80;
  if (names.some((name) => name.includes(query))) return 60;
  const tokens = query.split(" ").filter(Boolean);
  if (tokens.length && tokens.every((token) => names.some((name) => name.includes(token)))) return 40;
  return 0;
}

export function searchBundled(query: string): GameSummary[] {
  const q = normalize(query);
  if (!q) return GAMES.slice(0, 8).map(toSummary);
  return GAMES
    .map((game) => ({ game, score: scoreQuery(game, q) }))
    .filter((row) => row.score > 0)
    .sort((a, b) => b.score - a.score || a.game.name.localeCompare(b.game.name, "es"))
    .slice(0, 8)
    .map((row) => toSummary(row.game));
}

export const POPULAR_KEYS = ["cyberpunk", "valorant", "fortnite", "cs2", "eafc", "elden"];

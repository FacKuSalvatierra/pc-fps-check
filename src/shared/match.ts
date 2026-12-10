import {
  CPUS,
  GPUS,
  cpuById,
  cpuBySignature,
  gpuById,
  gpuBySignature,
} from "./catalog";
import { normalize, numbersOf, similarity } from "./normalize";
import type { CpuEntry, GpuEntry } from "./types";

export interface MatchResult<T> {
  entry: T | null;
  confidence: "exact" | "fuzzy" | "none" | "manual";
  signature: string | null;
  suggestions: T[];
}

const GPU_SUFFIX = "(?:\\s*(ti))?(?:\\s*(super))?";

export function extractGpuSignature(input: string): string | null {
  const q = normalize(input);
  if (!q) return null;
  const laptop = /\b(laptop|mobile|max q)\b/.test(q);

  const nvidia = q.match(new RegExp(`\\b(rtx|gtx|gt)\\s*(\\d{3,4})${GPU_SUFFIX}`));
  if (nvidia) {
    const parts = [nvidia[1], nvidia[2]];
    if (nvidia[3]) parts.push("ti");
    if (nvidia[4]) parts.push("super");
    let signature = parts.join(" ");
    const vram = q.match(/(\d+)\s*gb/);
    if (signature === "gtx 1060") {
      signature = vram?.[1] === "3" ? "gtx 1060 3gb" : "gtx 1060 6gb";
    } else if (signature === "rtx 3060" && vram?.[1] === "8") {
      signature = "rtx 3060 8gb";
    } else if (signature === "rtx 4060 ti" && vram?.[1] === "16") {
      signature = "rtx 4060 ti 16gb";
    }
    if (laptop && gpuBySignature(`${signature} laptop`)) return `${signature} laptop`;
    return signature;
  }

  const rx = q.match(/\brx\s*(\d{3,4})(?:\s*(xtx|gre|xt|m))?/);
  if (rx) {
    const signature = [`rx ${rx[1]}`, rx[2]].filter(Boolean).join(" ");
    if (laptop && gpuBySignature(`${signature} laptop`)) return `${signature} laptop`;
    if (rx[2] === "m") return `rx ${rx[1]}m`;
    return signature;
  }

  const vega = q.match(/\bvega\s*(\d+)\b/);
  if (vega) return `vega ${vega[1]}`;

  const arc = q.match(/\barc\s*([ab])\s*(\d{3})\b/);
  if (arc) return `arc ${arc[1]}${arc[2]}`;

  const igpu = q.match(/\b(890m|780m|760m|680m)\b/);
  if (igpu) return `radeon ${igpu[1]}`;

  if (/\biris xe\b/.test(q)) return "iris xe";

  const radeonHd = q.match(/\bradeon\s+hd\s*(\d{3,4})\b/);
  if (radeonHd) return `hd ${radeonHd[1]}`;

  const intelHd = q.match(/\b(uhd|hd)\s*(?:graphics\s*)?(\d{3,4})\b/);
  if (intelHd) return `${intelHd[1]} ${intelHd[2]}`;

  const rSeries = q.match(/\br([579])\s*(\d{3})\b/);
  if (rSeries) return `r${rSeries[1]} ${rSeries[2]}`;

  const geforce = q.match(/\bgeforce\s*(\d{3})\b/);
  if (geforce) return `geforce ${geforce[1]}`;

  return null;
}

export function extractCpuSignature(input: string): string | null {
  const q = normalize(input);
  if (!q) return null;

  const ultra = q.match(/\bultra\s*([579])\s*(\d{3})\s*([a-z]{0,3})/);
  if (ultra) return `ultra ${ultra[1]} ${ultra[2]}${ultra[3] ?? ""}`.trim();

  const intel = q.match(/\b(i[3579])\s*(\d{3,5})\s*(kf|ks|hx|hk|hs|f|k|h|u|t|g)?\b/);
  if (intel) return `${intel[1]} ${intel[2]}${intel[3] ?? ""}`;

  const ryzen = q.match(/\bryzen\s*([3579])\s*(\d{4})\s*(x3d|xt|x|g|hs|h|u)?\b/);
  if (ryzen) return `ryzen ${ryzen[1]} ${ryzen[2]}${ryzen[3] ?? ""}`;

  const fx = q.match(/\bfx\s*(\d{4})\b/);
  if (fx) return `fx ${fx[1]}`;

  const athlon = q.match(/\bathlon\s*(\d{3})\s*ge\b/);
  if (athlon) return `athlon ${athlon[1]}ge`;

  return null;
}

function rank<T extends { signature: string; name: string }>(
  query: string,
  signature: string | null,
  entries: T[],
): { entry: T; sim: number }[] {
  const q = normalize(query);
  return entries
    .map((entry) => {
      const sigSim = signature ? similarity(signature, entry.signature) : 0;
      const nameSim = similarity(q, normalize(entry.name));
      const tokens = entry.signature.split(" ");
      const overlap = tokens.length ? tokens.filter((token) => q.includes(token)).length / tokens.length : 0;
      const contains = signature && (q.includes(entry.signature) || entry.signature.includes(signature)) ? 0.9 : 0;
      return { entry, sim: Math.max(sigSim, nameSim * 0.92, overlap * 0.82, contains) };
    })
    .sort((a, b) => b.sim - a.sim || b.entry.signature.length - a.entry.signature.length);
}

function finish<T extends { signature: string; name: string }>(
  query: string,
  signature: string | null,
  exact: T | undefined,
  ranked: { entry: T; sim: number }[],
  manual: T | undefined,
): MatchResult<T> {
  const suggestions = ranked.slice(0, 6).map((row) => row.entry);
  if (manual) {
    return { entry: manual, confidence: "manual", signature, suggestions };
  }
  if (exact) {
    return { entry: exact, confidence: "exact", signature, suggestions };
  }
  const best = ranked[0];
  if (best && signature && best.sim >= 0.8 && numbersOf(signature) === numbersOf(best.entry.signature)) {
    return { entry: best.entry, confidence: "fuzzy", signature, suggestions };
  }
  return { entry: null, confidence: "none", signature, suggestions };
}

export function matchGpu(query: string, forcedId?: string | null): MatchResult<GpuEntry> {
  const signature = extractGpuSignature(query);
  const exact = signature ? gpuBySignature(signature) : undefined;
  return finish(query, signature, exact, rank(query, signature, GPUS), forcedId ? gpuById(forcedId) : undefined);
}

export function matchCpu(query: string, forcedId?: string | null): MatchResult<CpuEntry> {
  const signature = extractCpuSignature(query);
  const exact = signature ? cpuBySignature(signature) : undefined;
  return finish(query, signature, exact, rank(query, signature, CPUS), forcedId ? cpuById(forcedId) : undefined);
}

export function matchNamedGpus(names: string[], forcedId?: string | null): MatchResult<GpuEntry>[] {
  if (forcedId) return [matchGpu(names[0] ?? "", forcedId)];
  if (!names.length) return [];
  return names.map((name) => matchGpu(name));
}

export function median(values: number[]): number | null {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2) return sorted[mid] ?? null;
  return ((sorted[mid - 1] ?? 0) + (sorted[mid] ?? 0)) / 2;
}

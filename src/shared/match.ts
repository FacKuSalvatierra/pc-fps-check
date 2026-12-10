import {
  CPUS,
  CPU_BOOST,
  GPUS,
  cpuById,
  cpuBySignature,
  gpuById,
  gpuBySignature,
} from "./catalog";
import { cleanHardwareName, normalize, numbersOf, similarity } from "./normalize";
import type { CpuEntry, GpuEntry } from "./types";

export interface MatchResult<T> {
  entry: T | null;
  confidence: "exact" | "fuzzy" | "none" | "manual" | "approx";
  signature: string | null;
  suggestions: T[];
}

export function extractGpuSignature(input: string): string | null {
  const q = cleanHardwareName(input);
  if (!q) return null;
  const laptop = /\b(laptop|mobile|max q)\b/.test(q);

  const nvidia = q.match(/\b(rtx|gtx|gt|mx)\s*(\d{3,4})(m)?(?:\s*(ti))?(?:\s*(super))?(?:\s*(max q))?/);
  if (nvidia) {
    const number = `${nvidia[2]}${nvidia[3] ?? ""}`;
    const parts = [nvidia[1], number];
    if (nvidia[4]) parts.push("ti");
    if (nvidia[5]) parts.push("super");
    if (nvidia[6]) parts.push("max q");
    let signature = parts.join(" ");
    const vram = q.match(/(\d+)\s*gb/);
    if (signature === "gtx 1060") {
      signature = vram?.[1] === "3" ? "gtx 1060 3gb" : "gtx 1060 6gb";
    } else if (signature === "rtx 3060" && vram?.[1] === "8") {
      signature = "rtx 3060 8gb";
    } else if (signature === "rtx 4060 ti" && vram?.[1] === "16") {
      signature = "rtx 4060 ti 16gb";
    }
    if (laptop && !nvidia[6] && gpuBySignature(`${signature} laptop`)) return `${signature} laptop`;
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

  if (/\buhd\s+graphics\b/.test(q) && !/\buhd\s+(?:graphics\s+)?\d{2,4}\b/.test(q)) return "uhd graphics";
  if (/\biris\s+plus\b/.test(q)) return "iris plus";
  if (/\biris\b/.test(q) && !/\biris\s+xe\b/.test(q)) return "iris";

  const intelHd = q.match(/\b(uhd|hd)\s*(?:graphics\s*)?(\d{2,4})\b/);
  if (intelHd) return `${intelHd[1]} ${intelHd[2]}`;

  const rSeries = q.match(/\br([579])\s*(\d{3})\b/);
  if (rSeries) return `r${rSeries[1]} ${rSeries[2]}`;

  const geforce = q.match(/\bgeforce\s*(\d{3})\b/);
  if (geforce) return `geforce ${geforce[1]}`;

  return null;
}

const INTEL_SUFFIX = "g7|g4|g1|hq|hk|hx|hs|kf|ks|p|f|k|h|u|t|y";

export function intelGeneration(modelNumber: string): number {
  if (modelNumber.length >= 5) return Number(modelNumber.slice(0, 2));
  if (modelNumber.length === 4) {
    const two = Number(modelNumber.slice(0, 2));
    if (two >= 10 && two <= 19) return two;
  }
  return Number(modelNumber[0] ?? 0);
}

export function extractCpuSignature(input: string): string | null {
  const q = cleanHardwareName(input);
  if (!q) return null;

  const ultra = q.match(/\bultra\s*([579])\s*(\d{3})\s*([a-z]{0,3})/);
  if (ultra) return `ultra ${ultra[1]} ${ultra[2]}${ultra[3] ?? ""}`.trim();

  const intel = q.match(new RegExp(`\\b(i[3579])\\s*(\\d{3,5})\\s*(${INTEL_SUFFIX})?\\b`));
  if (intel) return `${intel[1]} ${intel[2]}${intel[3] ?? ""}`;

  const ryzen = q.match(/\bryzen\s*([3579])\s*(\d{4})\s*(x3d|xt|hx|hs|ge|g|h|u|x)?\b/);
  if (ryzen) return `ryzen ${ryzen[1]} ${ryzen[2]}${ryzen[3] ?? ""}`;

  const fx = q.match(/\bfx\s*(\d{4})\b/);
  if (fx) return `fx ${fx[1]}`;

  const athlon = q.match(/\bathlon\s*(\d{3,4})\s*(ge|g|u)?\b/);
  if (athlon) return `athlon ${athlon[1]}${athlon[2] ?? ""}`;

  const core2 = q.match(/\bcore\s*2\s*(duo|quad)\s*([a-z]\d{4})\b/);
  if (core2) return `core 2 ${core2[1]} ${core2[2]}`;

  const phenom = q.match(/\bphenom(?:\s*ii)?\s*(x[2468])?\s*(\d{3,4})\b/);
  if (phenom) return `phenom ii ${phenom[1] ?? "x4"} ${phenom[2]}`.replace(/\s+/g, " ");

  const small = q.match(/\b(pentium|celeron)\s*(?:gold|silver)?\s*([a-z]?\d{3,5}[a-z]{0,2})\b/);
  if (small) return `${small[1]} ${small[2]}`;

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

function intelGenScore(gen: number): number {
  const table: Record<number, number> = { 1: 18, 2: 30, 3: 38, 4: 48, 5: 52, 6: 58, 7: 66, 8: 80, 9: 90, 10: 102, 11: 122, 12: 155, 13: 175, 14: 188 };
  return table[gen] ?? 40;
}

export function uhdSignatureForCpu(cpuModel: string): string | null {
  const signature = extractCpuSignature(cpuModel);
  if (!signature) return null;
  const match = signature.match(/^i[3579]\s*(\d{3,5})(g7|g4|g1|u|h|hq|p)?/);
  if (!match?.[1]) return null;
  const gen = intelGeneration(match[1]);
  const suffix = match[2] ?? "";
  if (suffix === "g7" && gen >= 11) return "iris xe";
  if (suffix === "g1" && gen >= 11) return "uhd xe 32";
  if ((suffix === "g4" || suffix === "") && gen === 11) return "uhd xe 48";
  if (gen >= 12) return "uhd 770";
  if (gen >= 7) return "uhd 630";
  if (gen >= 6) return "uhd 620";
  if (gen >= 4) return "hd 4600";
  if (gen >= 2) return "hd 4000";
  return "hd 2000";
}

function bareUhd(query: string): boolean {
  const cleaned = cleanHardwareName(query);
  return cleaned === "uhd graphics" || cleaned === "intel uhd graphics" || /\buhd graphics\b/.test(cleaned) && !/\d{2,4}/.test(cleaned);
}

function nearestInFamily(signature: string): GpuEntry | null {
  const number = Number(signature.match(/\d{3,4}/)?.[0]);
  const family = signature.split(" ")[0];
  if (!family || !Number.isFinite(number)) return null;
  let best: GpuEntry | null = null;
  let distance = 80;
  for (const entry of GPUS) {
    if (!entry.signature.startsWith(`${family} `) && entry.signature !== family) continue;
    const entryNumber = Number(entry.signature.match(/\d{3,4}/)?.[0]);
    if (!Number.isFinite(entryNumber)) continue;
    const gap = Math.abs(entryNumber - number);
    if (gap < distance) {
      distance = gap;
      best = entry;
    }
  }
  return distance <= 50 ? best : null;
}

export function approximateCpu(query: string, specs?: { cores?: number; threads?: number; ghz?: number | null }): CpuEntry {
  const signature = extractCpuSignature(query);
  const cleaned = cleanHardwareName(query);
  const intel = signature?.match(/^i([3579])\s*(\d{3,5})(g7|g4|g1|hq|hk|hx|hs|p|h|u)?/);
  if (intel?.[2]) {
    const gen = intelGeneration(intel[2]);
    const tier = intel[1] === "3" ? 0.72 : intel[1] === "5" ? 1 : intel[1] === "7" ? 1.18 : 1.32;
    const mobile = intel[3] ? ({ g1: 0.62, g4: 0.7, g7: 0.82, u: 0.74, h: 0.9, hq: 0.86, p: 0.84 } as Record<string, number>)[intel[3]] ?? 0.8 : 1;
    const twoCore = intel[3] === "g4" || intel[3] === "g1" ? 0.82 : 1;
    const score = Math.max(8, Math.round(intelGenScore(gen) * tier * mobile * twoCore));
    return {
      id: `approx-${signature?.replace(/\s+/g, "-")}`,
      name: `Core i${intel[1]}-${intel[2].toUpperCase()}${intel[3]?.toUpperCase() ?? ""} (aprox.)`,
      vendor: "intel",
      score,
      form: intel[3] ? "laptop" : "desktop",
      signature: signature ?? "approx-cpu",
    };
  }
  const cores = specs?.cores && specs.cores > 0 ? specs.cores : 2;
  const threads = specs?.threads && specs.threads > 0 ? specs.threads : cores;
  const ghz = specs?.ghz && specs.ghz > 0 ? specs.ghz : 2.4;
  const score = Math.max(6, Math.round(cores * 7 * (ghz / 3) * Math.min(threads / cores, 1.4)));
  const vendor = /\bamd|ryzen|athlon|phenom|fx\b/.test(cleaned) ? "amd" : "intel";
  return {
    id: "approx-cpu",
    name: cleaned ? `${cleaned} (aprox.)` : "Procesador aproximado",
    vendor,
    score,
    form: /\b(u|h|hs|hx|hq|g4|g7|g1)\b/.test(cleaned) ? "laptop" : "desktop",
    signature: signature ?? "approx-cpu",
  };
}

export function approximateGpu(query: string, cpuModel = ""): GpuEntry {
  const signature = extractGpuSignature(query);
  const cleaned = cleanHardwareName(query);
  if (signature === "uhd graphics" || bareUhd(query)) {
    const mapped = uhdSignatureForCpu(cpuModel);
    const known = mapped ? gpuBySignature(mapped) : gpuBySignature("uhd graphics");
    if (known) return known;
  }
  if (signature) {
    const near = nearestInFamily(signature);
    if (near) return { ...near, id: `approx-${near.id}`, name: `${near.name} (aprox.)` };
  }
  const vendor = /\bnvidia|geforce|gtx|rtx|mx\b/.test(cleaned) ? "nvidia" : /\bamd|radeon|rx\b/.test(cleaned) ? "amd" : "intel";
  const score = vendor === "nvidia" ? 35 : vendor === "amd" ? 28 : 12;
  return {
    id: "approx-gpu",
    name: cleaned ? `${cleaned} (aprox.)` : "Placa aproximada",
    vendor,
    score,
    vramGb: 0,
    form: vendor === "intel" ? "igpu" : "desktop",
    signature: signature ?? "approx-gpu",
  };
}

export function ensureUserCpu(query: string, forcedId?: string | null, specs?: { cores?: number; threads?: number; ghz?: number | null }): MatchResult<CpuEntry> {
  const hit = matchCpu(query, forcedId);
  if (hit.entry) return hit;
  const entry = approximateCpu(query, specs);
  return { entry, confidence: "approx", signature: entry.signature, suggestions: hit.suggestions };
}

export function ensureUserGpu(query: string, cpuModel = "", forcedId?: string | null): MatchResult<GpuEntry> {
  if (!forcedId && bareUhd(query)) {
    const mapped = uhdSignatureForCpu(cpuModel);
    const known = mapped ? gpuBySignature(mapped) : undefined;
    if (known) {
      return { entry: known, confidence: "fuzzy", signature: known.signature, suggestions: [] };
    }
  }
  const hit = matchGpu(query, forcedId);
  if (hit.entry) return hit;
  const nearSignature = extractGpuSignature(query);
  const near = nearSignature ? nearestInFamily(nearSignature) : null;
  if (near) {
    return { entry: near, confidence: "fuzzy", signature: near.signature, suggestions: hit.suggestions };
  }
  const entry = approximateGpu(query, cpuModel);
  return { entry, confidence: "approx", signature: entry.signature, suggestions: hit.suggestions };
}

export function knownBoostGhz(model: string): number | null {
  const hit = matchCpu(model);
  if (!hit.entry) return null;
  return CPU_BOOST[hit.entry.signature] ?? null;
}

export function cpuDisplayName(raw: string): string {
  const hit = matchCpu(raw);
  if (hit.entry && hit.confidence !== "approx") return hit.entry.name;
  return cleanHardwareName(raw) || raw || "Procesador no detectado";
}

export function gpuDisplayName(raw: string, cpuRaw = ""): string {
  const hit = ensureUserGpu(raw, cpuRaw);
  if (hit.entry && hit.confidence !== "approx") return hit.entry.name;
  return cleanHardwareName(raw) || raw || "Placa no detectada";
}

export function sharedMemoryGb(ramGb: number): number {
  return Math.max(1, Math.round(ramGb / 2));
}

export function isSharedGraphics(dedicated: boolean, vramMb: number | null): boolean {
  return !dedicated && (vramMb == null || vramMb < 512);
}

export function median(values: number[]): number | null {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2) return sorted[mid] ?? null;
  return ((sorted[mid - 1] ?? 0) + (sorted[mid] ?? 0)) / 2;
}

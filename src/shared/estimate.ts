import { ensureUserCpu, ensureUserGpu, matchCpu, matchNamedGpus, median, type MatchResult } from "./match";
import type {
  Bottleneck,
  CpuEntry,
  EstimateInput,
  EstimateResult,
  EstimateWarning,
  FpsCell,
  GpuEntry,
  Light,
  PartMatch,
  Preset,
  Resolution,
  TierLabel,
  TierSpec,
  Tuning,
  Upscaler,
  VramState,
} from "./types";

export const RESOLUTIONS: Resolution[] = ["1080p", "1440p", "4k"];
export const PRESETS: Preset[] = ["low", "medium", "high", "ultra"];

const PRESET_FACTOR: Record<Preset, number> = {
  low: 1.55,
  medium: 1.22,
  high: 1,
  ultra: 0.74,
};

const RES_FACTOR: Record<Resolution, number> = {
  "1080p": 1,
  "1440p": 0.66,
  "4k": 0.34,
};

const RES_VRAM: Record<Resolution, number> = {
  "1080p": 1,
  "1440p": 1.35,
  "4k": 1.9,
};

const PRESET_VRAM: Record<Preset, number> = {
  low: 0.62,
  medium: 0.82,
  high: 1,
  ultra: 1.28,
};

const UPSCALE_GPU: Record<Upscaler, number> = {
  off: 1,
  calidad: 1.38,
  equilibrado: 1.62,
  rendimiento: 1.85,
};

const UPSCALE_CPU: Record<Upscaler, number> = {
  off: 1,
  calidad: 1.08,
  equilibrado: 1.12,
  rendimiento: 1.15,
};

const UPSCALE_VRAM: Record<Upscaler, number> = {
  off: 1,
  calidad: 0.8,
  equilibrado: 0.7,
  rendimiento: 0.6,
};

export const DEFAULT_TUNING: Tuning = {
  upscaler: "off",
  textureRelief: false,
  cpuRelief: false,
};

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function gpuWeight(resolution: Resolution): number {
  if (resolution === "1080p") return 0.7;
  if (resolution === "1440p") return 0.8;
  return 0.88;
}

function blend(gpuRatio: number, cpuRatio: number, resolution: Resolution): number {
  const weight = gpuWeight(resolution);
  const gpu = clamp(gpuRatio, 0.05, 12);
  const cpu = clamp(cpuRatio, 0.05, 12);
  return 1 / (weight / gpu + (1 - weight) / cpu);
}

function toMatch(query: string, result: MatchResult<CpuEntry | GpuEntry>): PartMatch {
  return {
    query,
    entryId: result.entry?.id ?? null,
    entryName: result.entry?.name ?? null,
    confidence: result.confidence,
    suggestions: result.suggestions.slice(0, 6).map((entry) => ({ id: entry.id, name: entry.name })),
  };
}

interface ScoredTier {
  cpu: CpuEntry | null;
  gpu: GpuEntry | null;
  cpuScore: number | null;
  gpuScore: number | null;
  cpuLabel: string | null;
  gpuLabel: string | null;
  fuzzy: boolean;
}

function requirementScore(values: number[]): number | null {
  if (!values.length) return null;
  const mid = median(values) ?? values[0] ?? 0;
  const typical = values.filter((value) => value >= mid * 0.7);
  const pool = typical.length ? typical : values;
  return Math.min(...pool);
}

function closestEntry<T extends { score: number }>(entries: T[], target: number | null): T | null {
  if (!entries.length || target == null) return null;
  return entries.reduce((best, entry) => (Math.abs(entry.score - target) < Math.abs(best.score - target) ? entry : best));
}

function scoreTier(tier: TierSpec | null, cpuOverride?: string | null, gpuOverride?: string | null): ScoredTier {
  const empty: ScoredTier = { cpu: null, gpu: null, cpuScore: null, gpuScore: null, cpuLabel: null, gpuLabel: null, fuzzy: false };
  if (!tier && !cpuOverride && !gpuOverride) return empty;
  const cpuHits = (tier?.cpuNames.length ? tier.cpuNames : [""]).map((name) => matchCpu(name, cpuOverride)).filter((match) => match.entry);
  const gpuHits = matchNamedGpus(tier?.gpuNames ?? [], gpuOverride).filter((match) => match.entry);
  const cpuEntries = cpuHits.map((match) => match.entry as CpuEntry);
  const gpuEntries = gpuHits.map((match) => match.entry as GpuEntry);
  const cpuScore = requirementScore(cpuEntries.map((entry) => entry.score));
  const gpuScore = requirementScore(gpuEntries.map((entry) => entry.score));
  return {
    cpu: closestEntry(cpuEntries, cpuScore),
    gpu: closestEntry(gpuEntries, gpuScore),
    cpuScore,
    gpuScore,
    cpuLabel: cpuEntries.map((entry) => entry.name).join(" / ") || null,
    gpuLabel: gpuEntries.map((entry) => entry.name).join(" / ") || null,
    fuzzy: [...cpuHits, ...gpuHits].some((match) => match.confidence === "fuzzy"),
  };
}

function emptyResult(partial: Pick<EstimateResult, "cpu" | "gpu" | "needsCpuPick" | "needsGpuPick" | "needsRequirementCpuPick" | "needsRequirementGpuPick" | "warnings" | "anchorNote">): EstimateResult {
  return {
    ok: false,
    light: null,
    tier: null,
    bottleneck: null,
    suggested: null,
    cells: [],
    compared: { minCpu: null, minGpu: null, recCpu: null, recGpu: null, cpuRatio: null, gpuRatio: null },
    laptop: false,
    ...partial,
  };
}

export function presetName(preset: Preset): string {
  if (preset === "low") return "Bajo";
  if (preset === "medium") return "Medio";
  if (preset === "high") return "Alto";
  return "Ultra";
}

export function resolutionName(resolution: Resolution): string {
  if (resolution === "4k") return "4K";
  return resolution;
}

export function cellLabel(cell: Pick<FpsCell, "resolution" | "preset">): string {
  return `${resolutionName(cell.resolution)} · ${presetName(cell.preset)}`;
}

export function fpsLabel(cell: Pick<FpsCell, "low" | "high">): string {
  return cell.low === cell.high ? `${cell.low} FPS` : `${cell.low}–${cell.high} FPS`;
}

function vramState(userGb: number | null, needed: number): VramState {
  if (userGb == null || userGb <= 0) return "desconocida";
  if (userGb < needed * 0.72) return "insuficiente";
  if (userGb < needed * 0.98) return "justa";
  return "ok";
}

export function estimate(input: EstimateInput): EstimateResult {
  const tuning = input.tuning ?? DEFAULT_TUNING;
  const cpuMatch = ensureUserCpu(input.cpuModel, input.cpuId, {
    cores: input.cpuCores,
    threads: input.cpuThreads,
    ghz: input.cpuGhz,
  });
  const gpuMatch = ensureUserGpu(input.gpuModel, input.cpuModel, input.gpuId);
  const warnings: EstimateWarning[] = [];
  const cpuPart = toMatch(input.cpuModel, cpuMatch);
  const gpuPart = toMatch(input.gpuModel, gpuMatch);

  if (cpuMatch.confidence === "approx" && cpuMatch.entry) {
    warnings.push({
      code: "cpu-approx",
      text: "Estimación aproximada del procesador: no estaba en la tabla y el puntaje sale de la generación, los núcleos y el reloj.",
    });
  } else if (cpuMatch.confidence === "fuzzy" && cpuMatch.entry) {
    warnings.push({
      code: "cpu-fuzzy",
      text: `No está tu procesador exacto. Usamos ${cpuMatch.entry.name} como el más parecido.`,
    });
  }
  if (gpuMatch.confidence === "approx" && gpuMatch.entry) {
    warnings.push({
      code: "gpu-approx",
      text: "Estimación aproximada de la placa: no estaba en la tabla y el puntaje sale de la serie o de la generación.",
    });
  } else if (gpuMatch.entry?.signature === "uhd xe 48" && gpuMatch.confidence === "fuzzy") {
    warnings.push({
      code: "gpu-approx",
      text: "Estimación aproximada: la UHD sin número, en este Core de 11ª gen, es la gráfica Xe de 48 EU.",
    });
  } else if (gpuMatch.confidence === "fuzzy" && gpuMatch.entry) {
    warnings.push({
      code: "gpu-fuzzy",
      text: `No está tu placa exacta. Usamos ${gpuMatch.entry.name} como la más parecida.`,
    });
  }

  const needsCpuPick = !cpuMatch.entry;
  const needsGpuPick = !gpuMatch.entry;
  if (needsCpuPick || needsGpuPick) {
    if (needsCpuPick) {
      warnings.push({ code: "cpu-unknown", text: "No reconocimos el procesador. Elegí el modelo más parecido." });
    }
    if (needsGpuPick) {
      warnings.push({ code: "gpu-unknown", text: "No reconocimos la placa de video. Elegí el modelo más parecido." });
    }
    return emptyResult({
      cpu: cpuPart,
      gpu: gpuPart,
      needsCpuPick,
      needsGpuPick,
      needsRequirementCpuPick: false,
      needsRequirementGpuPick: false,
      warnings,
      anchorNote: "",
    });
  }

  const userCpu = cpuMatch.entry as CpuEntry;
  const userGpu = gpuMatch.entry as GpuEntry;
  const minimum = scoreTier(input.requirements.minimum, input.requirementCpuId, input.requirementGpuId);
  const recommended = scoreTier(input.requirements.recommended, input.requirementCpuId, input.requirementGpuId);
  const anchorCpu = recommended.cpu ?? minimum.cpu;
  const anchorGpu = recommended.gpu ?? minimum.gpu;
  const anchorCpuScore = recommended.cpuScore ?? minimum.cpuScore;
  const anchorGpuScore = recommended.gpuScore ?? minimum.gpuScore;
  const needsRequirementCpuPick = !anchorCpu;
  const needsRequirementGpuPick = !anchorGpu;

  if (!anchorCpu || !anchorGpu) {
    if (needsRequirementCpuPick) {
      warnings.push({ code: "req-cpu", text: "No pudimos leer el procesador que pide el juego. Elegí el más parecido." });
    }
    if (needsRequirementGpuPick) {
      warnings.push({ code: "req-gpu", text: "No pudimos leer la placa que pide el juego. Elegí la más parecida." });
    }
    return emptyResult({
      cpu: cpuPart,
      gpu: gpuPart,
      needsCpuPick: false,
      needsGpuPick: false,
      needsRequirementCpuPick,
      needsRequirementGpuPick,
      warnings,
      anchorNote: "",
    });
  }

  if (minimum.fuzzy || recommended.fuzzy) {
    warnings.push({
      code: "req-fuzzy",
      text: "Algún componente de los requisitos se aproximó al modelo más cercano de la tabla.",
    });
  }

  const usingRecommended = Boolean(recommended.cpu && recommended.gpu);
  const anchor = input.anchor && usingRecommended
    ? input.anchor
    : usingRecommended
      ? { fps: 60, preset: "high" as Preset, note: "Tomamos el recomendado como unos 60 FPS en 1080p alto, que es lo habitual cuando el estudio no aclara el objetivo." }
      : input.anchor?.preset === "low"
        ? input.anchor
        : { fps: 30, preset: "low" as Preset, note: "El juego solo publica mínimos. Anclamos esa spec en unos 30 FPS y calidad baja." };

  const minRam = input.requirements.minimum?.ramGb ?? null;
  const recRam = input.requirements.recommended?.ramGb ?? minRam;
  const ramCritical = minRam != null && input.ramGb < minRam * 0.85;
  const baseVram = input.requirements.recommended?.vramGb
    ?? input.requirements.minimum?.vramGb
    ?? (recommended.gpu && recommended.gpu.vramGb > 0 ? recommended.gpu.vramGb : null)
    ?? (minimum.gpu && minimum.gpu.vramGb > 0 ? minimum.gpu.vramGb : null)
    ?? (anchorGpu.vramGb > 0 ? anchorGpu.vramGb : 4);

  const gpuRatio = userGpu.score / (anchorGpuScore ?? anchorGpu.score);
  const cpuRatio = userCpu.score / (anchorCpuScore ?? anchorCpu.score);
  const gpuRatioMin = minimum.gpuScore ? userGpu.score / minimum.gpuScore : gpuRatio;

  const cells: FpsCell[] = RESOLUTIONS.flatMap((resolution) =>
    PRESETS.map((preset) => {
      const weight = gpuWeight(resolution);
      const upscaler = 1
        + (UPSCALE_GPU[tuning.upscaler] - 1) * weight
        + (UPSCALE_CPU[tuning.upscaler] - 1) * (1 - weight);
      let needed = baseVram * RES_VRAM[resolution] * PRESET_VRAM[preset] * UPSCALE_VRAM[tuning.upscaler];
      if (tuning.textureRelief) needed *= 0.7;
      let raw = anchor.fps
        * blend(gpuRatio, cpuRatio, resolution)
        * (PRESET_FACTOR[preset] / PRESET_FACTOR[anchor.preset])
        * RES_FACTOR[resolution]
        * upscaler;
      if (tuning.textureRelief) raw *= 1.04;
      if (tuning.cpuRelief) raw *= cpuRatio < gpuRatio ? 1.1 : 1.03;
      if (ramCritical) raw *= tuning.textureRelief ? 0.62 : 0.48;
      else if (recRam != null && input.ramGb < recRam) raw *= 0.9;
      const state = vramState(input.vramShared ? null : input.vramGb, needed);
      if (state === "insuficiente") raw *= 0.62;
      else if (state === "justa") raw *= 0.9;
      const fps = clamp(Math.round(raw), 1, 360);
      const low = clamp(Math.round(fps * 0.85), 1, 360);
      const high = clamp(Math.max(low, Math.round(fps * 1.15)), 1, 360);
      return { resolution, preset, fps, low, high, vram: state };
    }),
  );

  const cellAt = (resolution: Resolution, preset: Preset) =>
    cells.find((cell) => cell.resolution === resolution && cell.preset === preset) as FpsCell;

  const low1080 = cellAt("1080p", "low");
  const decent = cells.filter((cell) => cell.preset !== "low" && cell.vram !== "insuficiente");
  const gpuTooWeak = gpuRatioMin < 0.45;
  let light: Light;
  if (ramCritical || gpuTooWeak || low1080.fps < 28) light = "rojo";
  else if (decent.some((cell) => cell.fps >= 58)) light = "verde";
  else light = "amarillo";

  const high1080 = cellAt("1080p", "high");
  const ultra1080 = cellAt("1080p", "ultra");
  const high1440 = cellAt("1440p", "high");
  const high4k = cellAt("4k", "high");
  let tier: TierLabel;
  if (light === "rojo") tier = "no-corre";
  else if (high4k.fps >= 55 && high4k.vram !== "insuficiente" && (recRam == null || input.ramGb >= recRam)) tier = "ultra";
  else if ((high1440.fps >= 55 && high1440.vram !== "insuficiente") || ultra1080.fps >= 75) tier = "muy-bien";
  else if (high1080.fps >= 48 && high1080.vram !== "insuficiente") tier = "bien";
  else tier = "minimo";

  const goal = light === "verde" ? 58 : 30;
  const display = input.display ?? "1080p";
  const resolutionOrder: Resolution[] = display === "4k"
    ? ["4k", "1440p", "1080p"]
    : display === "1440p"
      ? ["1440p", "1080p", "4k"]
      : ["1080p", "1440p", "4k"];
  const presetOrder: Preset[] = ["ultra", "high", "medium", "low"];
  let suggested = low1080;
  if (light !== "rojo") {
    const found = resolutionOrder.flatMap((resolution) => presetOrder.map((preset) => cellAt(resolution, preset)))
      .find((cell) => cell.fps >= goal && cell.vram !== "insuficiente" && (light !== "verde" || cell.preset !== "low"));
    if (found) suggested = found;
  }

  if (ramCritical && minRam != null) {
    warnings.push({
      code: "ram-baja",
      text: `El juego pide ${minRam} GB de RAM y esta PC tiene ${input.ramGb} GB. Va a tironear aunque bajes los gráficos.`,
    });
  } else if (recRam != null && input.ramGb < recRam) {
    warnings.push({
      code: "ram-justa",
      text: `Tenés ${input.ramGb} GB de RAM. El recomendado pide ${recRam} GB: se puede jugar, con menos aire.`,
    });
  }

  const vramTight = cells.some((cell) => cell.resolution === suggested.resolution && cell.preset === suggested.preset && cell.vram !== "ok" && cell.vram !== "desconocida");
  if (vramTight) {
    warnings.push({
      code: "vram",
      text: "La memoria de video queda corta en el preset sugerido. Bajar texturas evita tirones.",
    });
  }

  const wantsSsd = Boolean(input.requirements.minimum?.wantsSsd || (usingRecommended && input.requirements.recommended?.wantsSsd));
  if (wantsSsd && !input.hasSsd) {
    warnings.push({
      code: "ssd",
      text: "Este juego pide SSD. En un disco mecánico carga más lento y puede microtironear.",
    });
  }

  let bottleneck: Bottleneck = "equilibrado";
  const minVram = input.requirements.minimum?.vramGb ?? (minimum.gpu && minimum.gpu.vramGb > 0 ? minimum.gpu.vramGb : null);
  if (ramCritical) bottleneck = "ram";
  else if (!input.vramShared && minVram != null && input.vramGb != null && input.vramGb > 0 && input.vramGb < minVram) bottleneck = "vram";
  else if (cpuRatio < 1 && cpuRatio < gpuRatio * 0.85) bottleneck = "cpu";
  else if (gpuRatio < 1 && gpuRatio < cpuRatio * 0.85) bottleneck = "gpu";

  return {
    ok: true,
    needsCpuPick: false,
    needsGpuPick: false,
    needsRequirementCpuPick: false,
    needsRequirementGpuPick: false,
    cpu: cpuPart,
    gpu: gpuPart,
    light,
    tier,
    bottleneck,
    suggested: { ...suggested, label: cellLabel(suggested) },
    cells,
    warnings,
    anchorNote: anchor.note,
    laptop: userCpu.form === "laptop" || userGpu.form === "laptop",
    compared: {
      minCpu: minimum.cpuLabel,
      minGpu: minimum.gpuLabel,
      recCpu: recommended.cpuLabel,
      recGpu: recommended.gpuLabel,
      cpuRatio: Number(cpuRatio.toFixed(2)),
      gpuRatio: Number(gpuRatio.toFixed(2)),
    },
  };
}

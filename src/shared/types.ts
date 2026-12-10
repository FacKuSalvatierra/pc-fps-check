export type Vendor = "nvidia" | "amd" | "intel";
export type CpuVendor = "intel" | "amd";
export type PartForm = "desktop" | "laptop" | "igpu";
export type Resolution = "1080p" | "1440p" | "4k";
export type Preset = "low" | "medium" | "high" | "ultra";
export type Light = "rojo" | "amarillo" | "verde";
export type TierLabel = "no-corre" | "minimo" | "bien" | "muy-bien" | "ultra";
export type Bottleneck = "gpu" | "cpu" | "ram" | "vram" | "equilibrado";
export type VramState = "ok" | "justa" | "insuficiente" | "desconocida";
export type Upscaler = "off" | "calidad" | "equilibrado" | "rendimiento";
export type Impact = "alto" | "medio" | "bajo";

export interface GpuEntry {
  id: string;
  name: string;
  vendor: Vendor;
  score: number;
  vramGb: number;
  form: PartForm;
  signature: string;
}

export interface CpuEntry {
  id: string;
  name: string;
  vendor: CpuVendor;
  score: number;
  form: "desktop" | "laptop";
  signature: string;
}

export interface TierSpec {
  cpuNames: string[];
  gpuNames: string[];
  ramGb: number | null;
  vramGb: number | null;
  storageGb: number | null;
  wantsSsd: boolean;
  os: string | null;
  raw: string;
}

export interface ParsedRequirements {
  minimum: TierSpec | null;
  recommended: TierSpec | null;
}

export interface Tuning {
  upscaler: Upscaler;
  textureRelief: boolean;
  cpuRelief: boolean;
}

export interface EstimateAnchor {
  fps: number;
  preset: Preset;
  note: string;
}

export interface EstimateInput {
  cpuModel: string;
  gpuModel: string;
  ramGb: number;
  vramGb: number | null;
  /** La VRAM es memoria compartida con la RAM. No se usa para reprobar requisitos. */
  vramShared?: boolean;
  hasSsd: boolean;
  display?: Resolution | null;
  cpuCores?: number;
  cpuThreads?: number;
  cpuGhz?: number | null;
  cpuId?: string | null;
  gpuId?: string | null;
  requirementCpuId?: string | null;
  requirementGpuId?: string | null;
  requirements: ParsedRequirements;
  anchor?: EstimateAnchor | null;
  tuning?: Tuning;
}

export interface FpsCell {
  resolution: Resolution;
  preset: Preset;
  fps: number;
  low: number;
  high: number;
  vram: VramState;
}

export interface PartMatch {
  query: string;
  entryId: string | null;
  entryName: string | null;
  confidence: "exact" | "fuzzy" | "none" | "manual" | "approx";
  suggestions: { id: string; name: string }[];
}

export interface EstimateWarning {
  code: string;
  text: string;
}

export interface EstimateResult {
  ok: boolean;
  needsCpuPick: boolean;
  needsGpuPick: boolean;
  needsRequirementCpuPick: boolean;
  needsRequirementGpuPick: boolean;
  cpu: PartMatch;
  gpu: PartMatch;
  light: Light | null;
  tier: TierLabel | null;
  bottleneck: Bottleneck | null;
  suggested: (FpsCell & { label: string }) | null;
  cells: FpsCell[];
  warnings: EstimateWarning[];
  anchorNote: string;
  laptop: boolean;
  compared: {
    minCpu: string | null;
    minGpu: string | null;
    recCpu: string | null;
    recGpu: string | null;
    cpuRatio: number | null;
    gpuRatio: number | null;
  };
}

export interface Advice {
  id: string;
  title: string;
  detail: string;
  impact: Impact;
}

export interface SettingsPlan {
  mode: "upgrade" | "push" | "stuck";
  transition: string;
  before: { light: Light; fpsLabel: string; detail: string };
  after: { light: Light; fpsLabel: string; detail: string };
  settings: Advice[];
}

export interface HardwareProfile {
  cpu: {
    model: string;
    cores: number;
    threads: number;
    baseGhz: number | null;
    boostGhz: number | null;
  };
  gpus: {
    model: string;
    vramMb: number | null;
    dedicated: boolean;
    vendor: string;
  }[];
  primaryGpuIndex: number;
  ram: {
    totalGb: number;
    type: string | null;
    speedMhz: number | null;
  };
  disks: {
    name: string;
    kind: "NVMe" | "SSD" | "HDD";
    sizeGb: number;
  }[];
  displays: {
    label: string;
    width: number;
    height: number;
    refreshHz: number | null;
    primary: boolean;
  }[];
  os: {
    label: string;
    platform: string;
  };
  scannedAt: string;
}

export interface GameSummary {
  key: string;
  name: string;
  source: "bundled" | "steam";
  steamAppId?: number;
  image?: string;
}

export interface GameDetails {
  key: string;
  name: string;
  source: "bundled" | "steam";
  steamAppId?: number;
  image?: string;
  requirements: ParsedRequirements;
  rayTracing: boolean;
  anchor: EstimateAnchor;
  sourceLabel: string;
}

export interface HistoryEntry {
  id: string;
  gameKey: string;
  gameName: string;
  at: string;
  light: Light;
  tier: TierLabel;
  fpsLabel: string;
}

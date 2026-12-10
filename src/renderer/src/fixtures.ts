import type { HardwareProfile, HistoryEntry } from "@shared/types";

const os = { label: "Windows 11 Pro · build 26200", platform: "win32" };

export const PC_MID: HardwareProfile = {
  cpu: { model: "AMD Ryzen 5 5600", cores: 6, threads: 12, baseGhz: 3.5, boostGhz: 4.4 },
  gpus: [
    { model: "NVIDIA GeForce RTX 3060", vramMb: 12288, dedicated: true, vendor: "NVIDIA" },
    { model: "AMD Radeon Graphics", vramMb: 512, dedicated: false, vendor: "AMD" },
  ],
  primaryGpuIndex: 0,
  ram: { totalGb: 16, type: "DDR4", speedMhz: 3200 },
  disks: [
    { name: "WD Black SN770", kind: "NVMe", sizeGb: 512 },
    { name: "Seagate Barracuda", kind: "HDD", sizeGb: 2000 },
  ],
  displays: [{ label: "Monitor principal", width: 1920, height: 1080, refreshHz: 144, primary: true }],
  os,
  scannedAt: "2026-12-10T18:00:00.000Z",
};

export const PC_HIGH: HardwareProfile = {
  cpu: { model: "Intel Core i5-13600K", cores: 14, threads: 20, baseGhz: 3.5, boostGhz: 5.1 },
  gpus: [
    { model: "NVIDIA GeForce RTX 4070", vramMb: 12288, dedicated: true, vendor: "NVIDIA" },
    { model: "Intel UHD Graphics 770", vramMb: 128, dedicated: false, vendor: "Intel" },
  ],
  primaryGpuIndex: 0,
  ram: { totalGb: 32, type: "DDR5", speedMhz: 6000 },
  disks: [{ name: "Samsung SSD 990 PRO", kind: "NVMe", sizeGb: 1024 }],
  displays: [{ label: "Monitor principal", width: 2560, height: 1440, refreshHz: 165, primary: true }],
  os,
  scannedAt: "2026-12-10T18:00:00.000Z",
};

export const PC_YELLOW: HardwareProfile = {
  cpu: { model: "Intel Core i5-10400", cores: 6, threads: 12, baseGhz: 2.9, boostGhz: 4.3 },
  gpus: [{ model: "NVIDIA GeForce GTX 1660 Super", vramMb: 6144, dedicated: true, vendor: "NVIDIA" }],
  primaryGpuIndex: 0,
  ram: { totalGb: 16, type: "DDR4", speedMhz: 2666 },
  disks: [{ name: "Kingston A400", kind: "SSD", sizeGb: 480 }],
  displays: [{ label: "Monitor principal", width: 1920, height: 1080, refreshHz: 75, primary: true }],
  os: { label: "Windows 11 Home · build 26100", platform: "win32" },
  scannedAt: "2026-12-10T18:00:00.000Z",
};

export const PC_RED: HardwareProfile = {
  cpu: { model: "Intel Core i5-8400", cores: 6, threads: 6, baseGhz: 2.8, boostGhz: 4 },
  gpus: [{ model: "NVIDIA GeForce GTX 1050", vramMb: 2048, dedicated: true, vendor: "NVIDIA" }],
  primaryGpuIndex: 0,
  ram: { totalGb: 16, type: "DDR4", speedMhz: 2400 },
  disks: [{ name: "WD Blue", kind: "HDD", sizeGb: 1000 }],
  displays: [{ label: "Monitor principal", width: 1920, height: 1080, refreshHz: 60, primary: true }],
  os: { label: "Windows 10 Home · build 19045", platform: "win32" },
  scannedAt: "2026-12-10T18:00:00.000Z",
};

export const SAMPLE_HISTORY: HistoryEntry[] = [
  {
    id: "h-valorant",
    gameKey: "bundled:valorant",
    gameName: "Valorant",
    at: "2026-12-09T22:10:00.000Z",
    light: "verde",
    tier: "ultra",
    fpsLabel: "220–280 FPS",
  },
  {
    id: "h-elden",
    gameKey: "bundled:elden",
    gameName: "Elden Ring",
    at: "2026-12-08T19:40:00.000Z",
    light: "amarillo",
    tier: "minimo",
    fpsLabel: "42–56 FPS",
  },
];

export const PC_NOTEBOOK: HardwareProfile = {
  cpu: {
    model: "Intel Gen Intel® Core™ i3-1115G4",
    cores: 2,
    threads: 4,
    baseGhz: 3,
    boostGhz: 3,
  },
  gpus: [{ model: "Intel(R) UHD Graphics", vramMb: 128, dedicated: false, vendor: "Intel" }],
  primaryGpuIndex: 0,
  ram: { totalGb: 8, type: "DDR4", speedMhz: 3200 },
  disks: [{ name: "SSD interno", kind: "NVMe", sizeGb: 256 }],
  displays: [{ label: "Pantalla del notebook", width: 1920, height: 1080, refreshHz: 60, primary: true }],
  os: { label: "Windows 11 Home · build 26200", platform: "win32" },
  scannedAt: "2026-12-10T21:00:00.000Z",
};

export type PreviewMode = "scan" | "scanning" | "pc" | "verde" | "amarillo" | "rojo" | "notebook";

export function previewMode(): PreviewMode | null {
  const value = window.location.hash.replace(/^#\/?/, "");
  if (value === "preview/scan") return "scan";
  if (value === "preview/scanning") return "scanning";
  if (value === "preview/pc") return "pc";
  if (value === "preview/verde") return "verde";
  if (value === "preview/amarillo") return "amarillo";
  if (value === "preview/rojo") return "rojo";
  if (value === "preview/notebook") return "notebook";
  return null;
}

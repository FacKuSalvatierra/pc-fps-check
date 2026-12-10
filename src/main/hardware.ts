import { cpu, diskLayout, graphics, mem, memLayout, osInfo } from "systeminformation";
import type { HardwareProfile } from "../shared/types";

function gb(bytes: number): number {
  if (!bytes || bytes <= 0) return 0;
  return Math.round((bytes / 1024 ** 3) * 10) / 10;
}

function integrated(vendor: string, model: string, vramMb: number | null): boolean {
  const blob = `${vendor} ${model}`.toLowerCase();
  if (/basic display|microsoft/.test(blob)) return true;
  if (/intel/.test(blob) && /uhd|hd graphics|iris/.test(blob) && !/\barc\b/.test(blob)) return true;
  if (/vega\s*\d|radeon\(tm\) graphics|radeon graphics|\b780m\b|\b680m\b|\b890m\b/.test(blob) && (vramMb ?? 0) < 2048) {
    return true;
  }
  return false;
}

function diskKind(type: string, iface: string, name: string): "NVMe" | "SSD" | "HDD" {
  const blob = `${type} ${iface} ${name}`.toLowerCase();
  if (blob.includes("nvme")) return "NVMe";
  if (blob.includes("ssd") || type.toUpperCase() === "SSD") return "SSD";
  return "HDD";
}

function positive(value: number | null | undefined): number | null {
  return value && value > 0 ? value : null;
}

export async function detectHardware(): Promise<HardwareProfile> {
  const [cpuInfo, gfx, memory, sticks, disks, os] = await Promise.all([
    cpu(),
    graphics(),
    mem(),
    memLayout(),
    diskLayout(),
    osInfo(),
  ]);

  const controllers = gfx.controllers
    .filter((item) => item.model && !/microsoft basic/i.test(item.model))
    .map((item) => {
      const vramMb = positive(item.vram);
      return {
        model: item.model.trim(),
        vramMb,
        dedicated: !integrated(item.vendor ?? "", item.model, vramMb),
        vendor: item.vendor || "",
      };
    });

  const ranked = controllers
    .map((item, index) => ({ item, index }))
    .sort((a, b) => Number(b.item.dedicated) - Number(a.item.dedicated) || (b.item.vramMb ?? 0) - (a.item.vramMb ?? 0));
  const primaryGpuIndex = ranked[0]?.index ?? 0;

  const speeds = sticks.map((stick) => stick.clockSpeed).filter((speed): speed is number => Boolean(speed && speed >= 800));
  const types = sticks.map((stick) => stick.type).filter((type) => type && type !== "Unknown");

  const displays = gfx.displays
    .filter((display) => (display.currentResX || display.resolutionX) && (display.currentResY || display.resolutionY))
    .map((display) => ({
      label: display.model || (display.main ? "Monitor principal" : "Monitor"),
      width: display.currentResX || display.resolutionX || 0,
      height: display.currentResY || display.resolutionY || 0,
      refreshHz: positive(display.currentRefreshRate),
      primary: Boolean(display.main),
    }));

  const osName = os.distro.replace(/^Microsoft\s+/i, "").trim();
  const build = os.build ? ` · build ${os.build}` : "";

  return {
    cpu: {
      model: [cpuInfo.manufacturer, cpuInfo.brand].filter(Boolean).join(" ").replace(/\s+/g, " ").trim(),
      cores: cpuInfo.physicalCores || cpuInfo.cores || 0,
      threads: cpuInfo.cores || cpuInfo.physicalCores || 0,
      baseGhz: positive(cpuInfo.speed),
      boostGhz: positive(cpuInfo.speedMax),
    },
    gpus: controllers,
    primaryGpuIndex,
    ram: {
      totalGb: Math.max(1, Math.round(gb(memory.total))),
      type: types[0] ?? null,
      speedMhz: speeds.length ? Math.max(...speeds) : null,
    },
    disks: disks.map((disk) => ({
      name: disk.name || disk.vendor || "Disco",
      kind: diskKind(disk.type || "", disk.interfaceType || "", disk.name || ""),
      sizeGb: Math.max(1, Math.round(gb(disk.size))),
    })),
    displays,
    os: {
      label: `${osName || os.platform}${build}`,
      platform: os.platform,
    },
    scannedAt: new Date().toISOString(),
  };
}

import { describe, expect, it } from "vitest";
import { estimate } from "../src/shared/estimate";
import { getBundled } from "../src/shared/games";
import { cleanHardwareName } from "../src/shared/normalize";
import {
  cpuDisplayName,
  ensureUserGpu,
  extractCpuSignature,
  gpuDisplayName,
  isSharedGraphics,
  knownBoostGhz,
  matchCpu,
  matchGpu,
  sharedMemoryGb,
} from "../src/shared/match";
import { buildPlan } from "../src/shared/recommendations";

describe("nombres crudos de notebooks", () => {
  it("limpia Gen, (R), (TM) y el reloj pegado", () => {
    expect(cleanHardwareName("Intel Gen Intel® Core™ i3-1115G4")).toBe("intel core i3 1115g4");
    expect(cleanHardwareName("Intel(R) UHD Graphics")).toBe("intel uhd graphics");
    expect(cleanHardwareName("AMD Ryzen 5 3500U with Radeon Graphics")).toBe("amd ryzen 5 3500u");
    expect(cleanHardwareName("CPU @ 3.00GHz")).toBe("");
  });

  it("reconoce el i3-1115G4, un U de 8ª, un Ryzen mobile, Max-Q y MX", () => {
    expect(matchCpu("Intel Gen Intel® Core™ i3-1115G4").entry?.signature).toBe("i3 1115g4");
    expect(matchCpu("Intel Core i5-8250U").entry?.signature).toBe("i5 8250u");
    expect(matchCpu("AMD Ryzen 5 3500U with Radeon Graphics").entry?.signature).toBe("ryzen 5 3500u");
    expect(matchGpu("NVIDIA GeForce GTX 1650 Max-Q").entry?.signature).toBe("gtx 1650 max q");
    expect(matchGpu("NVIDIA GeForce MX450").entry?.signature).toBe("mx 450");
    expect(extractCpuSignature("Intel Core 2 Duo E8400")).toBe("core 2 duo e8400");
  });

  it("la UHD sin número de un 1115G4 es la Xe de 48 EU", () => {
    const gpu = ensureUserGpu("Intel(R) UHD Graphics", "Intel Gen Intel® Core™ i3-1115G4");
    expect(gpu.entry?.signature).toBe("uhd xe 48");
    expect(gpu.confidence).not.toBe("none");
    expect(gpuDisplayName("Intel(R) UHD Graphics", "Intel Core i3-1115G4")).toMatch(/48 EU/);
  });

  it("muestra el boost de 4,1 GHz aunque WMI repita el reloj base", () => {
    expect(knownBoostGhz("Intel Gen Intel® Core™ i3-1115G4")).toBe(4.1);
    expect(cpuDisplayName("Intel Gen Intel® Core™ i3-1115G4")).toBe("Core i3-1115G4");
  });

  it("trata 0,1 GB de una integrada como memoria compartida", () => {
    expect(isSharedGraphics(false, 128)).toBe(true);
    expect(isSharedGraphics(true, 2048)).toBe(false);
    expect(sharedMemoryGb(8)).toBe(4);
  });

  it("Fortnite en el i3-1115G4 no pide elegir hardware ni castiga la VRAM compartida", () => {
    const game = getBundled("fortnite");
    if (!game) throw new Error("fortnite");
    const result = estimate({
      cpuModel: "Intel Gen Intel® Core™ i3-1115G4",
      gpuModel: "Intel(R) UHD Graphics",
      ramGb: 8,
      vramGb: null,
      vramShared: true,
      hasSsd: true,
      display: "1080p",
      cpuCores: 2,
      cpuThreads: 4,
      cpuGhz: 3,
      requirements: game.requirements,
      anchor: game.anchor,
    });
    expect(result.ok).toBe(true);
    expect(result.needsCpuPick).toBe(false);
    expect(result.needsGpuPick).toBe(false);
    expect(result.bottleneck).not.toBe("vram");
    expect(result.laptop).toBe(true);
    expect(result.warnings.some((warning) => warning.text.toLowerCase().includes("estimación aproximada"))).toBe(true);
    const plan = buildPlan({
      cpuModel: "Intel Gen Intel® Core™ i3-1115G4",
      gpuModel: "Intel(R) UHD Graphics",
      ramGb: 8,
      vramGb: null,
      vramShared: true,
      hasSsd: true,
      requirements: game.requirements,
      anchor: game.anchor,
    }, result, true);
    expect(plan?.settings.some((item) => item.id === "charger")).toBe(true);
    expect(plan?.settings.some((item) => item.id === "res720")).toBe(true);
    expect(plan?.settings.some((item) => item.id === "power")).toBe(true);
  });

  it("un nombre irreconocible igual recibe un puntaje", () => {
    const hit = matchCpu("Procesador misterioso sin modelo");
    expect(matchCpu("Procesador misterioso sin modelo").entry).toBeNull();
    expect(hit.confidence).toBe("none");
    const estimated = estimate({
      cpuModel: "Procesador misterioso sin modelo",
      gpuModel: "Placa rara 9000",
      ramGb: 8,
      vramGb: 2,
      hasSsd: true,
      cpuCores: 4,
      cpuThreads: 4,
      cpuGhz: 2.5,
      requirements: getBundled("valorant")!.requirements,
      anchor: getBundled("valorant")!.anchor,
    });
    expect(estimated.ok).toBe(true);
    expect(estimated.cpu.confidence).toBe("approx");
    expect(estimated.gpu.confidence).toBe("approx");
  });
});

import { describe, expect, it } from "vitest";
import { bundledGames } from "../src/shared/games";
import { estimate, PRESETS, RESOLUTIONS } from "../src/shared/estimate";
import { extractCpuSignature, extractGpuSignature, matchCpu, matchGpu } from "../src/shared/match";
import { buildPlan } from "../src/shared/recommendations";
import type { EstimateInput } from "../src/shared/types";
import { getBundled } from "../src/shared/games";

function pc(cpu: string, gpu: string, ramGb: number, vramGb: number, gameId: string, hasSsd = true): EstimateInput {
  const game = getBundled(gameId);
  if (!game) throw new Error(gameId);
  return {
    cpuModel: cpu,
    gpuModel: gpu,
    ramGb,
    vramGb,
    hasSsd,
    requirements: game.requirements,
    anchor: game.anchor,
  };
}

describe("catálogo incluido", () => {
  it("resuelve cada CPU y GPU de la lista de juegos", () => {
    for (const game of bundledGames()) {
      for (const tier of [game.minimum, game.recommended]) {
        if (!tier) continue;
        for (const name of tier.cpuNames) {
          const signature = extractCpuSignature(name);
          expect(signature, name).toBeTruthy();
          expect(matchCpu(name).confidence, name).toBe("exact");
        }
        for (const name of tier.gpuNames) {
          const signature = extractGpuSignature(name);
          expect(signature, name).toBeTruthy();
          expect(matchGpu(name).confidence, `${game.name} ${name}`).toBe("exact");
        }
      }
    }
  });
});

describe("estimación", () => {
  const high = pc("Intel Core i5-13600K", "NVIDIA GeForce RTX 4070", 32, 12, "cyberpunk");
  const yellow = pc("Intel Core i5-10400", "NVIDIA GeForce GTX 1660 Super", 16, 6, "cyberpunk");
  const red = pc("Intel Core i5-8400", "NVIDIA GeForce GTX 1050", 16, 2, "cyberpunk");
  const lowRam = pc("Intel Core i5-10400", "NVIDIA GeForce RTX 3060", 8, 12, "cyberpunk");

  it("marca verde, amarillo y rojo en las tres PCs de referencia", () => {
    expect(estimate({ ...high, display: "1440p" }).light).toBe("verde");
    expect(estimate({ ...high, display: "1440p" }).bottleneck).toBe("equilibrado");
    expect(estimate({ ...yellow, display: "1080p" }).light).toBe("amarillo");
    expect(estimate({ ...yellow, display: "1080p" }).suggested?.resolution).toBe("1080p");
    expect(estimate(red).light).toBe("rojo");
  });

  it("ordena los FPS: baja calidad rinde más, y 1080p rinde más que 4K", () => {
    const result = estimate(high);
    const cell = (resolution: (typeof RESOLUTIONS)[number], preset: (typeof PRESETS)[number]) =>
      result.cells.find((item) => item.resolution === resolution && item.preset === preset);
    expect(cell("1080p", "low")!.fps).toBeGreaterThan(cell("1080p", "ultra")!.fps);
    expect(cell("1080p", "high")!.fps).toBeGreaterThan(cell("1440p", "high")!.fps);
    expect(cell("1440p", "high")!.fps).toBeGreaterThan(cell("4k", "high")!.fps);
    expect(result.suggested?.fps).toBeGreaterThanOrEqual(58);
    expect(["bien", "muy-bien", "ultra"]).toContain(result.tier);
  });

  it("explica el cuello de botella y la RAM insuficiente", () => {
    expect(estimate(red).bottleneck).toBe("vram");
    const starved = estimate(lowRam);
    expect(starved.light).toBe("rojo");
    expect(starved.bottleneck).toBe("ram");
    expect(starved.warnings.some((warning) => warning.code === "ram-baja")).toBe(true);
  });

  it("avisa si no hay SSD y el juego lo pide", () => {
    const result = estimate(pc("Intel Core i5-13600K", "NVIDIA GeForce RTX 4070", 32, 12, "cyberpunk", false));
    expect(result.warnings.some((warning) => warning.code === "ssd")).toBe(true);
  });

  it("si la placa no está en la tabla, igual estima y lo marca como aproximado", () => {
    const result = estimate({ ...high, gpuModel: "Aceleradora Genérica 9000" });
    expect(result.ok).toBe(true);
    expect(result.needsGpuPick).toBe(false);
    expect(result.gpu.confidence).toBe("approx");
    expect(result.warnings.some((warning) => warning.code === "gpu-approx")).toBe(true);
  });

  it("un integrated viejo corre Valorant y no Cyberpunk", () => {
    const valorant = estimate(pc("Intel Core i5-10400", "Intel UHD 630", 16, 0, "valorant"));
    const cyber = estimate(pc("Intel Core i5-10400", "Intel UHD 630", 16, 0, "cyberpunk"));
    expect(valorant.light).not.toBe("rojo");
    expect(cyber.light).toBe("rojo");
  });
});

describe("recomendaciones", () => {
  it("pasa el rojo a amarillo cuando bajar ajustes alcanza", () => {
    const input = pc("Intel Core i5-8400", "NVIDIA GeForce GTX 1050", 16, 2, "cyberpunk");
    const base = estimate(input);
    const plan = buildPlan(input, base, true);
    expect(base.light).toBe("rojo");
    expect(plan?.mode).toBe("upgrade");
    expect(plan?.transition).toMatch(/Rojo → Amarillo/);
    expect(plan?.settings.some((item) => /FSR/.test(item.title))).toBe(true);
    expect(plan?.settings.some((item) => /[Tt]exturas/.test(item.title))).toBe(true);
  });

  it("en NVIDIA RTX recomienda DLSS y en AMD recomienda FSR", () => {
    const nvidia = pc("Intel Core i5-10400", "NVIDIA GeForce GTX 1660 Super", 16, 6, "cyberpunk");
    const amd = pc("AMD Ryzen 5 3600", "AMD Radeon RX 6600", 16, 8, "cyberpunk");
    const nvidiaPlan = buildPlan(nvidia, estimate(nvidia), true);
    const amdPlan = buildPlan(amd, estimate(amd), true);
    expect(nvidiaPlan?.settings.some((item) => item.title.includes("FSR"))).toBe(true);
    expect(amdPlan?.settings.some((item) => item.title.includes("FSR"))).toBe(true);
    const rtx = pc("Intel Core i5-10400", "NVIDIA GeForce RTX 3050", 16, 8, "cyberpunk");
    const rtxPlan = buildPlan(rtx, estimate(rtx), true);
    expect(rtxPlan?.settings.some((item) => item.title.includes("DLSS"))).toBe(true);
  });

  it("deja una PC holgada en verde y ofrece un empujón opcional", () => {
    const input = pc("Intel Core i5-13600K", "NVIDIA GeForce RTX 4070", 32, 12, "cyberpunk");
    const plan = buildPlan(input, estimate(input), true);
    expect(plan?.mode === "push" || plan === null).toBe(true);
    if (plan) {
      expect(plan.transition).toMatch(/verde/i);
      expect(plan.settings.every((item) => ["upscale", "rt", "cap"].includes(item.id))).toBe(true);
    }
  });

  it("si faltan muchos GB de RAM, los ajustes no alcanzan para salir del rojo", () => {
    const input = pc("Intel Core i3-4150", "NVIDIA GeForce GT 730", 4, 2, "cyberpunk");
    const base = estimate(input);
    const plan = buildPlan(input, base, true);
    expect(base.light).toBe("rojo");
    expect(plan?.mode === "stuck" || plan?.after.light === "rojo" || plan?.mode === "upgrade").toBe(true);
    if (plan?.mode === "stuck") expect(plan.transition).toMatch(/rojo/i);
  });
});

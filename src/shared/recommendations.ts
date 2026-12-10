import { estimate, fpsLabel } from "./estimate";
import type {
  Advice,
  Bottleneck,
  EstimateInput,
  EstimateResult,
  Light,
  SettingsPlan,
  Tuning,
  Vendor,
} from "./types";

const PACKAGES: Tuning[] = [
  { upscaler: "calidad", textureRelief: false, cpuRelief: false },
  { upscaler: "calidad", textureRelief: true, cpuRelief: true },
  { upscaler: "equilibrado", textureRelief: true, cpuRelief: true },
  { upscaler: "rendimiento", textureRelief: true, cpuRelief: true },
];

const LIGHT_RANK: Record<Light, number> = { rojo: 0, amarillo: 1, verde: 2 };
const LIGHT_NAME: Record<Light, string> = { rojo: "Rojo", amarillo: "Amarillo", verde: "Verde" };

export function upscalerName(vendor: Vendor | undefined, gpuName: string): { name: string; detail: string } {
  if (vendor === "nvidia" || /geforce|rtx|gtx/i.test(gpuName)) {
    if (/\brtx\b/i.test(gpuName)) {
      return {
        name: "DLSS",
        detail: "En una RTX, DLSS en calidad suele sumar FPS sin que se note mucho.",
      };
    }
    return {
      name: "FSR",
      detail: "Las GTX no tienen DLSS. FSR es el escalado que podés activar igual.",
    };
  }
  if (vendor === "intel" || /arc|intel/i.test(gpuName)) {
    return {
      name: "XeSS",
      detail: "XeSS es el escalado de Intel. Si el juego no lo trae, FSR también sirve.",
    };
  }
  return {
    name: "FSR",
    detail: "FSR anda en AMD y en la mayoría de los juegos actuales.",
  };
}

function snapshot(result: EstimateResult): { light: Light; fpsLabel: string; detail: string } {
  const light = result.light ?? "rojo";
  const cell = result.suggested;
  return {
    light,
    fpsLabel: cell ? fpsLabel(cell) : "—",
    detail: cell ? cell.label : "1080p",
  };
}

function transition(before: Light, after: Light, mode: SettingsPlan["mode"]): string {
  if (mode === "stuck") return "Sigue en rojo incluso con estos ajustes";
  if (mode === "push") return "Seguís en verde, con más FPS";
  return `${LIGHT_NAME[before]} → ${LIGHT_NAME[after]} con estos ajustes`;
}

function heroFps(result: EstimateResult): number {
  return result.suggested?.fps ?? 0;
}

export function buildSettings(
  tuning: Tuning,
  result: EstimateResult,
  input: EstimateInput,
  rayTracing: boolean,
): Advice[] {
  const vendor = result.gpu.entryId?.startsWith("nvidia")
    ? "nvidia"
    : result.gpu.entryId?.startsWith("amd")
      ? "amd"
      : result.gpu.entryId?.startsWith("intel")
        ? "intel"
        : undefined;
  const gpuName = result.gpu.entryName ?? input.gpuModel;
  const scaler = upscalerName(vendor, gpuName);
  const bottleneck: Bottleneck = result.bottleneck ?? "gpu";
  const settings: Advice[] = [];
  const upscalerLabel = tuning.upscaler === "rendimiento"
    ? "rendimiento"
    : tuning.upscaler === "equilibrado"
      ? "equilibrado"
      : "calidad";

  if (tuning.upscaler !== "off") {
    settings.push({
      id: "upscale",
      title: `Activá ${scaler.name} en ${upscalerLabel}`,
      detail: scaler.detail,
      impact: tuning.upscaler === "calidad" ? "medio" : "alto",
    });
  }

  if (tuning.textureRelief || bottleneck === "vram" || (input.vramGb != null && input.vramGb <= 6)) {
    const low = input.vramGb != null && input.vramGb <= 4;
    settings.push({
      id: "textures",
      title: low ? "Texturas al mínimo" : "Texturas en medio",
      detail: low
        ? "Con poca VRAM las texturas altas se convierten en tirones, no en mejor imagen."
        : "Bajar un escalón las texturas alivia la VRAM y casi no se nota en movimiento.",
      impact: bottleneck === "vram" || low ? "alto" : "medio",
    });
  }

  if (bottleneck !== "cpu") {
    settings.push({
      id: "shadows",
      title: "Sombras en bajo, o desactivadas",
      detail: "Las sombras son de lo que más come GPU. En bajo el juego sigue leyéndose bien.",
      impact: "medio",
    });
    settings.push({
      id: "fog",
      title: "Desactivá niebla, nubes y efectos volumétricos",
      detail: "El volumétrico se come FPS en escenas abiertas y aporta poco al gameplay.",
      impact: "medio",
    });
    settings.push({
      id: "aa",
      title: "Antialiasing en FXAA, o apagado si ya usás escalado",
      detail: "Con DLSS, FSR o XeSS el antialiasing pesado queda de más.",
      impact: "bajo",
    });
  }

  if (rayTracing) {
    settings.push({
      id: "rt",
      title: "Dejá el ray tracing desactivado",
      detail: "Esta estimación ya asume que está apagado. Prenderlo puede bajar 25–40% los FPS.",
      impact: "alto",
    });
  }

  if (bottleneck === "cpu" || tuning.cpuRelief) {
    settings.push({
      id: "draw",
      title: "Bajá la distancia de dibujado y el detalle de objetos",
        detail: bottleneck === "cpu"
          ? "Eso alivia al procesador. En una de escritorio, bajar la resolución casi no lo ayuda."
          : "Si el juego también está justo de CPU, menos distancia de dibujado lo alivia.",
      impact: bottleneck === "cpu" ? "alto" : "medio",
    });
    settings.push({
      id: "cap",
      title: "Poné un tope de FPS en 60, o en los Hz de tu monitor",
      detail: "Un tope evita que el CPU quede al 100% y que el frametime se vuelva irregular.",
      impact: "medio",
    });
  }

  const minRam = input.requirements.minimum?.ramGb;
  if (bottleneck === "ram" || (minRam != null && input.ramGb < minRam)) {
    settings.push({
      id: "ram",
      title: "Cerrá el navegador, Discord y todo lo que no sea el juego",
      detail: "No multiplica los FPS, pero libera RAM y corta los tirones cuando Windows empieza a paginar.",
      impact: "alto",
    });
  }

  if (result.light !== "verde" && result.suggested?.resolution !== "1080p") {
    settings.push({
      id: "resolution",
      title: "Jugá en 1080p",
      detail: "Si el monitor es 1440p o 4K, forzá 1080p en el juego o usá el escalado para no renderizar tantos píxeles.",
      impact: "alto",
    });
  }

  if (result.laptop) {
    settings.unshift(
      {
        id: "charger",
        title: "Conectá el cargador",
        detail: "Con batería la notebook baja los relojes de la CPU y de la gráfica. Jugá enchufado.",
        impact: "alto",
      },
      {
        id: "power",
        title: "Plan de energía: Alto rendimiento",
        detail: "En Windows dejá el plan en Alto rendimiento y desactivá el ahorro de batería mientras jugás.",
        impact: "medio",
      },
      {
        id: "res720",
        title: "Bajá la resolución a 720p",
        detail: "En una notebook, 1080p suele ser demasiado. 720p en bajo es lo que más FPS devuelve.",
        impact: "alto",
      },
    );
  }

  return settings;
}

export function buildPlan(input: EstimateInput, base: EstimateResult, rayTracing: boolean): SettingsPlan | null {
  if (!base.ok || !base.light || !base.suggested) return null;

  let upgrade: { tuning: Tuning; result: EstimateResult } | null = null;
  for (const tuning of PACKAGES) {
    const next = estimate({ ...input, tuning });
    if (!next.ok || !next.light) continue;
    if (!upgrade || LIGHT_RANK[next.light] > LIGHT_RANK[upgrade.result.light ?? "rojo"]) {
      if (LIGHT_RANK[next.light] > LIGHT_RANK[base.light]) upgrade = { tuning, result: next };
    }
    if (upgrade?.result.light === "verde") break;
  }

  if (upgrade?.result.light) {
    return {
      mode: "upgrade",
      transition: transition(base.light, upgrade.result.light, "upgrade"),
      before: snapshot(base),
      after: snapshot(upgrade.result),
      settings: buildSettings(upgrade.tuning, base, input, rayTracing),
    };
  }

  if (base.light === "verde") {
    const tuning = PACKAGES[0] ?? { upscaler: "calidad" as const, textureRelief: false, cpuRelief: false };
    const next = estimate({ ...input, tuning });
    const picture = (value: EstimateResult) => {
      if (!value.suggested) return 0;
      const resolution = value.suggested.resolution === "4k" ? 3 : value.suggested.resolution === "1440p" ? 2 : 1;
      const preset = { low: 1, medium: 2, high: 3, ultra: 4 }[value.suggested.preset];
      return resolution * 10 + preset;
    };
    const moreFps = next.ok && heroFps(next) >= heroFps(base) + 6;
    const sharper = next.ok && picture(next) > picture(base) && heroFps(next) >= heroFps(base) - 4;
    if (next.ok && next.light && (moreFps || sharper)) {
      const mild = buildSettings(tuning, base, input, rayTracing).filter((item) => item.id === "upscale" || item.id === "rt" || item.id === "cap");
      const gained = heroFps(next) >= heroFps(base) + 4;
      return {
        mode: "push",
        transition: gained ? "Seguís en verde, con más FPS" : "Seguís en verde, y podés subir un escalón de calidad",
        before: snapshot(base),
        after: snapshot(next),
        settings: mild,
      };
    }
    return null;
  }

  if (base.light === "amarillo") {
    let chosen: { tuning: Tuning; result: EstimateResult } | null = null;
    for (const tuning of PACKAGES) {
      const next = estimate({ ...input, tuning });
      if (next.ok && heroFps(next) >= heroFps(base) + 8) {
        chosen = { tuning, result: next };
        break;
      }
    }
    const fallbackTuning = PACKAGES[1] ?? PACKAGES[0];
    if (!chosen && fallbackTuning) {
      const next = estimate({ ...input, tuning: fallbackTuning });
      if (next.ok) chosen = { tuning: fallbackTuning, result: next };
    }
    if (chosen?.result.light) {
      return {
        mode: "push",
        transition: "Seguís en amarillo. Con estos ajustes ganás aire, sin llegar al verde",
        before: snapshot(base),
        after: snapshot(chosen.result),
        settings: buildSettings(chosen.tuning, base, input, rayTracing),
      };
    }
  }

  const aggressive = PACKAGES[PACKAGES.length - 1];
  if (!aggressive || base.light !== "rojo") return null;
  const next = estimate({ ...input, tuning: aggressive });
  if (!next.ok || !next.light) return null;
  return {
    mode: "stuck",
    transition: transition(base.light, next.light, "stuck"),
    before: snapshot(base),
    after: snapshot(next),
    settings: buildSettings(aggressive, base, input, rayTracing),
  };
}

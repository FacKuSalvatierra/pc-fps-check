import { describe, expect, it } from "vitest";
import { extractCpuSignature, extractGpuSignature, matchCpu, matchGpu } from "../src/shared/match";

describe("match de hardware", () => {
  it("distingue la RTX 3060 de escritorio, la de 8 GB y la laptop", () => {
    expect(extractGpuSignature("NVIDIA GeForce RTX 3060")).toBe("rtx 3060");
    expect(matchGpu("NVIDIA GeForce RTX 3060").entry?.name).toBe("GeForce RTX 3060");
    expect(matchGpu("NVIDIA GeForce RTX 3060 Laptop GPU").entry?.form).toBe("laptop");
    expect(matchGpu("RTX 3060 8GB").entry?.signature).toBe("rtx 3060 8gb");
    expect(matchGpu("RTX 3060 Ti").entry?.signature).toBe("rtx 3060 ti");
  });

  it("no cambia el número de modelo por uno parecido", () => {
    const fuzzy = matchGpu("NVIDIA GeForce RTX 306");
    expect(fuzzy.confidence).not.toBe("exact");
    expect(fuzzy.entry).toBeNull();
    expect(fuzzy.suggestions.some((item) => item.signature.startsWith("rtx 306"))).toBe(true);
  });

  it("aproxima un sufijo si el número de modelo coincide", () => {
    const hit = matchGpu("AMD Radeon RX 6700 XTX");
    expect(hit.confidence).toBe("fuzzy");
    expect(hit.entry?.signature).toBe("rx 6700 xt");
  });

  it("lee CPUs de Intel y AMD, con y sin sufijo", () => {
    expect(extractCpuSignature("Intel® Core™ i5-12400F")).toBe("i5 12400f");
    expect(matchCpu("AMD Ryzen 7 7800X3D").entry?.signature).toBe("ryzen 7 7800x3d");
    expect(matchCpu("Intel Core i7-12700").entry?.signature).toBe("i7 12700");
    expect(matchCpu("Intel Core i7-12700K").entry?.signature).not.toBe("i7 12700");
    expect(matchCpu("AMD Athlon 200GE").entry?.signature).toBe("athlon 200ge");
  });

  it("respeta una elección manual", () => {
    const hit = matchGpu("placa desconocida XYZ", "nvidia-rtx-4070");
    expect(hit.confidence).toBe("manual");
    expect(hit.entry?.name).toBe("GeForce RTX 4070");
  });
});

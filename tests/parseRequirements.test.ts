import { describe, expect, it } from "vitest";
import { parseRequirements, parseTier, splitAlternatives } from "../src/shared/parseRequirements";

const CYBERPUNK_ES = `<strong>Mínimo:</strong><br><ul class="bb_ul"><li>Requiere un procesador y un sistema operativo de 64 bits<br></li><li><strong>SO:</strong> 64-bit Windows 10<br></li><li><strong>Procesador:</strong> Core i7-6700 or Ryzen 5 1600<br></li><li><strong>Memoria:</strong> 12 GB de RAM<br></li><li><strong>Gráficos:</strong> GeForce GTX 1060 6GB or Radeon RX 580 8GB or Arc A380<br></li><li><strong>DirectX:</strong> Versión 12<br></li><li><strong>Almacenamiento:</strong> 70 GB de espacio disponible<br></li><li><strong>Notas adicionales:</strong> SSD required.</li></ul>`;

const CYBERPUNK_EN_REC = `<strong>Recommended:</strong><br><ul><li><strong>OS:</strong> Windows 10<br></li><li><strong>Processor:</strong> Intel Core i7-12700 or AMD Ryzen 7 7800X3D<br></li><li><strong>Memory:</strong> 16 GB RAM<br></li><li><strong>Graphics:</strong> NVIDIA GeForce RTX 2060 SUPER / AMD Radeon RX 5700 XT / Intel Arc A770<br></li><li><strong>Storage:</strong> 70 GB available space</li></ul>`;

const CS2_MIN = `<strong>Minimum:</strong><br><ul><li><strong>OS:</strong> Windows® 10</li><li><strong>Processor:</strong> 4 hardware CPU threads - Intel® Core™ i5 750 or higher</li><li><strong>Memory:</strong> 8 GB RAM</li><li><strong>Graphics:</strong> Video card must be 1 GB or more and should be a DirectX 11-compatible with support for Shader Model 5.0</li><li><strong>Storage:</strong> 85 GB available space</li></ul>`;

describe("parseRequirements", () => {
  it("lee la ficha en español de Cyberpunk", () => {
    const tier = parseTier(CYBERPUNK_ES);
    expect(tier).not.toBeNull();
    expect(tier?.ramGb).toBe(12);
    expect(tier?.storageGb).toBe(70);
    expect(tier?.vramGb).toBe(6);
    expect(tier?.wantsSsd).toBe(true);
    expect(tier?.os).toMatch(/Windows 10/);
    expect(tier?.cpuNames).toEqual(["Core i7-6700", "Ryzen 5 1600"]);
    expect(tier?.gpuNames).toEqual(["GeForce GTX 1060 6GB", "Radeon RX 580 8GB", "Arc A380"]);
  });

  it("lee recomendados en inglés separados por barras", () => {
    const parsed = parseRequirements(null, CYBERPUNK_EN_REC);
    expect(parsed.minimum).toBeNull();
    expect(parsed.recommended?.ramGb).toBe(16);
    expect(parsed.recommended?.cpuNames).toHaveLength(2);
    expect(parsed.recommended?.gpuNames).toHaveLength(3);
    expect(parsed.recommended?.wantsSsd).toBe(false);
  });

  it("si la placa es genérica, se queda con la VRAM y no inventa un modelo", () => {
    const tier = parseTier(CS2_MIN);
    expect(tier?.cpuNames[0]).toMatch(/i5 750|i5-750/);
    expect(tier?.gpuNames).toEqual([]);
    expect(tier?.vramGb).toBe(1);
    expect(tier?.ramGb).toBe(8);
    expect(tier?.storageGb).toBe(85);
  });

  it("ignora vacío, arrays y texto sin campos", () => {
    expect(parseTier("")).toBeNull();
    expect(parseTier([])).toBeNull();
    expect(parseTier("hola")).toBeNull();
    expect(parseRequirements([], {})).toEqual({ minimum: null, recommended: null });
  });

  it("parte alternativas en or, o, coma y barra", () => {
    expect(splitAlternatives("GTX 1060 or RX 580 o Arc A380")).toHaveLength(3);
    expect(splitAlternatives("GTX 970, RX 470 / Arc A380")).toHaveLength(3);
  });

  it("convierte almacenamiento en TB", () => {
    const tier = parseTier("<li><strong>Storage:</strong> 1.5 TB available space</li><li><strong>Memory:</strong> 16 GB RAM</li><li><strong>Processor:</strong> Intel Core i5-12400</li>");
    expect(tier?.storageGb).toBe(1536);
    expect(tier?.cpuNames[0]).toMatch(/i5-12400/);
  });
});

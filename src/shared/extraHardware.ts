import type { CpuEntry, CpuVendor, GpuEntry, PartForm, Vendor } from "./types";

export const CPU_BOOST: Record<string, number> = {
  "i3 1115g4": 4.1,
  "i5 8250u": 3.4,
  "i5 1135g7": 4.2,
  "i7 1165g7": 4.7,
  "i7 11800h": 4.6,
  "ryzen 5 3500u": 3.7,
  "ryzen 7 4800h": 4.2,
  "ryzen 7 5800h": 4.4,
};

function gpu(vendor: Vendor, signature: string, name: string, score: number, vramGb: number, form: PartForm = vramGb === 0 ? "igpu" : "desktop"): GpuEntry {
  return { id: `${vendor}-${signature.replace(/\s+/g, "-")}`, name, vendor, score, vramGb, form, signature };
}

function cpu(vendor: CpuVendor, signature: string, name: string, score: number, form: "desktop" | "laptop" = "desktop"): CpuEntry {
  return { id: `${vendor}-${signature.replace(/\s+/g, "-")}`, name, vendor, score, form, signature };
}

const intelGenScore: Record<number, number> = {
  1: 18, 2: 30, 3: 38, 4: 48, 5: 52, 6: 58, 7: 66, 8: 80, 9: 90, 10: 102, 11: 122, 12: 155, 13: 175, 14: 188,
};

const tierMul: Record<string, number> = { i3: 0.72, i5: 1, i7: 1.18, i9: 1.32 };
const mobileMul: Record<string, number> = { u: 0.74, h: 0.9, hq: 0.86, g1: 0.62, g4: 0.7, g7: 0.82, p: 0.84 };

function intelModel(gen: number, tier: string, suffix: string): string {
  const base = tier === "i3" ? 100 : tier === "i5" ? 200 : tier === "i7" ? 400 : 900;
  if (gen >= 10) {
    const num = gen * 100 + Math.round(base / 10);
    return `${num}${suffix}`;
  }
  return `${gen}${base}${suffix}`;
}

const generatedCpus: CpuEntry[] = [];
for (const gen of [4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14]) {
  for (const tier of ["i3", "i5", "i7"] as const) {
    for (const suffix of ["u", "h", "hq", "g1", "g4", "g7", "p"] as const) {
      if (gen < 10 && (suffix === "g1" || suffix === "g4" || suffix === "g7" || suffix === "p")) continue;
      if (gen < 8 && suffix === "hq") continue;
      const number = intelModel(gen, tier, suffix);
      const signature = `${tier} ${number}`;
      const score = Math.max(8, Math.round((intelGenScore[gen] ?? 40) * (tierMul[tier] ?? 1) * (mobileMul[suffix] ?? 0.8)));
      generatedCpus.push(cpu("intel", signature, `Core ${tier.toUpperCase()}-${number.toUpperCase()}`, score, "laptop"));
    }
  }
}

const ryzenBase: Record<number, number> = { 2: 55, 3: 72, 4: 95, 5: 125, 6: 145, 7: 168, 8: 180 };
const ryzenTier: Record<number, number> = { 3: 0.75, 5: 1, 7: 1.15, 9: 1.25 };
const ryzenSuffix: Record<string, number> = { u: 0.74, h: 0.95, hs: 0.92, hx: 1 };
const generatedRyzen: CpuEntry[] = [];
for (const series of [2, 3, 4, 5, 6, 7, 8]) {
  for (const tier of [3, 5, 7, 9]) {
    for (const suffix of ["u", "h", "hs", "hx"]) {
      const num = series * 1000 + (tier === 3 ? 200 : tier === 5 ? 500 : tier === 7 ? 800 : 900);
      const signature = `ryzen ${tier} ${num}${suffix}`;
      const score = Math.max(12, Math.round((ryzenBase[series] ?? 60) * (ryzenTier[tier] ?? 1) * (ryzenSuffix[suffix] ?? 0.8)));
      generatedRyzen.push(cpu("amd", signature, `Ryzen ${tier} ${num}${suffix.toUpperCase()}`, score, "laptop"));
    }
  }
}

export const EXTRA_CPUS: CpuEntry[] = [
  cpu("intel", "i3 1115g4", "Core i3-1115G4", 58, "laptop"),
  cpu("intel", "i5 1135g7", "Core i5-1135G7", 78, "laptop"),
  cpu("intel", "i7 1165g7", "Core i7-1165G7", 88, "laptop"),
  cpu("intel", "i5 10210u", "Core i5-10210U", 70, "laptop"),
  cpu("intel", "i7 8750h", "Core i7-8750H", 86, "laptop"),
  cpu("intel", "i7 7700hq", "Core i7-7700HQ", 72, "laptop"),
  cpu("intel", "i5 1240p", "Core i5-1240P", 128, "laptop"),
  cpu("intel", "i5 7200u", "Core i5-7200U", 46, "laptop"),
  cpu("amd", "ryzen 5 3500u", "Ryzen 5 3500U", 54, "laptop"),
  cpu("amd", "ryzen 7 4800h", "Ryzen 7 4800H", 108, "laptop"),
  cpu("intel", "core 2 duo e8400", "Core 2 Duo E8400", 12),
  cpu("intel", "core 2 quad q6600", "Core 2 Quad Q6600", 14),
  cpu("intel", "pentium g5400", "Pentium Gold G5400", 42),
  cpu("intel", "celeron g5900", "Celeron G5900", 28),
  cpu("amd", "phenom ii x4 955", "Phenom II X4 955", 16),
  cpu("amd", "athlon 3000g", "Athlon 3000G", 36),
  ...generatedCpus,
  ...generatedRyzen,
];

const oldNvidia: Array<[string, string, number, number]> = [
  ["gtx 450", "GeForce GTX 450", 14, 1],
  ["gtx 460", "GeForce GTX 460", 18, 1],
  ["gtx 550 ti", "GeForce GTX 550 Ti", 16, 1],
  ["gtx 560", "GeForce GTX 560", 20, 1],
  ["gtx 650", "GeForce GTX 650", 18, 1],
  ["gtx 750", "GeForce GTX 750", 26, 2],
  ["gtx 780", "GeForce GTX 780", 48, 3],
  ["gtx 960m", "GeForce GTX 960M", 32, 2],
  ["gtx 970m", "GeForce GTX 970M", 42, 3],
  ["gtx 980m", "GeForce GTX 980M", 55, 4],
  ["gtx 1050m", "GeForce GTX 1050 Mobile", 36, 2],
  ["gtx 1050 ti max q", "GeForce GTX 1050 Ti Max-Q", 40, 4],
  ["gtx 1650 max q", "GeForce GTX 1650 Max-Q", 48, 4],
  ["gtx 1650 ti max q", "GeForce GTX 1650 Ti Max-Q", 52, 4],
  ["gtx 1660 ti max q", "GeForce GTX 1660 Ti Max-Q", 78, 6],
  ["mx 110", "GeForce MX110", 18, 2],
  ["mx 130", "GeForce MX130", 22, 2],
  ["mx 150", "GeForce MX150", 30, 2],
  ["mx 230", "GeForce MX230", 28, 2],
  ["mx 250", "GeForce MX250", 34, 2],
  ["mx 330", "GeForce MX330", 36, 2],
  ["mx 350", "GeForce MX350", 42, 2],
  ["mx 450", "GeForce MX450", 55, 2],
  ["mx 550", "GeForce MX550", 64, 2],
  ["mx 570", "GeForce MX570", 72, 2],
];

const oldAmd: Array<[string, string, number, number, PartForm?]> = [
  ["hd 5450", "Radeon HD 5450", 4, 1],
  ["hd 5770", "Radeon HD 5770", 14, 1],
  ["hd 6450", "Radeon HD 6450", 5, 1],
  ["hd 6670", "Radeon HD 6670", 8, 1],
  ["hd 7750", "Radeon HD 7750", 16, 1],
  ["hd 7770", "Radeon HD 7770", 20, 1],
  ["hd 7850", "Radeon HD 7850", 28, 2],
  ["hd 7870", "Radeon HD 7870", 36, 2],
  ["r7 250", "Radeon R7 250", 12, 2],
  ["r7 260", "Radeon R7 260", 22, 2],
  ["r9 270", "Radeon R9 270", 40, 2],
  ["r9 290", "Radeon R9 290", 62, 4],
  ["r9 380", "Radeon R9 380", 58, 4],
  ["rx 550", "Radeon RX 550", 32, 2],
  ["rx 560", "Radeon RX 560", 46, 4],
  ["vega 3", "Radeon Vega 3", 12, 0, "igpu"],
  ["vega 6", "Radeon Vega 6", 16, 0, "igpu"],
  ["radeon 610m", "Radeon 610M", 22, 0, "igpu"],
  ["radeon 660m", "Radeon 660M", 40, 0, "igpu"],
  ["radeon 760m", "Radeon 760M", 58, 0, "igpu"],
];

const oldIntel: Array<[string, string, number]> = [
  ["hd 2000", "Intel HD 2000", 3],
  ["hd 2500", "Intel HD 2500", 4],
  ["hd 3000", "Intel HD 3000", 4],
  ["hd 4400", "Intel HD 4400", 6],
  ["hd 520", "Intel HD 520", 10],
  ["hd 530", "Intel HD 530", 11],
  ["hd 620", "Intel HD 620", 12],
  ["uhd 600", "Intel UHD 600", 8],
  ["uhd 605", "Intel UHD 605", 9],
  ["uhd 620", "Intel UHD 620", 14],
  ["iris", "Intel Iris", 12],
  ["iris plus", "Intel Iris Plus", 18],
  ["uhd xe 32", "Intel UHD Graphics (32 EU)", 14],
  ["uhd xe 48", "Intel UHD Graphics (48 EU)", 20],
  ["uhd graphics", "Intel UHD Graphics", 14],
];

export const EXTRA_GPUS: GpuEntry[] = [
  ...oldNvidia.map(([signature, name, score, vram]) => gpu("nvidia", signature, name, score, vram, signature.includes("m") || signature.includes("max q") || signature.startsWith("mx") ? "laptop" : "desktop")),
  ...oldAmd.map(([signature, name, score, vram, form]) => gpu("amd", signature, name, score, vram, form ?? (vram === 0 ? "igpu" : "desktop"))),
  ...oldIntel.map(([signature, name, score]) => gpu("intel", signature, name, score, 0, "igpu")),
];

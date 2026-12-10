import { CPU_BOOST, EXTRA_CPUS, EXTRA_GPUS } from "./extraHardware";
import type { CpuEntry, CpuVendor, GpuEntry, PartForm, Vendor } from "./types";

export { CPU_BOOST };

type GpuRow = [string, string, number, number] | [string, string, number, number, PartForm];
type CpuRow = [string, string, number] | [string, string, number, "desktop" | "laptop"];

function gpus(vendor: Vendor, rows: GpuRow[]): GpuEntry[] {
  return rows.map((row) => {
    const [signature, name, score, vramGb] = row;
    const form = row.length === 5 ? row[4] : vramGb === 0 ? "igpu" : "desktop";
    return {
      id: `${vendor}-${signature.replace(/\s+/g, "-")}`,
      name,
      vendor,
      score,
      vramGb,
      form,
      signature,
    };
  });
}

function cpus(vendor: CpuVendor, rows: CpuRow[]): CpuEntry[] {
  return rows.map((row) => {
    const [signature, name, score] = row;
    return {
      id: `${vendor}-${signature.replace(/\s+/g, "-")}`,
      name,
      vendor,
      score,
      form: row.length === 4 ? row[3] : "desktop",
      signature,
    };
  });
}

const BASE_GPUS: GpuEntry[] = [
  ...gpus("nvidia", [
    ["gt 710", "GeForce GT 710", 4, 1],
    ["gt 730", "GeForce GT 730", 8, 2],
    ["gt 1030", "GeForce GT 1030", 18, 2],
    ["geforce 400", "GeForce 400 Series", 7, 1],
    ["geforce 560", "GeForce GTX 560", 16, 1],
    ["gtx 660", "GeForce GTX 660", 24, 2],
    ["gtx 750 ti", "GeForce GTX 750 Ti", 28, 2],
    ["gtx 760", "GeForce GTX 760", 34, 2],
    ["gtx 770", "GeForce GTX 770", 44, 2],
    ["gtx 950", "GeForce GTX 950", 48, 2],
    ["gtx 960", "GeForce GTX 960", 55, 2],
    ["gtx 970", "GeForce GTX 970", 74, 4],
    ["gtx 980", "GeForce GTX 980", 86, 4],
    ["gtx 1050", "GeForce GTX 1050", 46, 2],
    ["gtx 1050 ti", "GeForce GTX 1050 Ti", 58, 4],
    ["gtx 1060 3gb", "GeForce GTX 1060 3GB", 86, 3],
    ["gtx 1060 6gb", "GeForce GTX 1060 6GB", 100, 6],
    ["gtx 1070", "GeForce GTX 1070", 138, 8],
    ["gtx 1070 ti", "GeForce GTX 1070 Ti", 152, 8],
    ["gtx 1080", "GeForce GTX 1080", 172, 8],
    ["gtx 1080 ti", "GeForce GTX 1080 Ti", 215, 11],
    ["gtx 1630", "GeForce GTX 1630", 40, 4],
    ["gtx 1650", "GeForce GTX 1650", 66, 4],
    ["gtx 1650 super", "GeForce GTX 1650 Super", 84, 4],
    ["gtx 1660", "GeForce GTX 1660", 104, 6],
    ["gtx 1660 super", "GeForce GTX 1660 Super", 118, 6],
    ["gtx 1660 ti", "GeForce GTX 1660 Ti", 124, 6],
    ["rtx 2060", "GeForce RTX 2060", 132, 6],
    ["rtx 2060 super", "GeForce RTX 2060 Super", 152, 8],
    ["rtx 2070", "GeForce RTX 2070", 164, 8],
    ["rtx 2070 super", "GeForce RTX 2070 Super", 184, 8],
    ["rtx 2080", "GeForce RTX 2080", 198, 8],
    ["rtx 2080 super", "GeForce RTX 2080 Super", 210, 8],
    ["rtx 2080 ti", "GeForce RTX 2080 Ti", 248, 11],
    ["rtx 3050", "GeForce RTX 3050", 98, 8],
    ["rtx 3060", "GeForce RTX 3060", 162, 12],
    ["rtx 3060 8gb", "GeForce RTX 3060 8GB", 148, 8],
    ["rtx 3060 ti", "GeForce RTX 3060 Ti", 195, 8],
    ["rtx 3070", "GeForce RTX 3070", 225, 8],
    ["rtx 3070 ti", "GeForce RTX 3070 Ti", 245, 8],
    ["rtx 3080", "GeForce RTX 3080", 300, 10],
    ["rtx 3080 ti", "GeForce RTX 3080 Ti", 340, 12],
    ["rtx 3090", "GeForce RTX 3090", 355, 24],
    ["rtx 3090 ti", "GeForce RTX 3090 Ti", 378, 24],
    ["rtx 4060", "GeForce RTX 4060", 175, 8],
    ["rtx 4060 ti", "GeForce RTX 4060 Ti", 205, 8],
    ["rtx 4060 ti 16gb", "GeForce RTX 4060 Ti 16GB", 210, 16],
    ["rtx 4070", "GeForce RTX 4070", 270, 12],
    ["rtx 4070 super", "GeForce RTX 4070 Super", 300, 12],
    ["rtx 4070 ti", "GeForce RTX 4070 Ti", 325, 12],
    ["rtx 4070 ti super", "GeForce RTX 4070 Ti Super", 355, 16],
    ["rtx 4080", "GeForce RTX 4080", 415, 16],
    ["rtx 4080 super", "GeForce RTX 4080 Super", 435, 16],
    ["rtx 4090", "GeForce RTX 4090", 570, 24],
    ["rtx 5060", "GeForce RTX 5060", 215, 8],
    ["rtx 5060 ti", "GeForce RTX 5060 Ti", 260, 16],
    ["rtx 5070", "GeForce RTX 5070", 335, 12],
    ["rtx 5070 ti", "GeForce RTX 5070 Ti", 425, 16],
    ["rtx 5080", "GeForce RTX 5080", 510, 16],
    ["rtx 5090", "GeForce RTX 5090", 740, 32],
    ["rtx 3050 laptop", "GeForce RTX 3050 Laptop", 72, 4, "laptop"],
    ["rtx 3060 laptop", "GeForce RTX 3060 Laptop", 122, 6, "laptop"],
    ["rtx 3070 laptop", "GeForce RTX 3070 Laptop", 168, 8, "laptop"],
    ["rtx 3080 laptop", "GeForce RTX 3080 Laptop", 215, 8, "laptop"],
    ["rtx 4050 laptop", "GeForce RTX 4050 Laptop", 115, 6, "laptop"],
    ["rtx 4060 laptop", "GeForce RTX 4060 Laptop", 148, 8, "laptop"],
    ["rtx 4070 laptop", "GeForce RTX 4070 Laptop", 195, 8, "laptop"],
    ["rtx 4080 laptop", "GeForce RTX 4080 Laptop", 290, 12, "laptop"],
    ["rtx 4090 laptop", "GeForce RTX 4090 Laptop", 370, 16, "laptop"],
    ["rtx 5060 laptop", "GeForce RTX 5060 Laptop", 180, 8, "laptop"],
    ["rtx 5070 laptop", "GeForce RTX 5070 Laptop", 255, 8, "laptop"],
  ]),
  ...gpus("amd", [
    ["r5 220", "Radeon R5 220", 5, 1],
    ["r7 240", "Radeon R7 240", 9, 2],
    ["r7 370", "Radeon R7 370", 42, 2],
    ["hd 6570", "Radeon HD 6570", 7, 1],
    ["hd 6950", "Radeon HD 6950", 30, 2],
    ["r9 280", "Radeon R9 280", 50, 3],
    ["rx 460", "Radeon RX 460", 50, 4],
    ["rx 470", "Radeon RX 470", 74, 4],
    ["rx 480", "Radeon RX 480", 88, 8],
    ["rx 570", "Radeon RX 570", 82, 4],
    ["rx 580", "Radeon RX 580", 98, 8],
    ["rx 590", "Radeon RX 590", 108, 8],
    ["rx 5500 xt", "Radeon RX 5500 XT", 88, 8],
    ["rx 5600 xt", "Radeon RX 5600 XT", 142, 6],
    ["rx 5700", "Radeon RX 5700", 162, 8],
    ["rx 5700 xt", "Radeon RX 5700 XT", 188, 8],
    ["rx 6400", "Radeon RX 6400", 58, 4],
    ["rx 6500 xt", "Radeon RX 6500 XT", 72, 4],
    ["rx 6600", "Radeon RX 6600", 152, 8],
    ["rx 6600 xt", "Radeon RX 6600 XT", 178, 8],
    ["rx 6650 xt", "Radeon RX 6650 XT", 188, 8],
    ["rx 6700 xt", "Radeon RX 6700 XT", 225, 12],
    ["rx 6750 xt", "Radeon RX 6750 XT", 238, 12],
    ["rx 6800", "Radeon RX 6800", 275, 16],
    ["rx 6800 xt", "Radeon RX 6800 XT", 325, 16],
    ["rx 6900 xt", "Radeon RX 6900 XT", 355, 16],
    ["rx 6950 xt", "Radeon RX 6950 XT", 375, 16],
    ["rx 7600", "Radeon RX 7600", 168, 8],
    ["rx 7600 xt", "Radeon RX 7600 XT", 182, 16],
    ["rx 7700 xt", "Radeon RX 7700 XT", 245, 12],
    ["rx 7800 xt", "Radeon RX 7800 XT", 295, 16],
    ["rx 7900 gre", "Radeon RX 7900 GRE", 325, 16],
    ["rx 7900 xt", "Radeon RX 7900 XT", 375, 20],
    ["rx 7900 xtx", "Radeon RX 7900 XTX", 425, 24],
    ["rx 9060 xt", "Radeon RX 9060 XT", 235, 16],
    ["rx 9070", "Radeon RX 9070", 345, 16],
    ["rx 9070 xt", "Radeon RX 9070 XT", 440, 16],
    ["vega 56", "Radeon RX Vega 56", 155, 8],
    ["vega 64", "Radeon RX Vega 64", 175, 8],
    ["vega 8", "Radeon Vega 8", 18, 0, "igpu"],
    ["vega 11", "Radeon Vega 11", 24, 0, "igpu"],
    ["radeon 680m", "Radeon 680M", 50, 0, "igpu"],
    ["radeon 780m", "Radeon 780M", 72, 0, "igpu"],
    ["radeon 890m", "Radeon 890M", 88, 0, "igpu"],
    ["rx 7600m", "Radeon RX 7600M", 130, 8, "laptop"],
  ]),
  ...gpus("intel", [
    ["hd 4000", "Intel HD 4000", 4, 0, "igpu"],
    ["hd 4600", "Intel HD 4600", 6, 0, "igpu"],
    ["uhd 630", "Intel UHD 630", 14, 0, "igpu"],
    ["uhd 770", "Intel UHD 770", 26, 0, "igpu"],
    ["iris xe", "Intel Iris Xe", 34, 0, "igpu"],
    ["arc a310", "Intel Arc A310", 48, 4],
    ["arc a380", "Intel Arc A380", 60, 6],
    ["arc a580", "Intel Arc A580", 122, 8],
    ["arc a750", "Intel Arc A750", 158, 8],
    ["arc a770", "Intel Arc A770", 178, 16],
    ["arc b570", "Intel Arc B570", 168, 10],
    ["arc b580", "Intel Arc B580", 205, 12],
  ]),
];

const BASE_CPUS: CpuEntry[] = [
  ...cpus("intel", [
    ["i3 530", "Core i3-530", 11],
    ["i3 540", "Core i3-540", 12],
    ["i3 3225", "Core i3-3225", 20],
    ["i3 4150", "Core i3-4150", 24],
    ["i3 10100", "Core i3-10100", 78],
    ["i5 750", "Core i5-750", 18],
    ["i5 2500k", "Core i5-2500K", 34],
    ["i5 3470", "Core i5-3470", 38],
    ["i5 4460", "Core i5-4460", 42],
    ["i5 6500", "Core i5-6500", 52],
    ["i5 6600", "Core i5-6600", 56],
    ["i5 6600k", "Core i5-6600K", 62],
    ["i5 7300u", "Core i5-7300U", 44, "laptop"],
    ["i5 7400", "Core i5-7400", 54],
    ["i5 8250u", "Core i5-8250U", 60, "laptop"],
    ["i5 8400", "Core i5-8400", 78],
    ["i5 8600k", "Core i5-8600K", 86],
    ["i5 9400f", "Core i5-9400F", 82],
    ["i5 9600k", "Core i5-9600K", 94],
    ["i5 10400", "Core i5-10400", 98],
    ["i5 10400f", "Core i5-10400F", 98],
    ["i5 10600k", "Core i5-10600K", 112],
    ["i5 1135g7", "Core i5-1135G7", 72, "laptop"],
    ["i5 11400f", "Core i5-11400F", 118],
    ["i5 11600k", "Core i5-11600K", 130],
    ["i5 12400", "Core i5-12400", 150],
    ["i5 12400f", "Core i5-12400F", 152],
    ["i5 12500h", "Core i5-12500H", 138, "laptop"],
    ["i5 12600k", "Core i5-12600K", 178],
    ["i5 13400f", "Core i5-13400F", 168],
    ["i5 13600k", "Core i5-13600K", 202],
    ["i5 14400f", "Core i5-14400F", 172],
    ["i5 14600k", "Core i5-14600K", 212],
    ["i7 4770", "Core i7-4770", 50],
    ["i7 4770k", "Core i7-4770K", 54],
    ["i7 6700", "Core i7-6700", 64],
    ["i7 6700k", "Core i7-6700K", 70],
    ["i7 8700", "Core i7-8700", 90],
    ["i7 8700k", "Core i7-8700K", 98],
    ["i7 9700k", "Core i7-9700K", 108],
    ["i7 10700k", "Core i7-10700K", 128],
    ["i7 11700k", "Core i7-11700K", 136],
    ["i7 11800h", "Core i7-11800H", 112, "laptop"],
    ["i7 12700", "Core i7-12700", 188],
    ["i7 12700k", "Core i7-12700K", 198],
    ["i7 12700h", "Core i7-12700H", 158, "laptop"],
    ["i7 13700k", "Core i7-13700K", 222],
    ["i7 13700h", "Core i7-13700H", 172, "laptop"],
    ["i7 14700k", "Core i7-14700K", 232],
    ["i9 10900k", "Core i9-10900K", 138],
    ["i9 11900k", "Core i9-11900K", 142],
    ["i9 12900k", "Core i9-12900K", 212],
    ["i9 13900k", "Core i9-13900K", 238],
    ["i9 14900k", "Core i9-14900K", 248],
    ["ultra 5 245k", "Core Ultra 5 245K", 202],
    ["ultra 7 265k", "Core Ultra 7 265K", 228],
    ["ultra 9 285k", "Core Ultra 9 285K", 242],
  ]),
  ...cpus("amd", [
    ["athlon 200ge", "Athlon 200GE", 26],
    ["fx 4100", "FX-4100", 16],
    ["fx 6300", "FX-6300", 28],
    ["fx 8350", "FX-8350", 36],
    ["fx 9590", "FX-9590", 40],
    ["ryzen 3 1200", "Ryzen 3 1200", 44],
    ["ryzen 3 3100", "Ryzen 3 3100", 82],
    ["ryzen 3 3300u", "Ryzen 3 3300U", 56, "laptop"],
    ["ryzen 3 3300x", "Ryzen 3 3300X", 92],
    ["ryzen 5 1400", "Ryzen 5 1400", 60],
    ["ryzen 5 1500x", "Ryzen 5 1500X", 64],
    ["ryzen 5 1600", "Ryzen 5 1600", 66],
    ["ryzen 5 1600x", "Ryzen 5 1600X", 70],
    ["ryzen 5 2600", "Ryzen 5 2600", 80],
    ["ryzen 5 2600x", "Ryzen 5 2600X", 84],
    ["ryzen 5 3600", "Ryzen 5 3600", 100],
    ["ryzen 5 3600x", "Ryzen 5 3600X", 106],
    ["ryzen 5 5600", "Ryzen 5 5600", 148],
    ["ryzen 5 5600x", "Ryzen 5 5600X", 152],
    ["ryzen 5 7600", "Ryzen 5 7600", 182],
    ["ryzen 5 9600x", "Ryzen 5 9600X", 202],
    ["ryzen 7 2700x", "Ryzen 7 2700X", 92],
    ["ryzen 7 3700x", "Ryzen 7 3700X", 114],
    ["ryzen 7 5700x", "Ryzen 7 5700X", 158],
    ["ryzen 7 5800x", "Ryzen 7 5800X", 164],
    ["ryzen 7 5800x3d", "Ryzen 7 5800X3D", 192],
    ["ryzen 7 5800h", "Ryzen 7 5800H", 128, "laptop"],
    ["ryzen 7 6800h", "Ryzen 7 6800H", 148, "laptop"],
    ["ryzen 7 7700x", "Ryzen 7 7700X", 198],
    ["ryzen 7 7800x3d", "Ryzen 7 7800X3D", 238],
    ["ryzen 7 7840hs", "Ryzen 7 7840HS", 178, "laptop"],
    ["ryzen 7 8845hs", "Ryzen 7 8845HS", 182, "laptop"],
    ["ryzen 7 9700x", "Ryzen 7 9700X", 212],
    ["ryzen 7 9800x3d", "Ryzen 7 9800X3D", 268],
    ["ryzen 9 7900x", "Ryzen 9 7900X", 208],
    ["ryzen 9 9950x", "Ryzen 9 9950X", 224],
  ]),
];

function dedupe<T extends { signature: string }>(entries: T[]): T[] {
  const seen = new Set<string>();
  return entries.filter((entry) => {
    if (seen.has(entry.signature)) return false;
    seen.add(entry.signature);
    return true;
  });
}

export const GPUS: GpuEntry[] = dedupe([...BASE_GPUS, ...EXTRA_GPUS]);
export const CPUS: CpuEntry[] = dedupe([...BASE_CPUS, ...EXTRA_CPUS]);

const gpuBySig = new Map(GPUS.map((entry) => [entry.signature, entry]));
const cpuBySig = new Map(CPUS.map((entry) => [entry.signature, entry]));

export function gpuById(id: string): GpuEntry | undefined {
  return GPUS.find((entry) => entry.id === id);
}

export function cpuById(id: string): CpuEntry | undefined {
  return CPUS.find((entry) => entry.id === id);
}

export function gpuBySignature(signature: string): GpuEntry | undefined {
  return gpuBySig.get(signature);
}

export function cpuBySignature(signature: string): CpuEntry | undefined {
  return cpuBySig.get(signature);
}

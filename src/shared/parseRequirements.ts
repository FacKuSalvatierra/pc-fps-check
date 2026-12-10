import { extractCpuSignature, extractGpuSignature } from "./match";
import type { ParsedRequirements, TierSpec } from "./types";

const LABEL_ORDER = [
  ["os", /^(?:os|so|sistema operativo)\s*:\s*(.*)$/i],
  ["cpu", /^(?:processor|procesador|cpu)\s*:\s*(.*)$/i],
  ["ram", /^(?:memory|memoria)\s*:\s*(.*)$/i],
  ["gpu", /^(?:graphics|graficos|gr[aá]ficos|video card|tarjeta gr[aá]fica|placa de video)\s*:\s*(.*)$/i],
  ["storage", /^(?:storage|almacenamiento|hard drive|disco duro|espacio en disco)\s*:\s*(.*)$/i],
  ["notes", /^(?:additional notes|notas adicionales)\s*:\s*(.*)$/i],
  ["skip", /^(?:directx|red|network|tarjeta de sonido|sound card)\s*:\s*(.*)$/i],
] as const;

function coerceHtml(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length ? trimmed : null;
}

export function htmlToText(html: string): string {
  const decoded = html
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(li|p|div|ul|h\d)>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&quot;/gi, '"')
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/[®™]/g, " ");
  return decoded.replace(
    /(os|so|sistema operativo|processor|procesador|cpu|memory|memoria|graphics|gr[aá]ficos|video card|tarjeta gr[aá]fica|placa de video|directx|storage|almacenamiento|hard drive|additional notes|notas adicionales)\s*:/gi,
    (label) => `\n${label}`,
  );
}

function extractFields(text: string): Record<string, string> {
  const fields: Record<string, string> = {};
  let current: string | null = null;
  for (const line of text.split(/\n+/)) {
    const trimmed = line.replace(/\s+/g, " ").trim();
    if (!trimmed) continue;
    let matched = false;
    for (const [key, re] of LABEL_ORDER) {
      const hit = trimmed.match(re);
      if (hit) {
        fields[key] = (hit[1] ?? "").trim();
        current = key;
        matched = true;
        break;
      }
    }
    if (!matched && current) fields[current] = `${fields[current]} ${trimmed}`.trim();
  }
  return fields;
}

export function splitAlternatives(text: string): string[] {
  return text
    .split(/\s+or\s+|\s+o\s+|\/|,|\|/i)
    .map((part) => part.replace(/\([^)]*\)/g, " ").replace(/\s+/g, " ").trim())
    .filter((part) => part.length > 1);
}

function firstNumber(text: string, unit: "gb" | "tb"): number | null {
  const match = text.match(new RegExp(`(\\d+(?:[.,]\\d+)?)\\s*${unit}`, "i"));
  if (!match?.[1]) return null;
  return Number(match[1].replace(",", "."));
}

function storageGb(text: string): number | null {
  const tb = firstNumber(text, "tb");
  if (tb != null) return Math.round(tb * 1024);
  return firstNumber(text, "gb");
}

function namedParts(field: string | undefined, extract: (value: string) => string | null): string[] {
  if (!field) return [];
  const parts = splitAlternatives(field).filter((part) => extract(part));
  if (parts.length) return parts;
  return extract(field) ? [field] : [];
}

export function parseTier(value: unknown): TierSpec | null {
  const html = coerceHtml(value);
  if (!html) return null;
  const text = htmlToText(html);
  const fields = extractFields(text);
  const joined = Object.values(fields).join(" ").trim();
  if (!joined && text.trim().length < 12) return null;
  const gpuField = fields.gpu ?? "";
  const storageField = fields.storage ?? "";
  const notes = fields.notes ?? "";
  const cpuNames = namedParts(fields.cpu, extractCpuSignature);
  const gpuNames = namedParts(gpuField, extractGpuSignature);
  if (!cpuNames.length && !gpuNames.length && !fields.ram && !fields.os && !storageField) {
    return null;
  }
  return {
    cpuNames,
    gpuNames,
    ramGb: fields.ram ? firstNumber(fields.ram, "gb") : null,
    vramGb: firstNumber(gpuField, "gb"),
    storageGb: storageGb(storageField),
    wantsSsd: /ssd|nvme/i.test(`${storageField} ${notes}`),
    os: fields.os ?? null,
    raw: text.replace(/\s+\n/g, "\n").replace(/\n{2,}/g, "\n").trim(),
  };
}

export function parseRequirements(minimum: unknown, recommended: unknown): ParsedRequirements {
  return {
    minimum: parseTier(minimum),
    recommended: parseTier(recommended),
  };
}

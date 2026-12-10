export function normalize(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[®™]/g, " ")
    .replace(/[^a-z0-9+]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Limpia el texto crudo de WMI antes de buscar el modelo. */
export function cleanHardwareName(value: string): string {
  const stripped = value
    .replace(/\(r\)|\(tm\)/gi, " ")
    .replace(/[®™]/g, " ")
    .replace(/\bwith\s+radeon\s+graphics\b/gi, " ")
    .replace(/\bcpu\s*@\s*[\d.,]+\s*ghz\b/gi, " ")
    .replace(/@\s*[\d.,]+\s*ghz\b/gi, " ");
  let text = normalize(stripped);
  text = text.replace(/\bgen\b/g, " ");
  text = text.replace(/\b(intel|amd|nvidia)(?:\s+\1)+\b/g, "$1");
  return text.replace(/\s+/g, " ").trim();
}

export function numbersOf(value: string): string {
  return (value.match(/\d+/g) ?? []).join(",");
}

export function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  const row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i += 1) {
    let prev = i - 1;
    row[0] = i;
    for (let j = 1; j <= b.length; j += 1) {
      const temp = row[j] ?? 0;
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      row[j] = Math.min((row[j] ?? 0) + 1, (row[j - 1] ?? 0) + 1, prev + cost);
      prev = temp;
    }
  }
  return row[b.length] ?? 0;
}

export function similarity(a: string, b: string): number {
  if (!a || !b) return 0;
  if (a === b) return 1;
  const dist = levenshtein(a, b);
  return 1 - dist / Math.max(a.length, b.length);
}

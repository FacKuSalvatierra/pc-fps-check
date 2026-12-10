import packageJson from "../../package.json";

export interface GithubFeed {
  provider: "github";
  owner: string;
  repo: string;
}

export function readUpdateFeed(publish: unknown): GithubFeed {
  const entry = Array.isArray(publish) ? publish[0] : publish;
  if (!entry || typeof entry !== "object") {
    throw new Error("Falta build.publish");
  }
  const record = entry as Record<string, unknown>;
  if ("token" in record || record.private === true) {
    throw new Error("El feed no puede incluir un token ni marcar el repo como privado.");
  }
  if (record.provider !== "github" || typeof record.owner !== "string" || typeof record.repo !== "string") {
    throw new Error("El feed tiene que ser GitHub, con owner y repo.");
  }
  return { provider: "github", owner: record.owner, repo: record.repo };
}

export function releasesPage(feed: GithubFeed): string {
  return `https://github.com/${feed.owner}/${feed.repo}/releases`;
}

export function isPortableRuntime(env: Record<string, string | undefined>): boolean {
  return Boolean(env.PORTABLE_EXECUTABLE_FILE);
}

export const updateFeed = readUpdateFeed(packageJson.build.publish);
export const appVersion = packageJson.version;
export const appReleasesUrl = releasesPage(updateFeed);

export interface UpdateSnapshot {
  currentVersion: string;
  phase: "idle" | "checking" | "available" | "downloading" | "ready" | "none" | "error" | "portable" | "unsupported";
  latestVersion?: string;
  notes?: string;
  percent?: number;
  message?: string;
  releasesUrl: string;
}

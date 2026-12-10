import { describe, expect, it } from "vitest";
import packageJson from "../package.json";
import { appReleasesUrl, isPortableRuntime, readUpdateFeed, updateFeed } from "../src/shared/updateFeed";

describe("feed de actualizaciones", () => {
  it("apunta a este repo público y no guarda un token", () => {
    const feed = readUpdateFeed(packageJson.build.publish);
    expect(feed).toEqual({
      provider: "github",
      owner: "FacKuSalvatierra",
      repo: "pc-fps-check",
    });
    expect(updateFeed).toEqual(feed);
    expect(appReleasesUrl).toBe("https://github.com/FacKuSalvatierra/pc-fps-check/releases");
    expect(JSON.stringify(packageJson.build.publish)).not.toMatch(/token|ghp_|github_pat_/i);
    expect(packageJson.version).toBe("0.1.1");
  });

  it("reconoce la build portable por la variable de electron-builder", () => {
    expect(isPortableRuntime({})).toBe(false);
    expect(isPortableRuntime({ PORTABLE_EXECUTABLE_FILE: "C:\\FPS Check.exe" })).toBe(true);
  });
});

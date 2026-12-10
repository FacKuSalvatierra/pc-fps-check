import { useEffect, useMemo, useRef, useState } from "react";
import { estimate } from "@shared/estimate";
import type { Resolution } from "@shared/types";
import { buildPlan } from "@shared/recommendations";
import { getBundled, searchBundled } from "@shared/games";
import type { GameDetails, GameSummary, HardwareProfile, HistoryEntry } from "@shared/types";
import { isSharedGraphics } from "@shared/match";
import { appReleasesUrl, appVersion, type UpdateSnapshot } from "@shared/updateFeed";
import { PC_HIGH, PC_MID, PC_NOTEBOOK, PC_RED, PC_YELLOW, SAMPLE_HISTORY, previewMode, type PreviewMode } from "./fixtures";
import { SCAN_STEPS, EmptySearch, GameSearch, HardwarePanel, IdleScreen, LogoMark, ResultView, ScanButton, ScanningScreen } from "./ui";

const HW_KEY = "fps-check-hardware";
const HISTORY_KEY = "fps-check-history";

async function loadHistory(): Promise<HistoryEntry[]> {
  if (window.fpsCheck) return window.fpsCheck.getHistory();
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    return raw ? (JSON.parse(raw) as HistoryEntry[]) : [];
  } catch {
    return [];
  }
}

async function saveHistory(entry: HistoryEntry): Promise<HistoryEntry[]> {
  if (window.fpsCheck) return window.fpsCheck.addHistory(entry);
  const current = await loadHistory();
  const next = [entry, ...current.filter((item) => item.gameKey !== entry.gameKey)].slice(0, 12);
  localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
  return next;
}

function displayOf(hardware: HardwareProfile): Resolution {
  const height = [...hardware.displays].sort((a, b) => Number(b.primary) - Number(a.primary))[0]?.height ?? 1080;
  if (height >= 2000) return "4k";
  if (height >= 1400) return "1440p";
  return "1080p";
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

function previewHardware(mode: PreviewMode): HardwareProfile | null {
  if (mode === "pc") return PC_MID;
  if (mode === "verde") return PC_HIGH;
  if (mode === "amarillo") return PC_YELLOW;
  if (mode === "rojo") return PC_RED;
  if (mode === "notebook") return PC_NOTEBOOK;
  return null;
}

export function App() {
  const preview = previewMode();
  const [phase, setPhase] = useState<"idle" | "scanning" | "ready" | "error">(preview === "scanning" ? "scanning" : preview === "scan" ? "idle" : "ready");
  const [step, setStep] = useState(preview === "scanning" ? 2 : 0);
  const [hardware, setHardware] = useState<HardwareProfile | null>(preview ? previewHardware(preview) : null);
  const [history, setHistory] = useState<HistoryEntry[]>(preview && preview !== "scan" && preview !== "scanning" && preview !== "notebook" ? SAMPLE_HISTORY : []);
  const [query, setQuery] = useState(preview === "notebook" ? "Fortnite" : preview === "verde" || preview === "amarillo" || preview === "rojo" ? "Cyberpunk 2077" : "");
  const [hits, setHits] = useState<GameSummary[]>([]);
  const [suggestOpen, setSuggestOpen] = useState(false);
  const [game, setGame] = useState<GameDetails | null>(preview === "notebook" ? getBundled("fortnite") : preview === "verde" || preview === "amarillo" || preview === "rojo" ? getBundled("cyberpunk") : null);
  const [booted, setBooted] = useState(Boolean(preview));
  const [error, setError] = useState("");
  const [browserDemo, setBrowserDemo] = useState(false);
  const [cpuId, setCpuId] = useState("");
  const [gpuId, setGpuId] = useState("");
  const [reqCpuId, setReqCpuId] = useState("");
  const [reqGpuId, setReqGpuId] = useState("");
  const saved = useRef("");

  async function runScan() {
    setPhase("scanning");
    setError("");
    setStep(0);
    const started = Date.now();
    let current = 0;
    const timer = window.setInterval(() => {
      current = Math.min(current + 1, SCAN_STEPS.length - 1);
      setStep(current);
    }, 380);
    try {
      const detected = window.fpsCheck
        ? await window.fpsCheck.detectHardware()
        : await sleep(600).then(() => PC_YELLOW);
      await sleep(Math.max(0, 1700 - (Date.now() - started)));
      setHardware(detected);
      setBrowserDemo(!window.fpsCheck);
      setCpuId("");
      setGpuId("");
      setPhase("ready");
      if (!preview) localStorage.setItem(HW_KEY, JSON.stringify(detected));
    } catch (reason) {
      setPhase("error");
      setError(reason instanceof Error ? reason.message : "No pudimos leer el hardware.");
    } finally {
      window.clearInterval(timer);
      setBooted(true);
    }
  }

  useEffect(() => {
    if (preview) return;
    let cancelled = false;
    void (async () => {
      const storedHistory = await loadHistory();
      if (!cancelled) setHistory(storedHistory);
      const cached = localStorage.getItem(HW_KEY);
      if (cached) {
        try {
          setHardware(JSON.parse(cached) as HardwareProfile);
          setPhase("ready");
          setBooted(true);
          return;
        } catch {
          localStorage.removeItem(HW_KEY);
        }
      }
      if (!cancelled) await runScan();
    })();
    return () => {
      cancelled = true;
    };
    // El escaneo inicial corre una sola vez.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const text = query.trim();
    if (text.length < 2) {
      setHits([]);
      return;
    }
    const timer = window.setTimeout(() => {
      void (window.fpsCheck ? window.fpsCheck.searchGames(text) : Promise.resolve(searchBundled(text))).then(setHits);
    }, 180);
    return () => window.clearTimeout(timer);
  }, [query]);

  const gpu = hardware?.gpus[hardware.primaryGpuIndex];
  const input = useMemo(() => {
    if (!hardware || !game) return null;
    return {
      cpuModel: hardware.cpu.model,
      gpuModel: gpu?.model ?? "",
      ramGb: hardware.ram.totalGb,
      vramGb: gpu && !isSharedGraphics(gpu.dedicated, gpu.vramMb) && gpu.vramMb ? Math.round((gpu.vramMb / 1024) * 10) / 10 : null,
      vramShared: gpu ? isSharedGraphics(gpu.dedicated, gpu.vramMb) : false,
      hasSsd: hardware.disks.length === 0 || hardware.disks.some((disk) => disk.kind !== "HDD"),
      display: displayOf(hardware),
      cpuCores: hardware.cpu.cores,
      cpuThreads: hardware.cpu.threads,
      cpuGhz: hardware.cpu.boostGhz ?? hardware.cpu.baseGhz,
      cpuId: cpuId || null,
      gpuId: gpuId || null,
      requirementCpuId: reqCpuId || null,
      requirementGpuId: reqGpuId || null,
      requirements: game.requirements,
      anchor: game.anchor,
    };
  }, [hardware, game, gpu, cpuId, gpuId, reqCpuId, reqGpuId]);
  const result = input ? estimate(input) : null;
  const plan = input && result?.ok ? buildPlan(input, result, Boolean(game?.rayTracing)) : null;

  useEffect(() => {
    if (preview || !result?.ok || !result.light || !result.tier || !result.suggested || !game) return;
    const stamp = `${game.key}|${result.light}|${result.suggested.label}|${result.suggested.fps}`;
    if (saved.current === stamp) return;
    saved.current = stamp;
    const entry: HistoryEntry = {
      id: `${game.key}-${Date.now()}`,
      gameKey: game.key,
      gameName: game.name,
      at: new Date().toISOString(),
      light: result.light,
      tier: result.tier,
      fpsLabel: `${result.suggested.low}–${result.suggested.high} FPS`,
    };
    void saveHistory(entry).then(setHistory);
  }, [preview, result, game]);

  async function openGame(hit: GameSummary) {
    setQuery(hit.name);
    setSuggestOpen(false);
    setReqCpuId("");
    setReqGpuId("");
    try {
      const details = window.fpsCheck ? await window.fpsCheck.getGame(hit.key) : getBundled(hit.key);
      if (!details) throw new Error("En el navegador solo está la lista incluida.");
      setGame(details);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "No se pudo abrir el juego.");
    }
  }

  const screen = phase === "scanning" ? "scanning" : phase === "idle" ? "scan" : game ? "result" : "pc";
  const [update, setUpdate] = useState<UpdateSnapshot>({ currentVersion: appVersion, phase: "idle", releasesUrl: appReleasesUrl });
  const [updateOpen, setUpdateOpen] = useState(false);

  useEffect(() => {
    if (!window.fpsCheck) return;
    void window.fpsCheck.getUpdate().then(setUpdate);
    window.fpsCheck.onUpdate(setUpdate);
  }, []);

  async function checkUpdates() {
    setUpdateOpen(true);
    if (!window.fpsCheck) {
      setUpdate({
        currentVersion: appVersion,
        phase: "unsupported",
        releasesUrl: appReleasesUrl,
        message: "Las actualizaciones automáticas funcionan en la app instalada. El portable no se actualiza solo.",
      });
      return;
    }
    setUpdate(await window.fpsCheck.checkForUpdates());
  }

  return (
    <div className="app" data-ready={booted ? "true" : "false"} data-screen={screen}>
      <header className="topbar">
        <div className="brand">
          <LogoMark />
          <div>
            <h1><span>FPS</span> Check <em className="version">v{update.currentVersion}</em></h1>
            <p>Estimación para tu PC. No es un benchmark.</p>
          </div>
        </div>
        <div className="top-actions">
          <button className="update-btn" type="button" onClick={() => void checkUpdates()}>Buscar actualizaciones</button>
          <ScanButton busy={phase === "scanning"} onClick={() => void runScan()} />
        </div>
      </header>
      {(update.phase === "available" || update.phase === "ready") && !updateOpen ? (
        <p className="banner">Hay una versión nueva{update.latestVersion ? ` (${update.latestVersion})` : ""}. <button className="update-btn" type="button" onClick={() => setUpdateOpen(true)}>Ver</button></p>
      ) : null}
      {updateOpen ? (
        <section className="update-panel">
          <h3>Actualizaciones</h3>
          <p className="note">Versión instalada: v{update.currentVersion}</p>
          {update.phase === "checking" ? <p className="note">Buscando…</p> : null}
          {update.phase === "none" ? <p className="note">Ya tenés la última versión.</p> : null}
          {update.phase === "portable" || update.phase === "unsupported" ? (
            <p className="note">{update.message} <a href={update.releasesUrl}>Abrir la página de releases</a></p>
          ) : null}
          {update.phase === "error" ? <p className="error">{update.message}</p> : null}
          {(update.phase === "available" || update.phase === "downloading" || update.phase === "ready") && update.latestVersion ? (
            <>
              <p className="note">Versión nueva: v{update.latestVersion}</p>
              {update.notes ? <p className="note">{update.notes}</p> : null}
            </>
          ) : null}
          {update.phase === "downloading" ? (
            <div className="progress" aria-valuenow={update.percent ?? 0}><span style={{ width: `${update.percent ?? 0}%` }} /></div>
          ) : null}
          {update.phase === "available" && window.fpsCheck ? (
            <button className="scan-btn" type="button" onClick={() => void window.fpsCheck?.downloadUpdate()}>Descargar</button>
          ) : null}
          {update.phase === "ready" && window.fpsCheck ? (
            <button className="scan-btn" type="button" onClick={() => void window.fpsCheck?.installUpdate()}>Reiniciar e instalar</button>
          ) : null}
        </section>
      ) : null}
      {browserDemo && !preview ? (
        <p className="banner">Estás en el navegador: esta ficha es de ejemplo. En la app de Windows el botón lee tu hardware de verdad.</p>
      ) : null}
      {phase === "idle" ? <IdleScreen onScan={() => void runScan()} /> : null}
      {phase === "scanning" ? <ScanningScreen step={step} /> : null}
      {phase === "error" ? (
        <section className="stage">
          <div className="hero-card">
            <h2>No pudimos escanear</h2>
            <p className="error">{error}</p>
            <ScanButton busy={false} onClick={() => void runScan()} />
          </div>
        </section>
      ) : null}
      {phase === "ready" && hardware ? (
        <main className="workspace">
          <HardwarePanel
            hardware={hardware}
            history={history}
            onHistory={(key) => {
              const known = getBundled(key);
              if (known) void openGame({ key: known.key, name: known.name, source: "bundled" });
            }}
            onClearHistory={() => {
              setHistory([]);
              if (window.fpsCheck) void window.fpsCheck.clearHistory();
              else localStorage.removeItem(HISTORY_KEY);
            }}
          />
          <section>
            <GameSearch
              query={query}
              hits={hits}
              open={suggestOpen}
              onQuery={setQuery}
              onPick={(hit) => void openGame(hit)}
              onFocus={setSuggestOpen}
            />
            {error ? <p className="error">{error}</p> : null}
            {game && result?.ok && result.light && result.tier && result.bottleneck && result.suggested ? (
              <ResultView
                game={game}
                light={result.light}
                tier={result.tier}
                bottleneck={result.bottleneck}
                suggested={result.suggested}
                cells={result.cells}
                warnings={result.warnings}
                anchorNote={result.anchorNote}
                gpuRatio={result.compared.gpuRatio}
                cpuRatio={result.compared.cpuRatio}
                plan={plan}
                needsGpu={result.needsGpuPick}
                needsCpu={result.needsCpuPick}
                needsReqGpu={result.needsRequirementGpuPick}
                needsReqCpu={result.needsRequirementCpuPick}
                gpuId={gpuId}
                cpuId={cpuId}
                reqGpuId={reqGpuId}
                reqCpuId={reqCpuId}
                onGpu={setGpuId}
                onCpu={setCpuId}
                onReqGpu={setReqGpuId}
                onReqCpu={setReqCpuId}
              />
            ) : game && result && !result.ok ? (
              <ResultView
                game={game}
                light="rojo"
                tier="no-corre"
                bottleneck="equilibrado"
                suggested={{ resolution: "1080p", preset: "low", fps: 0, low: 0, high: 0, vram: "desconocida", label: "Sin estimación" }}
                cells={[]}
                warnings={result.warnings}
                anchorNote="Falta identificar un componente para estimar."
                gpuRatio={null}
                cpuRatio={null}
                plan={null}
                needsGpu={result.needsGpuPick}
                needsCpu={result.needsCpuPick}
                needsReqGpu={result.needsRequirementGpuPick}
                needsReqCpu={result.needsRequirementCpuPick}
                gpuId={gpuId}
                cpuId={cpuId}
                reqGpuId={reqGpuId}
                reqCpuId={reqCpuId}
                onGpu={setGpuId}
                onCpu={setCpuId}
                onReqGpu={setReqGpuId}
                onReqCpu={setReqCpuId}
              />
            ) : (
              <EmptySearch />
            )}
          </section>
        </main>
      ) : null}
    </div>
  );
}

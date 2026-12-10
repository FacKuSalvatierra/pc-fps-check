import {
  Blend,
  CloudFog,
  Cpu,
  Gpu,
  HardDrive,
  History,
  Image,
  MemoryStick,
  Monitor,
  MonitorDown,
  Plug,
  Zap,
  Ratio,
  Scaling,
  ScanLine,
  Search,
  Sparkles,
  SunMedium,
  Timer,
} from "lucide-react";
import type { ReactNode } from "react";
import { cellLabel, fpsLabel, PRESETS, presetName, RESOLUTIONS, resolutionName } from "@shared/estimate";
import { cpuDisplayName, gpuDisplayName, isSharedGraphics, knownBoostGhz, sharedMemoryGb } from "@shared/match";
import { CPUS, GPUS } from "@shared/catalog";
import { POPULAR_KEYS, toSummary, bundledGames } from "@shared/games";
import type {
  Advice,
  Bottleneck,
  FpsCell,
  GameDetails,
  GameSummary,
  HardwareProfile,
  HistoryEntry,
  Light,
  SettingsPlan,
  TierLabel,
} from "@shared/types";

export const SCAN_STEPS = [
  "Leyendo el procesador",
  "Buscando la placa de video",
  "Midiendo la memoria",
  "Revisando los discos",
  "Pantalla y Windows",
];

const LIGHT_COPY: Record<Light, { name: string; headline: string; detail: string }> = {
  verde: { name: "Verde", headline: "Corre bien", detail: "FPS fluidos en un preset decente." },
  amarillo: { name: "Amarillo", headline: "Corre, pero no al máximo", detail: "Se puede jugar, lejos de la calidad alta." },
  rojo: { name: "Rojo", headline: "No corre bien", detail: "Injugable, o muy por debajo de lo que pide el juego." },
};

const TIER_COPY: Record<TierLabel, string> = {
  "no-corre": "No corre",
  minimo: "Mínimo",
  bien: "Bien",
  "muy-bien": "Muy bien",
  ultra: "Ultra",
};

const BOTTLENECK_COPY: Record<Bottleneck, string> = {
  gpu: "Te frena la placa de video",
  cpu: "Te frena el procesador",
  ram: "Te frena la memoria RAM",
  vram: "Te frena la memoria de video",
  equilibrado: "Ni el procesador ni la placa se quedan cortos",
};

const ADVICE_ICONS: Record<string, typeof Scaling> = {
  upscale: Scaling,
  textures: Image,
  shadows: SunMedium,
  fog: CloudFog,
  aa: Blend,
  rt: Sparkles,
  draw: Ratio,
  cap: Timer,
  ram: MemoryStick,
  resolution: MonitorDown,
  charger: Plug,
  power: Zap,
  res720: MonitorDown,
};

export function LogoMark({ size = 40 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <rect x="2" y="2" width="60" height="60" rx="16" fill="#10141c" stroke="#3a4458" />
      <rect x="20" y="9" width="24" height="46" rx="12" fill="#07090d" />
      <circle cx="32" cy="20" r="5.2" fill="#3ee07a" />
      <circle cx="32" cy="32" r="5.2" fill="#ffc14a" />
      <circle cx="32" cy="44" r="5.2" fill="#ff5b6e" />
    </svg>
  );
}

export function TrafficLight({ light, size = "lg" }: { light: Light | "off"; size?: "lg" | "sm" }) {
  return (
    <div className={`traffic ${size}`} aria-hidden="true">
      {(["verde", "amarillo", "rojo"] as Light[]).map((lamp) => (
        <span key={lamp} className={`lamp ${lamp} ${light === lamp ? "on" : ""}`} />
      ))}
    </div>
  );
}

export function ScanButton({ busy, onClick }: { busy: boolean; onClick: () => void }) {
  return (
    <button className="scan-btn" type="button" onClick={onClick} disabled={busy}>
      <ScanLine className={busy ? "spin" : undefined} />
      {busy ? "Escaneando…" : "Escanear mi PC"}
    </button>
  );
}

export function IdleScreen({ onScan }: { onScan: () => void }) {
  return (
    <section className="stage">
      <div className="hero-card">
        <LogoMark size={84} />
        <h2>¿Lo corre tu PC?</h2>
        <p className="lede">
          FPS Check mira el hardware y estima, en serio, cómo va a andar un juego. No es un benchmark: es una lectura honesta para decidir preset y resolución.
        </p>
        <ScanButton busy={false} onClick={onScan} />
        <div className="points">
          <div><strong>Semáforo</strong>Verde, amarillo o rojo, sin vueltas.</div>
          <div><strong>FPS</strong>Un rango aproximado, no un número mágico.</div>
          <div><strong>Ajustes</strong>Qué bajar para que deje de tironear.</div>
        </div>
      </div>
    </section>
  );
}

export function ScanningScreen({ step }: { step: number }) {
  return (
    <section className="stage">
      <div className="hero-card">
        <LogoMark size={72} />
        <h2>Escaneando</h2>
        <p className="lede">Estamos leyendo la PC. No tenés que cargar nada a mano.</p>
        <ul className="steps">
          {SCAN_STEPS.map((label, index) => (
            <li key={label} className={index < step ? "done" : index === step ? "on" : ""}>
              <span className="dot" />
              {label}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function ghz(value: number | null): string | null {
  if (!value) return null;
  return `${value.toLocaleString("es-AR", { maximumFractionDigits: 1 })} GHz`;
}

function diskSize(gb: number): string {
  if (gb >= 900) return `${(gb / 1024).toLocaleString("es-AR", { maximumFractionDigits: 1 })} TB`;
  return `${Math.round(gb)} GB`;
}

export function HardwarePanel({
  hardware,
  history,
  onHistory,
  onClearHistory,
}: {
  hardware: HardwareProfile;
  history: HistoryEntry[];
  onHistory: (key: string) => void;
  onClearHistory: () => void;
}) {
  const gpu = hardware.gpus[hardware.primaryGpuIndex];
  const knownBoost = knownBoostGhz(hardware.cpu.model);
  const detectedBoost = hardware.cpu.boostGhz;
  const base = hardware.cpu.baseGhz;
  const boost = knownBoost && (detectedBoost == null || (base != null && detectedBoost <= base + 0.15)) ? knownBoost : detectedBoost;
  const clocks = [ghz(base), boost && (base == null || boost > base + 0.05) ? `hasta ${ghz(boost)}` : null].filter(Boolean);
  const memoryLabel = gpu && isSharedGraphics(gpu.dedicated, gpu.vramMb)
    ? `Memoria compartida (hasta ${sharedMemoryGb(hardware.ram.totalGb)} GB)`
    : gpu?.vramMb
      ? `${(gpu.vramMb / 1024).toLocaleString("es-AR", { maximumFractionDigits: 1 })} GB de VRAM`
      : "VRAM no informada";
  return (
    <aside className="panel">
      <h2>Mi PC</h2>
      <div className="hw-list">
        <article className="hw-card">
          <div className="hw-icon"><Cpu size={18} /></div>
          <div>
            <strong>{cpuDisplayName(hardware.cpu.model)}</strong>
            <span>{hardware.cpu.cores} núcleos / {hardware.cpu.threads} hilos{clocks.length ? ` · ${clocks.join(" · ")}` : ""}</span>
          </div>
        </article>
        <article className="hw-card">
          <div className="hw-icon"><Gpu size={18} /></div>
          <div>
            <strong>{gpu ? gpuDisplayName(gpu.model, hardware.cpu.model) : "Sin placa detectada"}</strong>
            <span>
              {memoryLabel}
              {hardware.gpus.length > 1 ? ` · ${hardware.gpus.length} placas, usamos la dedicada` : ""}
            </span>
            {gpu?.dedicated ? <em className="tag">Dedicada</em> : null}
          </div>
        </article>
        <article className="hw-card">
          <div className="hw-icon"><MemoryStick size={18} /></div>
          <div>
            <strong>{hardware.ram.totalGb} GB de RAM</strong>
            <span>{[hardware.ram.type, hardware.ram.speedMhz ? `${hardware.ram.speedMhz} MHz` : null].filter(Boolean).join(" · ") || "Velocidad no informada"}</span>
          </div>
        </article>
        <article className="hw-card">
          <div className="hw-icon"><HardDrive size={18} /></div>
          <div>
            <strong>{hardware.disks.length ? hardware.disks.map((disk) => disk.name).join(" · ") : "Sin discos"}</strong>
            <span>{hardware.disks.map((disk) => `${disk.kind} ${diskSize(disk.sizeGb)}`).join(" · ") || "No se pudieron leer"}</span>
          </div>
        </article>
        <article className="hw-card">
          <div className="hw-icon"><Monitor size={18} /></div>
          <div>
            <strong>{hardware.displays[0] ? `${hardware.displays[0].width}×${hardware.displays[0].height}` : "Pantalla no detectada"}</strong>
            <span>{hardware.displays.map((display) => display.refreshHz ? `${display.refreshHz} Hz` : "Hz no detectados").join(" · ") || "Sin datos de refresco"}</span>
          </div>
        </article>
        <article className="hw-card">
          <div className="hw-icon"><ScanLine size={18} /></div>
          <div>
            <strong>{hardware.os.label}</strong>
            <span>Leído el {new Date(hardware.scannedAt).toLocaleString("es-AR", { dateStyle: "medium", timeStyle: "short" })}</span>
          </div>
        </article>
      </div>
      <div className="history">
        <h2><History size={16} /> Historial</h2>
        {history.length === 0 ? <p className="sub">Todavía no chequeaste ningún juego.</p> : history.map((entry) => (
          <button key={entry.id} className="history-item" type="button" onClick={() => onHistory(entry.gameKey)}>
            <span className={`mini-lamp ${entry.light}`} />
            <span>
              <b>{entry.gameName}</b>
              <span className="sub">{entry.fpsLabel} · {new Date(entry.at).toLocaleDateString("es-AR", { day: "2-digit", month: "short" })}</span>
            </span>
          </button>
        ))}
        {history.length > 0 ? <button className="ghost" type="button" onClick={onClearHistory}>Borrar historial</button> : null}
      </div>
    </aside>
  );
}

export function GameSearch({
  query,
  hits,
  open,
  onQuery,
  onPick,
  onFocus,
}: {
  query: string;
  hits: GameSummary[];
  open: boolean;
  onQuery: (value: string) => void;
  onPick: (game: GameSummary) => void;
  onFocus: (open: boolean) => void;
}) {
  const popular = POPULAR_KEYS.map((id) => bundledGames().find((game) => game.id === id)).filter((game) => game != null).map((game) => toSummary(game));
  return (
    <div className="search-wrap">
      <label className="search">
        <Search size={18} />
        <input
          value={query}
          placeholder="Buscá un juego, por ejemplo Cyberpunk o Valorant"
          onChange={(event) => onQuery(event.target.value)}
          onFocus={() => onFocus(true)}
          onBlur={() => window.setTimeout(() => onFocus(false), 160)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && hits[0]) onPick(hits[0]);
          }}
        />
      </label>
      {open && hits.length > 0 ? (
        <div className="suggest" role="listbox">
          {hits.map((hit) => (
            <button key={hit.key} type="button" onMouseDown={() => onPick(hit)}>
              <span>{hit.name}</span>
              <em className="source">{hit.source === "steam" ? "Steam" : "Incluido"}</em>
            </button>
          ))}
        </div>
      ) : null}
      {!query ? (
        <div className="chips">
          {popular.map((game) => (
            <button key={game.key} className="chip" type="button" onClick={() => onPick(game)}>{game.name}</button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function ModelSelect({ label, value, kind, onChange }: { label: string; value: string; kind: "cpu" | "gpu"; onChange: (id: string) => void }) {
  const groups = kind === "gpu"
    ? [
        ["NVIDIA", GPUS.filter((item) => item.vendor === "nvidia")],
        ["AMD", GPUS.filter((item) => item.vendor === "amd")],
        ["Intel", GPUS.filter((item) => item.vendor === "intel")],
      ] as const
    : [
        ["Intel", CPUS.filter((item) => item.vendor === "intel")],
        ["AMD", CPUS.filter((item) => item.vendor === "amd")],
      ] as const;
  return (
    <label className="picker">
      {label}
      <select value={value} onChange={(event) => onChange(event.target.value)}>
        <option value="">Elegí el modelo más parecido</option>
        {groups.map(([name, items]) => (
          <optgroup key={name} label={name}>
            {items.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </optgroup>
        ))}
      </select>
    </label>
  );
}

export function ResultView({
  game,
  light,
  tier,
  bottleneck,
  suggested,
  cells,
  warnings,
  anchorNote,
  gpuRatio,
  cpuRatio,
  plan,
  needsGpu,
  needsCpu,
  needsReqGpu,
  needsReqCpu,
  gpuId,
  cpuId,
  reqGpuId,
  reqCpuId,
  onGpu,
  onCpu,
  onReqGpu,
  onReqCpu,
}: {
  game: GameDetails;
  light: Light;
  tier: TierLabel;
  bottleneck: Bottleneck;
  suggested: FpsCell & { label: string };
  cells: FpsCell[];
  warnings: { code: string; text: string }[];
  anchorNote: string;
  gpuRatio: number | null;
  cpuRatio: number | null;
  plan: SettingsPlan | null;
  needsGpu: boolean;
  needsCpu: boolean;
  needsReqGpu: boolean;
  needsReqCpu: boolean;
  gpuId: string;
  cpuId: string;
  reqGpuId: string;
  reqCpuId: string;
  onGpu: (id: string) => void;
  onCpu: (id: string) => void;
  onReqGpu: (id: string) => void;
  onReqCpu: (id: string) => void;
}) {
  const copy = LIGHT_COPY[light];
  const cell = (resolution: (typeof RESOLUTIONS)[number], preset: (typeof PRESETS)[number]) =>
    cells.find((item) => item.resolution === resolution && item.preset === preset);
  return (
    <section className="result">
      <article className={`verdict ${light}`}>
        <TrafficLight light={light} />
        <div>
          <p className="kicker">{copy.name} · {TIER_COPY[tier]}</p>
          <h3>{copy.headline}</h3>
          <p className="note">{copy.detail} {BOTTLENECK_COPY[bottleneck]}.</p>
        </div>
        <div className="fps">
          <b>{fpsLabel(suggested)}</b>
          <span>{suggested.label}</span>
        </div>
      </article>
      <div className="meta">
        <span className="pill">{game.sourceLabel}</span>
        {gpuRatio != null ? <span className="pill">Placa al {Math.round(gpuRatio * 100)}% del ancla</span> : null}
        {cpuRatio != null ? <span className="pill">CPU al {Math.round(cpuRatio * 100)}% del ancla</span> : null}
      </div>
      <p className="note">{anchorNote} Esto es una estimación, no medimos FPS reales en tu PC.</p>
      {warnings.map((warning) => <p key={warning.code} className="warn">{warning.text}</p>)}
      {needsGpu ? <ModelSelect label="No reconocimos tu placa. Elegí la más parecida." kind="gpu" value={gpuId} onChange={onGpu} /> : null}
      {needsCpu ? <ModelSelect label="No reconocimos tu procesador. Elegí el más parecido." kind="cpu" value={cpuId} onChange={onCpu} /> : null}
      {needsReqGpu ? <ModelSelect label="No pudimos leer la placa que pide el juego." kind="gpu" value={reqGpuId} onChange={onReqGpu} /> : null}
      {needsReqCpu ? <ModelSelect label="No pudimos leer el procesador que pide el juego." kind="cpu" value={reqCpuId} onChange={onReqCpu} /> : null}
      {plan ? <Plan plan={plan} /> : light === "verde" ? <p className="note">Estás holgado para este juego. El semáforo ya da verde sin tocar nada.</p> : null}
      <div className="split">
        <div className="panel">
          <h2>FPS estimados</h2>
          <table>
            <thead>
              <tr>
                <th />
                {PRESETS.map((preset) => <th key={preset}>{presetName(preset)}</th>)}
              </tr>
            </thead>
            <tbody>
              {RESOLUTIONS.map((resolution) => (
                <tr key={resolution}>
                  <th>{resolutionName(resolution)}</th>
                  {PRESETS.map((preset) => {
                    const item = cell(resolution, preset);
                    const active = suggested.resolution === resolution && suggested.preset === preset;
                    if (!item) return <td key={preset}>—</td>;
                    return (
                      <td key={preset} className={active ? "on" : item.vram === "insuficiente" ? "bad" : ""}>
                        {item.low}–{item.high}
                        {item.vram === "insuficiente" ? <div>poca VRAM</div> : null}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Requirements game={game} />
      </div>
    </section>
  );
}

function Plan({ plan }: { plan: SettingsPlan }) {
  return (
    <section className="plan">
      <header>
        <div>
          <p className="kicker">Ajustes para que ande mejor</p>
          <h3>{plan.transition}</h3>
        </div>
      </header>
      <div className="compare">
        <div className="side">
          <TrafficLight light={plan.before.light} size="sm" />
          <div>
            <b>{plan.before.fpsLabel}</b>
            <span className="sub">{plan.before.detail}</span>
          </div>
        </div>
        <span className="arrow">→</span>
        <div className="side">
          <TrafficLight light={plan.after.light} size="sm" />
          <div>
            <b>{plan.after.fpsLabel}</b>
            <span className="sub">{plan.after.detail}</span>
          </div>
        </div>
      </div>
      <div className="advice">
        {plan.settings.map((advice) => <AdviceRow key={advice.id} advice={advice} />)}
      </div>
    </section>
  );
}

function AdviceRow({ advice }: { advice: Advice }) {
  const Icon = ADVICE_ICONS[advice.id] ?? Sparkles;
  return (
    <article>
      <div className="hw-icon"><Icon size={16} /></div>
      <div>
        <strong>{advice.title}</strong>
        <div className="sub">{advice.detail}</div>
      </div>
      <em className={`impact ${advice.impact}`}>{advice.impact}</em>
    </article>
  );
}

function Requirements({ game }: { game: GameDetails }) {
  const blocks = [
    ["Mínimo", game.requirements.minimum],
    ["Recomendado", game.requirements.recommended],
  ] as const;
  return (
    <div className="panel req">
      <h2>Requisitos</h2>
      {blocks.map(([title, tier]) => (
        <div key={title}>
          <h4>{title}</h4>
          {tier ? (
            <p>
              {tier.cpuNames.join(" o ") || "CPU no especificada"}
              <br />
              {tier.gpuNames.join(" o ") || tier.raw || "Placa no especificada"}
              <br />
              {[tier.ramGb ? `${tier.ramGb} GB RAM` : null, tier.vramGb ? `${tier.vramGb} GB VRAM` : null, tier.storageGb ? `${tier.storageGb} GB` : null, tier.wantsSsd ? "SSD" : null].filter(Boolean).join(" · ")}
            </p>
          ) : <p className="sub">No está publicado.</p>}
        </div>
      ))}
    </div>
  );
}

export function EmptySearch(): ReactNode {
  return (
    <div className="empty">
      <h3>Elegí un juego</h3>
      <p>Si está en Steam, leemos los requisitos de la ficha pública. Si no hay internet, igual funcionan Valorant, LoL, Fortnite, GTA V, Cyberpunk, CS2, Warzone, EA FC, Minecraft, Elden Ring, RDR2 y Forza.</p>
    </div>
  );
}

export { cellLabel };

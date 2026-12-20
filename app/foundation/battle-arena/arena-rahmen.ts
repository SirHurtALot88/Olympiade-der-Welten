/**
 * RUCKEL-AUFZEICHNER der Arena (Chris 20.12.: „trotz starkem Rechner hat es geruckelt, und man weiß nicht was“).
 * Schreibt eine Zeit lang (Standard 60 s) je Bild auf: Bildzeit der Seite, Aufteilung im Motor (Simulation / Zeichnen / HUD),
 * wie viele Simulationstakte im Bild liefen, dazu lange Aufgaben, lange Animationsbilder (Chrome) und Sprünge im Heap (GC-Hinweis).
 * Aussetzer über 25 ms bekommen Zeitpunkt, die Motor-Aufteilung und das zuletzt gelaufene Ereignis (Ticker-Zeile).
 *
 * Reine Messung: kein Sim-Zustand, keine Zufallsziehung, kein Einfluss auf die Wertung (Fingerabdruck gleich). Der Motor meldet je Bild
 * an `window.__arenaRahmen.bild(...)` und je Ticker-Zeile an `.ereignis(...)`, aber nur solange `.aktiv` gesetzt ist.
 * Auch für Aufnahme-Skripte lesbar: `window.__arenaRahmen.start(sekunden)`, `.stopp()`, `.ergebnis()`, `.zusammenfassung()`.
 */

export const RAHMEN_DAUER_S = 60;
/** Ab dieser Bildzeit (ms) zählt ein Bild als Aussetzer. */
export const RAHMEN_AUSSETZER_MS = 25;
/** Länger als das zwischen zwei Bildern gilt als Pause (anderer Tab, Fenster verdeckt) und fließt nicht in die Zahlen ein. */
export const RAHMEN_PAUSE_MS = 1000;
/** Wie weit vor einem Aussetzer ein Ereignis noch als „laufend“ gilt. */
const EREIGNIS_FENSTER_MS = 1500;
const HEAP_SPRUNG_BYTES = 512 * 1024;

export type MotorBild = {
  ts: number;
  disc?: string;
  tempo?: number;
  ticks: number;
  simMs: number;
  drawMs: number;
  hudMs: number;
  ganzMs: number;
  schnell?: boolean;
};

type Verbindung = { n: string; kind?: string; t: number };

export type LangeAufgabe = {
  art: "longtask" | "long-animation-frame";
  t: number;
  dauer: number;
  /** Nur Chrome: Dauer, in der das Bild blockiert war. */
  blockiert?: number;
  /** Nur long-animation-frame: Beginn von Stil/Layout und Zeichnen (ms seit Start), zeigt, ob Skript oder Layout das Bild frisst. */
  stilLayoutAb?: number;
  zeichnenAb?: number;
  skripte?: { quelle: string; ausloeser: string; dauer: number }[];
};

export type Aussetzer = {
  t: number;
  bildzeit: number;
  nummer: number;
  motor: { simMs: number; drawMs: number; hudMs: number; ganzMs: number; ticks: number } | null;
  /** Rest der Bildzeit außerhalb des Motors (Seite, Browser-Zeichnen, GC, andere Skripte); null ohne Motor-Messung. */
  ausserhalbMs: number | null;
  ereignis: { text: string; art?: string; vorMs: number } | null;
  heapSprung: number | null;
  langeAufgaben: number;
};

export type RahmenErgebnis = {
  version: 1;
  meta: Record<string, unknown>;
  zusammenfassung: RahmenZusammenfassung;
  aussetzer: Aussetzer[];
  langeAufgaben: LangeAufgabe[];
  ereignisse: { t: number; n: string; kind?: string }[];
  /** Spaltenweise je Bild (gleich lang). t und dt in ms seit Start bzw. zum Vorbild; Motor-Spalten null ohne Motor-Messung. */
  bilder: {
    t: number[];
    dt: number[];
    ticks: (number | null)[];
    simMs: (number | null)[];
    drawMs: (number | null)[];
    hudMs: (number | null)[];
    heapKb: (number | null)[];
  };
};

export type RahmenZusammenfassung = {
  dauerS: number;
  bilder: number;
  fpsMittel: number;
  bildzeitMittelMs: number;
  bildzeitP50Ms: number;
  bildzeitP95Ms: number;
  bildzeitP99Ms: number;
  bildzeitMaxMs: number;
  aussetzerAnzahl: number;
  aussetzerLaengsterMs: number;
  aussetzerLaengsterBeiS: number | null;
  /** Größter Anteil an den Aussetzern: wo die Zeit steckt. */
  aussetzerUrsache: { motorSim: number; motorZeichnen: number; motorHud: number; ausserhalb: number; ohneMessung: number };
  langeAufgabenAnzahl: number;
  langeAufgabenLaengsterMs: number;
  heapSpruengeAnzahl: number;
  /** Simulationstakt: Takte je Bild und Abstand zwischen Bildern mit Takt. */
  takt: {
    messbar: boolean;
    bilderMitTakt: number;
    bilderOhneTakt: number;
    mehrAlsEinTakt: number;
    abstandMittelMs: number;
    abstandStreuungMs: number;
    abstandMaxMs: number;
  };
  motorMittelMs: { sim: number; zeichnen: number; hud: number; ganz: number } | null;
  text: string[];
};

const runde = (v: number, st = 1) => Math.round(v * 10 ** st) / 10 ** st;

function perzentil(sortiert: number[], q: number): number {
  if (!sortiert.length) return 0;
  return sortiert[Math.min(sortiert.length - 1, Math.floor(sortiert.length * q))]!;
}

type Roh = {
  t: number[];
  dt: number[];
  ticks: (number | null)[];
  simMs: (number | null)[];
  drawMs: (number | null)[];
  hudMs: (number | null)[];
  ganzMs: (number | null)[];
  heapKb: (number | null)[];
};

/** Rechnet aus den Rohspalten, den Ereignissen und den langen Aufgaben die Auswertung. Rein, ohne Browser, daher testbar. */
export function werteRahmenAus(
  roh: Roh,
  ereignisse: Verbindung[],
  lange: LangeAufgabe[],
  meta: Record<string, unknown>,
  dauerS: number,
): RahmenErgebnis {
  const n = roh.t.length;
  const gueltig: number[] = [];
  for (let i = 1; i < n; i++) if (roh.dt[i]! <= RAHMEN_PAUSE_MS) gueltig.push(i);
  const dts = gueltig.map((i) => roh.dt[i]!);
  const sortiert = [...dts].sort((a, b) => a - b);
  const summe = dts.reduce((a, b) => a + b, 0);
  const mittel = dts.length ? summe / dts.length : 0;

  const aussetzer: Aussetzer[] = [];
  const ursache = { motorSim: 0, motorZeichnen: 0, motorHud: 0, ausserhalb: 0, ohneMessung: 0 };
  let heapSpruenge = 0;
  for (let i = 1; i < n; i++) {
    const h = roh.heapKb[i] != null && roh.heapKb[i - 1] != null ? (roh.heapKb[i]! - roh.heapKb[i - 1]!) * 1024 : null;
    if (h != null && h < -HEAP_SPRUNG_BYTES) heapSpruenge++;
  }
  for (const i of gueltig) {
    const dt = roh.dt[i]!;
    if (dt < RAHMEN_AUSSETZER_MS) continue;
    const t = roh.t[i]!;
    const ganz = roh.ganzMs[i];
    const motor =
      ganz != null
        ? { simMs: roh.simMs[i]!, drawMs: roh.drawMs[i]!, hudMs: roh.hudMs[i]!, ganzMs: ganz, ticks: roh.ticks[i] ?? 0 }
        : null;
    const aus = motor ? Math.max(0, dt - motor.ganzMs) : null;
    if (motor && aus != null) {
      const teile: [keyof typeof ursache, number][] = [
        ["motorSim", motor.simMs],
        ["motorZeichnen", motor.drawMs],
        ["motorHud", motor.hudMs],
        ["ausserhalb", aus],
      ];
      teile.sort((a, b) => b[1] - a[1]);
      ursache[teile[0]![0]]++;
    } else ursache.ohneMessung++;
    let ereignis: Aussetzer["ereignis"] = null;
    for (let k = ereignisse.length - 1; k >= 0; k--) {
      const e = ereignisse[k]!;
      if (e.t > t) continue;
      if (t - e.t <= EREIGNIS_FENSTER_MS) ereignis = { text: e.n, art: e.kind, vorMs: runde(t - e.t, 0) };
      break;
    }
    const h = roh.heapKb[i] != null && roh.heapKb[i - 1] != null ? (roh.heapKb[i]! - roh.heapKb[i - 1]!) * 1024 : null;
    aussetzer.push({
      t: runde(t, 1),
      bildzeit: runde(dt, 1),
      nummer: i,
      motor: motor && {
        simMs: runde(motor.simMs),
        drawMs: runde(motor.drawMs),
        hudMs: runde(motor.hudMs),
        ganzMs: runde(motor.ganzMs),
        ticks: motor.ticks,
      },
      ausserhalbMs: aus != null ? runde(aus) : null,
      ereignis,
      heapSprung: h != null ? Math.round(h) : null,
      langeAufgaben: lange.filter((a) => a.t < t && a.t + a.dauer > t - dt).length,
    });
  }
  aussetzer.sort((a, b) => b.bildzeit - a.bildzeit);
  const laengster = aussetzer[0] ?? null;

  // Simulationstakt: die Simulation rechnet fest 60 Takte je Sekunde; auf einem Schirm mit anderer Rate verteilen sich die Takte
  // ungleich auf die Bilder (0, 1 oder 2 je Bild). Ungleiche Abstände zwischen den Bildern mit Takt sieht man als Ruckeln.
  let mitTakt = 0, ohneTakt = 0, mehrAlsEins = 0;
  const abstaende: number[] = [];
  let letzterTaktT: number | null = null;
  const taktMessbar = roh.ticks.some((x) => x != null);
  if (taktMessbar) {
    for (let i = 0; i < n; i++) {
      const tk = roh.ticks[i];
      if (tk == null) continue;
      if (tk > 0) {
        mitTakt++;
        if (tk > 1) mehrAlsEins++;
        if (letzterTaktT != null && roh.t[i]! - letzterTaktT <= RAHMEN_PAUSE_MS) abstaende.push(roh.t[i]! - letzterTaktT);
        letzterTaktT = roh.t[i]!;
      } else ohneTakt++;
    }
  }
  const abMittel = abstaende.length ? abstaende.reduce((a, b) => a + b, 0) / abstaende.length : 0;
  const abStreu = abstaende.length ? Math.sqrt(abstaende.reduce((a, b) => a + (b - abMittel) ** 2, 0) / abstaende.length) : 0;

  const mot = gueltig.filter((i) => roh.ganzMs[i] != null);
  const mm = (sp: (number | null)[]) => (mot.length ? mot.reduce((a, i) => a + (sp[i] ?? 0), 0) / mot.length : 0);
  const motorMittelMs = mot.length
    ? { sim: runde(mm(roh.simMs), 2), zeichnen: runde(mm(roh.drawMs), 2), hud: runde(mm(roh.hudMs), 2), ganz: runde(mm(roh.ganzMs), 2) }
    : null;

  const z: RahmenZusammenfassung = {
    dauerS: runde(dauerS, 1),
    bilder: n,
    fpsMittel: mittel ? runde(1000 / mittel) : 0,
    bildzeitMittelMs: runde(mittel),
    bildzeitP50Ms: runde(perzentil(sortiert, 0.5)),
    bildzeitP95Ms: runde(perzentil(sortiert, 0.95)),
    bildzeitP99Ms: runde(perzentil(sortiert, 0.99)),
    bildzeitMaxMs: runde(sortiert[sortiert.length - 1] ?? 0),
    aussetzerAnzahl: aussetzer.length,
    aussetzerLaengsterMs: laengster ? laengster.bildzeit : 0,
    aussetzerLaengsterBeiS: laengster ? runde(laengster.t / 1000) : null,
    aussetzerUrsache: ursache,
    langeAufgabenAnzahl: lange.length,
    langeAufgabenLaengsterMs: lange.reduce((m, a) => Math.max(m, a.dauer), 0),
    heapSpruengeAnzahl: heapSpruenge,
    takt: {
      messbar: taktMessbar,
      bilderMitTakt: mitTakt,
      bilderOhneTakt: ohneTakt,
      mehrAlsEinTakt: mehrAlsEins,
      abstandMittelMs: runde(abMittel),
      abstandStreuungMs: runde(abStreu),
      abstandMaxMs: runde(abstaende.reduce((m, x) => Math.max(m, x), 0)),
    },
    motorMittelMs,
    text: [],
  };
  const t: string[] = [];
  t.push(`${z.bilder} Bilder in ${z.dauerS} s: Ø ${z.fpsMittel} fps, Bildzeit Ø ${z.bildzeitMittelMs} ms, 95 % ${z.bildzeitP95Ms} ms, 99 % ${z.bildzeitP99Ms} ms, max ${z.bildzeitMaxMs} ms`);
  t.push(
    z.aussetzerAnzahl
      ? `Aussetzer über ${RAHMEN_AUSSETZER_MS} ms: ${z.aussetzerAnzahl}, längster ${z.aussetzerLaengsterMs} ms bei ${z.aussetzerLaengsterBeiS} s${laengster?.ereignis ? ` (Ereignis: „${laengster.ereignis.text.slice(0, 60)}“)` : ""}`
      : `Keine Aussetzer über ${RAHMEN_AUSSETZER_MS} ms`,
  );
  if (z.aussetzerAnzahl && taktMessbar) {
    const u = z.aussetzerUrsache;
    t.push(`Wo die Zeit steckt (Aussetzer): Simulation ${u.motorSim}, Zeichnen ${u.motorZeichnen}, HUD ${u.motorHud}, außerhalb Motor ${u.ausserhalb}`);
  }
  t.push(`Lange Aufgaben: ${z.langeAufgabenAnzahl}${z.langeAufgabenAnzahl ? `, längste ${runde(z.langeAufgabenLaengsterMs, 0)} ms` : ""}; Heap-Sprünge (GC-Hinweis, auch kleine): ${z.heapSpruengeAnzahl}`);
  if (taktMessbar)
    t.push(`Sim-Takt: ${mitTakt} Bilder mit Takt, ${ohneTakt} ohne, ${mehrAlsEins} mit mehr als einem; Abstand Ø ${z.takt.abstandMittelMs} ms ± ${z.takt.abstandStreuungMs} (max ${z.takt.abstandMaxMs})`);
  else t.push("Keine Motor-Messung (diese Disziplin meldet nichts an den Aufzeichner)");
  z.text = t;

  return {
    version: 1,
    meta,
    zusammenfassung: z,
    aussetzer: aussetzer.slice(0, 200),
    langeAufgaben: lange.slice(0, 400),
    ereignisse: ereignisse.slice(-600).map((e) => ({ t: runde(e.t, 0), n: e.n.slice(0, 120), kind: e.kind })),
    bilder: {
      t: roh.t.map((x) => runde(x, 1)),
      dt: roh.dt.map((x) => runde(x, 1)),
      ticks: roh.ticks,
      simMs: roh.simMs.map((x) => (x == null ? null : runde(x, 2))),
      drawMs: roh.drawMs.map((x) => (x == null ? null : runde(x, 2))),
      hudMs: roh.hudMs.map((x) => (x == null ? null : runde(x, 2))),
      heapKb: roh.heapKb,
    },
  };
}

function fuelle(roh: Roh, i: number, b: MotorBild) {
  roh.ticks[i] = b.ticks;
  roh.simMs[i] = b.simMs;
  roh.drawMs[i] = b.drawMs;
  roh.hudMs[i] = b.hudMs;
  roh.ganzMs[i] = b.ganzMs;
}

export type RahmenSchreiber = {
  aktiv: boolean;
  bild: (b: MotorBild) => void;
  ereignis: (text: string, art?: string) => void;
  start: (sekunden?: number, beiEnde?: (e: RahmenErgebnis) => void) => void;
  stopp: () => RahmenErgebnis | null;
  ergebnis: () => RahmenErgebnis | null;
  zusammenfassung: () => RahmenZusammenfassung | null;
  /** Verbleibende Sekunden, 0 wenn nicht aktiv. */
  rest: () => number;
};

type PerfMitHeap = Performance & { memory?: { usedJSHeapSize: number } };

/**
 * Hängt den Aufzeichner als `window.__arenaRahmen` ein (einmal je Seite) und gibt ihn zurück. Eigene requestAnimationFrame-Schleife
 * läuft nur zwischen start() und stopp(); die Bildzeit kommt von der Seite, die Aufteilung vom Motor (über den rAF-Zeitstempel verbunden).
 */
export function installiereRahmenSchreiber(): RahmenSchreiber {
  const w = window as unknown as { __arenaRahmen?: RahmenSchreiber };
  if (w.__arenaRahmen) return w.__arenaRahmen;

  let roh: Roh | null = null;
  let ereignisse: Verbindung[] = [];
  let lange: LangeAufgabe[] = [];
  let motorJeTs = new Map<number, MotorBild>();
  let zeileJeTs = new Map<number, number>();
  let raf = 0;
  let timer = 0;
  let t0 = 0;
  let letztes = 0;
  let dauerMs = 0;
  let ende: ((e: RahmenErgebnis) => void) | undefined;
  let obs: PerformanceObserver[] = [];
  let letztes_ergebnis: RahmenErgebnis | null = null;
  let disc = "";
  let tempo = 0;

  const s: RahmenSchreiber = {
    aktiv: false,
    bild(b) {
      if (!s.aktiv) return;
      if (b.disc) disc = b.disc;
      if (b.tempo != null) tempo = b.tempo;
      // Je nach Reihenfolge der rAF-Aufrufe im Bild war unsere Zeile schon geschrieben (dann füllen wir sie) oder kommt noch (dann merken).
      const zeile = zeileJeTs.get(b.ts);
      if (zeile !== undefined && roh) {
        fuelle(roh, zeile, b);
        return;
      }
      motorJeTs.set(b.ts, b);
      if (motorJeTs.size > 20) {
        const erste = motorJeTs.keys().next().value;
        if (erste !== undefined) motorJeTs.delete(erste);
      }
    },
    ereignis(text, art) {
      if (!s.aktiv) return;
      ereignisse.push({ n: text, kind: art, t: performance.now() - t0 });
      if (ereignisse.length > 2000) ereignisse.splice(0, 500);
    },
    start(sekunden = RAHMEN_DAUER_S, beiEnde) {
      if (s.aktiv) return;
      roh = { t: [], dt: [], ticks: [], simMs: [], drawMs: [], hudMs: [], ganzMs: [], heapKb: [] };
      ereignisse = [];
      lange = [];
      motorJeTs = new Map();
      zeileJeTs = new Map();
      letztes_ergebnis = null;
      ende = beiEnde;
      dauerMs = sekunden * 1000;
      t0 = performance.now();
      letztes = 0;
      s.aktiv = true;
      const perf = performance as PerfMitHeap;
      const schritt = (ts: number) => {
        if (!s.aktiv || !roh) return;
        const t = ts - t0;
        const m = motorJeTs.get(ts);
        zeileJeTs.set(ts, roh.t.length);
        if (zeileJeTs.size > 20) {
          const erste = zeileJeTs.keys().next().value;
          if (erste !== undefined) zeileJeTs.delete(erste);
        }
        roh.t.push(t);
        roh.dt.push(letztes ? t - letztes : 0);
        letztes = t;
        roh.ticks.push(m ? m.ticks : null);
        roh.simMs.push(m ? m.simMs : null);
        roh.drawMs.push(m ? m.drawMs : null);
        roh.hudMs.push(m ? m.hudMs : null);
        roh.ganzMs.push(m ? m.ganzMs : null);
        roh.heapKb.push(perf.memory ? Math.round(perf.memory.usedJSHeapSize / 1024) : null);
        raf = requestAnimationFrame(schritt);
      };
      raf = requestAnimationFrame(schritt);
      const arten = (PerformanceObserver as unknown as { supportedEntryTypes?: string[] }).supportedEntryTypes ?? [];
      for (const art of ["longtask", "long-animation-frame"] as const) {
        if (!arten.includes(art)) continue;
        try {
          const o = new PerformanceObserver((liste) => {
            for (const e of liste.getEntries() as unknown as Record<string, unknown>[]) {
              const a: LangeAufgabe = { art, t: (e.startTime as number) - t0, dauer: runde(e.duration as number, 1) };
              if (art === "long-animation-frame") {
                if (typeof e.blockingDuration === "number") a.blockiert = runde(e.blockingDuration, 1);
                if (typeof e.styleAndLayoutStart === "number") a.stilLayoutAb = runde((e.styleAndLayoutStart as number) - t0, 1);
                if (typeof e.renderStart === "number") a.zeichnenAb = runde((e.renderStart as number) - t0, 1);
                const sk = (e.scripts as Record<string, unknown>[] | undefined) ?? [];
                a.skripte = sk.slice(0, 4).map((x) => ({
                  quelle: String(x.sourceURL || x.invoker || "").slice(-80),
                  ausloeser: String(x.invokerType ?? ""),
                  dauer: runde(Number(x.duration) || 0, 1),
                }));
              } else if (e.attribution) {
                // Kein weiterer Inhalt nötig; die Dauer genügt.
              }
              lange.push(a);
            }
          });
          o.observe({ type: art, buffered: false });
          obs.push(o);
        } catch {
          /* nicht unterstützt */
        }
      }
      timer = window.setTimeout(() => {
        const e = s.stopp();
        if (e && ende) ende(e);
      }, dauerMs);
    },
    stopp() {
      if (!s.aktiv || !roh) return letztes_ergebnis;
      s.aktiv = false;
      cancelAnimationFrame(raf);
      window.clearTimeout(timer);
      for (const o of obs) {
        try {
          o.takeRecords();
          o.disconnect();
        } catch {
          /* egal */
        }
      }
      obs = [];
      const dauerS = (performance.now() - t0) / 1000;
            const nav = navigator as Navigator & { deviceMemory?: number; userAgentData?: { brands?: unknown } };
      let cv: HTMLCanvasElement | null = null;
      document.querySelectorAll("canvas").forEach((c) => {
        if (!cv || c.width * c.height > cv.width * cv.height) cv = c;
      });
      const meta = {
        gestartet: new Date(Date.now() - dauerS * 1000).toISOString(),
        dauerS: runde(dauerS, 1),
        disziplin: disc || null,
        tempo,
        seite: location.pathname,
        userAgent: navigator.userAgent,
        kerne: navigator.hardwareConcurrency ?? null,
        speicherGb: nav.deviceMemory ?? null,
        pixelverhaeltnis: window.devicePixelRatio,
        fenster: [window.innerWidth, window.innerHeight],
        schirm: [screen.width, screen.height],
        leinwand: cv ? [(cv as HTMLCanvasElement).width, (cv as HTMLCanvasElement).height] : null,
        sichtbar: document.visibilityState,
        langeAufgabenUnterstuetzt: (PerformanceObserver as unknown as { supportedEntryTypes?: string[] }).supportedEntryTypes ?? [],
        heapMessbar: Boolean((performance as PerfMitHeap).memory),
        hinweis: "Bildzeit je Bild von der Seite (rAF); Motor-Aufteilung nur für Disziplinen, die den Motor-Hauptlauf nutzen. Wertung und Spielstand unberührt.",
      };
      letztes_ergebnis = werteRahmenAus(roh, ereignisse, lange, meta, dauerS);
      roh = null;
      return letztes_ergebnis;
    },
    ergebnis: () => letztes_ergebnis,
    zusammenfassung: () => letztes_ergebnis?.zusammenfassung ?? null,
    rest: () => (s.aktiv ? Math.max(0, Math.ceil((dauerMs - (performance.now() - t0)) / 1000)) : 0),
  };
  w.__arenaRahmen = s;
  return s;
}

/** Lädt das Ergebnis als JSON-Datei herunter. */
export function ladeRahmenHerunter(e: RahmenErgebnis): string {
  const disc = String(e.meta.disziplin ?? "arena").replace(/[^a-z0-9_-]/gi, "");
  const name = `arena-ruckeln-${disc}-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-")}.json`;
  const blob = new Blob([JSON.stringify(e)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 5000);
  return name;
}

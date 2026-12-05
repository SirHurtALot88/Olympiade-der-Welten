/**
 * AUTOMATISCHES FEHLERPROTOKOLL — Schreibweg (Audit-Punkt 23).
 *
 * Unerwartete Fehler aus Browser (`auto-browser`) und API-Routen (`auto-server`) landen als
 * Meldung im selben Kanal wie die Flagge: `saveBugReport` -> `data/bug-reports/` -> Cron auf dem
 * Server -> Branch `bug-reports`. Ein zweiter Speicherweg existiert absichtlich nicht.
 *
 * Schutz gegen Flut: Filter fuer Harmloses, Entprellung (1 je Stunde je Schluessel), Tageskappe.
 * Die Bremse liegt im Speicher und wird beim ersten Gebrauch aus den heutigen Dateien aufgefuellt,
 * damit ein Neustart (jeder Deploy) sie nicht zuruecksetzt.
 */
import fs from "node:fs";
import path from "node:path";

import {
  fehlerSchluessel,
  istHarmlosFehler,
  kuerzeMeldung,
  kuerzeStack,
  neueAutoBremse,
  pruefeAutoBremse,
  schwaerzeUrl,
  type AutoBremse,
  type AutoQuelle,
} from "@/lib/bug-report/auto-meldung-filter";
import { resolveReporter } from "@/lib/bug-report/bug-report-reporter";
import {
  BUG_REPORTS_DIR,
  saveBugReport,
  type BugReportRecord,
  type BugReportReporter,
} from "@/lib/bug-report/bug-report-service";
import { fehlerprotokollAktiv } from "@/lib/resolve/fehlerprotokoll";

let bremse: AutoBremse | null = null;

/** Nur fuer Tests. */
export function setzeAutoBremseZurueck() {
  bremse = null;
}

/** Bremse aus den heutigen Auto-Meldungen aufbauen (einmal je Prozess). */
function holeBremse(jetzt: number): AutoBremse {
  if (bremse) return bremse;
  const neu = neueAutoBremse();
  try {
    const heute = new Date(jetzt).toISOString().slice(0, 10);
    neu.tag = heute;
    if (fs.existsSync(BUG_REPORTS_DIR)) {
      for (const name of fs.readdirSync(BUG_REPORTS_DIR)) {
        // Dateiname: bug-<ISO mit - statt :.>-<zufall>.json — der Tag steht vorn.
        if (!name.startsWith(`bug-${heute}`) || !name.endsWith(".json")) continue;
        try {
          const record = JSON.parse(fs.readFileSync(path.join(BUG_REPORTS_DIR, name), "utf8")) as BugReportRecord;
          if (record.quelle !== "auto-browser" && record.quelle !== "auto-server") continue;
          neu.anzahl += 1;
          const zeit = Date.parse(record.createdAt);
          if (record.fehler?.schluessel && Number.isFinite(zeit)) {
            neu.letzte.set(record.fehler.schluessel, Math.max(neu.letzte.get(record.fehler.schluessel) ?? 0, zeit));
          }
        } catch {
          // kaputte Datei ueberspringen
        }
      }
    }
  } catch {
    // Ohne Ablage faengt die Bremse leer an — besser als gar nicht zu melden.
  }
  bremse = neu;
  return neu;
}

export type AutoFehlerEingabe = {
  quelle: AutoQuelle;
  art: string;
  name?: string | null;
  message: string | null | undefined;
  stack?: string | null;
  url?: string | null;
  view?: string | null;
  path?: string | null;
  tab?: string | null;
  pageTitle?: string | null;
  userAgent?: string | null;
  viewport?: { width: number; height: number } | null;
  clientTime?: string | null;
  methode?: string | null;
  route?: string | null;
  /** Schon im Request-Kontext angestossen (Cookies sind spaeter nicht mehr lesbar). */
  reporter?: Promise<BugReportReporter>;
};

export type AutoMeldungErgebnis =
  | { gemeldet: true; reportId: string }
  | { gemeldet: false; grund: "aus" | "harmlos" | "entprellt" | "tageskappe" | "fehler" };

/** Gemeinsamer Eingang fuer Browser (ueber die Route) und Server (Fehler in API-Routen). */
export async function meldeAutoFehler(
  eingabe: AutoFehlerEingabe,
  optionen: { jetzt?: number; aktiv?: boolean } = {},
): Promise<AutoMeldungErgebnis> {
  try {
    if (!(optionen.aktiv ?? fehlerprotokollAktiv())) return { gemeldet: false, grund: "aus" };
    const message = kuerzeMeldung(eingabe.message);
    const stack = kuerzeStack(eingabe.stack);
    if (istHarmlosFehler(message, stack)) return { gemeldet: false, grund: "harmlos" };

    const jetzt = optionen.jetzt ?? Date.now();
    const schluessel = fehlerSchluessel(message, stack);
    const entscheidung = pruefeAutoBremse(holeBremse(jetzt), schluessel, jetzt);
    if (!entscheidung.erlaubt) return { gemeldet: false, grund: entscheidung.grund };

    const reporter = await (eingabe.reporter ?? resolveReporter());
    const ergebnis = saveBugReport({
      note: `[${eingabe.quelle}] ${message}`.slice(0, 700),
      view: eingabe.view ?? null,
      path: eingabe.path ?? eingabe.route ?? null,
      tab: eingabe.tab ?? null,
      pageTitle: eingabe.pageTitle ? eingabe.pageTitle.slice(0, 300) : null,
      url: schwaerzeUrl(eingabe.url),
      userAgent: eingabe.userAgent ? eingabe.userAgent.slice(0, 300) : null,
      viewport: eingabe.viewport ?? null,
      clientTime: eingabe.clientTime ?? null,
      reporter,
      quelle: eingabe.quelle,
      fehler: {
        art: eingabe.art.slice(0, 40),
        name: eingabe.name ? eingabe.name.slice(0, 80) : null,
        message,
        stack,
        schluessel,
        methode: eingabe.methode ?? null,
        route: eingabe.route ?? null,
      },
    });
    return { gemeldet: true, reportId: ergebnis.reportId };
  } catch {
    // Das Protokoll darf nie selbst zum Fehler werden.
    return { gemeldet: false, grund: "fehler" };
  }
}

/**
 * Unerwarteter Fehler in einer API-Route. Feuer-und-vergiss: wird NICHT erwartet, damit die
 * Antwort an den Spieler nicht auf Git wartet. Aufgerufen aus `koopSchreibkonfliktAntwort` (der
 * gemeinsamen Stelle, an der 76 Routen ihre 500er bauen) und aus `instrumentation.ts`.
 */
export function meldeServerFehler(error: unknown, kontext: { methode?: string | null; route?: string | null } = {}) {
  if (!fehlerprotokollAktiv()) return;
  const err = error instanceof Error ? error : null;
  const message = err ? err.message : typeof error === "string" ? error : safeJson(error);
  // Sitzung JETZT lesen, solange wir noch im Request stehen; geschrieben wird erst danach.
  const reporter = resolveReporter();
  setTimeout(() => {
    void meldeAutoFehler({
      reporter,
      quelle: "auto-server",
      art: "api-route",
      name: err?.name ?? null,
      message,
      stack: err?.stack ?? null,
      methode: kontext.methode ?? null,
      route: kontext.route ?? null,
    });
  }, 0);
}

function safeJson(value: unknown): string {
  try {
    return JSON.stringify(value) ?? String(value);
  } catch {
    return String(value);
  }
}

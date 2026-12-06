import type { SortimentRow } from "./viewModel";
import { angebotIsTask } from "../traffic/angebotCheck";

/**
 * Aufgaben-Reiter (UX_VORSCHLAEGE.md Nr. 5, Chris 14.11.2026): feste Filter fuer das Tagesgeschaeft, mit Zaehler, per Adresse
 * (?aufgabe=...) aufrufbar. Dashboard-Zeile "Heute" und Sortiment-Reiter nutzen dieselbe Zaehlung.
 */
export type TaskKey = "alle" | "nachbestellen" | "preis" | "auslisten" | "markiert" | "daten" | "aufraeumen" | "markt" | "angebot";

export const TASKS: { key: TaskKey; label: string; hint: string }[] = [
  { key: "alle", label: "Alle", hint: "Alle aktiven Artikel mit den Standardfiltern." },
  { key: "nachbestellen", label: "Nachbestellen", hint: "Nachbestellen fällig: Mindestbestand erreicht, ausverkauft mit Verkaufstempo oder Reichweite unter 1,5 Monaten. Zurückgestellte zählen nicht." },
  { key: "preis", label: "Preis ändern", hint: "Dein VK liegt unter (zu günstig) oder über (zu teuer) der Zielspanne, oder das Angebot wird angeschaut, aber nicht gekauft (eBay-Traffic, 30+ Aufrufe, kein Verkauf). Artikel mit Bestand." },
  { key: "auslisten", label: "Auslisten", hint: "Maßnahme laut Sortiment-Status: Preis senken, Auslaufen lassen oder Auslisten, oder das Angebot hatte in 90 Tagen keinen einzigen Aufruf (eBay-Traffic)." },
  { key: "markiert", label: "Markiert", hint: "Von dir zum Auslisten vorgemerkt." },
  { key: "daten", label: "Daten prüfen", hint: "Zahlen, denen du nicht trauen kannst: EK fehlt bei Bestand oder bisherigem Verkauf („noch nie eingekauft“ zählt nicht); Verlust trotz mindestens 3 Verkäufen in 365 Tagen." },
  { key: "markt", label: "Markt prüfen", hint: "Die Preisliste ist unsicher (günstigstes Angebot oder Ø 1 Tag weit weg vom Trend), der Trend hat sich um mehr als 25 % von Ø 30 Tage entfernt, oder du hast den Marktwert von Hand gesetzt. Nur Artikel mit Bestand." },
  { key: "angebot", label: "Angebot prüfen", hint: "Das Angebot selbst prüfen (Kampagnenbericht): viel gesehen, aber nie geklickt (Titel und Merkmale), oder mindestens 15 Klicks ohne Verkauf (Preis gegen Markt, Foto, Zustand). Wer schon bei „Preis ändern“ wegen Traffic steht, kommt hier nicht doppelt. Abgehakte fallen 30 Tage heraus." },
  { key: "aufraeumen", label: "Aufräumen", hint: "Bei eBay beendet, aber in Billbee noch geführt; doppelt angelegt; Name passt nicht zum Set-Code." },
];

/** Ab so vielen Tagen Berichtsalter erscheint der Hinweis „Kampagnenbericht neu hochladen“ in der Aufgabenleiste (Review 02.12., U3). */
export const REPORT_HINT_DAYS = 35;

export interface ReportHint {
  days: number;
  text: string;
  /** Die Karte auf der Anzeigen-Seite. */
  href: string;
}

/** Hinweis auf einen veralteten Kampagnenbericht; `reportAt` ist das Berichtsende (ISO-Datum), null ohne Bericht. */
export function reportAgeHint(reportAt: string | null | undefined, now: Date): ReportHint | null {
  if (!reportAt) return null;
  const at = new Date(reportAt);
  if (Number.isNaN(at.getTime())) return null;
  const days = Math.floor((now.getTime() - at.getTime()) / 86_400_000);
  if (days < REPORT_HINT_DAYS) return null;
  const d = `${reportAt.slice(8, 10)}.${reportAt.slice(5, 7)}.`;
  return { days, text: `Kampagnenbericht vom ${d}, bitte neu hochladen (${days} Tage alt)`, href: "/anzeigen#traffic-bericht" };
}

export const isTaskKey = (v: string | null | undefined): v is TaskKey => TASKS.some((t) => t.key === v);

type TaskRow = Pick<SortimentRow, "articleId" | "active" | "hidden" | "stock" | "reorderDue" | "market" | "lifecycle" | "delistMarkedAt" | "ebayEndedAt" | "codeName" | "traffic"> & Partial<Pick<SortimentRow, "angebot">> & Partial<Pick<SortimentRow, "ekMissing" | "neverBought" | "dbIIPercent" | "windows">>;

const isCleanup = (r: TaskRow, dupIds: ReadonlySet<string>) => (r.active && !!r.ebayEndedAt) || dupIds.has(r.articleId) || r.codeName?.mismatch === true;

/**
 * Daten pruefen: EK fehlt (Chris 01.12.: "noch nie eingekauft" = nie verkauft, kein Bestand, kein EK ist NICHT "EK fehlt"; mit Bestand oder Verkauf schon),
 * Verlust trotz mindestens 3 Verkaeufen. Die alte Seite /ek-fehlt ist in diese Aufgabe aufgegangen. "EK ueber Markt" ist der Filter "VK vs. Markt"
 * (gegen den reinen Kartenwert); als Aufgabe war der Vergleich zirkulaer, weil der Marktwert den eigenen EK doppelt enthaelt.
 */
function isDataIssue(r: TaskRow): boolean {
  const sold365 = r.windows?.["365"]?.qty ?? 0;
  if (r.ekMissing) return r.neverBought !== undefined ? !r.neverBought : r.stock > 0 || sold365 > 0;
  return sold365 >= 3 && (r.dbIIPercent ?? 0) < 0;
}

/** Gehoert die Zeile zur Aufgabe? `dupIds`: Artikel, die zu einer Doppelt-Gruppe gehoeren. Ausgeblendete zaehlen nie. */
export function matchesTask(task: TaskKey, r: TaskRow, dupIds: ReadonlySet<string>): boolean {
  if (r.hidden) return false;
  switch (task) {
    case "alle":
      return true;
    case "nachbestellen":
      return r.reorderDue === true;
    case "preis":
      return (r.active && r.stock > 0 && !!r.market?.rated && (r.market.status === "zu_guenstig" || r.market.status === "zu_teuer")) || (r.traffic?.kind === "angesehen" && r.traffic.action);
    case "auslisten":
      return (r.active && r.stock > 0 && !!r.lifecycle) || (r.traffic?.kind === "unsichtbar" && r.traffic.action);
    case "markiert":
      return !!r.delistMarkedAt;
    case "angebot":
      return r.active && r.stock > 0 && angebotIsTask(r.angebot);
    case "aufraeumen":
      return isCleanup(r, dupIds);
    case "markt":
      return r.active && r.stock > 0 && !!r.market?.check;
    case "daten":
      return r.active && !isCleanup(r, dupIds) && isDataIssue(r);
  }
}

export function taskCounts(rows: ReadonlyArray<TaskRow>, dupIds: ReadonlySet<string>): Record<TaskKey, number> {
  const out: Record<TaskKey, number> = { alle: 0, nachbestellen: 0, preis: 0, auslisten: 0, markiert: 0, daten: 0, aufraeumen: 0, markt: 0, angebot: 0 };
  for (const r of rows) {
    if (r.hidden) continue;
    for (const t of TASKS) if (t.key !== "alle" && matchesTask(t.key, r, dupIds)) out[t.key]++;
    if (r.active) out.alle++;
  }
  return out;
}

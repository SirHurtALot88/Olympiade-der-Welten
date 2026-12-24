/**
 * VORSTAND_GESPRAECH_REGEL „neu" (13.12.): dasselbe Saisonziel mit anderer Latte (Konzept `docs/design/vorstand-ziel-tausch-07-12.md`,
 * Abschnitt 1, Platz 2). Reine Rechnung ohne Abhaengigkeit zu Service oder Spielstand, damit der Refresh der Ziele
 * (`mergeStoredTeamObjectives`) sie lesen kann, ohne einen Importkreis zu bauen.
 *
 * Nur Ziele mit einer Zahl als Marke und einer Zahl als Stand haben eine Latte: Ligarang (Rangziele, Gehaltsquote, Transferbilanz),
 * Cash-Reserve in C, Team-Moral. Alles andere (Anzahl-Ziele, Ja/Nein-Ziele) hat keine; dort bleibt der Tausch gegen ein anderes Ziel.
 */
import type { TeamSeasonObjectiveRecord, TeamSeasonObjectiveStatus } from "@/lib/data/olyDataTypes";

export type ZielLatte = NonNullable<TeamSeasonObjectiveRecord["lattenTausch"]>;

/** Wie die Latte gerechnet wird: Rang (kleiner ist besser) oder Mindestwert (groesser ist besser). */
export type LattenArt = Pick<ZielLatte, "richtung" | "format"> & { marke: number };

/** Lohn bei Erreichen: leichter Latte halber Lohn, schwerer anderthalbfacher (Konzept Abschnitt 1). */
export const LATTE_LOHN_LEICHTER = 0.5;
export const LATTE_LOHN_SCHWERER = 1.5;

function zahlAus(wert: unknown): number | null {
  if (typeof wert === "number" && Number.isFinite(wert)) return wert;
  if (typeof wert === "string") {
    const m = /(-?\d+(?:[.,]\d+)?)/.exec(wert);
    if (m) {
      const n = Number(m[1]!.replace(",", "."));
      if (Number.isFinite(n)) return n;
    }
  }
  return null;
}

/** Der aktuelle Stand als Zahl („#5" und 5 werden 5, „offen" wird null). */
export function lattenStand(o: Pick<TeamSeasonObjectiveRecord, "currentValue">): number | null {
  return zahlAus(o.currentValue);
}

/** Hat dieses Ziel eine Latte, die sich verschieben laesst? Dann Art und aktuelle Marke, sonst null. */
export function lattenArtVon(o: Pick<TeamSeasonObjectiveRecord, "objectiveId" | "label" | "targetValue" | "currentValue" | "lattenTausch">): LattenArt | null {
  // Die geltende Marke: nach einer spaeteren Vereinbarung steht sie in `targetValue`, nicht mehr in der Latte.
  if (o.lattenTausch) return { richtung: o.lattenTausch.richtung, format: o.lattenTausch.format, marke: zahlAus(o.targetValue) ?? o.lattenTausch.marke };
  const id = o.objectiveId;
  const marke = zahlAus(o.targetValue);
  if (marke == null) return null;
  if (id === "expectation-rank" || /^sport-axis-rank-[a-z]+-top-\d+$/.test(id)) {
    return { richtung: "rang", format: typeof o.targetValue === "string" ? "top" : "zahl", marke };
  }
  if (/^sport-rank-\d+$/.test(id)) return { richtung: "rang", format: typeof o.targetValue === "string" ? "top" : "zahl", marke };
  if (id === "finance-salary-ratio") return { richtung: "rang", format: "zahl", marke };
  if (id === "finance-net-transfer-balance") {
    if (/^Cash-Reserve/.test(o.label)) return { richtung: "min", format: "zahl", marke };
    return { richtung: "rang", format: "zahl", marke };
  }
  if (id === "morale-team-average") return { richtung: "min", format: "min", marke };
  return null;
}

/** Die neue Marke: Rang um drei Plaetze (Rang 9 wird 12 bzw. 6), Mindestwert um ein Viertel; schon erfuellt und angehoben: anderthalbfach. */
export function neueMarke(art: LattenArt, wie: "leichter" | "schwerer", teamCount: number, angehoben = false): number {
  if (art.richtung === "rang") {
    const schritt = 3;
    const wert = wie === "leichter" ? art.marke + schritt : art.marke - schritt;
    return Math.max(1, Math.min(Math.max(1, teamCount), Math.round(wert)));
  }
  const faktor = wie === "leichter" ? 0.75 : angehoben ? 1.5 : 1.25;
  const wert = art.marke * faktor;
  return art.marke >= 20 ? Math.round(wert) : Math.round(wert * 10) / 10;
}

/** Status gegen eine Latte, mit denselben Schwellen wie `statusForRank` / `statusForMin` des Generators. */
export function statusFuerLatte(art: Pick<LattenArt, "richtung" | "marke">, stand: number | null): TeamSeasonObjectiveStatus {
  if (stand == null) return "open";
  if (art.richtung === "rang") {
    if (stand <= art.marke) return "completed";
    if (stand <= art.marke + 4) return "at_risk";
    return "failed";
  }
  if (stand >= art.marke) return "completed";
  if (stand >= art.marke * 0.85) return "at_risk";
  return "failed";
}

/** Die Marke so geschrieben, wie der Generator sie schreibt („Top 12", „>= 51", 12). */
export function markeAlsWert(art: Pick<ZielLatte, "format">, marke: number): number | string {
  if (art.format === "top") return `Top ${marke}`;
  if (art.format === "min") return `>= ${marke}`;
  return marke;
}

/**
 * Der Refresh: das gespeicherte Ziel mit Latte behaelt seine Marke; Stand kommt vom Generator, Status und Vertrauenswirkung
 * werden gegen die neue Marke gerechnet. Ein Hochrechnungs-Ziel (`provisional`) wird nie „verfehlt", wie im Generator.
 */
export function wendeLatteAn(
  gespeichert: TeamSeasonObjectiveRecord,
  frisch: TeamSeasonObjectiveRecord,
): Pick<TeamSeasonObjectiveRecord, "targetValue" | "status" | "boardConfidenceDelta" | "rewardCash"> {
  const l = gespeichert.lattenTausch!;
  let status = statusFuerLatte(l, lattenStand(frisch));
  if (frisch.provisional && status === "failed") status = "at_risk";
  return {
    targetValue: markeAlsWert(l, l.marke),
    status,
    boardConfidenceDelta: status === "completed" ? l.deltaOk : status === "failed" ? -Math.abs(l.deltaFail) : status === "at_risk" ? -0.15 : 0,
    rewardCash: status === "completed" ? l.rewardCash : undefined,
  };
}

const r2 = (v: number) => Math.round(v * 100) / 100;

/** Was ein Ziel beim Erreichen bzw. Verfehlen an Vertrauen bringt (beides positiv geschrieben); ohne Angabe 0,3 wie im Office. */
export function zielLohn(o: Pick<TeamSeasonObjectiveRecord, "status" | "boardConfidenceDelta">): { ok: number; fail: number } {
  const delta = o.boardConfidenceDelta ?? 0;
  const ok = o.status === "completed" ? delta : Math.max(0, delta);
  const fail = Math.abs(Math.min(0, delta));
  return { ok: r2(ok > 0 ? ok : 0.3), fail: r2(fail > 0 ? fail : 0.3) };
}

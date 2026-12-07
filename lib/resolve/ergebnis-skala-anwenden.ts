/**
 * ERGEBNISSKALA E1 IN DER ENGINE (18.11., lib/resolve/ergebnis-skala.ts, docs/design/ergebnisskala-18-11.md).
 *
 * Nachlauf EINER Disziplin in `legacy-matchday-resolve-engine.ts`, NACHDEM die Team-Zeilen (Ausgang,
 * 2/1/0, Pod-Platz, Marge) und die Spieler-PP feststehen. Er aendert NUR die Anzeige-/Tiebreaker-Groessen
 * `verhaeltnis`, `ergebnisNormiert`, `miniDmPod.wert` und `margeM90` (die verwendete Bezugsgroesse) --
 * nie `teamPoints`, `rank`, `outcome`, Pod-Platz oder Spieler-PP. Wer gewinnt, bleibt also, was der
 * Motor bzw. die Bruecke entschieden hat.
 *
 * Eingaben je Zeile:
 *   - Ausgang: aus dem Vorzeichen des schon gebuchten Verhaeltnisses (das alte D ist fuer jeden Sieg >= 1,
 *     fuer jedes Remis 0, s. `berechneVerhaeltnisBetrag()`); bei Pods der Platz.
 *   - Marge: `marge` (Duell: |Seitenstand-Differenz|; Pod: Abstand zum naechstbesseren Platz).
 *   - Leistung: mittlere Spieler-PP der Seite (`pointsAwarded` der persistierten Spielerzeilen, also
 *     dieselbe Zahl, die Ledger und Anzeige sehen).
 */
import type { DisciplineTeamResolvePreview } from "@/lib/resolve/legacy-matchday-resolve-types";
import {
  berechneDuellErgebnisE1,
  berechnePodErgebnisE1,
  ergebnisSkalaAnker,
  margeFuerAnker,
  type PodAnkerVariante,
} from "@/lib/resolve/ergebnis-skala";
import { tabellenDifferenzDuell, tabellenDifferenzPod } from "@/lib/resolve/tabellen-differenz-skala";

type SpielerZeile = { teamId: string; playerId?: string | null; disciplineSide?: string | null; pointsAwarded?: number | null };

function mittel(werte: readonly number[]): number | null {
  if (werte.length === 0) return null;
  return werte.reduce((a, b) => a + b, 0) / werte.length;
}

const rundeMarge = (x: number) => (Number.isFinite(x) ? Math.round(x * 10000) / 10000 : 0);
const feldVon = (k: number | null | undefined) => (typeof k === "number" && Number.isFinite(k) ? Math.round(k) : null);

export function wendeErgebnisSkalaE1An(input: {
  teamResults: DisciplineTeamResolvePreview[];
  spielerZeilen: readonly SpielerZeile[];
  disciplineId: string;
  playerCount: number | null | undefined;
  /** Battlefield: Anker-Variante des Spieltag-Formats (`orte3` = altes Format, alte Anker). */
  podVariante?: PodAnkerVariante;
  /**
   * PP-Tagesanker: C2-PP je Spieler VOR dem Tagesanker. Hat ein Spieler hier einen Eintrag, zaehlt er (nicht
   * `pointsAwarded`); die E1-Anker sind auf diese Werte gezogen, der Tagesfaktor darf das Niveau nicht verschieben.
   */
  ppVorAnkerByPlayerId?: ReadonlyMap<string, number> | null;
  /**
   * DAUER NACH KADERGROESSE (30.11., lib/resolve/dauer-nach-kadergroesse.ts): Verhaeltnis der Punkte-Marge gegenueber der gezogenen
   * Blockzahl (gemessen); Marge und Seitenstand werden vor der Anker-Lesung durch diesen Faktor geteilt. Weglassen/1 = unveraendert.
   */
  margeFaktor?: number | null;
  /**
   * TABELLEN-DIFFERENZ (07.12., lib/resolve/tabellen-differenz.ts): Regel DIESES Spieltags. "neu" ersetzt NUR `verhaeltnis`
   * durch die Tabellen-Differenz (lib/resolve/tabellen-differenz-skala.ts); `ergebnisNormiert`, `miniDmPod.wert` und
   * `margeM90` bleiben E1. Weglassen/"alt" = `verhaeltnis` ist der E1-Abstand wie vorher.
   */
  tabellenDifferenz?: "alt" | "neu" | null;
}): void {
  const td = input.tabellenDifferenz === "neu";
  const variante = input.podVariante ?? "standard";
  const mf = input.margeFaktor && input.margeFaktor > 0 ? input.margeFaktor : 1;
  const ppJeSeite = new Map<string, number[]>();
  for (const z of input.spielerZeilen) {
    const vorAnker = z.playerId ? input.ppVorAnkerByPlayerId?.get(z.playerId) : undefined;
    const pp =
      typeof vorAnker === "number" && Number.isFinite(vorAnker)
        ? vorAnker
        : typeof z.pointsAwarded === "number" && Number.isFinite(z.pointsAwarded)
          ? z.pointsAwarded
          : 0;
    const k = `${z.teamId}::${z.disciplineSide ?? ""}`;
    const liste = ppJeSeite.get(k) ?? [];
    liste.push(pp);
    ppJeSeite.set(k, liste);
  }
  const leistung = (teamId: string, seite: string | null | undefined) => mittel(ppJeSeite.get(`${teamId}::${seite ?? ""}`) ?? []);

  // DUELLE (Arena und PPS-Duell-Bruecke).
  for (const zeile of input.teamResults) {
    if (zeile.miniDmPod || typeof zeile.verhaeltnis !== "number" || !zeile.opponentTeamId) continue;
    const gegner = input.teamResults.find((x) => x.teamId === zeile.opponentTeamId && x.disciplineSide === zeile.disciplineSide) ?? null;
    const outcome = zeile.verhaeltnis > 0 ? "win" : zeile.verhaeltnis < 0 ? "loss" : "draw";
    const e1Eingabe = {
      disciplineId: input.disciplineId,
      playerCount: input.playerCount,
      outcome,
      marge: (typeof zeile.marge === "number" ? zeile.marge : 0) / mf,
      seiten: zeile.duellSeiten && mf !== 1 ? ([zeile.duellSeiten[0] / mf, zeile.duellSeiten[1] / mf] as const) : (zeile.duellSeiten ?? null),
      leistungEigen: leistung(zeile.teamId, zeile.disciplineSide),
      leistungGegner: gegner ? leistung(gegner.teamId, gegner.disciplineSide) : null,
      variante: input.podVariante,
    } as const;
    const e1 = berechneDuellErgebnisE1(e1Eingabe);
    zeile.verhaeltnis = e1.verhaeltnis;
    zeile.ergebnisNormiert = e1.ergebnis;
    zeile.margeM90 = e1.bezug;
    zeile.ergebnisSkala = "e1";
    // Dieselbe Marge, die E1 liest (Quelle der Disziplin: nativ, relativ oder Leistung) -- Grundlage der Tabellen-Differenz
    // und ihrer kuenftigen Nachmessung an echten Spieltagen.
    // WERTUNGSMODUS (Chris 07.12.: „bei 1v1 müsste es dann 5:0 direkt da stehen ... gilt für ALLE Berechnugen vno solo und
    // team“): im Solo-Modus ist die Marge die Duellbilanz -- der Dauer-Faktor (Punkte je Blockzahl) gilt dort nicht. E1 teilt
    // sie trotzdem (ein 6:0 im Eiskunstlauf-Solo wurde so zu D = 1); die Tabellen-Differenz nimmt die echte Bilanz.
    const soloOhneFaktor = zeile.wertungsModus === "solo" && mf !== 1;
    const skalaEingabe = soloOhneFaktor
      ? { ...e1Eingabe, marge: typeof zeile.marge === "number" ? zeile.marge : 0, seiten: zeile.duellSeiten ?? null }
      : e1Eingabe;
    const skalaMarge = margeFuerAnker(ergebnisSkalaAnker(input.disciplineId, "duell", input.playerCount, variante), skalaEingabe);
    zeile.tabellenSkala = { variante, marge: rundeMarge(skalaMarge), feld: feldVon(input.playerCount) };
    if (td) {
      const wert = tabellenDifferenzDuell({ disciplineId: input.disciplineId, playerCount: input.playerCount, variante, outcome, marge: skalaMarge });
      if (wert != null) {
        zeile.verhaeltnis = wert;
        zeile.tabellenSkala.regel = "neu";
      }
    }
  }

  // VIERERGRUPPEN (Mini-DM, Battlefield, Bahn-Pods): je Pod einmal, Plaetze aus der Wertung.
  const pods = new Map<string, DisciplineTeamResolvePreview[]>();
  for (const zeile of input.teamResults) {
    if (!zeile.miniDmPod) continue;
    const k = `${zeile.miniDmPod.podId}::${zeile.disciplineSide}`;
    const liste = pods.get(k) ?? [];
    liste.push(zeile);
    pods.set(k, liste);
  }
  for (const liste of pods.values()) {
    const sortiert = [...liste].sort((a, b) => (a.miniDmPod!.platz ?? 0) - (b.miniDmPod!.platz ?? 0));
    const e1 = berechnePodErgebnisE1({
      disciplineId: input.disciplineId,
      playerCount: input.playerCount,
      podVariante: input.podVariante,
      sortiert: sortiert.map((z, i) => ({
        luecke: i === 0 ? 0 : typeof z.marge === "number" ? z.marge : 0,
        leistung: leistung(z.teamId, z.disciplineSide),
      })),
    });
    const luecken = sortiert.map((z, i) => (i === 0 ? 0 : typeof z.marge === "number" ? z.marge : 0));
    const tdWerte = td ? tabellenDifferenzPod({ disciplineId: input.disciplineId, playerCount: input.playerCount, variante, luecken }) : null;
    sortiert.forEach((z, i) => {
      z.miniDmPod = { ...z.miniDmPod!, wert: e1.werte[i] ?? z.miniDmPod!.wert };
      z.verhaeltnis = tdWerte?.[i] ?? e1.verhaeltnisse[i] ?? 0;
      z.ergebnisSkala = "e1";
      z.tabellenSkala = { variante, marge: rundeMarge(luecken[i] ?? 0), feld: feldVon(input.playerCount), ...(tdWerte ? { regel: "neu" as const } : {}) };
    });
  }
}

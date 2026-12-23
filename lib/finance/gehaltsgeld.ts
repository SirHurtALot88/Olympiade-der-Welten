/**
 * GEHALTSGELD: eine Zahl fuer alle Anzeigen (Rundgang 3, W1, 22.12.). Markt, Kopfzeile, Finanzen/Budgets und Team lesen hier.
 *
 * Massstab ist die Kaufsperre (`pruefeKaufGegenRahmen`): `frei` ist genau das Jahresgehalt, das sie dem naechsten Kauf laesst.
 * Vorher rechneten die Anzeigen `stand.gehalt.gesamt - ausgegeben`. Das stimmt nicht, sobald der Vorstand fuer Kaderplaetze etwas oben
 * drauf legt: `gesamt` = Budget + Zuschlag, der Zuschlag gilt aber zusaetzlich zur schon bezahlten Gehaltssumme. So stand gleichzeitig
 * „7,1 frei“ (Markt) und „3,1 darueber“ (Kopfzeile) auf dem Schirm, und das „Budget“ fiel mit dem letzten Pflichtspieler um den Zuschlag.
 * Hier ist das Budget deshalb ohne Zuschlag, der Zuschlag steht daneben und wird erklaert. Nur Anzeige: die Regel selbst bleibt.
 */
import { draftBodenSatz, kaufRahmen, pflichtKaderFuer, type VorstandBudgetStand } from "@/lib/finance/vorstand-budgetfreigabe";
import type { GameState } from "@/lib/data/olyDataTypes";
import { gehaltAusKasseGrund, gehaltUndAbloeseWahlweise, type GehaltAusKasse } from "@/lib/finance/gehalt-aus-kasse";

export type Gehaltsgeld = {
  gedeckelt: boolean;
  /** Summe der laufenden Jahresgehaelter. */
  gebunden: number;
  /** Gehaltsbudget des Vorstands OHNE Zuschlag fuer Kaderplaetze. */
  budget: number;
  /** Um so viel liegen die Gehaelter ueber dem Budget (sonst 0). */
  ueber: number;
  /** Jahresgehalt, das der naechste Kauf kosten darf (dieselbe Zahl wie die Kaufsperre). */
  frei: number;
  /** Davon im Budget: Zuschlag aus der uebrigen Kasse (Stempel `gehaltAusKasse`), nur fuer diese Saison. */
  ausKasse: number;
  /** Die laufenden Gehaelter liegen ueber dem Budget des Vorstands, die Kasse traegt sie, und das freie Geld kommt aus der Kasse; sonst `null`. */
  nurKasse: { regelBudget: number; laufend: number; grund: string } | null;
  /** Davon: Zuschlag des Vorstands fuer fehlende Kaderplaetze, nur fuer neue Spieler. */
  kaderZuschlag: number;
  /** Unter dem Pflichtkader sperrt der Vorstand keinen Kauf, auch keinen teureren. */
  ohneSperre: boolean;
  kader: number;
  pflicht: number;
  wunsch: number;
  /** Ein oder zwei Saetze: warum `frei`, `budget` und `ueber` so aussehen; `null`, wenn es nichts zu erklaeren gibt. */
  erklaerung: string | null;
  /** Die Kurzfassung fuer enge Kacheln. */
  kurz: string | null;
};

const c = (v: number) => `${(Math.round(v * 10) / 10).toFixed(1).replace(".", ",")} C`;
const cent = (v: number) => Math.round(v * 100) / 100;

type SatzZahlen = Pick<GehaltAusKasse, "zuschlag" | "zuschlagBasis" | "apronTeil" | "apronAbgabe" | "uebrig" | "transferOhne" | "frei">;

const nachsatz = (a: SatzZahlen) =>
  ` Mehrjährige Verträge müssen auch in den Folgejahren aus den festen Einnahmen bezahlbar sein.${gehaltUndAbloeseWahlweise(a) ? " Wahlweise mit den Ablösen: erst was du wirklich für neue Verträge nutzt, fehlt dort." : ""}`;

/** Der eine Satz zum Zuschlag aus der Kasse (Finanzen, Budget-Gespraech, Hover in Team, Profil und Markt). */
export function gehaltAusKasseSatz(a: SatzZahlen): string {
  return `${c(a.zuschlag)} davon kommen aus der Kasse: nach Rücklage und allem schon Verplanten bleiben ${c(a.zuschlagBasis)} übrig, bis zur Hälfte davon darfst du diese Saison in Gehalt stecken.${nachsatz(a)}`;
}

export function gehaltsgeldAusStand(stand: VorstandBudgetStand, pflichtKader: number): Gehaltsgeld {
  const kp = stand.kaderpflicht;
  // Festes Draft-Budget (22.12.): die Grenze enthaelt den Kaderplatz-Anteil fest, es gibt keinen schrumpfenden Zuschlag daneben.
  const kaderZuschlag = stand.gedeckelt && !kp.draftFest ? kp.zuschlagGehalt : 0;
  const gebunden = stand.gehalt.ausgegeben;
  const budget = cent(stand.gehalt.gesamt - kaderZuschlag);
  const ueber = gebunden > budget + 0.005 ? cent(gebunden - budget) : 0;
  const frei = Math.max(0, stand.gehalt.frei);
  const ohneSperre = stand.gedeckelt && kp.kaderIst < pflichtKader;
  const ak = stand.gehalt.ausKasse;
  const ausKasse = stand.gedeckelt && ak ? ak.zuschlag : 0;
  const nurKasse = ak && ausKasse > 0.004 && gebunden > ak.regelBudget + 0.005 && ak.frei >= frei - 0.005
    ? { regelBudget: ak.regelBudget, laufend: gebunden, grund: gehaltAusKasseGrund(ak) }
    : null;
  const basis = { gedeckelt: stand.gedeckelt, gebunden, budget, ueber, frei, ausKasse, nurKasse, kaderZuschlag, ohneSperre, kader: kp.kaderIst, pflicht: pflichtKader, wunsch: kp.kaderOpt };
  if (!stand.gedeckelt) return { ...basis, erklaerung: null, kurz: null };
  // GEHALT_AUS_KASSE (23.12.): ueber dem Budget des Vorstands, aber die Kasse traegt es. Kein rotes Minus, kein „keine Käufe“.
  if (nurKasse && ak && !ohneSperre) {
    return {
      ...basis,
      erklaerung: `${c(frei)} frei, aus der Kasse. Die laufenden Gehälter (${c(gebunden)}) liegen über dem Budget von ${c(nurKasse.regelBudget)}, Kasse und sichere Einnahmen tragen sie. Von den ${c(ak.zuschlagBasis)}, die danach übrig bleiben, darf diese Saison bis zur Hälfte zusätzlich in Gehalt. ${nurKasse.grund}${nachsatz(ak)}`,
      kurz: `${c(frei)} frei, aus der Kasse. ${nurKasse.grund}`,
    };
  }

  const ueberSatz = ueber > 0 ? `Die Gehälter liegen ${c(ueber)} über dem Budget von ${c(budget)}.` : null;
  // DRAFT_GEHALT_BODEN (22.12.): in Saison 1 bestimmen die Gehaelter nach dem Draft das Budget, das steht vor allem anderen.
  const draftBoden = stand.gehalt.draftBoden;
  if (draftBoden && ueber <= 0 && !ohneSperre) {
    return { ...basis, erklaerung: draftBodenSatz(draftBoden), kurz: draftBoden.spielraum > 0.004 ? `Erstes Jahr: deine Draft-Gehälter (${c(draftBoden.gehalt)}) plus ${c(draftBoden.spielraum)}, die deine Kasse trägt.` : `Erstes Jahr: mindestens deine Gehälter nach dem Draft (${c(draftBoden.gehalt)}).` };
  }
  const saetze: string[] = [];
  let kurz: string | null = null;
  if (ohneSperre) {
    if (ueberSatz) saetze.push(ueberSatz);
    saetze.push(
      `Dein Kader hat ${kp.kaderIst} von ${pflichtKader} Pflichtspielern: bis dahin sperrt der Vorstand keinen Kauf${kaderZuschlag > 0.004 ? ` und plant ${c(kaderZuschlag)} zusätzliches Gehalt dafür ein` : ""}. ${kp.draftFest ? `Sobald du ${pflichtKader} Spieler hast, ist das Budget die Grenze.` : `Ab dem ${pflichtKader}. Spieler rechnet er neu, dann kann dieser Zuschlag wegfallen.`}`,
    );
    kurz = `Bis zum ${pflichtKader}. Spieler ${kaderZuschlag > 0.004 ? `+${c(kaderZuschlag)} extra und ` : ""}kein Kauf gesperrt, danach ${kp.draftFest ? "gilt das Budget" : "rechnet der Vorstand neu"}.${ueber > 0 ? ` Ohne das ${c(ueber)} über Budget.` : ""}`;
  } else if (kaderZuschlag > 0.004) {
    if (ueberSatz) saetze.push(ueberSatz);
    saetze.push(`Für die Plätze bis zum Wunschkader (${kp.kaderIst} von ${kp.kaderOpt}) gibt der Vorstand trotzdem ${c(kaderZuschlag)} Gehalt nur für neue Spieler frei.`);
    kurz = `Kader ${kp.kaderIst}/${kp.kaderOpt}: ${c(kaderZuschlag)} extra, nur für neue Spieler.${ueber > 0 ? ` Sonst ${c(ueber)} über Budget.` : ""}`;
  } else if (ueberSatz) {
    // KADER_SICHERUNG: eigene verlängern und Vertragslose holen geht auch über dem Budget.
    const offen = stand.gehalt.kaderSicherung === true;
    saetze.push(ueberSatz, offen ? "Käufe mit Ablöse sperrt der Vorstand. Eigene Spieler verlängern und Vertragslose holen darfst du trotzdem, verkaufen musst du nicht." : "Neue Verträge und Erhöhungen sperrt der Vorstand, verkaufen musst du nicht.");
    if (kp.bisOpt && kp.kaderIst < kp.kaderOpt && kp.auffuellDeckel === 0) {
      saetze.push(`Für die Plätze bis zum Wunschkader (${kp.kaderIst} von ${kp.kaderOpt}) gibt er nichts dazu, weil die Gehälter schon über seiner Obergrenze liegen.`);
      kurz = offen ? `Über dem Budget: keine Käufe mit Ablöse. Verlängern und Vertragslose gehen.` : `Keine neuen Verträge, auch kein Zuschlag bis zum Wunschkader: Gehälter über der Obergrenze.`;
    } else {
      kurz = offen ? `Über dem Budget: keine Käufe mit Ablöse. Verlängern und Vertragslose gehen.` : `Über dem Budget: keine neuen Verträge, kein Zwangsverkauf.`;
    }
  }
  if (ak && ausKasse > 0.004) {
    saetze.push(gehaltAusKasseSatz(ak));
    kurz ??= `Darin ${c(ausKasse)} aus der Kasse, nur für diese Saison.`;
  }
  return { ...basis, erklaerung: saetze.length > 0 ? saetze.join(" ") : null, kurz };
}

export function gehaltsgeldFuer(gameState: GameState, teamId: string): Gehaltsgeld {
  return gehaltsgeldAusStand(kaufRahmen(gameState, teamId).stand, pflichtKaderFuer(gameState));
}

/**
 * So viel Jahresgehalt muss frei werden (Gehaelter runter bei gleichem Kader), damit ein Kauf mit `salary` durch die Gehaltssperre geht; 0, wenn er schon passt.
 * `frei` ist bei 0 abgeschnitten: liegt der Kader ueber dem Budget, fehlt der Ueberhang zusaetzlich (PM-Sichtung 22.12.). Zwei Wege fuehren ins Ziel, der kleinere zaehlt:
 * unter das Budget kommen, oder unter die Grenze des Zuschlags fuer Kaderplaetze. Verkauft man stattdessen bis unter den Pflichtkader, sperrt der Vorstand ohnehin nichts.
 */
export function gehaltFreizumachen(stand: VorstandBudgetStand, pflichtKader: number, salary: number): number {
  const gg = gehaltsgeldAusStand(stand, pflichtKader);
  if (!gg.gedeckelt || gg.ohneSperre || salary <= gg.frei + 1e-9) return 0;
  const kp = stand.kaderpflicht;
  let fehlt = salary + gg.gebunden - gg.budget;
  const platzGeld = kp.bisOpt && !kp.draftFest ? Math.max(0, kp.kaderOpt - kp.kaderIst) * kp.platzGehalt : 0;
  if (kp.auffuellGrenze != null && salary <= platzGeld + 1e-9) fehlt = Math.min(fehlt, salary + gg.gebunden - kp.auffuellGrenze);
  return cent(Math.max(fehlt, 0));
}

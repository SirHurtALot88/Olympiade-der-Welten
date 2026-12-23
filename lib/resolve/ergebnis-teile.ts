/**
 * WOHER DER TEAM-WERT KOMMT (Chris 22.12.: „was noch fehlt ist dass man sieht WARUM man gewonnen oder verloren hat“).
 *
 * Zerlegt den Wert, mit dem ein Team in eine Disziplin gegangen ist, in seine Bausteine. Die Zerlegung wird beim Auflösen EINMAL
 * gerechnet, reist mit der Vorschau und wird beim Buchen mitgespeichert (`DisciplineResultRecord.teile`), damit die Anzeige später
 * dieselben Zahlen liest. Sie ändert nichts an der Wertung: nur Nachlese aus den Werten, die ohnehin gerechnet wurden.
 *
 * `quelle`:
 *  - "arena": was die Simulation hineinbekommen hat (Eignungspunkte je Spieler, `arena-wert-rechnung`, plus Rollenaufschlag).
 *  - "pps": die Punkte-Rechnung, aus der ein Spiel ohne Simulation gewertet wird (`legacy-score-engine`).
 *
 * In beiden Fällen gilt: staerke + form + karte + moral + kapitaen + verletzung + ermuedung + rolle + uebrige = gesamt.
 */

export type ErgebnisTeileSpieler = {
  playerId: string;
  /** Form (ohne Formkarte), bei "pps" samt Tagesform. */
  form: number;
  karte: number;
  moral: number;
  rolle: number;
  kapitaen: number;
  verletzung: number;
};

export type ErgebnisTeile = {
  quelle: "arena" | "pps";
  staerke: number;
  form: number;
  karte: number;
  moral: number;
  kapitaen: number;
  verletzung: number;
  ermuedung: number;
  rolle: number;
  /** Mutator, Einsatzstufe, Ausrüstung, Team-Power, Gegner-Power und Rundung. */
  uebrige: number;
  gesamt: number;
  /** Nur bei Spielen mit einem Menschen-Team (Spielstand-Größe): Anteile je Spieler. */
  spieler?: ErgebnisTeileSpieler[];
};

import type { EinsatzWertRoh } from "@/lib/resolve/einsatz-wert-teile";

const r1 = (n: number) => Math.round((Number.isFinite(n) ? n : 0) * 10) / 10;
const zahl = (n: number | null | undefined) => (typeof n === "number" && Number.isFinite(n) ? n : 0);

/** Aus Einzelbeiträgen die gerundete Zerlegung bauen; der Rest (Rundung, nicht benannte Anteile) landet in `uebrige`. */
export function schliesseErgebnisTeile(input: {
  quelle: ErgebnisTeile["quelle"];
  staerke: number;
  form: number;
  karte: number;
  moral: number;
  kapitaen: number;
  verletzung: number;
  ermuedung: number;
  rolle: number;
  gesamt: number;
  spieler?: ErgebnisTeileSpieler[] | null;
}): ErgebnisTeile {
  const teile = {
    staerke: r1(input.staerke),
    form: r1(input.form),
    karte: r1(input.karte),
    moral: r1(input.moral),
    kapitaen: r1(input.kapitaen),
    verletzung: r1(input.verletzung),
    ermuedung: r1(input.ermuedung),
    rolle: r1(input.rolle),
  };
  const gesamt = r1(input.gesamt);
  const benannt = Object.values(teile).reduce((a, b) => a + b, 0);
  return {
    quelle: input.quelle,
    ...teile,
    uebrige: r1(gesamt - benannt),
    gesamt,
    ...(input.spieler && input.spieler.length
      ? {
          spieler: input.spieler.map((s) => ({
            playerId: s.playerId,
            form: r1(s.form),
            karte: r1(s.karte),
            moral: r1(s.moral),
            rolle: r1(s.rolle),
            kapitaen: r1(s.kapitaen),
            verletzung: r1(s.verletzung),
          })),
        }
      : {}),
  };
}

/** Was die Punkte-Engine je Spieler rechnet (Ausschnitt aus `LegacyLineupScoreResult["entries"]`). */
export type PpsTeileEintrag = {
  playerId: string;
  baseDisciplineScore?: number | null;
  fatigueAdjustedScore?: number | null;
  injuryMultiplier?: number | null;
  injuryAdjustedScore?: number | null;
  moraleAdjustedScore?: number | null;
  formMultiplierPunkte?: number | null;
  formSystematisch?: number | null;
  formShare?: number | null;
  slotRoleShare?: number | null;
  captainBonus?: number | null;
};

/** Zerlegung der Punkte-Rechnung. `gesamt` ist der fertige Seitenwert (nach einer Gegner-Power). */
export function baueErgebnisTeilePps(input: {
  eintraege: readonly PpsTeileEintrag[];
  staerke: number;
  kapitaen: number | null | undefined;
  gesamt: number;
  mitSpielern: boolean;
  /** Füllt je Spieler die Werte für die Einsatzzeile (`einsatz-wert-teile.ts`). */
  jeSpieler?: Map<string, EinsatzWertRoh>;
}): ErgebnisTeile {
  let ermuedung = 0;
  let verletzung = 0;
  let moral = 0;
  let form = 0;
  let karte = 0;
  let rolle = 0;
  const spieler: ErgebnisTeileSpieler[] = [];
  for (const e of input.eintraege) {
    const basis = zahl(e.baseDisciplineScore);
    const verletzt = e.injuryMultiplier != null && e.injuryMultiplier < 1;
    const nachErmuedung = e.fatigueAdjustedScore ?? basis;
    const nachVerletzung = e.injuryAdjustedScore ?? nachErmuedung;
    const erm = verletzt ? 0 : nachErmuedung - basis;
    // Die Verletzung ersetzt den Abzug der Erschöpfung (legacy-score-engine), deshalb gegen die Basis.
    const vrl = verletzt ? nachVerletzung - basis : 0;
    const mor = e.moraleAdjustedScore == null ? 0 : e.moraleAdjustedScore - nachVerletzung;
    const karteS = zahl(e.formSystematisch) - zahl(e.formMultiplierPunkte);
    const tagesform = e.formShare == null || e.formShare === 0 ? 0 : e.formShare - karteS;
    const formS = zahl(e.formMultiplierPunkte) + tagesform;
    const rolleS = zahl(e.slotRoleShare);
    ermuedung += erm;
    verletzung += vrl;
    moral += mor;
    form += formS;
    karte += e.formShare == null || e.formShare === 0 ? 0 : karteS;
    rolle += rolleS;
    spieler.push({ playerId: e.playerId, form: formS, karte: e.formShare ? karteS : 0, moral: mor, rolle: rolleS, kapitaen: zahl(e.captainBonus), verletzung: vrl });
    input.jeSpieler?.set(e.playerId, { quelle: "pps", eignung: basis, wert: basis, form: formS, karte: e.formShare ? karteS : 0, kapitaen: zahl(e.captainBonus), verletzung: vrl, rolle: rolleS });
  }
  return schliesseErgebnisTeile({
    quelle: "pps",
    staerke: input.staerke,
    form,
    karte,
    moral,
    kapitaen: zahl(input.kapitaen),
    verletzung,
    ermuedung,
    rolle,
    gesamt: input.gesamt,
    spieler: input.mitSpielern ? spieler : null,
  });
}

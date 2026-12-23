/** Alle abgeleiteten Zahlen des Reiters „Vergleich“ in einem Durchgang, damit Urteil, Tabellen und Wirkung dieselbe Rechnung lesen. */
import {
  andereAbsteigend,
  beitragIn,
  fuehrung,
  kaderWirkung,
  kostenJePunkt,
  startet,
  summeVon,
  urteil,
  type Beitrag,
  type Bereich,
  type Fuehrung,
  type KaderWirkung,
  type Urteil,
} from "@/lib/foundation/spielerprofil-vergleich-modell";
import { eckenWerte, mitProfilWerten, type Disziplin, type VergleichSpieler } from "./vergleich-daten";

export type DisziplinReihe = {
  d: Disziplin;
  werte: Array<Bereich | null>;
  beitraege: Array<Beitrag | null>;
  /** „keiner“ = keiner käme in die Startreihe. */
  fuehrung: Fuehrung | { art: "keiner" };
};

export type SpielerErgebnis = {
  s: VergleichSpieler;
  vorn: number;
  summe: Bereich;
  offen: number;
  startplaetze: Bereich;
  staerkstenIn: string[];
  kosten: { von: number; bis: number | null } | null;
  wirkung: KaderWirkung | null;
};

export type Auswertung = {
  reihen: DisziplinReihe[];
  spieler: SpielerErgebnis[];
  ecken: Array<{ id: string; name: string; werte: Array<Bereich | null> }>;
  urteil: Urteil;
  /** Disziplinen, in denen die Führung nur vermutet ist. */
  nochOffen: number;
};

export function baueAuswertung(disziplinenRoh: readonly Disziplin[], spieler: readonly VergleichSpieler[]): Auswertung {
  const disziplinen = mitProfilWerten(disziplinenRoh, spieler);
  const reihen: DisziplinReihe[] = disziplinen.map((d) => {
    const werte = spieler.map((s) => s.eignung(d.id));
    const beitraege = spieler.map((s, i) => beitragIn(werte[i]!, andereAbsteigend(d.kader, s.data.playerId), d.plaetze));
    const keiner = beitraege.every((b) => b != null && startet(b) === "nein");
    return { d, werte, beitraege, fuehrung: keiner ? { art: "keiner" as const } : fuehrung(beitraege) };
  });

  const eckenJe = spieler.map((s) => eckenWerte(s));
  const ecken = (eckenJe[0] ?? []).map((e, i) => ({ id: e.id, name: e.name, werte: eckenJe.map((liste) => liste[i]!.wert) }));
  const eckenFuehrung = ecken.map((e) => ({ name: e.name, f: fuehrung(e.werte) }));

  const ergebnisse: SpielerErgebnis[] = spieler.map((s, i) => {
    const eigeneBeitraege = reihen.map((r) => r.beitraege[i]!);
    const { summe, offen } = summeVon(eigeneBeitraege);
    const startplaetze = eigeneBeitraege.reduce(
      (acc, b) => {
        if (!b) return acc;
        const art = startet(b);
        return { von: acc.von + (art === "ja" ? 1 : 0), bis: acc.bis + (art === "nein" ? 0 : 1) };
      },
      { von: 0, bis: 0 },
    );
    const staerkstenIn = eckenFuehrung
      .map((e) => ({ name: e.name, vorsprung: e.f.art === "sicher" && e.f.index === i ? e.f.vorsprung : 0 }))
      .filter((e) => e.vorsprung > 0)
      .sort((a, b) => b.vorsprung - a.vorsprung)
      .slice(0, 3)
      .map((e) => e.name);
    return {
      s,
      vorn: reihen.filter((r) => (r.fuehrung.art === "sicher" || r.fuehrung.art === "wohl") && r.fuehrung.index === i).length,
      summe,
      offen,
      startplaetze,
      staerkstenIn,
      kosten: kostenJePunkt(s.gehalt, s.abloese?.bereich ?? null, summe),
      wirkung: kaderWirkung(disziplinen, s.data.playerId, s.eigen, s.eignung),
    };
  });

  return {
    reihen,
    spieler: ergebnisse,
    ecken,
    urteil: urteil(ergebnisse.map((e) => e.summe), ergebnisse.map((e) => e.kosten)),
    nochOffen: reihen.filter((r) => r.fuehrung.art === "wohl").length,
  };
}

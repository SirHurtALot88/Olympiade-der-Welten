/**
 * KADER_SICHERUNG IM AUSLAND (22.12., Stempel `kaderSicherung`, Doku `docs/regeln/kader-sicherung.md`, Chris 22.12.: „Vertragslose holen oder eigene
 * verlaengern darf davon niemals geblockt sein … genau fuer solche Situationen sind ja eben auch die Kredite da“).
 *
 * Nach allen Schritten eines Fensters (Jahresabschluss, Handel, gute Freie) fuellt jeder Klub unter `KADER_SICHERUNG_ZIEL` mit den guenstigsten
 * Vertragslosen auf, ohne Gehaltsgrenze und ohne Ruecklage. Bezahlt wird aus der Kasse, den Rest leiht die Bank zu unseren Bedingungen
 * (`computeLoanTerms`, Laufzeit wie unser Notkredit), Raten je Jahresabschluss. Wie bei uns: wer aufgefuellt wurde, leiht auch die Gehaltsluecke der
 * kommenden Saison (`auffuellKreditBetrag`); jeder Klub mit negativer Kasse leiht den Fehlbetrag (bei uns `applyInsolvencyBackstop`).
 *
 * SAISON_KREDIT (22.12., Stempel `saisonKredit`): wie bei uns EIN Kredit je Saison, in ganzen C mit etwas Luft, der die Vorschau bis zum Saisonende deckt
 * (Kasse + feste Einnahmen - Gehalt - Unterhalt - Raten), für jeden Klub. Ein zweiter wird nie aufgenommen: steht die Kasse trotzdem im Minus, wird
 * derselbe Kredit erhöht. Gezählt wird die Saison, die der Kredit DECKT (am Jahresabschluss die kommende, zur Saisonmitte die laufende).
 */
import { auffuellKreditBetrag } from "@/lib/finance/auffuell-kredit";
import { annuityInstallment, computeLoanTerms, INSOLVENCY_BACKSTOP_TERM_SEASONS, SAISON_KREDIT_AUFSTOCKEN_RATEN_GRENZE, saisonKreditBetragFuer } from "@/lib/finance/kredit-konditionen-rein";
import { KADER_SICHERUNG_ZIEL } from "@/lib/resolve/kader-sicherung";

import { bucheKonto, kontoSaison } from "./kontobuch";
import type { KlubDarlehenBuchung, SchattenKredit } from "./schatten-typen";
import { auslandsEinnahmen, gehaltZiel, handgeldVon, merkeOhneGegenueber, laufzeitZiehen, runde, saatAus, zufall, type SpielerMw, type TeamStammKurz } from "./schatten-kern";
import { schattenJahresRaten, schattenRestschuld } from "./schatten-kredit";
import { VERWALTUNG, type AuslandBuchungModus } from "./schatten-parameter";
import type { SchattenTeam, SchattenWeltDaten } from "./schatten-typen";

/** Ein Auslandsklub hat keinen Finanzwert; er zahlt den Bankzins eines mittleren Teams von uns (Standardwert ohne Identitaet). */
export const SCHATTEN_KREDIT_FINANZWERT = 5;

/** Stempel `geldverleiher`: eines unserer Teams leiht den Auslandsklubs, wenn es guenstiger ist als die Bank. */
export type AuslandsGeldgeber = {
  teamId: string;
  /** Was er jetzt insgesamt noch verleihen kann (C). */
  frei: number;
  /** Hoechstens so viel darf bei einem Klub offen sein. */
  jeSchuldner: number;
  /** Sein Zinssatz je Saison zum Bankzins. */
  zins: (bankZins: number) => number;
};

export type AuslandsSicherungErgebnis = {
  welt: SchattenWeltDaten;
  verpflichtet: number;
  /** Aufgenommene Kredite: Klub und Betrag. */
  kredite: Array<{ teamId: string; betrag: number }>;
};

export function sichereAuslandsKader(input: {
  welt: SchattenWeltDaten;
  stamm: readonly TeamStammKurz[];
  mwVon: (id: string) => number | undefined;
  /** Spieler, die nirgends unter Vertrag stehen (weder bei uns noch im Ausland). */
  freiePool: readonly SpielerMw[];
  saison: number;
  kennung: string;
  seed: string;
  /** Stempel `auslandBuchung`: "neu" = Plan-Einnahmen aus dem Sponsor-Topf. */
  buchung?: AuslandBuchungModus;
  /** Stempel `saisonKredit`: ein Kredit je Saison in ganzen C statt der Einzelbetraege. */
  saisonKredit?: boolean;
  /** Stempel `saisonKredit`: die Saison, die dieser Kredit deckt (fehlt = `saison`). */
  deckt?: number;
  /** Stempel `geldverleiher` (nur mit `saisonKredit`, ganze C). */
  geldgeber?: AuslandsGeldgeber | null;
}): AuslandsSicherungErgebnis {
  kontoSaison(input.saison);
  const rng = zufall(saatAus(`${input.seed}:sicherung:${input.kennung}`));
  const stammVon = new Map(input.stamm.map((s) => [s.id, s] as const));
  const teams: SchattenTeam[] = input.welt.teams.map((alt) => ({ ...alt, spieler: alt.spieler.map((v) => ({ ...v })), ...(alt.kredite ? { kredite: alt.kredite.map((k) => ({ ...k })) } : {}) }));
  // Guenstigste zuerst (das Gehalt folgt dem Marktwert).
  const pool = input.freiePool.filter((s) => s.mw > 0).sort((a, b) => a.mw - b.mw || (a.id < b.id ? -1 : 1));
  const aufgefuellt = new Set<string>();
  let verpflichtet = 0;
  // Reihum je ein Spieler an den kleinsten Kader, damit kein Klub alle guenstigen bekommt.
  while (verpflichtet < pool.length) {
    let kleinster: SchattenTeam | null = null;
    for (const team of teams) {
      if (!stammVon.has(team.id) || team.spieler.length >= KADER_SICHERUNG_ZIEL) continue;
      if (!kleinster || team.spieler.length < kleinster.spieler.length || (team.spieler.length === kleinster.spieler.length && team.id < kleinster.id)) kleinster = team;
    }
    if (!kleinster) break;
    const spieler = pool[verpflichtet]!;
    const gehalt = runde(gehaltZiel(spieler.mw, kleinster.k, spieler.id));
    kleinster.spieler.push({ p: spieler.id, g: gehalt, e: input.saison + laufzeitZiehen(rng) });
    bucheKonto(kleinster.id, "handgeld", -handgeldVon(spieler.id, gehalt));
    kleinster.kasse = runde(kleinster.kasse - handgeldVon(spieler.id, gehalt));
    merkeOhneGegenueber(kleinster, handgeldVon(spieler.id, gehalt));
    aufgefuellt.add(kleinster.id);
    verpflichtet += 1;
  }

  const plan = auslandsEinnahmen({ teams, stammVon, faktor: 1, topfAlt: input.welt.topf, modus: input.buchung ?? "alt", ligageld: input.welt.ligageld ? {} : null }).plan;
  const kredite: AuslandsSicherungErgebnis["kredite"] = [];
  const geber = input.saisonKredit ? input.geldgeber ?? null : null;
  let frei = geber?.frei ?? 0;
  const darlehen: KlubDarlehenBuchung[] = [];
  /** Kann der Geber diesem Klub `betrag` leihen? */
  const geberKann = (team: SchattenTeam, betrag: number): boolean =>
    geber != null &&
    betrag <= frei + 1e-9 &&
    (team.kredite ?? []).reduce((a, k) => a + (k.geber === geber.teamId ? k.rest : 0), 0) + betrag <= geber.jeSchuldner + 1e-9;
  const zahleAus = (team: SchattenTeam, betrag: number, teamGeld: string | null): void => {
    if (teamGeld) {
      frei -= betrag;
      bucheKonto(team.id, "klubkredit_aufnahme", betrag, { gegenpartei: `uns:${teamGeld}` });
      darlehen.push({ geber: teamGeld, klub: team.id, art: "vergabe", betrag, saison: input.saison });
    } else {
      bucheKonto(team.id, "kredit_aufnahme", betrag);
    }
    team.kasse = runde(team.kasse + betrag);
    kredite.push({ teamId: team.id, betrag });
  };
  for (const team of teams) {
    if (!stammVon.has(team.id)) continue;
    const einnahmen = plan.get(team.id) ?? 0;
    let betrag = aufgefuellt.has(team.id) || input.saisonKredit
      ? auffuellKreditBetrag({
          kasse: team.kasse,
          auffuellKosten: 0,
          gehaltSumme: team.spieler.reduce((a, v) => a + v.g, 0),
          unterhalt: VERWALTUNG * einnahmen,
          kreditRaten: schattenJahresRaten(team),
          festeEinnahmen: einnahmen,
          restAnteil: 1,
        })
      : auffuellKreditBetrag({ kasse: team.kasse, auffuellKosten: 0, gehaltSumme: 0, unterhalt: 0, kreditRaten: 0, festeEinnahmen: 0, restAnteil: 0 });
    const deckt = input.deckt ?? input.saison;
    const laufende = input.saisonKredit ? (team.kredite ?? []).filter((k) => k.saison === deckt) : [];
    const laufend: SchattenKredit | null = laufende[0] ?? null;
    if (input.saisonKredit) {
      // Mit laufendem Saison-Kredit nur bei Kasse im Minus: eine bloss schlechtere Vorschau loest nichts aus.
      if (laufend && team.kasse >= 0) continue;
      betrag = saisonKreditBetragFuer(betrag);
      // Alle Kredite zusammen nur, soweit die Raten aus den Einnahmen tragbar bleiben (das Auffuellen auf den Mindestkader ist ausgenommen).
      if (einnahmen > 0 && !aufgefuellt.has(team.id)) {
        const raten = laufend ? Math.max(1, laufend.raten) : INSOLVENCY_BACKSTOP_TERM_SEASONS;
        const zins = laufend ? laufend.zins : computeLoanTerms({ principal: Math.max(1, betrag), termSeasons: raten, finances: SCHATTEN_KREDIT_FINANZWERT }).interestRatePerSeason;
        const jeC = annuityInstallment(1000, zins, raten) / 1000;
        const eigene = laufend ? (laufend.raten <= 1 ? laufend.rest * (1 + laufend.zins) : laufend.rate) : 0;
        const platz = einnahmen * SAISON_KREDIT_AUFSTOCKEN_RATEN_GRENZE - (schattenJahresRaten(team) - eigene);
        betrag = Math.min(betrag, Math.max(0, Math.floor(platz / jeC - (laufend?.rest ?? 0))));
      }
    }
    if (betrag <= 0) continue;
    // Aufstocken: beim selben Geldgeber, solange er kann; sonst beim Bankkredit dieser Saison (ein Bankkredit fuer die Saison genuegt).
    const stocken = laufende.find((k) => k.geber && geberKann(team, betrag)) ?? laufende.find((k) => !k.geber) ?? null;
    if (stocken) {
      stocken.rest = runde(stocken.rest + betrag);
      stocken.rate = annuityInstallment(stocken.rest, stocken.zins, Math.max(1, stocken.raten));
      team.kredite = team.kredite!.map((k) => (k === stocken ? { ...stocken } : k));
      zahleAus(team, betrag, stocken.geber ?? null);
      continue;
    }
    const konditionen = computeLoanTerms({ principal: betrag, termSeasons: INSOLVENCY_BACKSTOP_TERM_SEASONS, finances: SCHATTEN_KREDIT_FINANZWERT });
    // Guenstigstes Angebot: der Geldverleiher, wenn sein Zins unter dem der Bank liegt und er kann.
    const geberZins = geber ? geber.zins(konditionen.interestRatePerSeason) : Number.POSITIVE_INFINITY;
    const vomGeber = geber && geberZins < konditionen.interestRatePerSeason && geberKann(team, betrag) ? geber.teamId : null;
    const zins = vomGeber ? geberZins : konditionen.interestRatePerSeason;
    const rate = vomGeber ? annuityInstallment(betrag, zins, INSOLVENCY_BACKSTOP_TERM_SEASONS) : konditionen.installmentPerSeason;
    team.kredite = [...(team.kredite ?? []), { rest: betrag, zins, rate, raten: INSOLVENCY_BACKSTOP_TERM_SEASONS, ...(input.saisonKredit ? { saison: deckt } : {}), ...(vomGeber ? { geber: vomGeber } : {}) }];
    zahleAus(team, betrag, vomGeber);
  }

  if (verpflichtet === 0 && kredite.length === 0) return { welt: input.welt, verpflichtet, kredite };
  // Die Verlaufszeilen der Saison zeigen den Stand NACH dem Auffuellen (Kredit ist Kasse und Schuld zugleich).
  const verlauf = input.welt.verlauf.map((zeile) => {
    if (zeile.saison !== input.saison) return zeile;
    const klubs = teams.filter((t) => t.k === zeile.k);
    return {
      ...zeile,
      kasse: runde(klubs.reduce((a, t) => a + t.kasse, 0)),
      schulden: runde(klubs.reduce((a, t) => a + Math.max(0, -t.kasse) + schattenRestschuld(t), 0)),
      imMinus: klubs.filter((t) => t.kasse < 0).length,
      kaderSchnitt: runde(klubs.reduce((a, t) => a + t.spieler.length, 0) / Math.max(1, klubs.length)),
    };
  });
  return { welt: { ...input.welt, teams, verlauf, ...(darlehen.length > 0 ? { darlehenBuchungen: [...(input.welt.darlehenBuchungen ?? []), ...darlehen] } : {}) }, verpflichtet, kredite };
}

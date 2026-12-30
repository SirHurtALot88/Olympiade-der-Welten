/**
 * ENTWICKLUNG DER SPIELER OHNE KADER, Stempel `weltEntwicklung` = "neu" (21.12.2026, Doku `docs/regeln/schatten-welt.md`).
 *
 * Befund (Messlauf 3 Saisons, PR #2836): die Auslandsspieler (~1.800) veraenderten sich zu 0 %, vom freien Pool nur 18 bis 25 %. Die alte Rechnung
 * (`entwickleNichtGefuehrteSpieler`) liess die Engine fuer Spieler ohne Training und Leistung laufen (im Mittel nur Abbau) und rechnete den Schnitt
 * auf 0 zurueck: Alterskurve und Potenzial kamen nicht an, Junge wuchsen nicht, Alte bauten nicht ab.
 *
 * "neu": dieselbe Entwicklung wie bei unseren Spielern, soweit sie fuer Spieler ohne Kader Sinn hat (kein Training, keine PP-Leistung):
 *  - Entfaltung und Altersabbau der Saison aus `alterSaisonFuer` (Alterskurve, Verlaufstyp, Potenzial, Lebenslauf), verteilt wie bei uns
 *    (`verteileEntfaltung` nach Luft zur Obergrenze, `verteileAltersAbbau` nach Koerper-Gewicht), nie ueber die Potenzial-Decke je Attribut;
 *  - Stufe "neu7": dieselbe weiche Bremse auf den Zuwachs (`bremseWeichNeu7`), kein harter Deckel;
 *  - AUSLAND: Einsatzfaktor aus der Einsatzquote seiner Auslandsliga (Schnell-Wertung der Saison, Stempel `entfaltungEinsatz`), wie bei uns 60 % fest, 40 % Einsatz;
 *    ohne Wertung dieser Saison zaehlt das Liga-Mittel (Faktor 1);
 *  - FREIER POOL (ohne Klub): Entfaltung nur zu 2/3 (Talente ohne Klub schliessen etwa 3,6 statt 5,4 % ihrer Potenzial-Luecke je Saison); der Altersabbau gilt voll.
 * Stufe "neu8" (21.12., Chris: ein gemeinsamer Entwicklungsweg fuer alle 3.000 Spieler, sonst kauft irgendwann keiner mehr): Ausland und Pool bekommen zusaetzlich die GRUNDENTWICKLUNG
 * der Kader (Training und Leistung): Mittel 0,3 + 0,5 je Punkt Luecke zum Potenzial, Streuung 5,5 mit dicken Raendern (`WELT_GRUND_NEU8`, geeicht am Kader der Messung vom 21.12.), je
 * Spieler und Saison fest gewuerfelt (`altersZufall`). Der Pool waechst nicht mehr nur zu 2/3 (`POOL_ENTFALTUNG_ANTEIL` gilt nur bis "neu7"). Zuwachs = Entfaltung + Grundentwicklung, danach die
 * weiche Bremse; ein Minus der Grundentwicklung geht in den Abbau. Der Abbau der Kopfwerte und der weiche Boden stecken schon in `alterSaisonFuer` (Stufe "neu8").
 * Stempel `auslandEntwicklung` = "neu" (28.12., Chris: "die Regeln gelten fuer alle, auch im Ausland"): gleich alte, gleich begabte Spieler sollen sich im Ausland wie im Kader entwickeln.
 * Befund (5-Saisons-Lauf): das Ausland gewann in jedem Alter rund 5 Attributpunkte je Saison mehr. Drei Angleichungen, nur fuer Auslandsklubs, unsere Kader unveraendert:
 *  - Sockel und Training aus der Verteilung des Kaders (`auslandTraining`, je Spieler und Saison fest gezogen) statt `welt.training` plus Zufall, mal Wesenszuege wie im Kader;
 *  - die Leistung mit derselben Guete wie im Kader (`gueteFaktor`), Rang nach den PPs der Auslandswertung in der Marktwert-Klasse (`auslandsGueten`);
 *  - der GRUNDABBAU der Kader (`grundAbbauSaison`: Grundabbau plus Marktwert-Druck, mit dem Alters-Fenster der Regel `kaderSymmetrie`) gilt auch dort.
 * Kein Nachregeln des Schnitts: die Welt darf wachsen und schrumpfen wie die Alterskurve es ergibt. Wer keinen Lebenslauf hat, bleibt unveraendert.
 */
import { wahreSicht, zurueckAufSchaetzung } from "@/lib/resolve/potenzial-unsicher";
import type { GameState, Player } from "@/lib/data/olyDataTypes";
import { getMarketValueBracketId } from "@/lib/foundation/player-rating-contract";
import { attributSkalaFaktorFuer, gesamtwertAufAlteSkala } from "@/lib/resolve/attribut-skala";
import { auslandEntwicklungFuer } from "@/lib/resolve/ausland-entwicklung";
import { entfaltungEinsatzFuer } from "@/lib/resolve/entfaltung-einsatz";
import { kaderSymmetrieAktivFuer } from "@/lib/resolve/kader-symmetrie";
import { entwicklungAlterStufeFuer } from "@/lib/resolve/entwicklung-regel";
import { wachstumsZielFuer } from "@/lib/resolve/wachstums-bremse";
import { kurvenWeich } from "@/lib/training/wachstums-kurve";
import { auslandTraining, gegenhaltenModusAusland, gueteFaktor, WACHSTUMS_FORMEL } from "@/lib/training/wachstums-formel";
import { buildTrainingTraitSignal } from "@/lib/training/trait-training-signal";
import { nachwuchsSchubFuer } from "@/lib/resolve/nachwuchs-schub";
import { wachstumsFaktorenFuer } from "@/lib/training/wachstums-formel-tag";
import { parseSeasonNumber } from "@/lib/season/season-economy-factors";
import { resolvePlayerPotentialRecordForProgression } from "@/lib/scouting/player-potential-ceiling-service";
import { PROGRESSION_ATTRIBUTE_ORDER } from "@/lib/training/class-progression-config";
import { alterSaisonFuer } from "@/lib/training/entwicklung-alter-tag";
import { grundAbbauSaison } from "@/lib/training/organic-season-progression";
import { WACHSTUMS_KURVE } from "@/lib/training/wachstums-kurve";
import { altersZufall, bremseWeichNeu7, gesamtwertAusAttributen, einsatzFaktor, einsatzQuote, EINSATZ_QUOTE_MITTEL, istNeu7Plus, kaderTrainingFaktor, verteileAltersAbbau, verteileEntfaltung, WELT_GRUND_NEU8 } from "@/lib/training/entwicklung-alter";
import { gebremstesAttributMinusWelt, gebremstesSaisonMinusWelt } from "@/lib/training/saison-zuwachs-deckel";

type Attribute = Partial<Record<string, number>>;

/** Anteil der Entfaltung im freien Pool (ohne Klub): 3,6 / 5,4 % der Potenzial-Luecke je Saison. */
export const POOL_ENTFALTUNG_ANTEIL = 3.6 / 5.4;

// Die Zahlen liegen bei den uebrigen Entwicklungszahlen: seit dem 22.12. liest sie auch die Kader-Buchung (`kaderAufholTag`).
export { WELT_GRUND_NEU8 };

/** Standardnormale Zahl aus Spieler und Saison (Box-Muller aus zwei festen Zufallszahlen), damit Buchung, Vorschau und Probe dasselbe sehen. */
export function weltGrundZ(playerId: string, saisonId: string): number {
  const u1 = Math.max(1e-9, altersZufall(playerId, saisonId, "welt-grund-a"));
  const u2 = altersZufall(playerId, saisonId, "welt-grund-b");
  return Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
}

/** Grundentwicklung (Training + Leistung) eines Spielers ohne Kader in Netto-Punkten (kann negativ sein); `luecke` = Potenzial minus Gesamtwert. */
export function weltGrundNetto(playerId: string, saisonId: string, luecke: number): number {
  const z = weltGrundZ(playerId, saisonId);
  const zf = z * (1 + WELT_GRUND_NEU8.rand * Math.max(0, Math.abs(z) - 1));
  return WELT_GRUND_NEU8.mittel + WELT_GRUND_NEU8.jeLuecke * Math.max(0, luecke) + WELT_GRUND_NEU8.streuung * zf;
}

export type OhneKaderEntwicklung = {
  gameState: GameState;
  ids: string[];
  vorher: Map<string, Record<string, number>>;
  mittelRoh: number;
  mittelNach: number;
};

/**
 * Einsatzquote je Auslandsspieler der abgeschlossenen Saison aus der Schnell-Wertung der Auslandsligen (Einsaetze / gewertete Spieltage, mit dem Liga-Mittel als Vorwissen).
 * Leer, wenn die Welt keine Wertung dieser Saison hat (dann Faktor 1).
 */
export function auslandsEinsatzQuoten(gameState: Pick<GameState, "schattenWelt" | "season">): ReadonlyMap<string, number> {
  const w = gameState.schattenWelt?.wertung;
  const aus = new Map<string, number>();
  if (!w || w.saison !== parseSeasonNumber(gameState.season.id) || w.bisSpieltag < 1) return aus;
  for (const [id, , einsaetze] of w.spieler) aus.set(id, einsatzQuote(einsaetze, w.bisSpieltag));
  return aus;
}

/**
 * Guete je Auslandsspieler wie im Kader (`gueteFaktor`): Rang in der eigenen Marktwert-Klasse, hier nach den PPs der Auslandswertung (dann Kennung). Leer ohne Wertung dieser Saison.
 */
export function auslandsGueten(gameState: Pick<GameState, "schattenWelt" | "season" | "players">, ausland: ReadonlySet<string>): ReadonlyMap<string, number> {
  const w = gameState.schattenWelt?.wertung;
  const aus = new Map<string, number>();
  if (!w || w.saison !== parseSeasonNumber(gameState.season.id) || w.bisSpieltag < 1) return aus;
  const pps = new Map(w.spieler.map((z) => [z[0], z[1]] as const));
  const jeKlasse = new Map<number, Array<{ id: string; pp: number }>>();
  for (const p of gameState.players) {
    const pp = pps.get(p.id);
    if (pp == null || !ausland.has(p.id)) continue;
    const klasse = getMarketValueBracketId(p.marketValue);
    const liste = jeKlasse.get(klasse);
    if (liste) liste.push({ id: p.id, pp });
    else jeKlasse.set(klasse, [{ id: p.id, pp }]);
  }
  for (const liste of jeKlasse.values()) {
    liste.sort((a, b) => b.pp - a.pp || a.id.localeCompare(b.id));
    for (const [i, z] of liste.entries()) aus.set(z.id, gueteFaktor(i + 1, liste.length));
  }
  return aus;
}

function zahl(wert: unknown): number | null {
  return typeof wert === "number" && Number.isFinite(wert) ? wert : null;
}

/**
 * JEDER TEIL DER SAISON ZAEHLT EINMAL (29.12.): wer in der Saison den Kader verliess, hat die gebuchten Spieltage schon dort bekommen (hier nur der Rest); wer im Lauf
 * der Saison dazukam, bekommt die Zeit vor seinem ersten gebuchten Spieltag hier. Ohne das bekam ein Verkaufter Zuwachs UND Abbau fast doppelt, ein Zugang nur halb.
 * `weg` = Anteil fuer Spieler ohne Kader, `ankunft` = Anteil vor der Ankunft fuer Kaderspieler (nur Zugaenge dieser Saison).
 */
export function saisonAnteile(gameState: GameState, ros: ReadonlySet<string>): { weg: Map<string, number>; ankunft: Map<string, number> } {
  const tage = gameState.season.matchdayIds ?? [];
  const spieltage = tage.length || 1;
  const zugaenge = new Set((gameState.transferHistory ?? []).filter((t) => t.seasonId === gameState.season.id && t.toTeamId).map((t) => t.playerId));
  const weg = new Map<string, number>();
  const ankunft = new Map<string, number>();
  for (const player of gameState.players) {
    const akku = player.seasonTrainingAccumulator;
    if (akku?.seasonId !== gameState.season.id) continue;
    const gebucht = (akku.verlauf ?? []).filter((e) => e.s === "t");
    if (gebucht.length === 0) continue;
    if (!ros.has(player.id)) weg.set(player.id, Math.max(0, 1 - gebucht.length / spieltage));
    else if (zugaenge.has(player.id)) {
      const erster = Math.min(...gebucht.map((e) => tage.indexOf(e.m)).filter((i) => i >= 0));
      if (Number.isFinite(erster) && erster > 0) ankunft.set(player.id, erster / spieltage);
    }
  }
  return { weg, ankunft };
}

export function entwickleOhneKaderNeu(gameState: GameState, ros: ReadonlySet<string>, ausland: ReadonlySet<string>): OhneKaderEntwicklung {
  // UNSICHERES POTENZIAL: gerechnet wird mit den wahren Werten, der Spielstand behaelt die Schaetzungen.
  const sicht = wahreSicht(gameState);
  const ergebnis = entwickleMitSicht(sicht, ros, ausland);
  return { ...ergebnis, gameState: zurueckAufSchaetzung(ergebnis.gameState, gameState, sicht) };
}

function entwickleMitSicht(gameState: GameState, ros: ReadonlySet<string>, ausland: ReadonlySet<string>): OhneKaderEntwicklung {
  const quoten = entfaltungEinsatzFuer(gameState) === "neu" ? auslandsEinsatzQuoten(gameState) : new Map<string, number>();
  const hatWertung = quoten.size > 0;
  const stufe = entwicklungAlterStufeFuer(gameState) ?? "neu6";
  const skala = attributSkalaFaktorFuer(gameState);
  // AUSLAND WIE BEI UNS (28.12.): Stempel `auslandEntwicklung`; ohne Wachstumsformel rechnet der alte Weg weiter.
  const gleichWieKader = auslandEntwicklungFuer(gameState) === "neu";
  const mitNachwuchsSchub = nachwuchsSchubFuer(gameState) === "neu";
  const alterFenster = gleichWieKader && kaderSymmetrieAktivFuer(gameState);
  const gueten = gleichWieKader ? auslandsGueten(gameState, ausland) : null;
  const adminConfig = gameState.seasonState.adminBalancingConfig;
  const neueAttribute = new Map<string, Record<string, number>>();
  // LEIHE INS AUSLAND: wer erst im Winter ging, hat die Hinrunde bei uns trainiert; hier zaehlt nur der Rest der Saison.
  const spieltage = gameState.season.matchdayIds?.length || 1;
  const leihTeil = new Map((gameState.schattenWelt?.teams ?? []).flatMap((t) => t.spieler.flatMap((v) => (v.lh?.leihe ? [[v.p, Math.max(0, 1 - v.lh.leihe.abSpieltag / spieltage)] as const] : []))));
  const anteile = saisonAnteile(gameState, ros);
  let summe = 0;
  for (const player of gameState.players) {
    const vorAnkunft = anteile.ankunft.get(player.id);
    if (ros.has(player.id) && vorAnkunft == null) continue;
    const stats = player.attributeSheetStats as unknown as Attribute | undefined | null;
    if (!stats) continue;
    const wert: Attribute = {};
    let vollstaendig = true;
    for (const a of PROGRESSION_ATTRIBUTE_ORDER) {
      const w = zahl(stats[a]);
      if (w == null) {
        vollstaendig = false;
        break;
      }
      wert[a] = w;
    }
    if (!vollstaendig) continue;
    const s = alterSaisonFuer(gameState, player);
    if (!s) continue;
    const imAusland = ausland.has(player.id) || vorAnkunft != null;
    // Einsatz-Faktor: nur Ausland und nur mit Wertung dieser Saison (ein Auslandsspieler ohne Einsatz hat 0 Einsaetze und bekommt die Vorwissen-Quote).
    const gemeinsamerWeg = stufe === "neu8";
    const faktor = imAusland ? (hatWertung ? einsatzFaktor(quoten.get(player.id) ?? einsatzQuote(0, 1)) : 1) : gemeinsamerWeg ? 1 : POOL_ENTFALTUNG_ANTEIL;
    let entfaltung = s.entfaltung * faktor;
    let grundMinus = 0;
    let grundAbbau: Attribute | null = null;
    if (gemeinsamerWeg) {
      const potenzial = resolvePlayerPotentialRecordForProgression({ gameState, player })?.hiddenPotentialScore;
      const luecke = typeof potenzial === "number" ? Math.max(0, potenzial - gesamtwertAufAlteSkala(gameState, gesamtwertAusAttributen(wert as never))) : 0;
      // ATTRIBUT-SKALA (21.12.): Grundentwicklung und weiche Bremse rechnen in Punkten der alten Skala, der Zuwachs (Entfaltung kommt schon gestreckt) wird zurueckgerechnet und wieder gestreckt.
      // WACHSTUMSFORMEL (22.12.): auch die Welt waechst nach (Training + Leistung + Sockel) x Alter x Potenzial; ohne Klub nur der Sockel.
      const faktoren = wachstumsFaktorenFuer(gameState, player, wert);
      const gleich = imAusland && gleichWieKader && faktoren != null;
      if (gleich) grundAbbau = grundAbbauSaison(gameState, player);
      const einsatzAnteil = Math.min(1, ((quoten.get(player.id) ?? EINSATZ_QUOTE_MITTEL) * 20) / WACHSTUMS_FORMEL.einsaetzeVoll);
      let klub = 0;
      if (imAusland && gleich) {
        const wesen = buildTrainingTraitSignal({ traitsPositive: player.traitsPositive, traitsNegative: player.traitsNegative, adminConfig }).trainingTraitMultiplier;
        // Sockel steckt in der Verteilung.
        klub = auslandTraining(altersZufall(player.id, gameState.season.id, "welt-training")) * wesen - WACHSTUMS_FORMEL.sockel + WACHSTUMS_FORMEL.leistungVoll * einsatzAnteil * (gueten?.get(player.id) ?? 1);
      } else if (imAusland) klub = WACHSTUMS_FORMEL.welt.training + WACHSTUMS_FORMEL.leistungVoll * einsatzAnteil;
      const zufall = gleich ? 0 : WACHSTUMS_FORMEL.welt.streuung * weltGrundZ(player.id, gameState.season.id);
      const brutto = faktoren ? (WACHSTUMS_FORMEL.sockel + klub) * faktoren.gesamt + zufall : entfaltung / skala + weltGrundNetto(player.id, gameState.season.id, luecke);
      // Wachstumsbremse: ohne Team zaehlt der Spieler wie im Kader ohne Einsatz (nie schneller als dort), Ausland mit Wertung nach seiner Quote.
      const quote = imAusland ? (quoten.get(player.id) ?? EINSATZ_QUOTE_MITTEL) : WACHSTUMS_KURVE.foerderung.ohneTeam;
      const ziel = wachstumsZielFuer(gameState, { playerId: player.id, alter: s.alter, saisonStart: wert, quote });
      entfaltung = brutto > 0 ? skala * (ziel != null ? kurvenWeich(brutto, ziel) : bremseWeichNeu7(brutto, s.alter, stufe)) : 0;
      grundMinus = brutto < 0 ? -brutto * skala : 0;
    } else if (istNeu7Plus(stufe)) entfaltung = skala * bremseWeichNeu7(entfaltung / skala, s.alter, stufe);
    const decke = resolvePlayerPotentialRecordForProgression({ gameState, player })?.hiddenAttributeCeiling ?? null;
    const deckel: Attribute = {};
    for (const a of PROGRESSION_ATTRIBUTE_ORDER) {
      const d = zahl((decke as Record<string, unknown> | null)?.[a]);
      deckel[a] = Math.max(d != null ? Math.min(99, d) : 99, wert[a]!);
    }
    const teil = vorAnkunft ?? Math.min(leihTeil.get(player.id) ?? 1, anteile.weg.get(player.id) ?? 1);
    const zuwachs = verteileEntfaltung(entfaltung * teil, wert as never, deckel as never) as Attribute;
    // Abbau-Grenze (26.12., Stempel `abbauBremse`): dieselbe Grenze wie im Kader, ein Weg fuer alle Spieler.
    // Gegenhalten im Alter wie im Kader: nur mit Klub (ohne Klub kein Training), Intensitaet aus derselben Auslosung wie das Auslandstraining.
    const gegenhalten = imAusland && mitNachwuchsSchub ? WACHSTUMS_FORMEL.gegenhalten[gegenhaltenModusAusland(altersZufall(player.id, gameState.season.id, "welt-training"))] : 0;
    let abbauSumme = s.abbau * (1 - gegenhalten) + grundMinus;
    if (gemeinsamerWeg && s.imAbbau && abbauSumme > entfaltung) abbauSumme = entfaltung + gebremstesSaisonMinusWelt(gameState, abbauSumme - entfaltung);
    const abbau = verteileAltersAbbau(abbauSumme * teil, wert as never, stufe) as Attribute;
    if (grundAbbau) {
      const fenster = alterFenster ? kaderTrainingFaktor(s.alter) : 1;
      for (const a of PROGRESSION_ATTRIBUTE_ORDER) abbau[a] = (abbau[a] ?? 0) + (grundAbbau[a] ?? 0) * fenster * teil;
    }
    if (gemeinsamerWeg && s.imAbbau) {
      // Abbau-Grenze je Attribut (26.12.): was darueber liegt, entfaellt und wird nicht umverteilt.
      for (const a of PROGRESSION_ATTRIBUTE_ORDER) {
        const minus = (abbau[a] ?? 0) - (zuwachs[a] ?? 0);
        if (minus > 0) abbau[a] = (zuwachs[a] ?? 0) + gebremstesAttributMinusWelt(gameState, minus);
      }
    }
    const neu: Record<string, number> = {};
    let delta = 0;
    for (const a of PROGRESSION_ATTRIBUTE_ORDER) {
      const n = Math.round(Math.max(1, Math.min(wert[a]! + (zuwachs[a] ?? 0) - (abbau[a] ?? 0), deckel[a]!)) * 100) / 100;
      neu[a] = n;
      delta += n - wert[a]!;
    }
    if (Math.abs(delta) < 0.005) continue;
    summe += delta;
    neueAttribute.set(player.id, neu);
  }
  const vorher = new Map<string, Record<string, number>>();
  const players = gameState.players.map((player: Player) => {
    const neu = neueAttribute.get(player.id);
    if (!neu) return player;
    vorher.set(player.id, { ...(player.disciplineRatings ?? {}) });
    return { ...player, attributeSheetStats: { ...player.attributeSheetStats, ...neu } } as Player;
  });
  return {
    gameState: { ...gameState, players },
    ids: [...neueAttribute.keys()],
    vorher,
    mittelRoh: 0,
    mittelNach: neueAttribute.size > 0 ? summe / neueAttribute.size : 0,
  };
}

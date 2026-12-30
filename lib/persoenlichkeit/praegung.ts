/**
 * PRAEGUNG (30.12., Stempel `praegung`, Doku `docs/regeln/praegung.md`; Konzept `docs/design/persoenlichkeitswerte-16-12.md` Abschnitt 4, P6):
 * was ein Spieler in einer Saison erlebt hat, verschiebt seine neun Persoenlichkeitswerte. Gebucht GENAU EINMAL am Saisonende in
 * `player.praegung` (Merker `seasonState.praegungStand`), addiert in `persoenlichkeit-kern`. Traits bleiben. Nichts hier misst oder aendert,
 * WIE GUT jemand ist, nur was er tut.
 *
 * Fest von Chris (16.12.): hoechstens 10 Punkte je Wert und Saison, 30 insgesamt. ALLE ANDEREN ZAHLEN IN `PRAEGUNG` SIND UNGEMESSENE VORSCHLAEGE.
 *
 * NICHT gebucht, weil der Spielstand es nicht sauber hergibt: Nervenstaerke (Entscheidung gewonnen/versagt), Doping, unentdeckte
 * Dreck-Aktionen, gegen den Willen verkauft, Rekord, Fanliebling.
 */
import { alterVonSpieler } from "@/lib/alter/lebenslauf";
import { spielerBeziehungenVon, beziehungenVon, stufeVon } from "@/lib/beziehungen/spieler-beziehungen";
import type { GameState, Player, PraegungStand } from "@/lib/data/olyDataTypes";
import { ereignisEintraege, istMerkliste } from "@/lib/ereignisse/buch";
import { gespeicherterKapitaen } from "@/lib/morale/kapitaens-binde";
import {
  PERSOENLICHKEITS_WERTE,
  persoenlichkeitVon,
  type PersoenlichkeitsFestlegung,
  type PersoenlichkeitsWert,
  type PersoenlichkeitsWerte,
} from "@/lib/persoenlichkeit/persoenlichkeit-kern";
import { praegungAktivFuer } from "@/lib/resolve/praegung";
import { schiriAktivFuer } from "@/lib/resolve/schiri-regel";
import { buildSeasonReview } from "@/lib/season/season-review-service";

/** Alle Regler an einer Stelle. Ausser den beiden Grenzen (Chris) und dem, was der Bauplan vorgibt, ungemessene Vorschlaege. */
export const PRAEGUNG = {
  /** Chris 16.12.: je Wert hoechstens so viel je Saison ... */
  jeSaisonMax: 10,
  /** ... und insgesamt (Betrag). */
  gesamtMax: 30,
  /** Ein Anlass, sofern nichts anderes gesagt ist. */
  anlass: 3,
  /** Titel mit dem Team (Loyalitaet), Saison als Kapitaen (Fuehrung), gebrochenes Versprechen (Loyalitaet). */
  titelLoyalitaet: 5,
  kapitaenFuehrung: 5,
  wortbruch: -5,
  /** Jede volle Saison im selben Team: Loyalitaet, zusammen hoechstens. */
  jahrLoyalitaet: 2,
  jahrLoyalitaetMax: 10,
  /** Kapitaen: Vorbild ab / Schlendrian bis (PRO), Fuehrung ab, "ruhig" bis (AGG, auffaellig niedrig). */
  kapitaenProAb: 70,
  kapitaenProBis: 35,
  kapitaenFuehrungAb: 70,
  kapitaenRuhigBis: 36,
  /** Die Lehre aus einem Gespraech unter einem Kapitaen mit Fuehrung ab `kapitaenFuehrungAb`. */
  kapitaenLehre: 1.5,
  /** Ab so vielen gewerteten Spieltagen zaehlen Bank, hartes Training und "ohne Strafe". */
  mindestSpieltage: 5,
  /** "Fast die ganze Saison auf der Bank": Einsaetze hoechstens dieser Anteil der Spieltage. */
  bankAnteil: 0.1,
  /** "Ganze Saison hart": so viele der gewerteten Spieltage mit Training, alle "hart". */
  hartAnteil: 0.9,
  /** "Lange verletzt": so viele Ausfall-Spieltage. */
  langVerletzt: 4,
  /** "Ohne Strafe": nur, wer wirklich gespielt hat. */
  ohneStrafeEinsaetze: 5,
  /** Abgesessene Sperre lehrt erst ab dieser Professionalitaet. */
  sperreProAb: 50,
  /** Alter -> wie stark ein Anlass wirkt (erste passende Zeile: bis Alter, Faktor). Ohne bekanntes Alter `alterUnbekannt`. */
  alterFaktor: [
    [21, 1],
    [25, 0.75],
    [29, 0.5],
    [33, 0.25],
    [Number.POSITIVE_INFINITY, 0.1],
  ] as ReadonlyArray<readonly [number, number]>,
  alterUnbekannt: 0.5,
  /** Ab diesem Alter verfestigen sich die zwei auffaelligsten Zuege (+1 weg von 50) ... */
  festigungAb: 26,
  festigung: 1,
  /** ... und ab diesem sinkt die Aggressivitaet, wenn sie nicht dazugehoert. */
  milderAb: 30,
  milder: -1,
  /** Bremsen: die zwei auffaelligsten Zuege bewegen sich so leicht; weg von der Veranlagung 1 / (1 + |Praegung| / weite); n-ter Gang desselben Weges 1 / (1 + abnutzung * n). */
  bremseAuffaellig: 0.5,
  bremseWeite: 15,
  abnutzung: 0.25,
} as const;

/** Ursache (kurz, sie steht je Spieler im Spielstand). `jahr` nutzt sich nicht ab (eigene Grenze). */
export type PraegungsAnlass = { u: string; wert: PersoenlichkeitsWert; punkte: number; grund: string };
/** Eine gebuchte Zeile (nur zum Nachvollziehen, nicht gespeichert). */
export type PraegungsPosten = PraegungsAnlass & { wirkung: number };

export function praegungsAlterFaktor(alter: number | null): number {
  if (alter == null) return PRAEGUNG.alterUnbekannt;
  return PRAEGUNG.alterFaktor.find(([bis]) => alter <= bis)![1];
}

const klemme = (x: number, min: number, max: number) => Math.max(min, Math.min(max, x));
const runde1 = (x: number) => Math.round(x * 10) / 10;

/** Die zwei auffaelligsten Zuege (groesster Abstand zur Mitte, bei Gleichstand die Reihenfolge der Werte). */
export function auffaelligsteZuege(werte: PersoenlichkeitsWerte): PersoenlichkeitsWert[] {
  return PERSOENLICHKEITS_WERTE.filter((k) => werte[k] !== 50)
    .sort((a, b) => Math.abs(werte[b] - 50) - Math.abs(werte[a] - 50))
    .slice(0, 2);
}

/**
 * REINE RECHNUNG EINES SPIELERS. `werte` sind seine heutigen Werte (mit alter Praegung), `bisher` die Praegung, `weg` die Abnutzung.
 * Gibt neue Praegung und Abnutzung zurueck; Eingaben bleiben unberuehrt.
 */
export function rechnePraegung(input: {
  werte: PersoenlichkeitsWerte;
  bisher?: PersoenlichkeitsFestlegung;
  alter: number | null;
  anlaesse: readonly PraegungsAnlass[];
  weg?: Readonly<Record<string, number>>;
}): { praegung: PersoenlichkeitsFestlegung; weg: Record<string, number>; posten: PraegungsPosten[] } {
  const zuege = auffaelligsteZuege(input.werte);
  const faktorAlter = praegungsAlterFaktor(input.alter);
  const weg = { ...(input.weg ?? {}) };
  const saison: Partial<Record<PersoenlichkeitsWert, number>> = {};
  const posten: PraegungsPosten[] = [];
  const buche = (a: PraegungsAnlass, wirkung: number) => {
    saison[a.wert] = (saison[a.wert] ?? 0) + wirkung;
    posten.push({ ...a, wirkung: runde1(wirkung) });
  };

  for (const a of input.anlaesse) {
    if (!a.punkte) continue;
    const stand = (input.bisher?.[a.wert] ?? 0) + (saison[a.wert] ?? 0);
    const wegVon = stand === 0 || Math.sign(stand) === Math.sign(a.punkte);
    let faktor = faktorAlter * (zuege.includes(a.wert) ? PRAEGUNG.bremseAuffaellig : 1) * (wegVon ? 1 / (1 + Math.abs(stand) / PRAEGUNG.bremseWeite) : 1);
    if (a.u !== "jahr") {
      const schluessel = `${a.u}:${a.wert}${a.punkte > 0 ? "+" : "-"}`;
      const schon = weg[schluessel] ?? 0;
      faktor /= 1 + PRAEGUNG.abnutzung * schon;
      weg[schluessel] = schon + 1;
    }
    buche(a, a.punkte * faktor);
  }

  // Alterung: ohne Bremsen und ohne Altersfaktor, zaehlt aber in die Grenzen.
  if (input.alter != null && input.alter >= PRAEGUNG.festigungAb) {
    const alterung = (wert: PersoenlichkeitsWert, punkte: number, grund: string) => buche({ u: "alter", wert, punkte, grund }, punkte);
    for (const k of zuege) alterung(k, PRAEGUNG.festigung * Math.sign(input.werte[k] - 50), "Er ist in dem Alter festgelegter");
    if (input.alter >= PRAEGUNG.milderAb && !zuege.includes("AGG")) alterung("AGG", PRAEGUNG.milder, "Mit dem Alter ruhiger");
  }

  const praegung: PersoenlichkeitsFestlegung = {};
  for (const k of PERSOENLICHKEITS_WERTE) {
    const d = klemme(saison[k] ?? 0, -PRAEGUNG.jeSaisonMax, PRAEGUNG.jeSaisonMax);
    const neu = runde1(klemme((input.bisher?.[k] ?? 0) + d, -PRAEGUNG.gesamtMax, PRAEGUNG.gesamtMax));
    if (neu) praegung[k] = neu;
  }
  return { praegung, weg, posten };
}

/* ------------------------------------------------------------------ Anlaesse aus dem Spielstand */

type Gesammelt = { anlaesse: Map<string, PraegungsAnlass[]>; jahre: Record<string, number>; erz: Record<string, string[]> };

export function sammlePraegungsAnlaesse(gameState: GameState): Gesammelt {
  const saisonId = gameState.season.id;
  const stand = gameState.seasonState.praegungStand;
  const jahre: Record<string, number> = { ...(stand?.jahre ?? {}) };
  const erz: Record<string, string[]> = { ...(stand?.erz ?? {}) };
  const anlaesse = new Map<string, PraegungsAnlass[]>();
  const merke = (id: string, u: string, wert: PersoenlichkeitsWert, punkte: number, grund: string) => {
    const liste = anlaesse.get(id) ?? [];
    liste.push({ u, wert, punkte, grund });
    anlaesse.set(id, liste);
  };
  const A = PRAEGUNG.anlass;

  const spielerVon = new Map(gameState.players.map((p) => [p.id, p] as const));
  const teamVon = new Map(gameState.rosters.map((r) => [r.playerId, r.teamId] as const));
  const kaderVon = new Map<string, string[]>();
  for (const [id, team] of teamVon) kaderVon.set(team, [...(kaderVon.get(team) ?? []), id]);

  const gewertet = (gameState.seasonState.matchdayResults ?? []).filter((r) => r.seasonId === saisonId && r.status === "preview_applied");
  const gespielt = new Set(gewertet.map((r) => r.matchdayId)).size;
  const ergebnisIds = new Set(gewertet.map((r) => r.id));
  const einsaetze = new Map<string, Set<string>>();
  for (const z of gameState.seasonState.playerDisciplinePerformances ?? []) {
    if (!ergebnisIds.has(z.matchdayResultId)) continue;
    const s = einsaetze.get(z.playerId) ?? new Set<string>();
    s.add(z.matchdayResultId);
    einsaetze.set(z.playerId, s);
  }
  const ausfall = new Map<string, number>();
  for (const e of gameState.seasonState.injuryEvents ?? []) {
    if (e.seasonId !== saisonId || e.result !== "injured") continue;
    ausfall.set(e.playerId, (ausfall.get(e.playerId) ?? 0) + (e.unavailableForMatchdays ?? 1));
  }

  // Kabinenbrief nach einer Bestechung: die Antwort erzieht (Grundwerte, Alter und Bremsen wie bei jedem Anlass).
  for (const f of gameState.seasonState.bestechungsBuch?.faelle ?? []) {
    if (f.seasonId !== saisonId || !f.antwort) continue;
    const wege: Array<[PersoenlichkeitsWert, number]> =
      f.antwort === 1 ? [["FAI", -8], ["TEA", 2]] : f.antwort === 2 ? [["FAI", 8], ["LOY", 2]] : f.antwort === 3 ? [["FAI", 4], ["LOY", -4]] : f.haltung === "stur" ? [["LOY", -6]] : [["FAI", 8]];
    for (const [wert, punkte] of wege) merke(f.spielerId, `bestechung-${f.antwort}`, wert, punkte, "Antwort nach der Bestechung");
  }

  // Meister je Liga und Auszeichnungen (ein Fehler im Rueckblick darf die uebrige Praegung nie mitreissen).
  let meister = new Set<string>();
  const ausgezeichnet = new Set<string>();
  try {
    const review = buildSeasonReview(gameState);
    meister = new Set(review.finalTable.filter((z) => z.rank === 1).map((z) => z.id));
    for (const a of review.awards) if (a.winnerType === "player") ausgezeichnet.add(a.winnerId);
  } catch {
    /* ohne Titel und Preise */
  }

  // Wer erst nach dem ersten Spieltag kam, hat keine volle Saison in diesem Team.
  const ersterSpieltag = gameState.season.matchdayIds?.[0] ?? null;
  const spaeterGekommen = new Set(
    (gameState.transferHistory ?? [])
      .filter((t) => t.seasonId === saisonId && t.matchdayId && t.matchdayId !== ersterSpieltag && t.toTeamId && teamVon.get(t.playerId) === t.toTeamId)
      .map((t) => t.playerId),
  );

  const beziehungen = spielerBeziehungenVon(gameState);
  const konto = gameState.seasonState.kartenKonto;
  const mitKarten = schiriAktivFuer(gameState as never);
  const gespielteSpieltage = new Set(gewertet.map((r) => r.matchdayId));

  // Kapitaen je Team (ernannt, noch im Kader) mit seinen Werten VOR dieser Buchung.
  const kapitaen = new Map<string, { id: string; werte: PersoenlichkeitsWerte }>();
  for (const team of kaderVon.keys()) {
    const id = gespeicherterKapitaen(gameState, team)?.playerId;
    const p = id && teamVon.get(id) === team ? spielerVon.get(id) : null;
    if (p) kapitaen.set(team, { id: p.id, werte: persoenlichkeitVon(p).werte });
  }

  for (const [id, team] of teamVon) {
    const p = spielerVon.get(id);
    if (!p) continue;
    const n = einsaetze.get(id)?.size ?? 0;
    const verletzt = ausfall.get(id) ?? 0;
    const volleSaison = gespielt >= PRAEGUNG.mindestSpieltage && !spaeterGekommen.has(id);

    if (volleSaison) {
      const punkte = Math.min(PRAEGUNG.jahrLoyalitaet, PRAEGUNG.jahrLoyalitaetMax - (jahre[id] ?? 0));
      if (punkte > 0) {
        merke(id, "jahr", "LOY", punkte, "Eine volle Saison im selben Team");
        jahre[id] = (jahre[id] ?? 0) + punkte;
      }
    }
    if (meister.has(team)) {
      merke(id, "titel", "EHR", A, "Meister geworden");
      if (volleSaison) merke(id, "titel", "LOY", PRAEGUNG.titelLoyalitaet, "Titel mit dem Team");
    }

    const aufBank = gespielt >= PRAEGUNG.mindestSpieltage && n <= Math.floor(gespielt * PRAEGUNG.bankAnteil) && verletzt < gespielt / 2;
    if (aufBank) {
      merke(id, "bank", "EHR", -A, "Fast die ganze Saison auf der Bank");
      merke(id, "bank", "RAM", -A, "Vergessen auf der Bank");
    } else if (verletzt >= PRAEGUNG.langVerletzt) {
      merke(id, "krank", "RAM", -A, "Lange verletzt");
    }

    const akku = p.seasonTrainingAccumulator;
    if (gespielt >= PRAEGUNG.mindestSpieltage && akku && akku.seasonId === saisonId) {
      const stufen = Object.values(akku.modeByMatchday ?? {});
      if (stufen.length >= Math.ceil(gespielt * PRAEGUNG.hartAnteil) && stufen.every((m) => m === "hart")) merke(id, "hart", "PRO", A, "Die ganze Saison hart trainiert");
    }

    const kap = kapitaen.get(team);
    if (kap?.id === id) {
      merke(id, "binde", "FUE", PRAEGUNG.kapitaenFuehrung, "Saison als Kapitän");
    } else if (kap) {
      if (kap.werte.PRO >= PRAEGUNG.kapitaenProAb) merke(id, "vorbild", "PRO", A, "Kapitän als Vorbild");
      else if (kap.werte.PRO <= PRAEGUNG.kapitaenProBis) merke(id, "vorbild", "PRO", -A, "Lässiger Kapitän");
      if (kap.werte.FUE >= PRAEGUNG.kapitaenFuehrungAb && kap.werte.AGG <= PRAEGUNG.kapitaenRuhigBis) merke(id, "ruhe", "AGG", -A, "Ruhiger, führungsstarker Kapitän");
    }

    if (beziehungen) {
      for (const mit of kaderVon.get(team) ?? []) {
        if (mit === id) continue;
        const stufe = stufeVon(beziehungen, id, mit);
        if (stufe === "bund") merke(id, "bund", "TEA", A, "Ein Bund im eigenen Kader");
        else if (stufe === "erzfeind") merke(id, "feind", "TEA", -A, "Ein Erzfeind im eigenen Kader");
      }
      const bekannt = erz[id] ?? [];
      const neue = beziehungenVon(beziehungen, id).filter((b) => b.stufe === "erzfeind" && !bekannt.includes(b.zu));
      for (let i = 0; i < neue.length; i += 1) merke(id, "erz", "AGG", A, "Neuer Erzfeind");
      if (neue.length) erz[id] = [...bekannt, ...neue.map((b) => b.zu)];
    }

    // Karten und Sperren nur, wo der Schiri sie ueberhaupt bucht.
    if (mitKarten && konto) {
      const z = konto.spieler[id]?.saisons?.[saisonId];
      if (gespielt >= PRAEGUNG.mindestSpieltage && n >= PRAEGUNG.ohneStrafeEinsaetze && !(z && z.gelb + z.zeit + z.rot > 0)) merke(id, "sauber", "AGG", -A, "Saison ganz ohne Strafe");
      const abgesessen = konto.sperren.filter((s) => s.spielerId === id && s.sperreSaisonId === saisonId && s.sperreMatchdayId && gespielteSpieltage.has(s.sperreMatchdayId)).length;
      if (abgesessen && persoenlichkeitVon(p).werte.PRO >= PRAEGUNG.sperreProAb) for (let i = 0; i < abgesessen; i += 1) merke(id, "sperre", "FAI", A, "Sperre abgesessen und daraus gelernt");
    }
  }

  for (const id of ausgezeichnet) {
    merke(id, "preis", "EHR", A, "Auszeichnung");
    merke(id, "preis", "RAM", A, "Großer Auftritt (Auszeichnung)");
  }

  for (const e of ereignisEintraege(gameState)) {
    const z = e.zusage;
    if (e.seasonId === saisonId && z && z.status === "gebrochen" && !istMerkliste(z)) merke(z.spielerId, "wort", "LOY", PRAEGUNG.wortbruch, "Gebrochenes Versprechen");
  }

  // Gespraeche nach Karten (Bauplan Schritt 2/5).
  const passtSchon = new Set<string>();
  for (const g of gameState.seasonState.kartenStrafenStand?.gespraeche ?? []) {
    if (g.s !== saisonId) continue;
    const kap = kapitaen.get(g.t);
    const f = kap && kap.werte.FUE >= PRAEGUNG.kapitaenFuehrungAb ? PRAEGUNG.kapitaenLehre : 1;
    const lehre = (wert: PersoenlichkeitsWert, punkte: number, grund: string) => merke(g.p, g.a, wert, punkte * f, grund);
    if (g.a === "passt") {
      lehre("LOY", 2, "„Passt schon“: der Klub steht zu ihm");
      if (passtSchon.has(g.p)) lehre("FAI", -2, "Schon wieder „Passt schon“: er kommt damit durch");
      passtSchon.add(g.p);
    } else if (g.a === "ruegen") {
      if (g.h !== "stur") lehre("FAI", 2, "Gerügt");
    } else if (g.a === "selbst") {
      lehre("FAI", 3, "Musste selbst zahlen");
      lehre("LOY", -1, "Musste selbst zahlen");
    } else if (g.h === "stur") {
      lehre("AGG", 3, "Klubstrafe, und er fühlt sich im Recht");
      lehre("LOY", -4, "Klubstrafe, und er fühlt sich im Recht");
    } else {
      lehre("FAI", 4, "Klubstrafe");
      lehre("LOY", -3, "Klubstrafe");
    }
  }

  return { anlaesse, jahre, erz };
}

/* ------------------------------------------------------------------ Buchung */

/** Vergisst alles, was ueber diese Spieler gemerkt ist (neues Leben). */
export function ohnePraegungsMerker(stand: PraegungStand, ids: ReadonlySet<string>): PraegungStand {
  const ohne = <T>(o: Record<string, T> | undefined) => (o ? Object.fromEntries(Object.entries(o).filter(([id]) => !ids.has(id))) : undefined);
  return { ...stand, weg: ohne(stand.weg), jahre: ohne(stand.jahre), erz: ohne(stand.erz) };
}

export type PraegungsProtokoll = Map<string, PraegungsPosten[]>;

/** Wie `buchePraegungSaisonende`, mit den gebuchten Posten je Spieler. */
export function buchePraegungMitProtokoll<T extends GameState>(gameState: T): { gameState: T; protokoll: PraegungsProtokoll } {
  const protokoll: PraegungsProtokoll = new Map();
  if (!praegungAktivFuer(gameState as never) || gameState.seasonState.praegungStand?.saison === gameState.season.id) return { gameState, protokoll };

  const { anlaesse, jahre, erz } = sammlePraegungsAnlaesse(gameState);
  const weg: Record<string, Record<string, number>> = { ...(gameState.seasonState.praegungStand?.weg ?? {}) };
  const players = gameState.players.map((p): Player => {
    const eigene = anlaesse.get(p.id) ?? [];
    const alter = alterVonSpieler(gameState, p.id);
    if (!eigene.length && !(alter != null && alter >= PRAEGUNG.festigungAb)) return p;
    const ergebnis = rechnePraegung({ werte: persoenlichkeitVon(p).werte, bisher: p.praegung, alter, anlaesse: eigene, weg: weg[p.id] });
    if (Object.keys(ergebnis.weg).length) weg[p.id] = ergebnis.weg;
    if (ergebnis.posten.length) protokoll.set(p.id, ergebnis.posten);
    if (PERSOENLICHKEITS_WERTE.every((k) => (p.praegung?.[k] ?? 0) === (ergebnis.praegung[k] ?? 0))) return p;
    // Neues Objekt, nie mutieren: der Zwischenspeicher in `persoenlichkeitVon` haengt am Spielerobjekt.
    return { ...p, praegung: Object.keys(ergebnis.praegung).length ? ergebnis.praegung : undefined };
  });

  const praegungStand: PraegungStand = { saison: gameState.season.id, weg, jahre, erz };
  return { gameState: { ...gameState, players, seasonState: { ...gameState.seasonState, praegungStand } }, protokoll };
}

/** Die eine Buchung am Saisonende. Ohne Regel oder schon gebucht: dieselbe Referenz. */
export function buchePraegungSaisonende<T extends GameState>(gameState: T): T {
  return buchePraegungMitProtokoll(gameState).gameState;
}

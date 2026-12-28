/**
 * DIE ASSISTENTIN ERZÄHLT (27.12., Chris: „in ein paar Bullet Points die besten Punkte … Wer hat überperformt, wer
 * underperformt?“). Ein Satz, der etwas behauptet, dann die wichtigsten Stichpunkte.
 *
 * Rein und nur lesend: aus den gebuchten Daten werden Kandidaten gesammelt (alles über eine Person ergibt EINEN Punkt),
 * jeder mit einem Gewicht aus Bedeutung, Überraschung und Nähe zum Klub; hinein kommen die besten aus verschiedenen
 * Bereichen, mindestens ein kritischer. Die Sätze stehen in `formen.ts`, keine KI-Abfrage.
 */
import { spieltagNummer } from "@/lib/season/spieltag-kennung";
import type { GameState, SaisonErwartungZeile, TransferHistoryEntry } from "@/lib/data/olyDataTypes";
import { derbyIntensitaetZwischen } from "@/lib/arena/arena-stand";
import { duellErgebnisAnzeige } from "@/lib/foundation/ergebnis-anzeige";
import { buildTeamControlSettingsMap } from "@/lib/foundation/team-control-settings";
import { isBereichDelegiert } from "@/lib/foundation/team-delegation";
import { einsatzVersprechenFuer } from "@/lib/morale/einsatz-versprechen";
import { erwartungsBilanz } from "@/lib/season/erwartung-bilanz";
import { sensationenAm } from "@/lib/season/sensation";

import * as F from "./formen";
import { s } from "./formen";
import type {
  Rueckblick,
  RueckblickAuswahl,
  RueckblickBereich,
  RueckblickMarke,
  RueckblickPunkt,
  RueckblickSatz,
  RueckblickStueck,
} from "./typen";

/** Ohne früheres Gespräch erzählt sie die letzten Spieltage. */
export const ERSTES_MAL_SPIELTAGE = 3;
export const PUNKTE_HOECHSTENS = 6;
export const PUNKTE_MINDESTENS = 5;
/** Darunter ist ein Punkt nicht erzählenswert; lieber weniger als Füller. */
export const PUNKT_MINDESTGEWICHT = 30;
/** Über/unter Erwartung erst ab dieser Abweichung vom Feld. */
export const ERWARTUNG_UEBER = 1.2;
export const ERWARTUNG_UNTER = 0.8;

type Stueck = RueckblickStueck;
type Zeile = NonNullable<GameState["seasonState"]["disciplineResults"]>[number];
const saisonNr = (seasonId: string) => Number(/(\d+)$/.exec(seasonId)?.[1] ?? 0);
const zahl = (wert: number, stellen = 1) => wert.toLocaleString("de-DE", { maximumFractionDigits: stellen });
const rund = (wert: number) => zahl(wert, 0);
const betrag = (wert: number) => `${zahl(wert)} C`;
const mehrzahl = (n: number, eins: string, viele: string) => `${n} ${n === 1 ? eins : viele}`;

function namen(gameState: GameState) {
  const spielerNamen = new Map(gameState.players.map((p) => [p.id, p.name]));
  const teamNamen = new Map(gameState.teams.map((t) => [t.teamId, t.name]));
  const disziplinen = new Map(gameState.disciplines.map((d) => [d.id as string, d.name]));
  return {
    spieler: (id: string): Stueck => (spielerNamen.has(id) ? { art: "spieler", id, name: spielerNamen.get(id)! } : "ein Spieler"),
    klub: (id: string | null | undefined): Stueck =>
      id && teamNamen.has(id) ? { art: "klub", id, name: teamNamen.get(id)! } : "das Ausland",
    disziplin: (id: string) => disziplinen.get(id) ?? id,
  };
}
type Namen = ReturnType<typeof namen>;

/** Wer führt was: wer die Einsätze der KI überlässt und selbst handelt, will zuerst von seinen Spielern hören. */
export function schwerpunktFuer(gameState: GameState, teamId: string): "transfers" | "sport" {
  const einstellung = buildTeamControlSettingsMap(gameState.teams, gameState.seasonState.teamControlSettings)[teamId];
  return isBereichDelegiert(einstellung, "einsatzliste") && !isBereichDelegiert(einstellung, "transfers") ? "transfers" : "sport";
}

/** Gewertete Spieltage der laufenden Saison in Reihenfolge. */
function gewerteteSpieltage(gameState: GameState): Array<{ matchdayId: string; ergebnisId: string; nr: number }> {
  const reihe = gameState.season.matchdayIds ?? [];
  return (gameState.seasonState.matchdayResults ?? [])
    .filter((r) => r.seasonId === gameState.season.id && r.status === "preview_applied")
    .map((r) => ({ matchdayId: r.matchdayId, ergebnisId: r.id, nr: reihe.indexOf(r.matchdayId) + 1 }))
    .sort((a, b) => a.nr - b.nr);
}

export function aktuelleMarke(gameState: GameState): RueckblickMarke {
  return {
    seasonId: gameState.season.id,
    spieltage: gewerteteSpieltage(gameState).length,
    transfers: (gameState.transferHistory ?? []).reduce((a, t) => (t.happenedAt > a ? t.happenedAt : a), ""),
  };
}

export const gleicheMarke = (a: RueckblickMarke, b: RueckblickMarke) =>
  a.seasonId === b.seasonId && a.spieltage === b.spieltage && a.transfers === b.transfers;

/** Tabellenplatz nach Spieltag aus dem Archiv des Arenaboten (nur, wo der Klub in der gedruckten Tabelle stand). */
function plaetze(gameState: GameState, teamId: string): Map<number, number> {
  const aus = new Map<number, number>();
  for (const ausgabe of gameState.seasonState.zeitungsArchiv ?? []) {
    if (ausgabe.seasonId !== gameState.season.id || ausgabe.nr < 1) continue;
    for (const meldung of ausgabe.meldungen ?? []) {
      const tabelle = (meldung as { tabelle?: Array<{ klubId?: string; rang?: number } | null> }).tabelle;
      const zeile = tabelle?.find((z) => z?.klubId === teamId);
      if (zeile?.rang) aus.set(ausgabe.nr, zeile.rang);
    }
  }
  return aus;
}

type Duell = { zeile: Zeile; nr: number; ausgang: "sieg" | "remis" | "niederlage"; abstand: number; stand: string | null };

/** Echte Duelle mit Gegner; Vierergruppen haben keinen und zählen hier nicht. */
function duelle(zeilen: readonly Zeile[], teamId: string, nrVon: (z: Zeile) => number | null): Duell[] {
  const aus: Duell[] = [];
  for (const zeile of zeilen) {
    if (zeile.teamId !== teamId || !zeile.opponentTeamId || zeile.teamPoints == null) continue;
    const nr = nrVon(zeile);
    if (nr == null) continue;
    const [a, b] = zeile.duellSeiten ?? [0, 0];
    const anzeige = duellErgebnisAnzeige({
      disciplineId: zeile.disciplineId,
      seiten: zeile.duellSeiten,
      anzeige: zeile.ergebnisAnzeige,
      gewichthebenFormat: zeile.gewichthebenFormat,
    });
    aus.push({
      zeile,
      nr,
      ausgang: zeile.teamPoints >= 2 ? "sieg" : zeile.teamPoints >= 1 ? "remis" : "niederlage",
      abstand: Math.abs(a - b) / Math.max(1, Math.abs(a), Math.abs(b)),
      stand: anzeige.nativ,
    });
  }
  return aus;
}

type Handel = { kaeufe: TransferHistoryEntry[]; abgaenge: TransferHistoryEntry[] };

function handel(eintraege: readonly TransferHistoryEntry[], teamId: string): Handel {
  return {
    kaeufe: eintraege.filter((t) => t.transferType === "buy" && t.toTeamId === teamId),
    abgaenge: eintraege.filter((t) => t.transferType !== "buy" && t.fromTeamId === teamId),
  };
}

/** Gewichtet, wählt je Bereich den stärksten, lässt nur Bedeutendes durch und verschweigt das Unangenehme nicht. */
export function waehlePunkte(kandidaten: readonly RueckblickPunkt[]): { punkte: RueckblickPunkt[]; knapp: RueckblickPunkt[] } {
  const sortiert = [...kandidaten].sort((a, b) => b.gewicht - a.gewicht);
  const punkte: RueckblickPunkt[] = [];
  const bereiche = new Set<RueckblickBereich>();
  const personen = new Set<string>();
  const nimm = (k: RueckblickPunkt) => {
    punkte.push(k);
    bereiche.add(k.bereich);
    if (k.playerId) personen.add(k.playerId);
  };
  const frei = (k: RueckblickPunkt) => !punkte.includes(k) && !(k.playerId && personen.has(k.playerId));
  // Käufe gehören immer hinein; wer dort genannt ist, bekommt keinen zweiten Punkt.
  const einkaeufe = sortiert.find((k) => k.bereich === "kaufbilanz");
  if (einkaeufe) {
    nimm(einkaeufe);
    for (const x of einkaeufe.stuecke) if (typeof x !== "string" && x.art === "spieler") personen.add(x.id);
  }
  for (const k of sortiert) {
    if (punkte.length >= PUNKTE_HOECHSTENS) break;
    if (k.gewicht >= PUNKT_MINDESTGEWICHT && !bereiche.has(k.bereich) && frei(k)) nimm(k);
  }
  // Ein ruhiger Klub darf aus demselben Bereich nachlegen, aber nie mit Füllern.
  for (const k of sortiert) {
    if (punkte.length >= PUNKTE_MINDESTENS) break;
    if (k.gewicht >= 40 && frei(k)) nimm(k);
  }
  const kritisch = sortiert.find((k) => k.bereich !== "kaufbilanz" && k.kritisch && k.gewicht >= PUNKT_MINDESTGEWICHT && frei(k));
  if (kritisch && !punkte.some((p) => p.kritisch && p.bereich !== "kaufbilanz")) {
    if (punkte.length >= PUNKTE_HOECHSTENS) punkte.splice(punkte.map((p) => p.bereich !== "kaufbilanz").lastIndexOf(true), 1);
    nimm(kritisch);
  }
  punkte.sort((a, b) => b.gewicht - a.gewicht);
  return { punkte, knapp: sortiert.filter((k) => !punkte.includes(k)).slice(0, 5) };
}

/** Zieht je Punktart eine Form; in einer Erzählung kommt keine zweimal. */
type Gedacht = { frei: boolean };
type Kandidat = RueckblickPunkt & { fakten?: (gedacht: Gedacht) => RueckblickStueck[] };

/** Formuliert die ausgewählten Punkte in ihrer Reihenfolge; „x mehr/weniger als gedacht“ fällt dabei höchstens einmal. */
function formuliere(punkte: RueckblickPunkt[]): RueckblickPunkt[] {
  const gedacht = { frei: true };
  return (punkte as Kandidat[]).map(({ fakten, ...p }) => (fakten ? { ...p, stuecke: fakten(gedacht) } : p));
}

function erzaehler(saat: string) {
  const benutzt = new Map<F.Form<never>[], number>();
  return <T,>(formen: F.Form<T>[], fakten: T): RueckblickStueck[] => {
    const liste = formen as unknown as F.Form<never>[];
    const mal = benutzt.get(liste) ?? 0;
    benutzt.set(liste, mal + 1);
    const i = (F.hash(`${saat}|${formen[0]!.toString().slice(0, 60)}`) + mal) % formen.length;
    return formen[i]!(fakten);
  };
}
type Erzaehle = ReturnType<typeof erzaehler>;

type PersonFakten = F.Person & { id: string; bilanz: SaisonErwartungZeile; teuerste: boolean; griff: boolean; star: boolean };

/**
 * Alles über eine Person wird EIN Punkt: die Aussage, die am meisten zählt, trägt die anderen Fakten gleich mit.
 * Liefert je auffälliger Person höchstens einen Kandidaten.
 */
function personenPunkte(
  n: Namen,
  erzaehle: Erzaehle,
  eigene: SaisonErwartungZeile[],
  kaeufe: TransferHistoryEntry[],
  ligaPp: number[],
  mindestEinsaetze: number,
  transfersZuerst: boolean,
  buehne: (playerId: string) => string | null,
  bestes: (playerId: string) => F.Person["bestes"] = () => null,
): RueckblickPunkt[] {
  const sortiert = [...eigene].sort((a, b) => b.pp - a.pp);
  const teamPp = sortiert.reduce((sum, x) => sum + x.pp, 0);
  if (teamPp <= 0) return [];
  const preisVon = new Map(kaeufe.filter((t) => t.fee > 0).map((t) => [t.playerId, t.fee]));
  const genug = sortiert.filter((x) => x.einsaetze >= mindestEinsaetze);
  const gekauft = genug.filter((x) => preisVon.has(x.playerId));
  const summePreis = gekauft.reduce((sum, x) => sum + preisVon.get(x.playerId)!, 0);
  const jeC = summePreis > 0 ? gekauft.reduce((sum, x) => sum + x.pp, 0) / summePreis : 0;
  const teuerste = [...gekauft].sort((a, b) => preisVon.get(b.playerId)! - preisVon.get(a.playerId)!)[0]?.playerId;
  const griff = [...gekauft]
    .filter((x) => x.pp >= teamPp / sortiert.length && x.pp / preisVon.get(x.playerId)! >= 1.4 * jeC)
    .sort((a, b) => b.pp / preisVon.get(b.playerId)! - a.pp / preisVon.get(a.playerId)!)[0]?.playerId;
  const zusatz = transfersZuerst ? 15 : 0;
  const aus: RueckblickPunkt[] = [];

  const sag = (formen: F.Form<F.Person>[], f: F.Person, g: Gedacht) => {
    const stuecke = erzaehle(formen, { ...f, quoteFrei: g.frei });
    if (stuecke.some((x) => typeof x === "string" && /als gedacht|dessen, was drin war/.test(x))) g.frei = false;
    return stuecke;
  };

  for (const x of genug) {
    const rang = sortiert.indexOf(x) + 1;
    const preis = preisVon.get(x.playerId);
    const messbar = x.verglichen >= mindestEinsaetze && x.erwartet >= 3;
    const quote = messbar ? x.verglichenPp / x.erwartet : 1;
    const ligaRang = ligaPp.indexOf(x.pp) + 1;
    const anteil = Math.round((100 * x.pp) / teamPp);
    // Zwei Kollegen, die zusammen weniger geholt haben (nur beim Klassenbesten eine Aussage).
    const kollegen = sortiert.slice(1, 6).filter((y) => y.einsaetze >= mindestEinsaetze);
    const zwei = rang === 1 ? kollegen.flatMap((a, i) => kollegen.slice(i + 1).map((b) => [a, b] as const)).find(([a, b]) => a.pp + b.pp < x.pp) : undefined;
    const f: PersonFakten = {
      id: x.playerId,
      bilanz: x,
      wer: n.spieler(x.playerId),
      quote,
      platz: x.platz,
      erwarteterPlatz: x.erwarteterPlatz,
      feld: x.feld,
      buehne: buehne(x.playerId),
      bestes: bestes(x.playerId),
      quoteFrei: true,
      preis: preis != null ? betrag(preis) : null,
      kaderRang: rang,
      kaderGroesse: sortiert.length,
      ligaRang,
      anteil,
      mehrAlsZwei: zwei ? [n.spieler(zwei[0].playerId), n.spieler(zwei[1].playerId)] : null,
      teuerste: x.playerId === teuerste,
      griff: x.playerId === griff,
      star: rang === 1,
    };
    const hinweis = `${zahl(x.pp)} PP aus ${mehrzahl(x.einsaetze, "Einsatz", "Einsätzen")}${messbar ? `, erwartet rund ${rund(x.erwartet)} (verglichen ${zahl(x.verglichenPp)})` : ""}`;
    const basis = { playerId: x.playerId, hinweis, quelle: "gebuchte Einsätze, erwartete PP und Transferhistorie" };
    const stark = f.star && (ligaRang <= 10 || anteil >= 14);

    if (preis != null && quote >= 1.35 && rang <= 3) {
      aus.push({ ...basis, bereich: "kauf", marke: "Glücksgriff", gewicht: 88 + zusatz / 3 + Math.min(8, 8 * (quote - 1.35)) - (rang - 1) * 4, stuecke: [], fakten: (g: Gedacht) => sag(F.GLUECKSGRIFF, f, g) } as Kandidat);
    } else if (quote >= ERWARTUNG_UEBER && !(stark && quote < 1.35) && F.hatBeleg(f)) {
      aus.push({ ...basis, bereich: "ueber", marke: "Besser als gedacht", gewicht: 45 + Math.min(34, 45 * (quote - 1)) + Math.min(8, x.verglichenPp - x.erwartet) + (rang <= 3 ? 5 : 0), stuecke: [], fakten: (g: Gedacht) => sag(F.BESSER, f, g) } as Kandidat);
    } else if (quote <= ERWARTUNG_UNTER) {
      aus.push({ ...basis, bereich: "unter", marke: "Bleibt etwas schuldig", kritisch: true, gewicht: 50 + Math.min(30, 80 * (ERWARTUNG_UNTER - quote) + 8) + Math.min(10, x.erwartet - x.verglichenPp) + (f.teuerste ? 10 : 0), stuecke: [], fakten: (g: Gedacht) => sag(F.SCHULDET, f, g) } as Kandidat);
    } else if (stark) {
      aus.push({ ...basis, bereich: "star", marke: "Trägt euch", gewicht: 52 + (ligaRang <= 3 ? 28 : ligaRang <= 10 ? 18 : 0) + Math.max(0, anteil - 13), stuecke: [], fakten: (g: Gedacht) => sag(F.TRAEGT, f, g) } as Kandidat);
    } else if (f.griff) {
      aus.push({ ...basis, bereich: "kauf", marke: "Bester Kauf", gewicht: 62 + zusatz, stuecke: [], fakten: (g: Gedacht) => sag(F.BESTER_KAUF, f, g) } as Kandidat);
    } else if (f.teuerste && rang > Math.ceil(sortiert.length / 3) && sortiert.length >= 6) {
      aus.push({ ...basis, bereich: "kauf", marke: "Teuer und leise", kritisch: true, gewicht: 58 + zusatz + Math.min(14, rang), stuecke: [], fakten: (g: Gedacht) => sag(F.TEUER_STILL, f, g) } as Kandidat);
    }
  }

  // „Besser als gedacht“ höchstens einmal; bei den Enttäuschungen darf eine zweite Person nachrücken.
  const rang2 = (bereich: RueckblickBereich) => aus.filter((p) => p.bereich === bereich).sort((a, b) => b.gewicht - a.gewicht).slice(1);
  for (const p of rang2("ueber")) aus.splice(aus.indexOf(p), 1);
  rang2("unter").forEach((p, i) => {
    p.bereich = "unter2";
    p.gewicht -= 18 + 6 * i;
  });

  const teuer = [...kaeufe].filter((t) => preisVon.has(t.playerId)).sort((a, b) => b.fee - a.fee)[0];
  if (teuer && gekauft.length > 0) {
    const messbare = gekauft.filter((x) => x.verglichen >= mindestEinsaetze && x.erwartet >= 3);
    const q = (x: SaisonErwartungZeile) => x.verglichenPp / x.erwartet;
    const nach = messbare.filter((x) => x.playerId !== teuer.playerId).sort((a, b) => q(b) - q(a));
    const bester = nach[0] && q(nach[0]) >= 1 ? nach[0] : null;
    const schwaechster = nach.length && q(nach[nach.length - 1]!) < 1 ? nach[nach.length - 1]! : null;
    const eigen = messbare.find((x) => x.playerId === teuer.playerId);
    const urteil = !eigen ? "offen" : q(eigen) >= 1.05 || sortiert.indexOf(eigen) < 3 ? "lohnt" : q(eigen) <= 0.85 ? "nicht" : "geht";
    aus.push({ bereich: "kaufbilanz", playerId: teuer.playerId, marke: "Eure Einkäufe", gewicht: 66 + zusatz, kritisch: urteil === "nicht" || schwaechster != null, quelle: "Transferhistorie und gebuchte Einsätze gegen erwartete PP",
      stuecke: erzaehle(F.KAUFBILANZ, {
        teuerster: n.spieler(teuer.playerId),
        preis: betrag(teuer.fee),
        urteil,
        bester: bester ? n.spieler(bester.playerId) : null,
        buehne: bester ? buehne(bester.playerId) : null,
        schwaechster: schwaechster ? n.spieler(schwaechster.playerId) : null,
      }) });
  }
  return aus;
}

type Teile = { bogen: RueckblickSatz; punkte: RueckblickPunkt[]; knapp: RueckblickPunkt[] };

const nur = (bogen: Stueck[], quelle: string): Teile => ({ bogen: { stuecke: bogen, quelle }, punkte: [], knapp: [] });

/** Bis zu vier Namen, der Rest als Zahl (ohne doppeltes „und“). */
function aufzaehlung(namensliste: Stueck[]): RueckblickStueck[] {
  if (namensliste.length <= 4) return F.und(namensliste);
  const rest = namensliste.length - 4;
  return [...namensliste.slice(0, 4).flatMap((x, i) => (i ? [", ", x] : [x])), ` und ${rest === 1 ? "eine weitere Person" : `${rest} weitere`}`];
}

/** Was seit einem Stand geschehen ist: Ergebnisse, Tabelle, Verletzte und Rückkehrer, Transfers, was ansteht. */
function seitDem(gameState: GameState, teamId: string, ab: RueckblickMarke, erstesMal: boolean): Teile {
  const n = namen(gameState);
  const alle = gewerteteSpieltage(gameState);
  const seasonId = gameState.season.id;
  const tage = alle.slice(ab.seasonId === seasonId ? ab.spieltage : 0);
  const { kaeufe, abgaenge } = handel(
    // Nur echte Wechsel aus dem Zeitraum: der erste Spieltag ist der Aufbau des Startkaders, die Liste ist nicht zeitlich sortiert.
    (gameState.transferHistory ?? []).filter((t) => {
      const nr = (gameState.season.matchdayIds ?? []).indexOf(t.matchdayId ?? "") + 1;
      if (t.seasonId !== seasonId || nr <= 1) return false;
      return erstesMal ? nr >= (tage[0]?.nr ?? nr) : t.happenedAt > ab.transfers;
    }),
    teamId,
  );
  if (alle.length === 0) return nur(s`Die Saison ist noch jung, gespielt ist noch nichts.`, "keine gewerteten Spieltage");
  if (tage.length === 0 && kaeufe.length === 0 && abgaenge.length === 0) {
    return nur(s`Seit unserem letzten Gespräch ist nichts passiert: kein Spieltag und kein Transfer bei euch.`, "Spieltage und Transferhistorie seit dem gemerkten Stand");
  }
  const erzaehle = erzaehler(`${seasonId}|${teamId}|${alle.length}|seit`);
  const zeilen = gameState.seasonState.disciplineResults ?? [];
  const nrVonErgebnis = new Map(tage.map((t) => [t.ergebnisId, t.nr]));
  const spiele = duelle(zeilen, teamId, (z) => nrVonErgebnis.get(z.matchdayResultId) ?? null);
  const tabelle = plaetze(gameState, teamId);
  const jetzt = gameState.seasonState.standings?.[teamId]?.rank ?? null;
  const vor = tage.length ? (tabelle.get(tage[0]!.nr - 1) ?? null) : jetzt;
  const punkte: RueckblickPunkt[] = [];
  const punkt = (bereich: RueckblickBereich, marke: string, quelle: string, stuecke: RueckblickStueck[], bild: { playerId?: string; teamId?: string }) =>
    punkte.push({ bereich, marke, gewicht: 100 - punkte.length, quelle, stuecke, ...bild });
  const paar = (d: Duell) => s`${d.stand ?? "Sieg"} im ${n.disziplin(d.zeile.disciplineId)} gegen ${n.klub(d.zeile.opponentTeamId)}`;

  if (spiele.length) {
    const nach = (a: Duell["ausgang"]) => spiele.filter((d) => d.ausgang === a).sort((x, y) => y.abstand - x.abstand);
    const [siege, pleiten] = [nach("sieg"), nach("niederlage")];
    punkt("schluessel", "Ergebnisse", "Spieltagsergebnisse", erzaehle(F.SEIT_ERGEBNISSE, {
      remis: nach("remis").length, pleiten: pleiten.length,
      schoenster: siege[0] ? paar(siege[0]) : null, schlimmster: pleiten[0] ? paar(pleiten[0]) : null,
    }), { teamId: (siege[0] ?? pleiten[0])?.zeile.opponentTeamId ?? teamId });
  }
  for (const t of tage) {
    for (const f of (gameState.seasonState.schedule ?? []).filter((x) => x.matchdayId === t.matchdayId && (x.homeTeamId === teamId || x.awayTeamId === teamId))) {
      if (derbyIntensitaetZwischen(gameState, f.homeTeamId, f.awayTeamId) < 2 || f.homeTeamId === f.awayTeamId) continue;
      const gegner = f.homeTeamId === teamId ? f.awayTeamId : f.homeTeamId;
      const summe = (klub: string) => zeilen.filter((z) => z.matchdayResultId === t.ergebnisId && z.teamId === klub).reduce((a, z) => a + (z.teamPoints ?? 0), 0);
      const [e, g] = [summe(teamId), summe(gegner)];
      punkt("derby", "Derby", "Spielplan und Spieltagsergebnisse", erzaehle(e > g ? F.DERBY_SIEG : e < g ? F.DERBY_PLEITE : F.DERBY_REMIS, { gegner: n.klub(gegner), stand: `${e}:${g}`, spieltag: t.nr, zusatz: [] }), { teamId: gegner });
    }
  }
  const held = (gameState.seasonState.playerDisciplinePerformances ?? [])
    .filter((p) => p.teamId === teamId && nrVonErgebnis.has(p.matchdayResultId))
    .map((p) => ({ p, feld: (gameState.seasonState.playerDisciplinePerformances ?? []).filter((x) => x.matchdayResultId === p.matchdayResultId && x.disciplineId === p.disciplineId).length }))
    .sort((a, b) => a.p.rankInDiscipline / a.feld - b.p.rankInDiscipline / b.feld)[0];
  if (held && held.p.rankInDiscipline <= held.feld / 10) {
    punkt("star", "Stark gespielt", "gebuchte Einsätze", s`${n.spieler(held.p.playerId)} war am Spieltag ${nrVonErgebnis.get(held.p.matchdayResultId)!} im ${n.disziplin(held.p.disciplineId)} Platz ${held.p.rankInDiscipline} von ${held.feld}.`, { playerId: held.p.playerId });
  }
  // Verletzte: wer noch fehlt und wer zurück ist.
  const reihe = gameState.season.matchdayIds ?? [];
  const nrJetzt = alle[alle.length - 1]!.nr;
  const abNr = tage[0]?.nr ?? nrJetzt + 1;
  const imKader = new Set(gameState.rosters.filter((r) => r.teamId === teamId).map((r) => r.playerId));
  const verletzt = (gameState.seasonState.injuryEvents ?? [])
    .filter((e) => e.seasonId === seasonId && e.teamId === teamId && e.result === "injured" && imKader.has(e.playerId))
    .map((e) => ({ e, nr: reihe.indexOf(e.matchdayId) + 1, bis: reihe.indexOf(e.matchdayId) + 1 + (e.unavailableForMatchdays ?? 0) }));
  const fehlen = verletzt.filter((v) => v.bis > nrJetzt);
  const zurueck = verletzt.filter((v) => v.bis <= nrJetzt && v.bis >= abNr - 1 && (v.e.unavailableForMatchdays ?? 0) > 0 && !fehlen.some((f) => f.e.playerId === v.e.playerId));
  if (fehlen.length) punkt("verletzung", "Lazarett", "Verletzungsbuch", s`Im Lazarett: ${F.und(fehlen.slice(0, 3).map((v) => n.spieler(v.e.playerId)))}${fehlen.length === 1 ? `, noch ${mehrzahl(fehlen[0]!.bis - nrJetzt, "Spieltag", "Spieltage")}` : ""}.`, { playerId: fehlen[0]!.e.playerId });
  if (zurueck.length) punkt("abschied", "Wieder da", "Verletzungsbuch", s`Wieder einsatzbereit: ${F.und([...new Set(zurueck.map((v) => v.e.playerId))].slice(0, 3).map((id) => n.spieler(id)))}.`, { playerId: zurueck[0]!.e.playerId });
  if (kaeufe.length) punkt("kauf", "Neu dabei", "Transferhistorie", s`Neu bei euch: ${aufzaehlung(kaeufe.map((t) => n.spieler(t.playerId)))}.`, { playerId: kaeufe[0]!.playerId });
  if (abgaenge.length) punkt("verkauf", "Gegangen", "Transferhistorie", s`Nicht mehr da: ${aufzaehlung(abgaenge.map((t) => n.spieler(t.playerId)))}.`, { playerId: abgaenge[0]!.playerId });

  // Was ansteht: nächster Spieltag und das dringendste Versprechen.
  const naechster = reihe[nrJetzt];
  const spiel = naechster ? (gameState.seasonState.schedule ?? []).find((x) => x.matchdayId === naechster && (x.homeTeamId === teamId || x.awayTeamId === teamId)) : null;
  const plan = (gameState.seasonState.disciplineSchedule ?? []).find((x) => x.matchdayId === naechster);
  if (spiel && spiel.homeTeamId !== spiel.awayTeamId) {
    const gegner = spiel.homeTeamId === teamId ? spiel.awayTeamId : spiel.homeTeamId;
    const derby = derbyIntensitaetZwischen(gameState, spiel.homeTeamId, spiel.awayTeamId) >= 2;
    const faecher = [plan?.discipline1?.disciplineId, plan?.discipline2?.disciplineId].filter((x): x is string => !!x).map((id) => n.disziplin(id));
    punkt("glanz", "Als Nächstes", "Spielplan", s`Als Nächstes${derby ? ", und das ist ein Derby," : ""} geht es gegen ${n.klub(gegner)}${faecher.length ? s` im ${F.und(faecher)}` : ""}.`, { teamId: gegner });
  }
  const offen = [...einsatzVersprechenFuer(gameState, teamId).values()].flat().filter((v) => !v.satz).sort((a, b) => a.bisSpieltag - b.bisSpieltag)[0];
  if (offen) punkt("versprechen", "Nicht vergessen", "offene Versprechen", erzaehle(F.VERSPRECHEN, { wer: n.spieler(offen.playerId), offen: offen.offen, bis: offen.bisSpieltag, haltbar: offen.erreichbar }), { playerId: offen.playerId });

  const bogen = erzaehle(F.SEIT_BOGEN, { tage: tage.length, siege: spiele.filter((d) => d.ausgang === "sieg").length, vor, jetzt });
  return { bogen: { stuecke: bogen, quelle: "Tabelle (Arenabote-Archiv) und Stand" }, punkte: punkte.slice(0, 7), knapp: [] };
}

/** Die laufende Saison. */
function laufend(gameState: GameState, teamId: string): Teile {
  const n = namen(gameState);
  const alle = gewerteteSpieltage(gameState);
  const seasonId = gameState.season.id;
  const tage = alle;
  const historie = (gameState.transferHistory ?? []).filter((t) => t.seasonId === seasonId);
  const { kaeufe, abgaenge } = handel(historie, teamId);
  const erzaehle = erzaehler(`${seasonId}|${teamId}|${alle.length}|saison`);
  const transfersZuerst = schwerpunktFuer(gameState, teamId) === "transfers";

  if (alle.length === 0) return nur(s`Die Saison ist noch jung, gespielt ist noch nichts. Frag mich nach dem ersten Spieltag wieder.`, "keine gewerteten Spieltage");

  const ergebnisse = new Map(tage.map((t) => [t.ergebnisId, t.matchdayId]));
  const nrVonErgebnis = new Map(tage.map((t) => [t.ergebnisId, t.nr]));
  const nrVonTag = new Map(tage.map((t) => [t.matchdayId, t.nr]));
  const zeilen = gameState.seasonState.disciplineResults ?? [];
  const einsaetze = gameState.seasonState.playerDisciplinePerformances ?? [];
  const verletzungen = (gameState.seasonState.injuryEvents ?? []).filter((e) => e.seasonId === seasonId && e.result === "injured");
  const spiele = duelle(zeilen, teamId, (z) => nrVonErgebnis.get(z.matchdayResultId) ?? null);
  const bilanz = erwartungsBilanz(einsaetze, ergebnisse, verletzungen, seasonId);
  const eigene = bilanz.filter((x) => x.teamId === teamId).sort((a, b) => b.pp - a.pp);
  const tabelle = plaetze(gameState, teamId);
  const standings = gameState.seasonState.standings ?? {};
  const stand = standings[teamId];
  const ligen = gameState.seasonState.leagueByTeamId ?? {};
  const liga = ligen[teamId];
  const ligaWort = liga === "liga1" ? " in Liga 1" : liga === "liga2" ? " in Liga 2" : "";
  const platz = stand?.rank ?? null;
  const ligaKlubs = gameState.teams.filter((t) => ligen[t.teamId] === liga).map((t) => t.teamId);
  const klubsDerLiga = ligaKlubs.length || gameState.teams.length;
  const mindestEinsaetze = tage.length >= 8 ? 5 : tage.length >= 4 ? 3 : 2;
  const felder = new Map<string, number>();
  for (const p of einsaetze) {
    if (ergebnisse.has(p.matchdayResultId)) felder.set(`${p.matchdayResultId}|${p.disciplineId}`, (felder.get(`${p.matchdayResultId}|${p.disciplineId}`) ?? 0) + 1);
  }
  const k: RueckblickPunkt[] = personenPunkte(
    n, erzaehle, eigene, kaeufe.filter((t) => gameState.rosters.some((r) => r.teamId === teamId && r.playerId === t.playerId)),
    bilanz.filter((v) => ligen[v.teamId] === liga).map((v) => v.pp).sort((a, b) => b - a), mindestEinsaetze, transfersZuerst,
    (playerId) => {
      // Wo jemand glänzt: mindestens zwei Einsätze einer Disziplin, im Schnitt im vorderen Viertel.
      const je = new Map<string, number[]>();
      for (const p of einsaetze) {
        if (p.teamId !== teamId || p.playerId !== playerId || !ergebnisse.has(p.matchdayResultId)) continue;
        const feld = felder.get(`${p.matchdayResultId}|${p.disciplineId}`) ?? 1;
        je.set(p.disciplineId, [...(je.get(p.disciplineId) ?? []), p.rankInDiscipline / feld]);
      }
      const beste = [...je.entries()]
        .filter(([, r]) => r.length >= 2)
        .map(([id, r]) => ({ id, schnitt: r.reduce((a, b) => a + b, 0) / r.length }))
        .filter((x) => x.schnitt <= 0.25)
        .sort((a, b) => a.schnitt - b.schnitt)[0];
      return beste ? n.disziplin(beste.id) : null;
    },
    (playerId) => {
      const best = einsaetze
        .filter((p) => p.teamId === teamId && p.playerId === playerId && ergebnisse.has(p.matchdayResultId))
        .map((p) => ({ p, feld: felder.get(`${p.matchdayResultId}|${p.disciplineId}`) ?? 1 }))
        .sort((a, b) => a.p.rankInDiscipline / a.feld - b.p.rankInDiscipline / b.feld)[0];
      return best && best.p.rankInDiscipline <= best.feld / 4 ? { platz: best.p.rankInDiscipline, feld: best.feld, disziplin: n.disziplin(best.p.disciplineId) } : null;
    },
  );
  // Nur die ausgewählten Punkte werden ausformuliert, in ihrer Reihenfolge.
  const punkt = (p: RueckblickPunkt) => k.push(p);

  const punkteAm = (tagId: string, klub: string) => {
    const id = tage.find((t) => t.matchdayId === tagId)!.ergebnisId;
    return zeilen.filter((z) => z.matchdayResultId === id && z.teamId === klub).reduce((sum, z) => sum + (z.teamPoints ?? 0), 0);
  };
  const paarungen = (gameState.seasonState.schedule ?? [])
    .filter((f) => nrVonTag.has(f.matchdayId) && (f.homeTeamId === teamId || f.awayTeamId === teamId) && f.homeTeamId !== f.awayTeamId)
    .map((f) => {
      const gegner = f.homeTeamId === teamId ? f.awayTeamId : f.homeTeamId;
      return { f, gegner, nr: nrVonTag.get(f.matchdayId)!, eigen: punkteAm(f.matchdayId, teamId), fremd: punkteAm(f.matchdayId, gegner) };
    });
  /** Das auffälligste Duell dieses Spieltags als Nebensatz. */
  const spielSatz = (nr: number, sieg: boolean): RueckblickStueck[] | null => {
    const d = spiele.filter((x) => x.nr === nr && x.ausgang === (sieg ? "sieg" : "niederlage")).sort((a, b) => b.abstand - a.abstand)[0];
    if (!d) return null;
    return sieg
      ? s`ihr ${n.klub(d.zeile.opponentTeamId)} im ${n.disziplin(d.zeile.disciplineId)} geschlagen habt`
      : s`ihr im ${n.disziplin(d.zeile.disciplineId)} gegen ${n.klub(d.zeile.opponentTeamId)} leer ausgingt`;
  };

  // ---------- Spitze, Wende, Serie ----------
  const verlauf = [...tabelle.entries()].sort((a, b) => a[0] - b[0]);
  const jetztNr = alle[alle.length - 1]!.nr;
  const andere = ligaKlubs.filter((id) => id !== teamId && standings[id]).sort((a, b) => standings[a]!.rank! - standings[b]!.rank!);
  const rueckstandZu = (klub: string | undefined) => (klub && stand ? Math.max(0, standings[klub]!.points - stand.points) : 0);
  const fehltWort = (p: number) => (p <= 0 ? "fehlt kein Punkt" : p === 1 ? "fehlt ein Punkt" : `fehlen ${F.wort(Math.round(p))} Punkte`);
  const bisOben = [...verlauf].reverse().find(([, p]) => p === 1)?.[0] ?? null;
  const spitzenreiter = andere[0];
  const spitzeWeg = bisOben != null && platz != null && platz > 1 && spitzenreiter != null;
  if (spitzeWeg) {
    const gegenNeu = paarungen.find((p) => p.gegner === spitzenreiter && p.nr > bisOben! && p.eigen < p.fremd);
    const spiel = gegenNeu ? s`ihr gegen sie ${gegenNeu.eigen}:${gegenNeu.fremd} verloren habt` : spielSatz(bisOben! + 1, false);
    // Ohne Grund sagt das schon der Bogen.
    if (spiel) punkt({ bereich: "verlauf", marke: "Spitze verloren", kritisch: true, gewicht: 82, teamId: spitzenreiter, quelle: "Tabelle im Arenabote-Archiv, Spielplan und Stand",
      stuecke: erzaehle(F.SPITZE_VERLOREN, { bis: bisOben!, neu: n.klub(spitzenreiter), rueckstand: fehltWort(rueckstandZu(spitzenreiter)), spiel }) });
  } else if (platz === 1 && alle.length >= 3) {
    const seitNr = verlauf.reduce((von, [nr, p]) => (p === 1 ? (von ?? nr) : null), null as number | null);
    const zweiter = andere[0];
    const vor = zweiter && stand ? Math.round(stand.points - standings[zweiter]!.points) : 0;
    if (seitNr != null && seitNr < jetztNr) punkt({ bereich: "verlauf", marke: "Ganz oben", gewicht: 72, teamId, quelle: "Tabelle im Arenabote-Archiv und Stand",
      stuecke: erzaehle(F.SPITZE_HAELT, { seit: seitNr, vorsprung: vor <= 0 ? "punktgleich mit dem Zweiten" : vor === 1 ? "mit einem Punkt Vorsprung" : `mit ${F.wort(vor)} Punkten Vorsprung` }) });
  }
  let sprung: { nr: number; von: number; auf: number } | null = null;
  for (const t of tage) {
    const vorher = tabelle.get(t.nr - 1);
    const nachher = tabelle.get(t.nr);
    if (vorher && nachher && Math.abs(vorher - nachher) >= 3 && (!sprung || Math.abs(vorher - nachher) > Math.abs(sprung.von - sprung.auf))) sprung = { nr: t.nr, von: vorher, auf: nachher };
  }
  if (sprung) {
    const hoch = sprung.auf < sprung.von;
    punkt({ bereich: "verlauf", marke: hoch ? "Die Wende" : "Der Knick", kritisch: !hoch, gewicht: 55 + 4 * Math.abs(sprung.von - sprung.auf), teamId, quelle: "Tabelle im Arenabote-Archiv und Spieltagsergebnis",
      stuecke: erzaehle(hoch ? F.WENDE : F.ABSTURZ, { ...sprung, spiel: spielSatz(sprung.nr, hoch) }) });
  }
  const inFolge = [...spiele].sort((a, b) => a.nr - b.nr || a.zeile.disciplineSide.localeCompare(b.zeile.disciplineSide));
  for (const art of ["serie", "durst"] as const) {
    let beste: Duell[] = [];
    let lauf: Duell[] = [];
    for (const d of inFolge) {
      lauf = d.ausgang === (art === "serie" ? "niederlage" : "sieg") ? [] : [...lauf, d];
      if (lauf.length > beste.length) beste = lauf;
    }
    if (beste.length >= (art === "durst" ? 4 : 6)) {
      punkt({ bereich: "verlauf", marke: art === "serie" ? "Guter Lauf" : "Durststrecke", kritisch: art === "durst", gewicht: 30 + 4 * beste.length, teamId, quelle: "Spieltagsergebnisse",
        stuecke: erzaehle(art === "serie" ? F.SERIE : F.DURST, { n: beste.length, von: beste[0]!.nr, bis: beste[beste.length - 1]!.nr }) });
    }
  }

  // ---------- Glanzmoment ----------
  const glanz = tage
    .flatMap((t) => sensationenAm(gameState, t.matchdayId).map((x) => ({ ...x, nr: t.nr })))
    .filter((x) => x.teamId === teamId && x.art === "sensation")
    .sort((a, b) => b.sprung - a.sprung)[0];
  if (glanz) punkt({ bereich: "glanz", marke: "Sensation", playerId: glanz.playerId, gewicht: 30 + 40 * glanz.sprung, quelle: "Sensations-Erkennung (lib/season/sensation.ts)",
    stuecke: erzaehle(F.GLANZ, { wer: n.spieler(glanz.playerId), platz: glanz.platz, feld: glanz.feld, disziplin: n.disziplin(glanz.disciplineId), spieltag: glanz.nr }) });

  // ---------- Ausfall, nur mit Folge ----------
  const ausfaelle = verletzungen
    .filter((e) => e.teamId === teamId && nrVonTag.has(e.matchdayId) && (e.unavailableForMatchdays ?? 0) >= 2)
    .map((e) => {
      const nr = nrVonTag.get(e.matchdayId)!;
      const dabei = new Set(einsaetze.filter((p) => p.teamId === teamId && p.playerId === e.playerId && ergebnisse.has(p.matchdayResultId)).map((p) => ergebnisse.get(p.matchdayResultId)!));
      const ohne = tage.filter((t) => t.nr > nr && t.nr <= nr + e.unavailableForMatchdays! && !dabei.has(t.matchdayId));
      const mit = tage.filter((t) => dabei.has(t.matchdayId));
      const schnitt = (liste: typeof tage) => liste.reduce((sum, t) => sum + punkteAm(t.matchdayId, teamId), 0) / Math.max(1, liste.length);
      return { e, ohne: ohne.length, mit: mit.length, schnittOhne: schnitt(ohne), schnittMit: schnitt(mit) };
    })
    .filter((a) => a.ohne >= 2 && a.mit >= 2 && a.schnittMit >= 1.25 * a.schnittOhne && a.schnittMit - a.schnittOhne >= 1)
    .sort((a, b) => (b.schnittMit - b.schnittOhne) * b.ohne - (a.schnittMit - a.schnittOhne) * a.ohne);
  const ausfall = ausfaelle[0];
  if (ausfall) punkt({ bereich: "verletzung", marke: "Hat wehgetan", kritisch: true, playerId: ausfall.e.playerId, gewicht: 55 + Math.min(30, 5 * (ausfall.schnittMit - ausfall.schnittOhne) * 2), quelle: "Verletzungsbuch und Spieltagspunkte mit und ohne",
    stuecke: erzaehle(F.AUSFALL, { wer: n.spieler(ausfall.e.playerId), mit: zahl(ausfall.schnittMit), ohne: zahl(ausfall.schnittOhne), tage: ausfall.ohne }) });

  // ---------- Derbys und direkte Duelle ----------
  /** Warum es an dem Tag schiefging: wer fehlte, sonst wer am weitesten unter der Erwartung blieb. */
  const derbyGrund = (tagId: string): RueckblickStueck[] => {
    const nr = nrVonTag.get(tagId)!;
    const gegner = n.klub(paarungen.find((p) => p.f.matchdayId === tagId)!.gegner);
    const fehlte = verletzungen.find((e) => e.teamId === teamId && nrVonTag.has(e.matchdayId) && nrVonTag.get(e.matchdayId)! < nr && nr <= nrVonTag.get(e.matchdayId)! + (e.unavailableForMatchdays ?? 0) && eigene.slice(0, 4).some((x) => x.playerId === e.playerId));
    if (fehlte) return s`Gegen ${gegner} hat ${n.spieler(fehlte.playerId)} gefehlt.`;
    const tag = erwartungsBilanz(einsaetze, new Map([...ergebnisse].filter(([, m]) => m === tagId)), verletzungen, seasonId)
      .filter((x) => x.teamId === teamId && x.verglichen > 0 && x.erwartet - x.verglichenPp >= 1)
      .sort((a, b) => b.erwartet - b.verglichenPp - (a.erwartet - a.verglichenPp))[0];
    return tag ? s`Gegen ${gegner} blieb vor allem ${n.spieler(tag.playerId)} unter dem, was drin war.` : [];
  };
  const derbyKurz = (p: (typeof paarungen)[number]) =>
    s`${p.eigen}:${p.fremd} ${p.eigen > p.fremd ? "gewonnen gegen" : p.eigen < p.fremd ? "verloren gegen" : "unentschieden gegen"} ${n.klub(p.gegner)}`;
  const derbys = paarungen.filter((p) => derbyIntensitaetZwischen(gameState, p.f.homeTeamId, p.f.awayTeamId) >= 2);
  if (derbys.length) {
    const wichtig = [...derbys].sort((a, b) => Math.abs(b.eigen - b.fremd) - Math.abs(a.eigen - a.fremd) || b.nr - a.nr);
    const intensitaet = Math.max(...derbys.map((p) => derbyIntensitaetZwischen(gameState, p.f.homeTeamId, p.f.awayTeamId)));
    const siege = derbys.filter((p) => p.eigen > p.fremd).length;
    const pleite = wichtig.find((p) => p.eigen < p.fremd && p.fremd - p.eigen >= 3);
    const zusatz = pleite ? derbyGrund(pleite.f.matchdayId) : [];
    const d = wichtig[0]!;
    const abstand = Math.abs(d.eigen - d.fremd);
    const gewicht = 58 + 8 * intensitaet + (abstand >= 4 ? 10 : abstand === 1 ? 6 : 0) + (derbys.length > 1 ? 8 : 0);
    punkt({ bereich: "derby", marke: "Derby", teamId: d.gegner, gewicht, kritisch: siege < derbys.length, quelle: "Spielplan und Spieltagsergebnisse",
      stuecke: derbys.length > 1
        ? erzaehle(F.ZWEI_DERBYS, { a: derbyKurz(derbys[0]!), b: derbyKurz(derbys[1]!), siege: derbys.slice(0, 2).filter((p) => p.eigen > p.fremd).length, zusatz })
        : erzaehle(d.eigen > d.fremd ? F.DERBY_SIEG : d.eigen < d.fremd ? F.DERBY_PLEITE : F.DERBY_REMIS, { gegner: n.klub(d.gegner), stand: `${d.eigen}:${d.fremd}`, spieltag: d.nr, zusatz }) });
  }
  const direkt = paarungen
    .filter((p) => !derbys.includes(p) && p.eigen !== p.fremd && platz != null && p.gegner !== spitzenreiter)
    .map((p) => ({ ...p, rang: standings[p.gegner]?.rank ?? 99 }))
    .filter((p) => p.rang <= 3 || Math.abs(p.rang - platz!) <= 1)
    .sort((a, b) => a.rang - b.rang || Math.abs(b.eigen - b.fremd) - Math.abs(a.eigen - a.fremd))[0];
  if (direkt) punkt({ bereich: "schluessel", marke: "Schlüsselspiel", teamId: direkt.gegner, kritisch: direkt.eigen < direkt.fremd, gewicht: 34 + (direkt.rang <= 3 ? 12 : 4) + Math.min(6, Math.abs(direkt.eigen - direkt.fremd)), quelle: "Spielplan, Spieltagsergebnis und Tabelle",
    stuecke: erzaehle(F.DUELL, { gegner: n.klub(direkt.gegner), sieg: direkt.eigen > direkt.fremd, spieltag: direkt.nr, stand: `${direkt.eigen}:${direkt.fremd}`, spitze: direkt.rang <= 3 }) });

  // ---------- Disziplinen: alle makellosen bzw. punktlosen in EINEM Punkt ----------
  const jeDisziplin = new Map<string, Duell[]>();
  for (const d of spiele) jeDisziplin.set(d.zeile.disciplineId, [...(jeDisziplin.get(d.zeile.disciplineId) ?? []), d]);
  for (const art of ["niederlage", "sieg"] as const) {
    const treffer = [...jeDisziplin.entries()].filter(([, liste]) => liste.length >= 2 && liste.every((d) => d.ausgang === art)).slice(0, 4);
    if (!treffer.length) continue;
    const duellZahl = treffer.reduce((sum, [, l]) => sum + l.length, 0);
    const schlecht = art === "niederlage";
    punkt({ bereich: "disziplin", marke: schlecht ? "Baustelle" : "Eine Bank", kritisch: schlecht, teamId, gewicht: (schlecht ? 36 : 18) + 5 * duellZahl + 4 * (treffer.length - 1), quelle: "Spieltagsergebnisse",
      stuecke: erzaehle(schlecht ? F.BAUSTELLE : F.BANK, { liste: treffer.map(([id]) => n.disziplin(id)), duelle: duellZahl }) });
  }

  // ---------- Verkäufe im Nachhinein ----------
  for (const t of abgaenge.filter((a) => a.transferType === "sell" && a.toTeamId)) {
    const dort = bilanz.find((x) => x.teamId === t.toTeamId && x.playerId === t.playerId);
    if (dort && dort.einsaetze >= 2) {
      const bessere = eigene.filter((x) => x.pp >= dort.pp).length;
      const schmerzt = bessere < 3;
      punkt({ bereich: "verkauf", marke: schmerzt ? "Hat wehgetan" : "Richtig verkauft", kritisch: schmerzt, playerId: t.playerId, gewicht: (schmerzt ? 66 : 36) + (transfersZuerst ? 15 : 0), hinweis: `${zahl(dort.pp)} PP seit dem Wechsel`, quelle: "Transferhistorie und gebuchte Einsätze beim neuen Klub",
        stuecke: schmerzt
          ? s`${n.spieler(t.playerId)} blüht bei ${n.klub(t.toTeamId)} auf und wäre bei euch vorn dabei. Das tut weh.`
          : s`${n.spieler(t.playerId)} für ${betrag(t.fee)} abzugeben war richtig, bei ${n.klub(t.toTeamId)} passiert wenig.` });
    } else if (t.marketValue > 0 && t.fee >= 1.2 * t.marketValue) {
      punkt({ bereich: "verkauf", marke: "Gut verkauft", playerId: t.playerId, gewicht: 45 + (transfersZuerst ? 15 : 0), quelle: "Transferhistorie",
        stuecke: s`Für ${n.spieler(t.playerId)} habt ihr ${betrag(t.fee)} geholt, deutlich über Marktwert. Sauber verhandelt.` });
    }
  }

  const offen = [...einsatzVersprechenFuer(gameState, teamId).values()].flat().filter((v) => !v.satz).sort((a, b) => a.bisSpieltag - b.bisSpieltag)[0];
  if (offen) punkt({ bereich: "versprechen", marke: "Nicht vergessen", playerId: offen.playerId, kritisch: !offen.erreichbar, gewicht: offen.erreichbar ? 48 : 70, quelle: "offene Versprechen",
    stuecke: erzaehle(F.VERSPRECHEN, { wer: n.spieler(offen.playerId), offen: offen.offen, bis: offen.bisSpieltag, haltbar: offen.erreichbar }) });

  const roh = waehlePunkte(k);
  const auswahl = { punkte: formuliere(roh.punkte), knapp: formuliere(roh.knapp) };

  // ---------- Bogen: eine Behauptung ----------
  const start = verlauf[0] ?? null;
  const oben = andere.filter((id) => standings[id]!.rank! < (platz ?? 0)).pop();
  const unten = andere.find((id) => standings[id]!.rank! > (platz ?? 0));
  const gesicht = eigene.filter((x) => x.verglichen >= mindestEinsaetze && x.erwartet >= 3 && x.verglichenPp / x.erwartet <= ERWARTUNG_UNTER).sort((a, b) => a.verglichenPp - a.erwartet - (b.verglichenPp - b.erwartet))[0];
  let bogen: RueckblickStueck[];
  if (platz == null) bogen = s`Gespielt sind ${mehrzahl(alle.length, "Spieltag", "Spieltage")}.`;
  else {
    const vorsprung = unten && stand ? Math.round(stand.points - standings[unten]!.points) : 0;
    const f: F.Bogen = {
      platz,
      von: start?.[1] ?? platz,
      nr: start?.[0] ?? alle[0]!.nr,
      tage: alle.length,
      liga: ligaWort,
      gesicht: gesicht ? n.spieler(gesicht.playerId) : null,
      bis: bisOben ?? 0,
      neu: n.klub(spitzenreiter),
      oben: spitzeWeg ? `${fehltWort(rueckstandZu(spitzenreiter))}` : oben ? `auf Platz ${standings[oben]!.rank} ${fehltWort(rueckstandZu(oben))}` : "ist niemand mehr vor euch",
      unten: unten ? (vorsprung <= 0 ? "und der Verfolger ist punktgleich" : vorsprung === 1 ? "und hinter euch lauert nur ein Punkt Abstand" : `mit ${F.wort(vorsprung)} Punkten Luft nach hinten`) : "hinter euch ist niemand",
    };
    const lage: keyof typeof F.BOGEN =
      platz === 1 ? "fuehrt"
      : spitzeWeg ? "spitzeWeg"
      : f.von - platz >= 3 ? "hoch"
      : platz - f.von >= 3 ? "runter"
      : platz <= 3 ? "vorn"
      : platz > klubsDerLiga * 0.7 ? "unten"
      : "mitte";
    bogen = erzaehle(F.BOGEN[lage], f);
  }

  return { bogen: { stuecke: bogen, quelle: "Tabelle (Arenabote-Archiv), Stand und erwartete PP" }, ...auswahl };
}

/** Die abgeschlossene Vorsaison aus Schnappschuss, Transferhistorie und Vereinschronik. */
function letzte(gameState: GameState, teamId: string): Teile {
  const n = namen(gameState);
  const nr = saisonNr(gameState.season.id);
  const snapshots = (gameState.seasonState.seasonSnapshots ?? []).filter((x) => x.status !== "dry_run");
  const vorige = snapshots.find((x) => saisonNr(x.seasonId) === nr - 1);
  const zeile = vorige?.finalStandings.find((z) => z.teamId === teamId);
  if (!vorige || !zeile) {
    return nur(
      nr <= 1 ? s`Eine letzte Saison gibt es noch nicht, ihr spielt gerade eure erste.` : s`Zur letzten Saison habe ich keine Aufzeichnungen.`,
      "kein Saison-Schnappschuss",
    );
  }

  const transfersZuerst = schwerpunktFuer(gameState, teamId) === "transfers";
  const chronik = (gameState.seasonState.vereinsChronik?.[teamId] ?? []).filter((e) => e.seasonId === vorige.seasonId);
  const vorher = snapshots.find((x) => saisonNr(x.seasonId) === nr - 2)?.finalStandings.find((z) => z.teamId === teamId);
  const liga = zeile.leagueTier === "liga1" ? " in Liga 1" : zeile.leagueTier === "liga2" ? " in Liga 2" : "";
  const jetzt = gameState.seasonState.leagueByTeamId?.[teamId];
  const ende = chronik.some((e) => e.art === "titel")
    ? " und die Meisterschaft geholt"
    : zeile.leagueTier && jetzt && zeile.leagueTier !== jetzt
      ? jetzt === "liga1" ? " und den Aufstieg geschafft" : " und seid abgestiegen"
      : "";
  const bogen: Stueck[] =
    zeile.rank == null
      ? s`Die letzte Saison ist gespielt${ende}.`
      : vorher?.rank != null && vorher.rank !== zeile.rank
        ? s`Letzte Saison ging es von Platz ${vorher.rank} auf Platz ${zeile.rank}${liga}${ende}.`
        : s`Letzte Saison seid ihr ${zeile.rank}.${liga} geworden${ende}.`;

  const k: RueckblickPunkt[] = [];
  const punkt = (p: RueckblickPunkt) => k.push(p);
  const wert = (p: (typeof vorige.playerPerformances)[number]) => p.totalPoints ?? p.totalContribution ?? 0;
  const eigene = vorige.playerPerformances.filter((p) => p.teamId === teamId && p.appearances > 0).sort((a, b) => wert(b) - wert(a));
  const teamPp = eigene.reduce((sum, p) => sum + wert(p), 0);
  const jeSpieler = new Map(eigene.map((p) => [p.playerId, wert(p)]));
  const star = eigene[0];
  if (star && teamPp > 0 && !vorige.erwartungsBilanz) punkt({ bereich: "star", marke: "Herausragend", playerId: star.playerId, gewicht: 80, quelle: "Spielerleistungen im Saison-Schnappschuss",
    stuecke: s`${n.spieler(star.playerId)} war euer Kopf: ${Math.round((100 * wert(star)) / teamPp)} % aller eurer PP.` });

  // Gegen die Erwartung nur, wo die Saison sie mitarchiviert hat.
  const erzaehle = erzaehler(`${vorige.seasonId}|${teamId}`);
  const bilanz = (vorige.erwartungsBilanz ?? []).filter((z) => z.teamId === teamId);
  if (bilanz.length) {
    k.push(...personenPunkte(n, erzaehle, bilanz, handel((gameState.transferHistory ?? []).filter((t) => t.seasonId === vorige.seasonId), teamId).kaeufe, [], 5, transfersZuerst, () => null));
  }
  const nrVon = new Map((vorige.matchdayResults ?? []).filter((r) => r.status === "preview_applied").map((r) => [r.id, spieltagNummer(r.matchdayId) ?? 0]));
  const spiele = duelle(vorige.disciplineResults ?? [], teamId, (z) => nrVon.get(z.matchdayResultId) ?? null);
  const sieg = spiele.filter((d) => d.ausgang === "sieg").sort((a, b) => b.abstand - a.abstand)[0];
  if (sieg) punkt({ bereich: "schluessel", marke: "Deutlichster Sieg", teamId: sieg.zeile.opponentTeamId!, gewicht: 45, quelle: "Spieltagsergebnis der Vorsaison",
    stuecke: s`Am deutlichsten war das ${sieg.stand ?? "Ergebnis"} im ${n.disziplin(sieg.zeile.disciplineId)} gegen ${n.klub(sieg.zeile.opponentTeamId)}.` });

  const derbys = chronik.filter((e) => e.art === "derby");
  if (derbys.length) {
    const siege = derbys.filter((e) => e.ids[1] === "sieg").length;
    const rivale = [...derbys].sort((a, b) => b.gewicht - a.gewicht)[0]!.ids[0]!;
    punkt({ bereich: "derby", marke: "Derby", teamId: rivale, gewicht: 62, quelle: "Vereinschronik (Derby)",
      stuecke: s`Von ${mehrzahl(derbys.length, "Derby", "Derbys")} habt ihr ${siege} gewonnen, das heißeste gegen ${n.klub(rivale)}.` });
  }

  const { kaeufe, abgaenge } = handel((gameState.transferHistory ?? []).filter((t) => t.seasonId === vorige.seasonId), teamId);
  const teuer = [...kaeufe].filter((t) => t.fee > 0).sort((a, b) => b.fee - a.fee)[0];
  if (teuer && jeSpieler.has(teuer.playerId)) {
    const rang = eigene.findIndex((p) => p.playerId === teuer.playerId) + 1;
    punkt({ bereich: "kauf", marke: rang <= 3 ? "Lohnt sich" : "Teuerster Kauf", playerId: teuer.playerId, gewicht: 56 + (transfersZuerst ? 20 : 0), quelle: "Transferhistorie und Saison-Schnappschuss",
      stuecke: s`${n.spieler(teuer.playerId)} war euer teuerster Kauf (${betrag(teuer.fee)}) und wurde nach PP die Nummer ${rang} von ${eigene.length}.` });
  }
  const verkauf = abgaenge.filter((t) => t.transferType === "sell").sort((a, b) => b.fee - a.fee)[0];
  if (verkauf) punkt({ bereich: "verkauf", marke: "Größter Verkauf", playerId: verkauf.playerId, gewicht: 44 + (transfersZuerst ? 20 : 0), quelle: "Transferhistorie der Vorsaison",
    stuecke: s`${n.spieler(verkauf.playerId)} brachte ${betrag(verkauf.fee)} und ging zu ${n.klub(verkauf.toTeamId ?? verkauf.zielKlubId)}.` });
  const weg = chronik.find((e) => e.art === "karriereende");
  if (weg) punkt({ bereich: "abschied", marke: "Karriereende", playerId: weg.ids[0], gewicht: 60, quelle: "Vereinschronik",
    stuecke: s`${n.spieler(weg.ids[0]!)} hat bei euch die Karriere beendet.` });

  const roh = waehlePunkte(k);
  return { bogen: { stuecke: bogen, quelle: "Endtabelle im Saison-Schnappschuss und Vereinschronik" }, punkte: formuliere(roh.punkte), knapp: formuliere(roh.knapp) };
}

const TITEL: Record<RueckblickAuswahl, string> = {
  seit: "Das ist seit dem letzten Mal passiert",
  saison: "Eure Saison bisher",
  letzte: "Eure letzte Saison",
};

export function erzaehleRueckblick(
  gameState: GameState,
  teamId: string,
  auswahl: RueckblickAuswahl,
  /** Nur für „seit“: der Stand des vorigen Gesprächs dieses Teams; null = noch nie. */
  zuletzt: RueckblickMarke | null = null,
): Rueckblick {
  let teile: Teile;
  if (auswahl === "letzte") teile = letzte(gameState, teamId);
  else if (auswahl === "saison") teile = laufend(gameState, teamId);
  else {
    const jetzt = aktuelleMarke(gameState);
    const ab = zuletzt ?? {
      seasonId: jetzt.seasonId,
      spieltage: Math.max(0, jetzt.spieltage - ERSTES_MAL_SPIELTAGE),
      // Transfers seit diesem Spieltag, nicht seit Saisonbeginn.
      transfers: "",
    };
    teile = seitDem(gameState, teamId, ab, zuletzt == null);
  }
  return { auswahl, titel: TITEL[auswahl], ...teile };
}

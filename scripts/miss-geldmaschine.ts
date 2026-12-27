// Geldmaschinen-Probe: Klubgespräch bis zum Anschlag ausreizen und Kauf mit sofortigem Weiterverkauf. Rechnet nur im Speicher.
// Aufruf: OLY_LIGA_FORMAT=40 OLY_APP_SQLITE_PATH=<Kopie eines neuen 40er-Spiels> npx tsx scripts/miss-geldmaschine.ts
// Der Weiterverkauf braucht einen Stand mit gefüllten Kadern (direkt nach dem Startdraft hat kein Klub Bedarf oder gibt jemanden ab).
import { ladeServerSchalter, uebernimmServerSchalter } from "./server-schalter";
uebernimmServerSchalter(process.env, ladeServerSchalter());

import { aktualisiereKiMerkliste, istKiTeam } from "@/lib/ai/ki-merkliste";
import type { GameState, GespraechPosten, TeamControlSettings } from "@/lib/data/olyDataTypes";
import { kandidaten, pruefeVorschlag, schlageVor } from "@/lib/klub/klub-gespraech";
import { kiAntwort, kiFreiesGeld } from "@/lib/klub/klub-handel-bewertung";
import { applyEarlyPayoff, klubZinsBoden } from "@/lib/finance/loan-service";
import { zinsSaetzeFuer } from "@/lib/finance/zinsen-stand";
import { bucheKredit, kiBedarf, kiNimmtNicht, kreditMax, rechneKredit } from "@/lib/klub/klub-kredit";
import { klubHandelVon, mitHandel } from "@/lib/klub/klub-handel-lesen";
import { legeAngebotAn, preisFuerKaeufer } from "@/lib/market/angebot-vorgang";
import { kiNachfassRunde } from "@/lib/market/ki-nachfassen";
import { kiBeobachterAktivFuer } from "@/lib/resolve/ki-beobachter";
import { sucheVermittlerAngebote } from "@/lib/market/spielervermittler-markt";
import { bucheVermittler } from "@/lib/market/spielervermittler";
import { createLocalTransfermarktRunContext, executeLocalTransfermarktBuy, executeLocalTransfermarktSell, freieSpielerKennungen, invalidateLocalTransfermarktCachesForSave } from "@/lib/market/transfermarkt-local-service";
import { vermittlerGebuehrAuf } from "@/lib/market/verkaufs-chance";
import { marktwertFuerId } from "@/lib/marktwert/marktwert-spielstand";
import { createPersistenceService } from "@/lib/persistence/persistence-service";
import { scoutEintraege, schreibeScoutEintraege, scoutTag } from "@/lib/scouting/scout-kraft";

const WOCHEN = 3;
const FAELLE = 6; // je Art beim Weiterverkauf (jeder fragt alle Klubs, das kostet)
const persistence = createPersistenceService();
const save = persistence.getSaveById(persistence.listSaves()[0]!.saveId)!;
// Gebucht wird nirgends: der Kaufweg schreibt in diesen Stumpf.
const nirgends = { saveSingleplayerState: (_id: string, gameState: GameState) => ({ ...save, gameState }), getSaveById: () => null } as unknown as typeof persistence;
const roh = aktualisiereKiMerkliste(save.gameState, save.saveId);
const ich = roh.teams.find((t) => !istKiTeam(roh, t.teamId))?.teamId ?? roh.teams[0]!.teamId;
const gegner = roh.teams.map((t) => t.teamId).filter((id) => id !== ich);
const r1 = (w: number) => Math.round(w * 10) / 10;

/**
 * KREDIT-SCHLEIFE (KM8): `--nur-kredit` (auch auf einem 32er-Stand). Stempelt die Regeln nur im Speicher. Prüft: kein Satz unter der Untergrenze, billig
 * leihen und teurer weiterverleihen, sowie leihen und sofort zurückzahlen.
 */
function kreditSchleife(): void {
  const marke = { seasonId: roh.season.id, wechsel: [{ ab: null, format: "neu" }], ursprung: "neu" };
  const gs = {
    ...roh,
    teams: roh.teams.map((t) => (t.teamId === ich ? { ...t, cash: 30 } : t)),
    seasonState: { ...roh.seasonState, klubGedaechtnis: marke, klubGespraech: marke, kreditGespraech: marke, zinsen: marke },
  } as GameState;
  const ki = gegner.filter((id) => istKiTeam(gs, id));
  const saetze = zinsSaetzeFuer(gs)!;
  let tiefsterAbstand = Infinity;
  const leihen: Array<{ geber: string; zins: number; betrag: number }> = [];
  for (const geber of ki) {
    const max = kreditMax(gs, geber, ich);
    if (max < 1) continue;
    for (const laufzeit of [2, 4, 10]) {
      const r = rechneKredit(gs, { geber, nehmer: ich, betrag: Math.min(max, 5), laufzeit, zugaben: [{ art: "gefallen", groesse: "gross" }] });
      if (!r.ok) continue;
      tiefsterAbstand = Math.min(tiefsterAbstand, r.rechnung.zins - klubZinsBoden(gs, geber, laufzeit));
      if (laufzeit === 2) leihen.push({ geber, zins: r.rechnung.zins, betrag: max });
    }
  }
  leihen.sort((a, b) => a.zins - b.zins);
  const billig = leihen[0];
  console.log(`[Kredit] Leitzins ${(saetze.leitzins * 100).toFixed(1)} %, Guthaben ${(saetze.guthaben * 100).toFixed(1)} %; ${leihen.length} Klubs leihen mir etwas, billigster ${billig ? `${(billig.zins * 100).toFixed(1)} % (bis ${billig.betrag} C)` : "keiner"}; kleinster Abstand zur Untergrenze ${(tiefsterAbstand * 100).toFixed(2)} Punkte`);
  if (!billig) return;
  const geliehen = bucheKredit(gs, { geber: billig.geber, nehmer: ich, betrag: Math.min(billig.betrag, 10), laufzeit: 2 })!;
  let ertrag = 0;
  let verliehen = 0;
  const saetzeRaus: number[] = [];
  for (const nehmer of ki) {
    const bedarf = Math.min(kiBedarf(geliehen, nehmer), kreditMax(geliehen, ich, nehmer));
    if (bedarf < 1) continue;
    const r = rechneKredit(geliehen, { geber: ich, nehmer, betrag: bedarf, laufzeit: 2 });
    if (!r.ok || kiNimmtNicht(geliehen, nehmer, bedarf, 2, r.rechnung.zins)) continue;
    saetzeRaus.push(r.rechnung.zins);
    ertrag += (r.rechnung.zins - billig.zins) * bedarf;
    verliehen += bedarf;
  }
  console.log(`  weiterverleihen: ${saetzeRaus.length} KI-Klubs nähmen ${verliehen} C, Sätze ${saetzeRaus.length ? `${(Math.min(...saetzeRaus) * 100).toFixed(1)} bis ${(Math.max(...saetzeRaus) * 100).toFixed(1)} %` : "keine"}; Zinsgewinn je Saison über die ganze Summe höchstens ${r1(ertrag)} C`);
  const zurueck = applyEarlyPayoff(geliehen, geliehen.seasonState.loans!.at(-1)!.loanId, { execute: true });
  const kasse = (s: GameState) => s.teams.find((t) => t.teamId === ich)!.cash;
  console.log(`  leihen und sofort ablösen: ${r1(kasse(zurueck.gameState) - kasse(gs))} C (nie über 0)`);
}
if (process.argv.includes("--nur-kredit")) {
  kreditSchleife();
  process.exit(0);
}

function mitWissen(gs: GameState, ids: string[], prozent: number): GameState {
  const karte = new Map(scoutEintraege(gs, ich));
  for (const id of ids) karte.set(id, { prozent, tag: scoutTag(gs), folge: "" });
  return schreibeScoutEintraege(gs, new Map([[ich, karte]]));
}

/** Höchstes Geld in halben C, das dieser Klub für die Zeilen gibt. */
function hoechstens(gs: GameState, gegen: string, gebe: GespraechPosten[], dazu: GespraechPosten[]): number {
  let lo = 0;
  let hi = Math.round(kiFreiesGeld(gs, gegen) * 2);
  while (lo < hi) {
    const m = Math.ceil((lo + hi) / 2);
    if (kiAntwort(gs, ich, gegen, gebe, [...dazu, { art: "geld", betrag: m / 2 }]).stufe === "einverstanden") lo = m;
    else hi = m - 1;
  }
  return lo / 2;
}

function ausreizen(start: GameState, wochen: number) {
  let gs = start;
  let summe = 0;
  let geschaefte = 0;
  const jeWoche: number[] = [];
  for (let w = 0; w < wochen; w += 1) {
    gs = mitHandel(gs, { ...klubHandelVon(gs), gespraeche: {} });
    let woche = 0;
    for (const gegen of gegner) {
      const k = kandidaten(gs, ich, gegen);
      let gebe = k.gebe.map((x) => x.posten).filter((p) => p.art === "bericht" || p.art === "vorkaufsrecht" || p.art === "nicht_bieten");
      if (!gebe.length) continue;
      // Was der Server nicht annimmt (Obergrenzen), fällt von hinten weg.
      while (gebe.length && pruefeVorschlag(gs, ich, gegen, { gebe, bekomme: [{ art: "geld", betrag: 0.5 }] })?.startsWith("Mehr als zwei")) {
        const i = gebe.map((p) => p.art).lastIndexOf("nicht_bieten");
        gebe = gebe.filter((_, j) => j !== i);
      }
      const varianten: GespraechPosten[][] = [[], k.bekomme.filter((x) => x.posten.art === "nicht_abwerben").map((x) => x.posten)];
      const beste = varianten.map((dazu) => ({ dazu, geld: hoechstens(gs, gegen, gebe, dazu) })).sort((a, b) => b.geld - a.geld)[0]!;
      if (beste.geld < 0.5) continue;
      const r = schlageVor(gs, ich, gegen, { gebe, bekomme: [...beste.dazu, { art: "geld", betrag: beste.geld }] }, true);
      if (!r.ok) continue;
      gs = r.gameState;
      woche += beste.geld;
      geschaefte += 1;
    }
    summe += woche;
    jeWoche.push(r1(woche));
  }
  return { summe: r1(summe), geschaefte, jeWoche };
}

/** Ein einzelnes, normales Geschäft (ein Bericht oder ein Vorkaufsrecht) an jeden Klub, ohne Vorgeschichte: was zahlt er? */
function einzeln(gs: GameState, art: "bericht" | "vorkaufsrecht") {
  const werte = gegner.map((gegen) => {
    const p = kandidaten(gs, ich, gegen).gebe.find((x) => x.posten.art === art)?.posten;
    return p ? hoechstens(gs, gegen, [p], []) : 0;
  });
  return r1(werte.reduce((a, b) => a + b, 0) / werte.length);
}

const fremde = roh.rosters.filter((r) => r.teamId !== ich).map((r) => r.playerId).sort();
const normal = mitWissen(roh, fremde.filter((_, i) => i % 4 === 0).slice(0, 60), 60);
const voll = mitWissen(roh, fremde, 100);
console.log(`Klub ${ich}, Kasse ${roh.teams.find((t) => t.teamId === ich)!.cash.toFixed(0)} C, Merkliste ${roh.seasonState.transferWishlist?.length ?? 0} Zeilen`);
for (const [name, gs] of [["60 Spieler zu 60 %", normal], ["Vollwissen", voll]] as const) {
  const e = ausreizen(gs, WOCHEN);
  console.log(`[Gespräch, ${name}] ${WOCHEN} Wochen, alle ${gegner.length} Klubs: ${e.summe} C aus ${e.geschaefte} Geschäften, je Woche ${e.jeWoche.join(" ")}`);
  console.log(`  einzelnes Geschäft im Mittel: Bericht ${einzeln(gs, "bericht")} C, Vorkaufsrecht ${einzeln(gs, "vorkaufsrecht")} C`);
}

// ---- Kauf und sofortiger Weiterverkauf über den Vermittler ----
type Lauf = { n: number; gewinn: number; summe: number; bester: number; mw: number };
const gruende = new Map<string, number>();
function nein(grund: string): null {
  gruende.set(grund, (gruende.get(grund) ?? 0) + 1);
  return null;
}
function flip(gs: GameState, playerId: string, preis: number | null): number | null {
  // Der Kaufweg merkt sich Stände je Spielstand-Kennung; jeder Fall beginnt frisch.
  invalidateLocalTransfermarktCachesForSave(save.saveId);
  const context = createLocalTransfermarktRunContext({ save: { ...save, gameState: gs }, persistence: nirgends });
  const kasse = () => context.save.gameState.teams.find((t) => t.teamId === ich)!.cash;
  const vorher = kasse();
  const seasonId = gs.season.id;
  const verk = gs.rosters.find((r) => r.playerId === playerId);
  if (verk && preis != null) {
    const s = executeLocalTransfermarktSell({ saveId: save.saveId, seasonId, teamId: verk.teamId, activePlayerId: verk.id, vermittlerPreis: preis, localRunContext: context });
    if (!s.activePlayerRemoved) return nein(`Verkauf vorab: ${s.blockingReasons.join(",")}`);
  }
  const kauf = executeLocalTransfermarktBuy({ saveId: save.saveId, seasonId, teamId: ich, playerId, localRunContext: context, ...(preis != null ? { purchasePriceOverride: preis, purchasePriceOverrideReason: "angebot", klubAbloese: true, bypassSoldThisSeasonCooldown: true, transferSource: "angebot" } : {}) });
  if (!kauf.activePlayerCreated) return nein(`Kauf: ${kauf.blockingReasons.join(",")}`);
  const nachKauf = context.save.gameState;
  const platz = nachKauf.rosters.find((r) => r.teamId === ich && r.playerId === playerId)!;
  const auftrag = bucheVermittler(nachKauf, { teamId: ich, activePlayerId: platz.id, quelle: "mensch", mindestPreis: 0.5 });
  if (!auftrag.ok) return nein(`Vermittler: ${auftrag.grund}`);
  const angebot = sucheVermittlerAngebote(auftrag.gameState, save.saveId).seasonState.verkaufVormerkungen!.find((v) => v.activePlayerId === platz.id)!.vermittler!.angebote?.[0];
  if (!angebot) return nein("kein Bieter");
  const s = executeLocalTransfermarktSell({ saveId: save.saveId, seasonId, teamId: ich, activePlayerId: platz.id, vermittlerPreis: angebot.preis, vermittlerGebuehr: vermittlerGebuehrAuf(angebot.preis), localRunContext: context });
  return s.activePlayerRemoved ? kasse() - vorher : null;
}

function lauf(liste: Array<{ id: string; preis: number | null }>): Lauf {
  const e: Lauf = { n: 0, gewinn: 0, summe: 0, bester: -Infinity, mw: 0 };
  for (const x of liste) {
    const g = flip(roh, x.id, x.preis);
    if (g == null) continue;
    e.mw += marktwertFuerId(roh, x.id);
    e.n += 1;
    if (g > 0.05) {
      e.gewinn += 1;
      e.summe += g;
    }
    e.bester = Math.max(e.bester, g);
  }
  return e;
}

// Jeder Spieler wird auf dem unveränderten Spielstand gekauft und verkauft (keine Kette).
const reich: GameState = { ...roh, teams: roh.teams.map((t) => (t.teamId === ich ? { ...t, cash: Math.max(t.cash, 200) } : t)) };
Object.assign(roh, reich);
// Platz im Kader schaffen (nur für diese Rechnung): die fünf günstigsten fliegen raus.
const billig = new Set(roh.rosters.filter((r) => r.teamId === ich).sort((a, b) => marktwertFuerId(roh, a.playerId) - marktwertFuerId(roh, b.playerId)).slice(0, 5).map((r) => r.id));
roh.rosters = roh.rosters.filter((r) => !billig.has(r.id));
const nachWert = [...roh.players].sort((a, b) => marktwertFuerId(roh, b.id) - marktwertFuerId(roh, a.id));
const belegt = new Set(roh.rosters.map((r) => r.playerId));
const frei = new Set(freieSpielerKennungen({ saveId: save.saveId, teamId: ich, localRunContext: createLocalTransfermarktRunContext({ save: { ...save, gameState: roh }, persistence: nirgends }) }));
const freie = nachWert.filter((p) => frei.has(p.id) && marktwertFuerId(roh, p.id) >= 5).filter((_, i) => i % 8 === 0).slice(0, FAELLE).map((p) => ({ id: p.id, preis: null }));
const kiKader = nachWert.filter((p) => belegt.has(p.id) && roh.rosters.find((r) => r.playerId === p.id)!.teamId !== ich).filter((_, i) => i % 8 === 0).slice(0, FAELLE);
const kiPreise = kiKader.flatMap((p) => {
  const von = roh.rosters.find((r) => r.playerId === p.id)!.teamId;
  const preis = preisFuerKaeufer(roh, ich, von, p.id, save.saveId);
  return preis.ok ? [{ id: p.id, preis: preis.richtpreis }] : [];
});
for (const [name, liste] of [
  ["vertragslos (nur Handgeld)", freie],
  ["KI-Spieler zum Richtpreis", kiPreise],
  ["KI-Spieler 12 % darunter (Rückkaufrecht)", kiPreise.map((x) => ({ id: x.id, preis: Math.round(x.preis * 0.88 * 10) / 10 }))],
] as const) {
  gruende.clear();
  const e = lauf([...liste]);
  if (gruende.size) console.log(`  nicht durchgegangen (${name}): ${[...gruende].map(([g, n]) => `${n}x ${g}`).join("; ")}`);
  console.log(`[Weiterverkauf, ${name}] ${e.n} durchgerechnet, ${e.gewinn} mit Gewinn (zusammen ${r1(e.summe)} C), bester Fall ${r1(e.bester)} C (Marktwert zusammen ${r1(e.mw)} C)`);
}

// ---- Nachlegen (Paket K3, `kiBeobachter`): ein Mensch lehnt jedes Angebot ab. Schraubt sich der Preis hoch? ----
function nachlegen(start: GameState) {
  // Nur für diese Rechnung: der eigene Klub zählt als Mensch, sein Kader bekommt je Spieler Angebote zum Marktwert.
  let gs: GameState = {
    ...start,
    // Direkt nach dem Startdraft sind die Kassen leer: für die Probe hat jeder KI-Klub Geld.
    teams: start.teams.map((t) => (t.teamId === ich ? { ...t, humanControlled: true } : { ...t, cash: Math.max(t.cash, 150) })),
    seasonState: { ...start.seasonState, teamControlSettings: { ...start.seasonState.teamControlSettings, [ich]: { ...(start.seasonState.teamControlSettings?.[ich] as TeamControlSettings), teamId: ich, controlMode: "manual" } } },
  };
  const ziele = gs.rosters.filter((r) => r.teamId === ich).map((r) => r.playerId).sort((a, b) => marktwertFuerId(gs, b) - marktwertFuerId(gs, a)).slice(0, 6);
  const erste = new Map<string, number>();
  const abgewiesen = new Map<string, number>();
  for (const [i, gegen] of gegner.slice(0, 24).entries()) {
    const playerId = ziele[i % ziele.length]!;
    const mw = marktwertFuerId(gs, playerId);
    const a = legeAngebotAn(gs, { kaeuferTeamId: gegen, playerId, betrag: r1(mw), anbieterart: "ki", kiZahlung: r1(mw * 1.1) });
    if (a.ok) {
      gs = a.gameState;
      erste.set(`${gegen}|${playerId}`, a.angebot.betrag);
    } else abgewiesen.set(a.grund, (abgewiesen.get(a.grund) ?? 0) + 1);
  }
  if (abgewiesen.size) console.log(`  nicht angelegt: ${[...abgewiesen].map(([g, n]) => `${n}x ${g}`).join(", ")}`);
  const hoechste = new Map(erste);
  let neue = 0;
  const spieltage = gs.season.matchdayIds;
  for (let runde = 0; runde < 12; runde += 1) {
    // Alles ablehnen, was offen ist.
    gs = { ...gs, seasonState: { ...gs.seasonState, angebote: (gs.seasonState.angebote ?? []).map((a) => (a.status === "offen" ? { ...a, status: "abgelehnt" as const, grund: null, reserviert: 0 } : a)) } };
    // Alle vier Schritte ein neuer Abschnitt der Saison, damit auch „später“ fällig wird.
    const md = Math.min(spieltage.length, 1 + Math.floor(runde / 4) * 11);
    gs = { ...gs, season: { ...gs.season, currentMatchday: md }, matchdayState: { ...gs.matchdayState, matchdayId: spieltage[md - 1]! } };
    const e = kiNachfassRunde(gs, { saveId: save.saveId });
    gs = e.gameState;
    neue += e.neueAngebote;
    for (const a of gs.seasonState.angebote ?? []) {
      const k = `${a.kaeuferTeamId}|${a.playerId}`;
      if (a.status === "offen" && erste.has(k)) hoechste.set(k, Math.max(hoechste.get(k)!, a.betrag));
    }
  }
  const verhaeltnis = [...hoechste].map(([k, h]) => h / marktwertFuerId(gs, k.split("|")[1]!));
  const sprung = [...hoechste].map(([k, h]) => h / erste.get(k)!);
  const ueber = (gs.seasonState.kiNachfassen ?? []).filter((e) => e.grenze != null && (gs.seasonState.angebote ?? []).some((a) => a.id === e.neuesAngebotId && a.betrag > e.grenze! + 0.01)).length;
  const art = new Map<string, number>();
  for (const e of gs.seasonState.kiNachfassen ?? []) art.set(e.art, (art.get(e.art) ?? 0) + 1);
  console.log(`[Nachlegen] Regel aktiv: ${kiBeobachterAktivFuer(gs)}; ${erste.size} erste Angebote zum Marktwert, ${neue} weitere nach Absagen (${[...art].map(([a, n]) => `${n}x ${a}`).join(", ")})`);
  console.log(`  höchstes Gebot je Klub und Spieler: im Mittel ${r1((verhaeltnis.reduce((a, b) => a + b, 0) / Math.max(1, verhaeltnis.length)) * 100)} % vom Marktwert, höchstens ${r1(Math.max(...verhaeltnis) * 100)} %; größter Sprung x${Math.round(Math.max(...sprung) * 100) / 100}; über der eigenen Grenze: ${ueber}`);
}
nachlegen(save.gameState);

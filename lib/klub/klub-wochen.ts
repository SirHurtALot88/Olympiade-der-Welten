/**
 * KLUB-WOCHEN (Stempel `klubAbmachungen`, Doku `docs/regeln/klub-abmachungen.md`): was die Klubs in den Wochen ohne Spiel tun.
 * KI-Klubs tauschen Berichte, sichern sich „Nicht abwerben“ zu und verabreden Freundschaftsspiele; am Ende der Preseason werden die Spiele
 * ausgetragen; Menschen bekommen Anrufe um Leihen und Freundschaftsspiele. Läuft über `wochen-wirkungen.ts`, rein und je Woche einmal.
 */
import { pronomen } from "@/lib/text/pronomen";
import { bucheBeziehung } from "@/lib/beziehungen/spieler-beziehungen";
import type { GameState, GespraechPosten, KlubAnruf, KlubSpiel } from "@/lib/data/olyDataTypes";
import { istKiTeam } from "@/lib/klub/klub-beziehung";
import { schliesseAb } from "@/lib/klub/klub-handel-abschluss";
import { berichtSchonGegeben, berichtWert, stimmungGegen, visierte, wissenProzent, KLUB_HANDEL_ZAHLEN } from "@/lib/klub/klub-handel-bewertung";
import { menschenTeams } from "@/lib/klub/klub-handel-folgen";
import {
  gespraechsWoche,
  interesseStufe,
  KLUB_ANRUF,
  kuerzeVerlauf,
  klubHandelVon,
  laufendeAbmachungen,
  mitHandel,
  saisonNr,
  spielerName,
  teamName,
  wochenNr,
  zusagenVoll,
} from "@/lib/klub/klub-handel-lesen";
import { FREUNDSCHAFTSSPIEL, spieleDerSaison, spielSperre, spielVon, zweiteReihe } from "@/lib/klub/klub-spiel";
import { LEIHE_KI, kiLeihPlan, kiLeihUrteil } from "@/lib/leihe/leihe-ki";
import { leihbarSperre, leiheFenster, pruefeLeihe, rangImKader, spielerWill, type LeiheBedingungen } from "@/lib/leihe/leihe";
import { marktwertFuerId } from "@/lib/marktwert/marktwert-spielstand";
import { klubAbmachungenAktivFuer } from "@/lib/resolve/klub-abmachungen";
import { leiheAktivFuer } from "@/lib/resolve/leihe";
import { spielerBeziehungenRegelAktivFuer } from "@/lib/resolve/spieler-beziehungen-regel";
import type { KalenderWoche } from "@/lib/season/saison-kalender";

/** Höchstens so viele Abmachungen zwischen KI-Klubs je Durchgang („eine Handvoll je Fenster“). */
export const KI_ABMACHUNGEN = { berichtsTausch: 3, nichtAbwerben: 2, berichtAb: 30 } as const;

function hash(text: string): number {
  let h = 2166136261;
  for (const zeichen of text) h = Math.imul(h ^ zeichen.charCodeAt(0), 16777619) >>> 0;
  return h >>> 0;
}

/** KI-Klubs in fester, aber je Saison und Woche wechselnder Reihenfolge. */
function kiReihe(gameState: GameState, marke: string): string[] {
  return gameState.teams
    .filter((t) => istKiTeam(gameState, t.teamId))
    .map((t) => t.teamId)
    .sort((a, b) => hash(`${marke}|${a}`) - hash(`${marke}|${b}`));
}

/** Den Spieler, über den `geber` mehr weiss als `nehmer` und den `nehmer` will. */
function gesuchterBericht(gameState: GameState, geber: string, nehmer: string): string | null {
  return (
    gameState.rosters
      .filter((r) => r.teamId !== geber && r.teamId !== nehmer && interesseStufe(gameState, nehmer, r.playerId) >= 2)
      .map((r) => r.playerId)
      .filter((id) => wissenProzent(gameState, geber, id) - wissenProzent(gameState, nehmer, id) >= KI_ABMACHUNGEN.berichtAb && !berichtSchonGegeben(gameState, geber, nehmer, id))
      .sort((a, b) => berichtWert(gameState, geber, nehmer, b) - berichtWert(gameState, geber, nehmer, a) || (a < b ? -1 : 1))[0] ?? null
  );
}

/** KI-Klubs untereinander: Berichte tauschen (beide Seiten legen einen hin) und „Nicht abwerben“. */
function kiAbmachungen(gameState: GameState, marke: string): GameState {
  let stand = gameState;
  const ki = kiReihe(stand, marke);
  const fertig = new Set<string>();
  let tausch = 0;
  let pakte = 0;
  for (let i = 0; i < ki.length && (tausch < KI_ABMACHUNGEN.berichtsTausch || pakte < KI_ABMACHUNGEN.nichtAbwerben); i += 1) {
    const a = ki[i]!;
    if (fertig.has(a)) continue;
    for (const b of ki.slice(i + 1)) {
      if (fertig.has(b) || stimmungGegen(stand, a, b) < 0 || stimmungGegen(stand, b, a) < 0) continue;
      const abwerben =
        pakte < KI_ABMACHUNGEN.nichtAbwerben &&
        // Einer will Schutz (der andere schaut auf seine Leute); der andere gibt sein Wort, wenn er selbst Schutz braucht oder man sich gut ist.
        (visierte(stand, a, b).length > 0 || visierte(stand, b, a).length > 0) &&
        ((visierte(stand, a, b).length > 0 && visierte(stand, b, a).length > 0) || (stimmungGegen(stand, a, b) >= 1 && stimmungGegen(stand, b, a) >= 1)) &&
        !laufendeAbmachungen(stand, a, b).some((x) => x.art === "nicht_abwerben") &&
        !zusagenVoll(stand, a, "nicht_abwerben", KLUB_HANDEL_ZAHLEN.zusagenMax) &&
        !zusagenVoll(stand, b, "nicht_abwerben", KLUB_HANDEL_ZAHLEN.zusagenMax);
      if (abwerben) {
        stand = schliesseAb(stand, a, b, [], [{ art: "nicht_abwerben" }], { ohneTaten: true });
        pakte += 1;
      } else {
        if (tausch >= KI_ABMACHUNGEN.berichtsTausch) continue;
        const vonA = gesuchterBericht(stand, a, b);
        const vonB = vonA ? gesuchterBericht(stand, b, a) : null;
        if (!vonA || !vonB) continue;
        stand = schliesseAb(stand, a, b, [{ art: "bericht", playerId: vonA }], [{ art: "bericht", playerId: vonB }], { ohneTaten: true });
        tausch += 1;
      }
      fertig.add(a);
      fertig.add(b);
      break;
    }
  }
  return stand;
}

/** KI-Klubs, die gerade mit einem offenen Anruf auf die Antwort zu einem Spiel warten. */
function wartenAufAntwort(gameState: GameState): Set<string> {
  return new Set(klubHandelVon(gameState).anrufe.filter((a) => a.status === "offen" && a.seasonNr === saisonNr(gameState) && a.bekomme.some((p) => p.art === "freundschaftsspiel")).map((a) => a.vonTeamId));
}

function kiSpieleVerabreden(gameState: GameState, marke: string): GameState {
  let stand = gameState;
  const wartend = wartenAufAntwort(stand);
  const ki = kiReihe(stand, marke).filter((t) => !wartend.has(t));
  let anzahl = spieleDerSaison(stand).filter((s) => istKiTeam(stand, s.a) && istKiTeam(stand, s.b)).length;
  for (let i = 0; i < ki.length && anzahl < FREUNDSCHAFTSSPIEL.kiJeSaison; i += 1) {
    const a = ki[i]!;
    if (spielVon(stand, a)) continue;
    const b = ki.slice(i + 1).find((t) => !spielSperre(stand, a, t));
    if (!b) continue;
    stand = schliesseAb(stand, a, b, [], [{ art: "freundschaftsspiel" }], { ohneTaten: true });
    anzahl += 1;
  }
  return stand;
}

/** Müdigkeit auf die Mitspielenden: kein eigener Verletzungswurf, das Risiko steigt über das vorhandene System. */
function mitMuedigkeit(gameState: GameState, teamId: string, playerIds: string[]): GameState {
  const liste = [...(gameState.seasonState.playerAvailabilityState ?? [])];
  for (const playerId of playerIds) {
    const i = liste.findIndex((e) => e.playerId === playerId && e.teamId === teamId);
    if (i >= 0) liste[i] = { ...liste[i]!, fatigue: Math.min(100, liste[i]!.fatigue + FREUNDSCHAFTSSPIEL.muedigkeit) };
    else liste.push({ playerId, teamId, fatigue: FREUNDSCHAFTSSPIEL.muedigkeit, injuryStatus: "healthy" });
  }
  return { ...gameState, seasonState: { ...gameState.seasonState, playerAvailabilityState: liste } };
}

function mitZusammenhalt(gameState: GameState, playerIds: string[]): GameState {
  if (!spielerBeziehungenRegelAktivFuer(gameState)) return gameState;
  let beziehungen = gameState.seasonState.spielerBeziehungen ?? null;
  for (const a of playerIds) for (const b of playerIds) if (a !== b) beziehungen = bucheBeziehung(beziehungen, a, b, { laufend: FREUNDSCHAFTSSPIEL.zusammenhalt });
  return beziehungen ? { ...gameState, seasonState: { ...gameState.seasonState, spielerBeziehungen: beziehungen } } : gameState;
}

/** Trägt alle verabredeten Spiele aus: ein Ergebnis in einer Zeile, Eintrittsgeld, Müdigkeit, Zusammenhalt. */
export function spieleFreundschaftsspiele(gameState: GameState): GameState {
  let stand = gameState;
  const wert = (id: string) => marktwertFuerId(gameState, id);
  for (const spiel of spieleDerSaison(gameState).filter((s) => s.status === "vereinbart")) {
    const reihen = [zweiteReihe(stand, spiel.a, wert), zweiteReihe(stand, spiel.b, wert)] as const;
    // Stärke der zweiten Reihe plus ein festes Los je Spiel.
    const [sa, sb] = reihen.map((r, i) => (r.reduce((s, id) => s + wert(id), 0) / Math.max(1, r.length)) * (0.8 + (hash(`${spiel.id}|${i}`) % 41) / 100));
    const sieger = Math.abs(sa! - sb!) < Math.max(sa!, sb!) * 0.05 ? null : sa! > sb! ? spiel.a : spiel.b;
    const einnahme = FREUNDSCHAFTSSPIEL.einnahme;
    stand = { ...stand, teams: stand.teams.map((t) => (t.teamId === spiel.a || t.teamId === spiel.b ? { ...t, cash: Math.round((t.cash + einnahme) * 100) / 100 } : t)) };
    for (const [i, teamId] of [spiel.a, spiel.b].entries()) {
      stand = mitMuedigkeit(stand, teamId, reihen[i]!);
      stand = mitZusammenhalt(stand, reihen[i]!);
    }
    const ergebnis = sieger ? `${teamName(stand, sieger)} gewinnt` : "unentschieden";
    const satz = `Freundschaftsspiel ${teamName(stand, spiel.a)} gegen ${teamName(stand, spiel.b)}: ${ergebnis}. Je ${String(einnahme).replace(".", ",")} C Eintrittsgeld.`;
    const handel = klubHandelVon(stand);
    stand = mitHandel(stand, {
      ...handel,
      spiele: (handel.spiele ?? []).map((s) => (s.id === spiel.id ? { ...s, status: "gespielt" as const, siegerTeamId: sieger, einnahmeJeKlub: einnahme, spielerIds: [...reihen[0], ...reihen[1]] } : s)),
      verlauf: kuerzeVerlauf(stand, [...handel.verlauf, { id: `${spiel.id}-ergebnis`, seasonNr: saisonNr(stand), woche: gespraechsWoche(stand), a: spiel.a, b: spiel.b, satz }]),
    });
  }
  return stand;
}

const pronomenVon = (gameState: GameState, playerId: string) => pronomen(gameState.players.find((p) => p.id === playerId) ?? null);

type Entwurf = { vonTeamId: string; gebe: GespraechPosten[]; bekomme: GespraechPosten[]; satz: string };

/** Ein KI-Klub will von `mensch` leihen oder ihm jemanden leihen, zu Bedingungen, die er selbst annimmt. */
export function leihAnrufEntwurf(gameState: GameState, ki: string, mensch: string): Entwurf | null {
  if (!leiheAktivFuer(gameState) || !leiheFenster(gameState) || stimmungGegen(gameState, ki, mensch) <= -4) return null;
  const bedingungen = (verleiher: string, ausleiher: string, playerId: string): LeiheBedingungen => ({ verleiherTeamId: verleiher, ausleiherTeamId: ausleiher, playerId, dauer: "saisonende", gehaltsAnteil: LEIHE_KI.anteil, einsatzVersprechen: false, kaufOption: null, rueckruf: false });
  const passt = (b: LeiheBedingungen) => !pruefeLeihe(gameState, b) && spielerWill(gameState, b.ausleiherTeamId, b.playerId) && kiLeihUrteil(gameState, mensch, b).art === "ja";
  const posten = (b: LeiheBedingungen): GespraechPosten => ({ art: "leihe", playerId: b.playerId, dauer: b.dauer, gehaltsAnteil: b.gehaltsAnteil });
  // Erst: er sucht jemanden, der bei mir wenig spielt.
  const meine = gameState.rosters
    .filter((r) => r.teamId === mensch && !leihbarSperre(gameState, mensch, r.playerId) && rangImKader(gameState, mensch, r.playerId) > LEIHE_KI.unverkaeuflich)
    .map((r) => r.playerId)
    .sort((a, b) => marktwertFuerId(gameState, b) - marktwertFuerId(gameState, a));
  for (const id of meine) {
    if (rangImKader(gameState, ki, id) > 8) continue;
    const b = bedingungen(mensch, ki, id);
    if (passt(b)) return { vonTeamId: ki, gebe: [posten(b)], bekomme: [], satz: `${spielerName(gameState, id)} dürfte bei euch oft draußen sitzen. Bei uns würde ${pronomenVon(gameState, id).er} spielen. Leiht ihr ${pronomenVon(gameState, id).ihn} uns?` };
  }
  for (const id of kiLeihPlan(gameState, ki).verleiht) {
    if (rangImKader(gameState, mensch, id) > 8) continue;
    const b = bedingungen(ki, mensch, id);
    if (passt(b)) return { vonTeamId: ki, gebe: [], bekomme: [posten(b)], satz: `${spielerName(gameState, id)} braucht Spielzeit, und bei euch bekäme ${pronomenVon(gameState, id).er} sie. Wollt ihr ${pronomenVon(gameState, id).ihn} leihen?` };
  }
  return null;
}

/** Anrufe um Leihe und Freundschaftsspiel; gleiche Grenzen wie alle Anrufe (Abstand, Höchstzahl, nur einer offen). */
function wochenAnrufe(gameState: GameState): GameState {
  let stand = gameState;
  const woche = gespraechsWoche(stand);
  const saison = saisonNr(stand);
  for (const mensch of menschenTeams(stand)) {
    const anrufe = klubHandelVon(stand).anrufe;
    const bisher = anrufe.filter((a) => a.anTeamId === mensch && a.seasonNr === saison && istKiTeam(stand, a.vonTeamId));
    if (bisher.length >= KLUB_ANRUF.jeSaison) continue;
    if (anrufe.some((a) => a.anTeamId === mensch && a.seasonNr === saison && (a.status === "offen" ? wochenNr(woche) - wochenNr(a.woche) < KLUB_ANRUF.giltWochen : wochenNr(woche) - wochenNr(a.woche) < KLUB_ANRUF.abstandWochen))) continue;
    const reihe = kiReihe(stand, `${woche}|${mensch}`).filter((ki) => !bisher.some((a) => a.vonTeamId === ki));
    const wartend = wartenAufAntwort(stand);
    const freund = reihe.find((ki) => !wartend.has(ki) && !spielSperre(stand, mensch, ki));
    let entwurf: Entwurf | null = freund ? { vonTeamId: freund, gebe: [], bekomme: [{ art: "freundschaftsspiel" }], satz: "Unsere zweite Reihe braucht Spielpraxis, eure sicher auch. Ein Spiel vor der Saison?" } : null;
    for (const ki of reihe) {
      if (entwurf) break;
      entwurf = leihAnrufEntwurf(stand, ki, mensch);
    }
    if (!entwurf) continue;
    const neu: KlubAnruf = { id: `anruf-${stand.season.id}-${wochenNr(woche)}-${entwurf.vonTeamId}-${mensch}`, anTeamId: mensch, woche, seasonNr: saison, status: "offen", ...entwurf };
    const handel = klubHandelVon(stand);
    stand = mitHandel(stand, { ...handel, anrufe: [...handel.anrufe, neu].slice(-40) });
  }
  return stand;
}

/** Was nach dem Ende einer Woche ohne Spiel passiert. `woche` ist die eben geschlossene. */
export function klubWochenWirkung(gameState: GameState, woche: Pick<KalenderWoche, "art" | "imBlock" | "nr">): GameState {
  if (!klubAbmachungenAktivFuer(gameState)) return gameState;
  if (woche.art !== "preseason" && woche.art !== "winterpause") return gameState;
  const lauf = `${gameState.season.id}:${woche.nr}`;
  const handel = klubHandelVon(gameState);
  if (handel.kiLauf?.includes(lauf)) return gameState;
  // Die Spiele der letzten Saison bleiben schmal stehen (Kontoauszug), ältere fallen weg.
  const jahr = (seasonId: string) => Number(/(\d+)$/.exec(seasonId)?.[1] ?? 1);
  const spiele: KlubSpiel[] = (handel.spiele ?? [])
    .filter((s) => jahr(s.seasonId) >= jahr(gameState.season.id) - 1)
    .map((s) => (s.seasonId === gameState.season.id ? s : { ...s, spielerIds: [] }));
  let stand = mitHandel(gameState, { ...handel, kiLauf: [...(handel.kiLauf ?? []), lauf].slice(-20), spiele });
  // Nach den Käufen der KI (Preseason Woche 2) bzw. in der ersten Winterwoche: vorher hat noch keiner eine Merkliste.
  if (woche.art === "preseason" ? woche.imBlock === 3 : woche.imBlock === 1) stand = kiAbmachungen(stand, lauf);
  if (woche.art === "preseason" && woche.imBlock === 2) stand = kiSpieleVerabreden(stand, lauf);
  if (woche.art === "preseason" && woche.imBlock === 3) stand = spieleFreundschaftsspiele(stand);
  else stand = wochenAnrufe(stand);
  return stand;
}

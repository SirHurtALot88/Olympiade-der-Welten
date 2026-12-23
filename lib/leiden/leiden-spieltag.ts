/**
 * LEIDEN JE SPIELTAG (23.12., Stempel `spielerLeiden`). EINE Buchung nach dem vollständig gewerteten Spieltag:
 * laufende Leiden heilen (Reha-Plätze, Schonen), neue entstehen aus Anlässen dieses Spieltags, das Abzug-Konto und die Disziplinwerte ziehen nach.
 * Rein und saatfest (Spielstand, Spieltag, Spieler), idempotent je Spieltag. Gilt die Regel nicht, werden alle Abzüge zurückgegeben.
 */
import type { GameState, LeidenEreignisRecord, Player, PlayerLeidenRecord } from "@/lib/data/olyDataTypes";
import { alterVonSpieler } from "@/lib/alter/lebenslauf";
import { berechnePersoenlichkeitsWerte } from "@/lib/persoenlichkeit/persoenlichkeit-kern";
import { spielerLeidenAktivFuer } from "@/lib/resolve/spieler-leiden";
import { saatAus, zufall } from "@/lib/schatten/schatten-kern";
import { withRefreshedDisciplineRatings } from "@/lib/training/matchday-training-accumulator";
import type { VerletzungsArt } from "@/lib/verletzung/verletzungs-arten";
import { diagnoseMitName } from "@/lib/verletzung/verletzungs-diagnosen";
import { gibAbzuegeZurueck, setzeAttributAbzug } from "./attribut-abzug";
import { leidenAnlaesse, veranlagung, type AnlassLage, type LeidenAnlass } from "./leiden-ausloeser";
import { behandlungsPlan, behandlungsSchluessel, rehaStufeVon } from "./leiden-behandlung";
import type { LeidenId } from "./leiden-icons";
import {
  AUSLAND_ANLASS_FAKTOR,
  AUSLAND_REHA_STUFE,
  BREMSE,
  CHRONISCH_CHANCE,
  DAUER_MINDESTENS,
  DAUER_MITTEL,
  FAELLE_JE_SAISON_40,
  HEILUNG_KOERPER_JE_STUFE,
  HEILUNG_SCHONEN,
  HEILUNG_SEELE_JE_STUFE,
  OHNE_ANLASS_ANTEIL,
  PSYCHOLOGISCHER_DIENST_AB,
  STUFEN_ANTEIL,
  BLEIBT_ANTEIL,
  hoechstStufe,
  leidenArt,
} from "./leiden-tabelle";
import { leidenDef } from "./leiden-anzeige";
import { leidenRef, leidenZielAbzug } from "./leiden-wirkung";

/** Was ohne jeden Anlass auftreten kann. */
const OHNE_ANLASS: readonly LeidenId[] = ["depression", "sehschwaeche", "kreislaufschwaeche", "angststoerung"];

export type LeidenBuchungsScope = { saveId: string; seasonId: string; matchdayId: string };

/** Alle Leiden und ihre Abzüge entfernen (Rückweg). Ohne Leiden derselbe Spielstand. */
export function entferneAlleLeiden(gameState: GameState): GameState {
  if (!gameState.players.some((p) => p.leiden || p.attributAbzuege?.some((z) => z.quelle === "leiden"))) return gameState;
  const players = gameState.players.map((player) => {
    if (!player.leiden && !player.attributAbzuege?.some((z) => z.quelle === "leiden")) return player;
    const zurueck = { ...gibAbzuegeZurueck(player, "leiden") };
    delete zurueck.leiden;
    return zurueck;
  });
  return withRefreshedDisciplineRatings({ ...gameState, players });
}

/** Konto und Bogen an den Stand der Leiden angleichen; `weg` sind Leiden, deren Zeile aufgelöst wird. */
function gleicheAbzugAn(player: Player, leiden: readonly PlayerLeidenRecord[], weg: readonly PlayerLeidenRecord[]): Player {
  let p = player;
  for (const l of weg) p = setzeAttributAbzug(p, "leiden", leidenRef(l), {});
  for (const l of leiden) p = setzeAttributAbzug(p, "leiden", leidenRef(l), leidenZielAbzug(p, l));
  return p;
}

type Lage = {
  teamId: string | null;
  ausland: boolean;
};

/** Ein Spieltag Heilung für die Leiden eines Spielers. */
function heile(
  player: Player,
  behandelt: ReadonlySet<string>,
  rehaStufe: number,
): { leiden: PlayerLeidenRecord[]; weg: PlayerLeidenRecord[]; meldungen: Array<{ l: PlayerLeidenRecord; art: LeidenEreignisRecord["art"] }> } {
  const leiden: PlayerLeidenRecord[] = [];
  const weg: PlayerLeidenRecord[] = [];
  const meldungen: Array<{ l: PlayerLeidenRecord; art: LeidenEreignisRecord["art"] }> = [];
  for (const l of player.leiden ?? []) {
    if (l.bleibt || l.rest == null || l.dauer == null) {
      leiden.push(l);
      continue;
    }
    const hatPlatz = behandelt.has(behandlungsSchluessel(player.id, l.id));
    let schritt = 1;
    if (hatPlatz) {
      schritt *= leidenArt(l.id) === "koerper" ? 1 + HEILUNG_KOERPER_JE_STUFE * rehaStufe : 1 + HEILUNG_SEELE_JE_STUFE * (rehaStufe - PSYCHOLOGISCHER_DIENST_AB + 1);
    }
    if (player.trainingMode === "leicht") schritt *= HEILUNG_SCHONEN;
    let rest = Math.round((l.rest - schritt) * 100) / 100;
    // Ohne Behandlung heilen mittlere und schwere Fälle nur zur Hälfte, der Rest braucht einen Platz.
    if (!hatPlatz && l.start >= 2) rest = Math.max(rest, Math.min(l.rest, l.dauer / 2));
    if (rest <= 0) {
      if (l.start === 3 && BLEIBT_ANTEIL[l.id]) {
        const folge: PlayerLeidenRecord = { ...l, rest: 0, bleibt: true };
        leiden.push(folge);
        meldungen.push({ l: folge, art: "bleibend" });
      } else {
        weg.push(l);
        meldungen.push({ l, art: "geheilt" });
      }
      continue;
    }
    const stufe = Math.max(1, Math.min(3, Math.ceil((l.start * rest) / l.dauer - 1e-9))) as 1 | 2 | 3;
    const naechste = { ...l, rest, stufe: Math.min(l.stufe, stufe) as 1 | 2 | 3 };
    leiden.push(naechste);
    if (naechste.stufe < l.stufe) meldungen.push({ l: naechste, art: "besser" });
  }
  return { leiden, weg, meldungen };
}

/** Stufe und Dauer eines neuen Falls. */
export function neuesLeiden(id: LeidenId, ausloeser: string, seit: PlayerLeidenRecord["seit"], wurf: () => number, schwerBonus: boolean): PlayerLeidenRecord {
  const w = wurf();
  let stufe = w < STUFEN_ANTEIL[0] ? 1 : w < STUFEN_ANTEIL[0] + STUFEN_ANTEIL[1] ? 2 : 3;
  if (schwerBonus) stufe += 1;
  stufe = Math.min(stufe, hoechstStufe(id));
  const chronisch = leidenDef(id).verlauf === "chronisch" && wurf() < CHRONISCH_CHANCE;
  if (chronisch) stufe = Math.min(stufe, 2);
  const dauer = chronisch ? null : Math.max(DAUER_MINDESTENS, Math.round(-Math.log(1 - wurf()) * DAUER_MITTEL[stufe - 1]!));
  const s = stufe as 1 | 2 | 3;
  return { id, stufe: s, start: s, seit, ausloeser, dauer, rest: dauer };
}

/** Soll-Ist-Bremse der Saison (weich, kein Deckel). */
export function leidenBremse(ist: number, soll: number): number {
  return Math.max(BREMSE.min, Math.min(BREMSE.max, ((soll + BREMSE.polster) / (ist + BREMSE.polster)) ** BREMSE.hoch));
}

/** Alles, was die Anlässe aus dem Spielstand brauchen, einmal je Buchung gebaut. */
function sammleAnlassQuellen(gameState: GameState, scope: LeidenBuchungsScope) {
  const spieltage = gameState.season.matchdayIds ?? [];
  const index = spieltage.indexOf(scope.matchdayId);
  const bisher = index >= 0 ? spieltage.slice(0, index + 1) : [scope.matchdayId];

  const ereignisse = (gameState.seasonState.injuryEvents ?? []).filter((e) => e.seasonId === scope.seasonId && e.result === "injured");
  const heute = new Map<string, (typeof ereignisse)[number]>();
  const anzahl = new Map<string, number>();
  const schwereRang = { leicht: 1, mittel: 2, schwer: 3, sehr_schwer: 4 } as const;
  for (const e of ereignisse) {
    anzahl.set(e.playerId, (anzahl.get(e.playerId) ?? 0) + 1);
    if (e.matchdayId !== scope.matchdayId) continue;
    const vorher = heute.get(e.playerId);
    if (!vorher || schwereRang[e.schwere ?? "leicht"] > schwereRang[vorher.schwere ?? "leicht"]) heute.set(e.playerId, e);
  }

  const ergebnisIds = new Set((gameState.seasonState.matchdayResults ?? []).filter((r) => r.seasonId === scope.seasonId).map((r) => r.id));
  const spieltagVonErgebnis = new Map((gameState.seasonState.matchdayResults ?? []).map((r) => [r.id, r.matchdayId] as const));
  const eingesetzt = new Map<string, Set<string>>();
  const breaking = new Map<string, string>();
  const wettessen = new Set<string>();
  for (const p of gameState.seasonState.playerDisciplinePerformances ?? []) {
    if (!ergebnisIds.has(p.matchdayResultId)) continue;
    const tag = spieltagVonErgebnis.get(p.matchdayResultId)!;
    let menge = eingesetzt.get(tag);
    if (!menge) eingesetzt.set(tag, (menge = new Set()));
    menge.add(p.playerId);
    if (tag !== scope.matchdayId) continue;
    if (p.disciplineId === "breaking") breaking.set(p.playerId, p.teamId);
    if (p.disciplineId === "wettessen") wettessen.add(p.playerId);
  }

  const punkte = new Map<string, { verloren: boolean }>();
  const breakingVerloren = new Set<string>();
  for (const r of gameState.seasonState.disciplineResults ?? []) {
    if (!ergebnisIds.has(r.matchdayResultId) || typeof r.teamPoints !== "number") continue;
    const tag = spieltagVonErgebnis.get(r.matchdayResultId)!;
    const k = `${r.teamId}|${tag}`;
    punkte.set(k, { verloren: (punkte.get(k)?.verloren ?? true) && r.teamPoints <= 0 });
    if (tag === scope.matchdayId && r.disciplineId === "breaking" && r.teamPoints <= 0) breakingVerloren.add(r.teamId);
  }

  const serie = (pruefe: (tag: string) => boolean): number => {
    let n = 0;
    for (let i = bisher.length - 1; i >= 0 && pruefe(bisher[i]!); i -= 1) n += 1;
    return n;
  };
  const niederlagen = new Map<string, number>();
  const niederlagenVon = (teamId: string) => {
    let n = niederlagen.get(teamId);
    if (n === undefined) niederlagen.set(teamId, (n = serie((tag) => punkte.get(`${teamId}|${tag}`)?.verloren === true)));
    return n;
  };
  const ohneEinsatzVon = (playerId: string) => serie((tag) => eingesetzt.has(tag) && !eingesetzt.get(tag)!.has(playerId));

  const moral = new Map((gameState.playerMoraleState ?? []).map((m) => [`${m.playerId}|${m.teamId}`, m.morale] as const));
  // Neu im Klub: in den letzten vier Spieltagen (Saisonbeginn zählt mit) von einem ANDEREN Klub gekommen; Draft und Vertragslose zählen nicht.
  const neuImKlub = new Set<string>();
  for (const t of gameState.transferHistory ?? []) {
    if (t.seasonId !== scope.seasonId || t.transferType !== "buy" || !t.fromTeamId || !t.toTeamId) continue;
    const bei = t.matchdayId ? spieltage.indexOf(t.matchdayId) : 0;
    if (index - Math.max(0, bei) <= 4) neuImKlub.add(`${t.playerId}|${t.toTeamId}`);
  }

  const nichtFit = new Set(
    (gameState.seasonState.playerAvailabilityState ?? []).filter((e) => e.injuryStatus === "injured" || e.injuryStatus === "recovering").map((e) => e.playerId),
  );

  return { index, nichtFit, heute, anzahl, breaking, breakingVerloren, wettessen, niederlagenVon, ohneEinsatzVon, moral, neuImKlub };
}

export function bucheLeidenNachSpieltag(gameState: GameState, scope: LeidenBuchungsScope): GameState {
  if (!spielerLeidenAktivFuer(gameState, scope.matchdayId)) return entferneAlleLeiden(gameState);
  const stand = gameState.seasonState.leidenStand?.seasonId === scope.seasonId ? gameState.seasonState.leidenStand : null;
  if (stand?.gewertet.includes(scope.matchdayId)) return gameState;

  const teamVon = new Map(gameState.rosters.map((r) => [r.playerId, r.teamId] as const));
  const auslandVon = new Map<string, string>();
  for (const team of gameState.schattenWelt?.teams ?? []) for (const v of team.spieler) if (!teamVon.has(v.p)) auslandVon.set(v.p, team.id);
  const q = sammleAnlassQuellen(gameState, scope);
  // Auslandsklubs werten nach uns: ihre jüngsten Verletzungen stammen vom Spieltag davor.
  const auslandVerletzt = new Map(
    (gameState.schattenWelt?.wertung?.verletzungen ?? []).filter((v) => v[1] === q.index).map((v) => [v[0], v] as const),
  );

  // Behandlungsplätze je Team (Stand VOR diesem Spieltag).
  const jeTeam = new Map<string, Player[]>();
  for (const player of gameState.players) {
    const teamId = teamVon.get(player.id);
    if (!teamId || !player.leiden?.length) continue;
    const liste = jeTeam.get(teamId);
    if (liste) liste.push(player);
    else jeTeam.set(teamId, [player]);
  }
  const reha = new Map<string, number>();
  const behandelt = new Set<string>();
  for (const [teamId, spieler] of jeTeam) {
    const stufe = rehaStufeVon(gameState, teamId);
    reha.set(teamId, stufe);
    for (const k of behandlungsPlan(spieler, stufe)) behandelt.add(k);
  }

  const spieltage = Math.max(1, gameState.season.matchdayIds?.length ?? 1);
  const neu = { liga: stand?.neu.liga ?? 0, ausland: stand?.neu.ausland ?? 0 };
  const teamZahl = { liga: gameState.teams.length, ausland: gameState.schattenWelt?.teams.length ?? 0 };
  const spielerZahl = { liga: Math.max(1, teamVon.size), ausland: Math.max(1, auslandVon.size) };
  const sollJeSaison = (w: "liga" | "ausland") => (FAELLE_JE_SAISON_40 * teamZahl[w]) / 40;
  const bremse = (w: "liga" | "ausland") => leidenBremse(neu[w], (sollJeSaison(w) * Math.max(0, q.index)) / spieltage);
  const bremseJetzt = { liga: bremse("liga"), ausland: bremse("ausland") };

  const meldungen: LeidenEreignisRecord[] = [];
  let geaendert = false;
  const players = gameState.players.map((player) => {
    const teamId = teamVon.get(player.id) ?? null;
    const klub = teamId ?? auslandVon.get(player.id) ?? null;
    if (!klub && !player.leiden?.length) return player;
    const lage: Lage = { teamId, ausland: !teamId && klub != null };
    const welt = lage.ausland ? "ausland" : "liga";
    const melde = (l: PlayerLeidenRecord, art: LeidenEreignisRecord["art"]) => {
      if (!lage.teamId) return;
      meldungen.push({
        id: `leiden:${scope.seasonId}:${scope.matchdayId}:${player.id}:${l.id}:${art}`,
        seasonId: scope.seasonId,
        matchdayId: scope.matchdayId,
        playerId: player.id,
        teamId: lage.teamId,
        leidenId: l.id,
        stufe: l.stufe,
        art,
        ...(art === "neu" ? { ausloeser: l.ausloeser } : {}),
      });
    };

    let leiden = player.leiden ?? [];
    let weg: PlayerLeidenRecord[] = [];
    let frueher = player.leidenFrueher;
    if (leiden.length) {
      // Auslandsklubs heilen wie mit fester Reha-Stufe; Vertragslose haben keine Behandlung.
      const plan = lage.ausland ? behandlungsPlan([player], AUSLAND_REHA_STUFE) : behandelt;
      const stufe = lage.ausland ? AUSLAND_REHA_STUFE : (lage.teamId ? reha.get(lage.teamId) ?? 0 : 0);
      const h = heile(player, plan, stufe);
      leiden = h.leiden;
      weg = h.weg;
      for (const m of h.meldungen) melde(m.l, m.art);
      if (weg.length) frueher = [...new Set([...(frueher ?? []), ...weg.map((l) => l.id)])];
    }

    if (klub) {
      const wurf = zufall(saatAus(`${scope.saveId}:${scope.seasonId}:${scope.matchdayId}:leiden:${player.id}`));
      const traits = new Set([...(player.traitsPositive ?? []), ...(player.traitsNegative ?? [])].map((t) => t.trim().toLowerCase()));
      const health = player.attributeSheetStats?.health ?? null;
      const alter = alterVonSpieler(gameState, player.id);
      const verletzung = q.heute.get(player.id);
      const ausland = auslandVerletzt.get(player.id);
      const diagnose = lage.ausland ? (ausland?.[3] ?? null) : (verletzung?.diagnose ?? null);
      const eintrag = diagnose ? diagnoseMitName(diagnose) : null;
      const schwereAusland = !ausland ? null : ausland[2] >= 9 ? "sehr_schwer" : ausland[2] >= 4 ? "schwer" : ausland[2] >= 2 ? "mittel" : "leicht";
      const akku = player.seasonTrainingAccumulator;
      const anlassLage: AnlassLage = {
        verletzung: (lage.ausland ? !ausland : !verletzung)
          ? null
          : {
              name: diagnose,
              schwere: lage.ausland ? schwereAusland : (verletzung!.schwere ?? "leicht"),
              art: lage.ausland ? null : ((verletzung!.art as VerletzungsArt | undefined) ?? null),
              leiden: eintrag?.leiden ?? [],
            },
        verletzungenDieseSaison: q.anzahl.get(player.id) ?? 0,
        breaking: q.breaking.has(player.id) ? { unterlegen: q.breakingVerloren.has(q.breaking.get(player.id)!) } : null,
        wettessen: q.wettessen.has(player.id),
        hartUndMuede: (akku?.seasonId === scope.seasonId ? (akku.verlauf ?? []) : []).slice(-6).filter((e) => e.i === "hart" && e.k).length,
        // Wer verletzt ist, sitzt nicht „auf der Bank“.
        ohneEinsatz: lage.ausland || q.nichtFit.has(player.id) ? 0 : q.ohneEinsatzVon(player.id),
        niederlagen: lage.teamId && q.ohneEinsatzVon(player.id) === 0 ? q.niederlagenVon(lage.teamId) : 0,
        moral: lage.teamId ? (q.moral.get(`${player.id}|${lage.teamId}`) ?? null) : null,
        neuImKlub: lage.teamId ? q.neuImKlub.has(`${player.id}|${lage.teamId}`) : false,
        traits,
        alter,
        health,
      };

      const aktiv = new Set(leiden.map((l) => l.id));
      const anlaesse = leidenAnlaesse(anlassLage, wurf()).filter((a) => !aktiv.has(a.id));
      let treffer: LeidenAnlass | null = null;
      let mitAnlass = true;
      if (anlaesse.length) {
        const nerv = anlaesse.some((a) => a.id === "angststoerung") ? berechnePersoenlichkeitsWerte(player).NER : null;
        const boost = bremseJetzt[welt] * (lage.ausland ? AUSLAND_ANLASS_FAKTOR : 1) * (aktiv.size ? 0.5 : 1);
        const w = wurf();
        let summe = 0;
        for (const a of anlaesse) {
          summe += Math.min(0.6, a.chance * boost * veranlagung(a.id, { traits, torment: player.attributeSheetStats?.torment ?? null, nervenstaerke: nerv, frueher: frueher ?? [] }));
          if (w < summe) {
            treffer = a;
            break;
          }
        }
      }
      if (!treffer && wurf() < (sollJeSaison(welt) * OHNE_ANLASS_ANTEIL) / (spielerZahl[welt] * spieltage)) {
        const id = OHNE_ANLASS[Math.floor(wurf() * OHNE_ANLASS.length)]!;
        if (!aktiv.has(id)) {
          treffer = { id, chance: 0, text: "Ohne erkennbaren Anlass." };
          mitAnlass = false;
        }
      }
      if (treffer) {
        const schwer = mitAnlass && anlassLage.verletzung?.schwere === "sehr_schwer" && treffer.text.startsWith("Folge von");
        const l = neuesLeiden(treffer.id, treffer.text, { seasonId: scope.seasonId, matchdayId: scope.matchdayId }, wurf, schwer);
        leiden = [...leiden, l];
        if (mitAnlass) neu[welt] += 1;
        melde(l, "neu");
      }
    }

    if (!leiden.length && !weg.length) return player;
    const naechster: Player = { ...gleicheAbzugAn(player, leiden, weg) };
    if (leiden.length) naechster.leiden = leiden;
    else delete naechster.leiden;
    if (frueher !== player.leidenFrueher) naechster.leidenFrueher = frueher;
    geaendert = true;
    return naechster;
  });

  const alt = (gameState.seasonState.leidenEreignisse ?? []).filter((e) => e.seasonId === scope.seasonId);
  const naechster: GameState = {
    ...gameState,
    players: geaendert ? players : gameState.players,
    seasonState: {
      ...gameState.seasonState,
      leidenStand: { seasonId: scope.seasonId, gewertet: [...(stand?.gewertet ?? []), scope.matchdayId], neu },
      leidenEreignisse: [...alt, ...meldungen],
    },
  };
  return geaendert ? withRefreshedDisciplineRatings(naechster) : naechster;
}

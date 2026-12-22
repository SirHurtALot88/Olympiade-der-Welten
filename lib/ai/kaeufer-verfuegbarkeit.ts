/**
 * VERFÜGBARKEIT DER VERKÄUFER (Scheibe KB1b, 19.12.): aus dem Spielstand gerechnet, welche Spieler fremder Teams „zu haben“, „nur mit Aufpreis“
 * oder „nicht zu haben“ sind und wie groß der Abgabedruck des Verkäufers ist. Konzept `gesamtkonzept.md` Abschnitt 8c, Regel `docs/regeln/kaeufer-gebot.md`,
 * Stempel `lib/resolve/kaeufer-verfuegbarkeit.ts`, reiner Kern `lib/ai/kaeufer-verfuegbarkeit-kern.ts`.
 *
 * Nur LESEN: nichts wird geschrieben oder gebucht. Alles je Verkäufer-Team einmal gerechnet und gemerkt (`KvCache`), nie je Käufer neu.
 * Die Liste der Transferliste (TL1, `seasonState.transferliste`) wird defensiv gelesen: fehlt sie (TL1 noch nicht auf main), ist niemand
 * gelistet, und nur KI-Verkäufer mit Abgabedruck über 0,5 gelten als „im Lauf selbst gelistet“.
 */
import {
  KV_AUTO_LISTE_AB,
  KV_EINZIGER_MIN_DISZIPLINEN,
  kvBedeutung,
  type KvStatus,
} from "@/lib/ai/kaeufer-verfuegbarkeit-kern";
import { rosterMinFuer } from "@/lib/ai/organic-squad/types";
import { istKiTeam } from "@/lib/ai/ki-merkliste";
import type { GameState, Player } from "@/lib/data/olyDataTypes";
import { isPlayerAvailabilityInjured } from "@/lib/fatigue/fatigue-injury-service";
import { abgabedruckImKader } from "@/lib/market/abloese-modell";
import { erwarteteKaderIds, kaderAmWechselAktiv, KI_OFFENE_LUECKEN } from "@/lib/market/erwarteter-kader";
import { DISZIPLINEN_GEORDNET } from "@/lib/market/disziplin-reihenfolge";
import { LUECKE_UNVERZICHTBAR, NIVEAU_ABSTAND, NIVEAU_MINDEST } from "@/lib/market/verkaufs-passung";
import { FEHLPLATZ_WERT, KADER_TOP_ANZAHL } from "@/lib/market/transfermarkt-kaderstaerke";
import { kaderMinPlusFuer } from "@/lib/resolve/kader-regel";

export type KvSicht = {
  status: KvStatus;
  /** Gelistet (Transferliste) oder von der KI mit Abgabedruck über 0,5 im Lauf selbst gelistet. */
  zuHaben: boolean;
  /** Echt auf der Transferliste (TL1), im Gegensatz zur KI-Eigenliste. */
  gelistet: boolean;
  /** Eine KI mit Abgabedruck über 0,5 listet ihn selbst. */
  listeAuto: boolean;
  abgabedruck: number;
  bedeutung: number;
  /** In wie vielen Disziplinen er zu den besten 6 seines Teams gehört. */
  stamm: number;
  /** Wort für den Hover: warum nicht zu haben bzw. welcher Druck. */
  grund: string | null;
};

type TeamEintrag = { stamm: number; einzigerSpitze: number; unverzichtbarTop2: boolean };

type TeamSicht = {
  teamId: string;
  ki: boolean;
  kader: number;
  /** KADER_AM_WECHSEL: Kader am Wechseltag (schlechtester Fall); unter der alten Regel gleich `kader`. */
  erwartet: number;
  kaderMin: number;
  spieler: Map<string, TeamEintrag>;
};

export type KvCache = {
  teams: Map<string, TeamSicht>;
  sichten: Map<string, KvSicht>;
  gelistet: Set<string>;
};

/** Leerer Cache; die Transferliste wird einmal gelesen (defensiv, Feld gehört zu TL1). */
export function neuerKvCache(gameState: GameState): KvCache {
  const liste = (gameState.seasonState as unknown as { transferliste?: Array<{ teamId?: string; playerId?: string }> | null }).transferliste ?? [];
  const gelistet = new Set<string>();
  for (const eintrag of liste) if (eintrag?.teamId && eintrag?.playerId) gelistet.add(`${eintrag.teamId}:${eintrag.playerId}`);
  return { teams: new Map(), sichten: new Map(), gelistet };
}

function baueTeamSicht(gameState: GameState, teamId: string): TeamSicht {
  const spielerNachId = new Map<string, Player>(gameState.players.map((spieler) => [spieler.id, spieler] as const));
  const imTeam = gameState.rosters.filter((eintrag) => eintrag.teamId === teamId).map((eintrag) => eintrag.playerId);
  const verletzt = new Set((gameState.seasonState.playerAvailabilityState ?? []).filter((e) => isPlayerAvailabilityInjured(e)).map((e) => e.playerId));
  const plus = kaderMinPlusFuer(gameState);
  const eintraege = new Map<string, TeamEintrag>(imTeam.map((id) => [id, { stamm: 0, einzigerSpitze: 0, unverzichtbarTop2: false }] as const));
  for (const disziplinId of DISZIPLINEN_GEORDNET as readonly string[]) {
    const werte: Array<{ id: string; wert: number; gesund: boolean }> = [];
    for (const id of imTeam) {
      const wert = spielerNachId.get(id)?.disciplineRatings?.[disziplinId];
      if (typeof wert === "number" && Number.isFinite(wert)) werte.push({ id, wert, gesund: !verletzt.has(id) });
    }
    werte.sort((a, b) => b.wert - a.wert || (a.id < b.id ? -1 : 1));
    for (let i = 0; i < Math.min(KADER_TOP_ANZAHL, werte.length); i += 1) {
      const eigen = werte[i]!;
      const eintrag = eintraege.get(eigen.id)!;
      eintrag.stamm += 1;
      // Gesunde Mitspieler unter ihm; der Ersatz ist der Siebte (sonst Fehlplatz), dieselbe Regel wie die Verkaufs-Einschätzung (PR #2542).
      const andere = werte.filter((w) => w.id !== eigen.id && w.gesund);
      const ersatzWert = andere.length >= KADER_TOP_ANZAHL ? andere[KADER_TOP_ANZAHL - 1]!.wert : FEHLPLATZ_WERT;
      const luecke = eigen.wert - ersatzWert;
      const alternativen = andere.filter((w) => w.wert >= eigen.wert - NIVEAU_ABSTAND).length;
      // „Einziger“ zählt nur an der Spitze des Teams (Platz 1 oder 2 in der Disziplin), sonst wäre fast jeder Stammspieler unverkäuflich.
      if (i < 2 && alternativen === 0 && eigen.wert >= NIVEAU_MINDEST) eintrag.einzigerSpitze += 1;
      if (i < 2 && luecke >= LUECKE_UNVERZICHTBAR) eintrag.unverzichtbarTop2 = true;
    }
  }
  return {
    teamId,
    ki: istKiTeam(gameState, teamId),
    kader: imTeam.length,
    erwartet: kaderAmWechselAktiv(gameState) ? erwarteteKaderIds(gameState, teamId, { mitVielleicht: true }).size : imTeam.length,
    kaderMin: rosterMinFuer(plus),
    spieler: eintraege,
  };
}

/** Die Sicht auf EINEN Spieler aus seinem Verkäufer-Team. `null`, wenn er dort keinen Kaderplatz hat. Gemerkt je Spieler. */
export function kvSichtFuer(gameState: GameState, cache: KvCache, besitzerTeamId: string, playerId: string): KvSicht | null {
  const gemerkt = cache.sichten.get(playerId);
  if (gemerkt) return gemerkt;
  let team = cache.teams.get(besitzerTeamId);
  if (!team) {
    team = baueTeamSicht(gameState, besitzerTeamId);
    cache.teams.set(besitzerTeamId, team);
  }
  const eintrag = team.spieler.get(playerId);
  if (!eintrag) return null;
  // ABGABEDRUCK: dieselbe Rechenstelle wie im Richtpreis der Ablöse (P1b), Überzählige gegen Wunschkader und Maximum. Kein zweiter Abschlag in KB1b.
  const rosterEntry = gameState.rosters.find((r) => r.teamId === besitzerTeamId && r.playerId === playerId);
  const spieler = gameState.players.find((p) => p.id === playerId);
  const abgabedruck = rosterEntry && spieler ? abgabedruckImKader(gameState, spieler, rosterEntry) : 0;
  const gelistet = cache.gelistet.has(`${besitzerTeamId}:${playerId}`);
  const listeAuto = team.ki && abgabedruck > KV_AUTO_LISTE_AB;
  const zuHaben = gelistet || listeAuto;
  const bedeutung = kvBedeutung(eintrag.stamm, team.kader);
  let status: KvStatus = zuHaben ? "zu-haben" : "aufpreis";
  let grund: string | null = null;
  if (team.ki) {
    // KADER_AM_WECHSEL: ein offener Platz bis zum Wechsel ist erlaubt (`KI_OFFENE_LUECKEN`), deshalb zaehlt der Kader am Wechseltag.
    const luecke = kaderAmWechselAktiv(gameState) ? KI_OFFENE_LUECKEN : 0;
    if (team.erwartet <= team.kaderMin - luecke) {
      status = "nicht-zu-haben";
      grund = "Kader am Minimum";
    } else if (eintrag.einzigerSpitze >= KV_EINZIGER_MIN_DISZIPLINEN) {
      status = "nicht-zu-haben";
      grund = "einziger auf diesem Niveau";
    } else if (eintrag.unverzichtbarTop2 && team.erwartet <= team.kaderMin + 1 - luecke) {
      status = "nicht-zu-haben";
      grund = "unverzichtbar bei knappem Kader";
    }
  }
  if (grund == null && abgabedruck > 0) grund = "überzählig (Kader über dem Wunschkader)";
  const sicht: KvSicht = { status, zuHaben, gelistet, listeAuto, abgabedruck: Math.round(abgabedruck * 100) / 100, bedeutung: Math.round(bedeutung * 100) / 100, stamm: eintrag.stamm, grund };
  cache.sichten.set(playerId, sicht);
  return sicht;
}

/**
 * KARRIEREENDEN-ÜBERSICHT (21.12., Scheibe 2 von A4, Mockup `/mnt/project-files/abnahme/saisonende-uebersicht-21-12/mockup/index.html`).
 *
 * REIN: liest nur das Buch (`seasonState.karriereBuch`) und die schon vorhandenen Archive (Saison-Schnappschüsse, Awards, Verträge) und rechnet nichts neu
 * (gezeigt = gebucht). Die Ausführung (Vertragsende ohne Zahlung, Kader und Auslandsklub verlassen) läuft im Hop `player_development`; diese Datei zeigt, was dort
 * gebucht wurde. Der Nebel bleibt: Gründe und Weiter-Chance nur bei eigenen Spielern, nie eine Zahl aus dem verdeckten Lebenslauf bei Fremden.
 */
import { auslandLogoUrl } from "@/lib/schatten/ausland-logo";
import { ligaDesKlubs } from "@/lib/schatten/ausland-liga";
import type { GameState, KarriereEndeEntscheidung } from "@/lib/data/olyDataTypes";
import { baueAchievements, disziplinListe, archivierteSaisons, saisonKurz } from "@/lib/awards/awards-historie";
import { getPlayerPortraitBrowserUrl, getTeamLogoBrowserUrl } from "@/lib/data/mediaAssets";
import { karriereBuchVon, karriereendenZeigen } from "@/lib/alter/karriere-ende";

export { karriereendenZeigen };
import { altersPhase, lebenslaufFuerSpieler, STERN_SCHWELLE } from "@/lib/alter/lebenslauf";
import { stufenFarbe, stufenSchwellenAusPool, type StufenFarbe } from "@/lib/foundation/stufen-farbe";
import { kaderGrenzenFuer } from "@/lib/resolve/kader-regel";
import { ligaDerSaisonVon } from "@/lib/season/liga-raenge";
import { leseOvrLiga } from "@/lib/season/ovr-liga-festschreiben";
import { SCHATTEN_KONTINENTE } from "@/lib/schatten/schatten-spielstand";
import { weltKlub } from "@/lib/schatten/schatten-anzeige";
import type { KontinentId } from "@/lib/schatten/schatten-typen";
import { extractSeasonNumber } from "@/lib/foundation/season-history-clamp";

export type KarriereWelt = "OLY" | KontinentId | "ohne";

export type KarriereendenZeile = {
  playerId: string;
  name: string;
  portraitUrl: string | null;
  className: string | null;
  race: string | null;
  alter: number;
  /** Wievieltes Leben der Spieler gerade lebt (1 = erstes). */
  leben: number;
  welt: KarriereWelt;
  /** Eigene Team-Kennung (nur Welt `OLY`). */
  teamId: string | null;
  /** Klubname (Olympiade-Team oder Auslandsklub); `null` ohne Klub. */
  klubName: string | null;
  klubKurz: string | null;
  /** Logo nur bei Olympiade-Teams; Auslandsklubs haben nur Farben. */
  logoUrl: string | null;
  klubFarbe: string | null;
  /** 1 oder 2: Liga des Klubs (Olympiade oder Auslandsliga), `null` ohne Klub. */
  liga: 1 | 2 | null;
  ende: boolean;
  /** Karriereende (`true`) oder noch ein Jahr (`false`), schon als Wort. */
  eigen: boolean;
  /** OVR auf der Skala unserer Liga am Saisonende (festgeschrieben); `null` ohne Schnappschuss. */
  staerke: number | null;
  stufe: StufenFarbe | null;
  saisons: number;
  medaillen: { gold: number; silber: number; bronze: number };
  /** Restjahre des Vertrags NACH dieser Saison (0 = lief aus); `null` = nicht bekannt (Ausland, Pool, Bleibt). */
  vertragRest: number | null;
  /** Letzte Vertragssaison laut Karriereende-Buchung (Anzeige „bis einschl. S4“). */
  vertragBis: number | null;
  /** Nur bei eigenen Spielern gefüllt. */
  chance: number | null;
  zusatzJahre: number | null;
  /** Diagnose, wenn eine Verletzung die Karriere beendet hat. */
  verletzung?: string;
};

export type KarriereendenKarte = {
  playerId: string;
  hoechstStaerke: { wert: number; saison: string } | null;
  verlauf: Array<{ saison: string; alter: number; phase: "Wachstum" | "Hochphase" | "Abbau"; wert: number }>;
  meistertitel: number;
  ehrungen: string[];
  /** Gründe nur bei eigenen Spielern (Nebel): sonst leer. */
  gruende: string[];
};

export type KarriereendenTeamKachel = { teamId: string; name: string; kurz: string; logoUrl: string | null; liga: 1 | 2 | null; anzahl: number; eigen: boolean };

export type KarriereendenMeinTeam = {
  teamId: string;
  name: string;
  logoUrl: string | null;
  abgaenge: string[];
  kaderVorher: number;
  kaderNachher: number;
  mindestkader: number;
  gehaltFrei: number;
  starkIn: string[];
};

export type KarriereendenWeltInfo = { id: KarriereWelt | "alle"; name: string; farbe: string | null; anzahl: number };

export type KarriereendenUebersicht = {
  seasonId: string;
  saison: number;
  zeilen: KarriereendenZeile[];
  welten: KarriereendenWeltInfo[];
  teams: KarriereendenTeamKachel[];
  meinTeam: KarriereendenMeinTeam | null;
  kennzahlen: { karriereenden: number; bleiben: number; inTeams: number; ohneKlub: number; olympiade: number; olympiadeTeams: number; sterne: number; meinTeam: number };
  /** Karten werden erst beim Anklicken gerechnet (`baueKarriereendenKarte`). */
  mindestStern: number;
};

const ligaNr = (tier: string | null | undefined): 1 | 2 | null => (tier === "liga1" ? 1 : tier === "liga2" ? 2 : null);

/** Der Klub-Kontext eines Eintrags: Olympiade-Team, Auslandsklub oder nichts. */
function klubVon(gameState: GameState, e: KarriereEndeEntscheidung, saison: number) {
  if (e.teamId) {
    const team = gameState.teams.find((t) => t.teamId === e.teamId);
    return {
      welt: "OLY" as const,
      teamId: e.teamId,
      name: team?.name ?? e.teamId,
      kurz: team?.shortCode ?? e.teamId,
      logoUrl: team ? getTeamLogoBrowserUrl(team.teamId, team.logoPath) : null,
      farbe: null as string | null,
      liga: ligaNr(ligaDerSaisonVon(gameState, e.teamId)),
    };
  }
  const stamm = e.auslandKlubId ? weltKlub(e.auslandKlubId) : null;
  if (stamm) {
    return { welt: stamm.kontinent as KontinentId, teamId: null, name: stamm.name, kurz: stamm.kuerzel, logoUrl: auslandLogoUrl(stamm.id), farbe: stamm.farben[0] ?? null, liga: ligaDesKlubs(gameState.schattenWelt, stamm, saison) };
  }
  return { welt: "ohne" as const, teamId: null, name: null as string | null, kurz: null as string | null, logoUrl: null, farbe: null as string | null, liga: null };
}

/** Letzte Saison eines Vertrags mit `laufzeit` Saisons, gezählt ab der Saison der Buchung (diese mitgezählt). */
function vertragsEndeAbBuchung(seasonId: string, laufzeit: number): number | null {
  const saison = extractSeasonNumber({ seasonId });
  return saison == null ? null : saison + Math.max(0, laufzeit - 1);
}

export function baueKarriereendenUebersicht(gameState: GameState, activeTeamId: string | null): KarriereendenUebersicht | null {
  const buch = karriereBuchVon(gameState);
  if (!buch) return null;
  const spielerVon = new Map(gameState.players.map((p) => [p.id, p] as const));
  const events = new Map((gameState.seasonState.contractEvents ?? []).filter((c) => c.decisionReason === "karriere_ende").map((c) => [`${c.teamId}:${c.playerId}`, c] as const));
  const saisons = archivierteSaisons(gameState);
  const letzte = saisons[saisons.length - 1] ?? null;

  // Stufenfarbe: die Verteilung 10/20/40/20/10 über ALLE Spieler mit festgeschriebenem Wert der letzten Saison (Maßstab unserer Liga).
  const pool: number[] = [];
  if (letzte) {
    for (const z of [...(letzte.playerPerformances ?? []), ...(letzte.playerPerformanceSnapshots ?? [])]) if (typeof z.ovrLiga === "number") pool.push(z.ovrLiga);
    for (const w of Object.values(letzte.ovrLigaOhneEinsatz ?? {})) if (typeof w === "number") pool.push(w);
  }
  const schwellen = stufenSchwellenAusPool(pool);

  const zeilen: KarriereendenZeile[] = [];
  for (const e of buch.entscheidungen) {
    const spieler = spielerVon.get(e.playerId);
    if (!spieler) continue;
    const lauf = lebenslaufFuerSpieler(gameState, e.playerId);
    const klub = klubVon(gameState, e, buch.saison);
    const eigen = !!activeTeamId && e.teamId === activeTeamId;
    const staerke = letzte ? leseOvrLiga(letzte, e.playerId) : null;
    const achievements = baueAchievements(gameState, e.playerId);
    const ereignis = e.teamId ? events.get(`${e.teamId}:${e.playerId}`) : null;
    zeilen.push({
      playerId: e.playerId,
      name: spieler.name,
      portraitUrl: getPlayerPortraitBrowserUrl(spieler.id, spieler.portraitUrl, spieler.portraitPath),
      className: spieler.className ?? null,
      race: spieler.race ?? null,
      alter: e.alter,
      leben: lauf?.leben ?? 1,
      welt: klub.welt,
      teamId: klub.teamId,
      klubName: klub.name,
      klubKurz: klub.kurz,
      logoUrl: klub.logoUrl,
      klubFarbe: klub.farbe,
      liga: klub.liga,
      ende: e.ende,
      eigen,
      staerke,
      stufe: staerke != null ? stufenFarbe(staerke, schwellen) : null,
      saisons: achievements.laufbahn.length,
      medaillen: achievements.gesamt,
      vertragRest: ereignis && ereignis.oldLength != null ? Math.max(0, ereignis.oldLength - 1) : null,
      vertragBis: ereignis && ereignis.oldLength != null ? vertragsEndeAbBuchung(ereignis.seasonId, ereignis.oldLength) : null,
      chance: eigen && !e.verletzung ? e.chance : null,
      zusatzJahre: eigen && !e.verletzung ? e.zusatzJahre : null,
      ...(e.verletzung ? { verletzung: e.verletzung.diagnose ?? "Schwere Verletzung" } : {}),
    });
  }
  zeilen.sort((a, b) => (b.staerke ?? -Infinity) - (a.staerke ?? -Infinity) || a.name.localeCompare(b.name, "de"));

  const enden = zeilen.filter((z) => z.ende);
  const olyEnden = enden.filter((z) => z.welt === "OLY");
  const welten: KarriereendenWeltInfo[] = [
    { id: "alle", name: "Alle Ligen", farbe: null, anzahl: enden.length },
    { id: "OLY", name: "Olympiade", farbe: "#f0c35a", anzahl: olyEnden.length },
    ...SCHATTEN_KONTINENTE.filter(() => !!gameState.schattenWelt).map((k) => ({ id: k.id as KarriereWelt, name: k.name, farbe: k.farben[0] ?? null, anzahl: enden.filter((z) => z.welt === k.id).length })),
    { id: "ohne", name: "Ohne Klub", farbe: "#66738a", anzahl: enden.filter((z) => z.welt === "ohne").length },
  ];

  const teams: KarriereendenTeamKachel[] = gameState.teams.map((t) => ({
    teamId: t.teamId,
    name: t.name,
    kurz: t.shortCode,
    logoUrl: getTeamLogoBrowserUrl(t.teamId, t.logoPath),
    liga: ligaNr(gameState.seasonState.leagueByTeamId?.[t.teamId]),
    anzahl: olyEnden.filter((z) => z.teamId === t.teamId).length,
    eigen: t.teamId === activeTeamId,
  }));

  return {
    seasonId: buch.seasonId,
    saison: buch.saison,
    zeilen,
    welten,
    teams,
    meinTeam: baueMeinTeam(gameState, activeTeamId, olyEnden),
    kennzahlen: {
      karriereenden: enden.length,
      bleiben: zeilen.length - enden.length,
      inTeams: enden.filter((z) => z.welt !== "ohne").length,
      ohneKlub: enden.filter((z) => z.welt === "ohne").length,
      olympiade: olyEnden.length,
      olympiadeTeams: new Set(olyEnden.map((z) => z.teamId)).size,
      sterne: enden.filter((z) => (z.staerke ?? -Infinity) >= STERN_SCHWELLE).length,
      meinTeam: olyEnden.filter((z) => z.eigen).length,
    },
    mindestStern: STERN_SCHWELLE,
  };
}

function baueMeinTeam(gameState: GameState, activeTeamId: string | null, olyEnden: KarriereendenZeile[]): KarriereendenMeinTeam | null {
  if (!activeTeamId) return null;
  const team = gameState.teams.find((t) => t.teamId === activeTeamId);
  if (!team) return null;
  const meine = olyEnden.filter((z) => z.teamId === activeTeamId);
  const verbleibend = gameState.rosters.filter((r) => r.teamId === activeTeamId);
  const abgang = new Set(meine.map((z) => z.playerId));
  const spielerVon = new Map(gameState.players.map((p) => [p.id, p] as const));
  let gehalt = 0;
  for (const c of gameState.seasonState.contractEvents ?? []) {
    if (c.decisionReason === "karriere_ende" && c.teamId === activeTeamId && abgang.has(c.playerId)) gehalt += c.oldSalary ?? 0;
  }
  // „Stark in“: Disziplinen, in denen ein Abgang besser war als jeder, der bleibt (der Verlust wird dort gespürt).
  const namen = new Map(disziplinListe(gameState).map((d) => [d.id, d.name] as const));
  const luecken: Array<{ name: string; abstand: number }> = [];
  for (const [id, name] of namen) {
    let besterAbgang = -Infinity;
    for (const pid of abgang) besterAbgang = Math.max(besterAbgang, spielerVon.get(pid)?.disciplineRatings?.[id] ?? -Infinity);
    let besterRest = -Infinity;
    for (const r of verbleibend) besterRest = Math.max(besterRest, spielerVon.get(r.playerId)?.disciplineRatings?.[id] ?? -Infinity);
    if (besterAbgang > -Infinity && besterAbgang > besterRest) luecken.push({ name, abstand: besterAbgang - (besterRest === -Infinity ? 0 : besterRest) });
  }
  luecken.sort((a, b) => b.abstand - a.abstand);
  return {
    teamId: team.teamId,
    name: team.name,
    logoUrl: getTeamLogoBrowserUrl(team.teamId, team.logoPath),
    abgaenge: meine.map((z) => z.name),
    kaderVorher: verbleibend.length + meine.length,
    kaderNachher: verbleibend.length,
    mindestkader: kaderGrenzenFuer(gameState).pflichtkader,
    gehaltFrei: Math.round(gehalt * 10) / 10,
    starkIn: luecken.slice(0, 3).map((l) => l.name),
  };
}

/** Die Abschiedskarte eines Spielers (nur beim Anklicken gerechnet). */
export function baueKarriereendenKarte(gameState: GameState, zeile: KarriereendenZeile): KarriereendenKarte {
  const saisons = archivierteSaisons(gameState);
  const achievements = baueAchievements(gameState, zeile.playerId);
  const aktuelleNummer = saisons.length;
  const verlauf: KarriereendenKarte["verlauf"] = [];
  saisons.forEach((s, i) => {
    const wert = leseOvrLiga(s, zeile.playerId);
    if (wert == null) return;
    const alter = zeile.alter - (aktuelleNummer - 1 - i);
    verlauf.push({ saison: saisonKurz(s.seasonId), alter, phase: altersPhase(alter), wert });
  });
  const hoechst = verlauf.reduce<KarriereendenKarte["hoechstStaerke"]>((best, v) => (!best || v.wert > best.wert ? { wert: v.wert, saison: v.saison } : best), null);
  const gruende: string[] = [];
  if (zeile.verletzung) {
    gruende.push(`Karriereende nach schwerer Verletzung: ${zeile.verletzung}.`);
  } else if (zeile.eigen && zeile.ende) {
    gruende.push(`Mit ${zeile.alter} Jahren ist das Karriereende-Alter erreicht.`);
    if (zeile.zusatzJahre) gruende.push(`Er hat schon ${zeile.zusatzJahre} ${zeile.zusatzJahre === 1 ? "Zusatzjahr" : "Zusatzjahre"} drangehängt, die Lust aufs Weitermachen sinkt mit jedem.`);
    if (zeile.chance != null) gruende.push(`Die Chance weiterzumachen lag bei ${Math.round(zeile.chance * 100)} %.`);
  }
  return {
    playerId: zeile.playerId,
    hoechstStaerke: hoechst,
    verlauf,
    meistertitel: achievements.mitDemTeam.meister,
    ehrungen: achievements.gruppen.slice(0, 4).map((g) => g.label),
    gruende,
  };
}

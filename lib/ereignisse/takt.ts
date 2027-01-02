/**
 * EREIGNISSE: Takt je Spieltag. Aufgerufen beim Abschluss eines Spieltags (lib/season/matchday-progress-service.ts).
 *   1. Zusagen abrechnen, 2. abgelaufene Fristen mit der Standardantwort schliessen, 3. neue Briefe fuer den naechsten Spieltag.
 * Je Team und Halbserie ein Spieler-, ein Team- und ein Liga-Brief (dazu mit Teil „kabine“ ein Kabinen-Brief), hoechstens ein neuer je
 * Spieltag und hoechstens zwei offen.
 * Welt-Briefe sind Pflicht und haben keine Frist. KI-Teams und delegierte Manager antworten sofort, niemand wartet auf sie.
 */
import { gedaechtnisVon, mitGedaechtnis, mitGelesen } from "@/lib/text/textbausteine";
import type { GameState, Team } from "@/lib/data/olyDataTypes";
import { NULA_PLAYER_ID, NULA_TEAM_ID } from "@/lib/foundation/ensure-nula-on-project-suicide";
import { isBereichDelegiert } from "@/lib/foundation/team-delegation";
import { ereignisseAktivFuer } from "@/lib/resolve/ereignisse";
import { schicksalBrief } from "@/lib/schicksal/schicksal-briefe";
import { bucheSchicksalNachSpieltag, rufeSchicksalAus, schicksalFuerSpieltag, schicksalKiWahl } from "@/lib/schicksal/schicksal-takt";
import { verhindertZwischen } from "@/lib/ereignisse/helfer";
import { sperreFuer } from "@/lib/resolve/schiri-karten";
import { beantworteEreignis, bucheFolgen, bucheMoral, istBezahlbar, kostenVon, wirkungFuer } from "@/lib/ereignisse/anwenden";
import { aktuelleSaisonId, ereignisEintraege, halbserieVon, istOffen, mitEreignisBuch } from "@/lib/ereignisse/buch";
import { EREIGNIS_VORLAGEN, aufgestelltAm, kader, saat, type EreignisBrief, type EreignisKontext, type EreignisNr } from "@/lib/ereignisse/katalog";
import { disziplinGewonnen, einsatzGezaehlt, pauseStatus, pruefeVersprechen, zahleVorschussZurueck, spielerKandidaten, spielerKiOption, zusageUnmoeglich } from "@/lib/ereignisse/takt-spieler";
import { presseKiOption } from "@/lib/ereignisse/katalog-presse";
import { endspurtKandidaten, endspurtKiOption } from "@/lib/ereignisse/katalog-endspurt";
import { beschwerdeKiOption } from "@/lib/ereignisse/katalog-beschwerde";
import { aufstandKiOption } from "@/lib/ereignisse/katalog-aufstand";
import { getTeamGeneralManager } from "@/lib/foundation/team-general-managers";
import { backstageKiOption, rechneBackstageAb } from "@/lib/ereignisse/takt-backstage";
import { bauPosition } from "@/lib/facilities/facility-bauzeit";
import { BESTECHUNG_NR, bestechungKiOption, bestechungsAnlaesse, bestechungsBrief } from "@/lib/ereignisse/katalog-bestechung";
import { kartenGespraechKi, kartenGespraecheFuer } from "@/lib/ereignisse/karten-gespraech";
import { kabineKandidaten, kabineKiOption } from "@/lib/ereignisse/katalog-kabine";
import { rechneKabineAb } from "@/lib/ereignisse/takt-kabine";
import { rechneTippsAb } from "@/lib/ereignisse/takt-tipp";
import { meldeZusageEnde, type ZusageEnde } from "@/lib/ereignisse/zusage-ende";
import { meldeHeimkehrWuensche } from "@/lib/ereignisse/heimkehr-bericht";
import { erzaehlePaare, kabinePaarKiOption } from "@/lib/ereignisse/katalog-kabine-paare";
import { mitPaarGemeldet, spielerBeziehungenVon } from "@/lib/beziehungen/spieler-beziehungen";
import { kiWahlLigaWelt, ligaLagen, rechneLigaWeltAb, weltBriefFuer } from "@/lib/ereignisse/takt-liga-welt";
import { rechneWettenAb, teamKandidaten, teamKiOption } from "@/lib/ereignisse/takt-team";
import type { EreignisEbene, EreignisEintrag, EreignisFolge, EreignisOption, EreignisZusage } from "@/lib/ereignisse/typen";
import { EREIGNIS_FRIST_SPIELTAGE } from "@/lib/ereignisse/typen";

/** So viele Spieltage bleibt ein Brief offen, dann gilt die Standardantwort. */
export { EREIGNIS_FRIST_SPIELTAGE };
export const EREIGNIS_MAX_OFFEN = 2;
/** Der erste Spieltag, vor dem Briefe kommen koennen (nach dem ersten „Weiter“ der Saison). */

export { halbserieVon };

/** Fruehester Spieltag eines Takt-Platzes. Liga: fuer alle Klubs gleich; Spieler und Team: je Klub aus der Saat. */
export function platzSpieltag(input: { saveId: string; seasonId: string; teamId: string; platz: "spieler" | "team" | "liga"; halbserie: 1 | 2; laenge: number }): number {
  const haelfte = Math.floor(input.laenge / 2);
  const von = input.halbserie === 1 ? (input.platz === "liga" ? 3 : 4) : haelfte + 2;
  const bis = input.halbserie === 1 ? haelfte - 1 : input.laenge - 1;
  const spanne = Math.max(1, bis - von + 1);
  const wer = input.platz === "liga" ? "liga" : input.teamId;
  return von + (saat(`${input.saveId}|${input.seasonId}|${wer}|${input.halbserie}|${input.platz}`) % spanne);
}

/** `mensch` = der Manager antwortet selbst; `delegiert` = Mensch, aber die KI antwortet; `ki` = KI-Klub. */
export function antwortRechtVon(gameState: GameState, team: Team): "mensch" | "delegiert" | "ki" {
  const settings = gameState.seasonState.teamControlSettings?.[team.teamId];
  const controlMode = settings?.controlMode ?? (team.humanControlled ? "manual" : "ai");
  if (controlMode !== "manual") return "ki";
  return isBereichDelegiert(settings, "ereignisse") ? "delegiert" : "mensch";
}

/** Antwort der KI: reiche KI-Klubs geben fuer eine nette Geste Geld aus, alle anderen nehmen die Standardantwort. Delegierte Menschen nie mit Geld. */
const KI_GIBT_GELD_AUS: Partial<Record<string, { optionId: string; abKasse: number }>> = {
  T05: { optionId: "feiern", abKasse: 15 },
  T06: { optionId: "abend", abKasse: 15 },
  L12: { optionId: "mitfeiern", abKasse: 20 },
};

/** Ohne Geld antwortet die KI trotzdem, statt den Brief liegen zu lassen (die Standardantwort ist nie die beste). */
const KI_SONST: Partial<Record<string, string>> = { T05: "fokus" };

/** Briefe, deren Folgen vom Spieler abhaengen: hier waehlt die KI die beste Antwort nach genau den Zahlen, die auch der Manager sieht. */
const KI_RECHNET = new Set(["S16", "L18"]);
/** Unter dieser Kasse gibt ein KI-Klub dafuer nichts aus. */
const KI_RECHNET_AB_KASSE = 20;

/** Ein Punkt je Fan-Prozent, halb je Moral-Punkt, zehn je Vertrauens-Punkt, minus zwei je C. */
export function kiWert(folgen: EreignisFolge[]): number {
  return folgen.reduce((s, f) => {
    if (f.art === "fans") return s + f.prozent;
    if (f.art === "moral") return s + 0.5 * f.punkte * f.spielerIds.length;
    if (f.art === "vertrauen") return s + 10 * f.punkte;
    if (f.art === "kasse" || f.art === "rate") return s - 2 * f.betrag;
    return s;
  }, 0);
}

function kiGrundOption(gameState: GameState, eintrag: EreignisEintrag, team: Team, saveId: string): string {
  const delegierterMensch = antwortRechtVon(gameState, team) !== "ki";
  if (eintrag.katalogNr === BESTECHUNG_NR) return bestechungKiOption(gameState, eintrag, team, delegierterMensch);
  if (eintrag.platz === "karte") return kartenGespraechKi(gameState, eintrag, team);
  const schicksal = eintrag.platz === "schicksal" ? schicksalFuerSpieltag(gameState, eintrag.spieltag) : null;
  if (schicksal) return schicksalKiWahl(gameState, schicksal, team.teamId, (eintrag.optionen ?? []).filter((o) => istBezahlbar(gameState, team.teamId, o)).map((o) => o.id), delegierterMensch);
  const backstageWahl = backstageKiOption(gameState, eintrag, team, delegierterMensch, getTeamGeneralManager(gameState, team.teamId)?.profile?.harmony ?? 5);
  if (backstageWahl) return backstageWahl;
  const endspurtWahl = endspurtKiOption(gameState, eintrag, team, saveId, delegierterMensch);
  if (endspurtWahl) return endspurtWahl;
  const spielerWahl = aufstandKiOption(gameState, eintrag, team, delegierterMensch) ?? beschwerdeKiOption(gameState, eintrag, team, delegierterMensch) ?? presseKiOption(gameState, eintrag, team, delegierterMensch) ?? spielerKiOption(gameState, eintrag, team, delegierterMensch) ?? kabineKiOption(gameState, eintrag, team, delegierterMensch) ?? kabinePaarKiOption(gameState, eintrag, team, delegierterMensch);
  if (spielerWahl) return spielerWahl;
  const ligaWelt = kiWahlLigaWelt(eintrag, team, antwortRechtVon(gameState, team));
  if (ligaWelt) return ligaWelt;
  const teamWahl = teamKiOption(gameState, eintrag, team, delegierterMensch);
  if (teamWahl != null) return teamWahl;
  if (KI_RECHNET.has(eintrag.katalogNr)) {
    // Delegierte Menschen nie mit Geld.
    const darfZahlen = (o: EreignisOption) => !o.folgen.some((f) => f.art === "kasse") || (!delegierterMensch && (team.cash ?? 0) >= KI_RECHNET_AB_KASSE && istBezahlbar(gameState, team.teamId, o));
    const wahl = (eintrag.optionen ?? [])
      .filter(darfZahlen)
      .filter((o) => !o.folgen.some((f) => f.art === "vormerken"))
      .map((o) => ({ id: o.id, wert: kiWert(wirkungFuer(gameState, eintrag, o)) }))
      .sort((a, b) => b.wert - a.wert)[0];
    if (wahl) return wahl.id;
  }
  const wunsch = KI_GIBT_GELD_AUS[eintrag.katalogNr];
  const option = eintrag.optionen?.find((o) => o.id === wunsch?.optionId);
  // Nicht jeder reiche KI-Klub macht dasselbe: zwei von drei zahlen (feste Saat, kein Wuerfel).
  if (!delegierterMensch && saat(eintrag.id) % 3 !== 0 && wunsch && option && (team.cash ?? 0) >= wunsch.abKasse && istBezahlbar(gameState, team.teamId, option)) return wunsch.optionId;
  return KI_SONST[eintrag.katalogNr] ?? eintrag.standardOptionId ?? eintrag.optionen?.[0]?.id ?? "";
}

function moralFuer(folgen: EreignisFolge[], playerId: string): number {
  return folgen.reduce((s, f) => (f.art === "moral" && f.spielerIds.includes(playerId) ? s + f.punkte : s), 0);
}

/**
 * NULA (Chris 22.12.): Fuehrt der Computer Project Suicide, nimmt er die Antwort mit der besten Wirkung auf Nulas Moral. Ihre Einsaetze aendert das
 * nicht, deshalb verspricht er nie welche (ein gebrochenes Versprechen machte sie ungluecklicher). Delegierte Menschen auch hier nie mit Geld.
 * Trifft keine Antwort Nula, oder gehoert die uebliche Wahl schon zu den besten fuer sie, bleibt es bei der ueblichen Wahl.
 */
function kiOption(gameState: GameState, eintrag: EreignisEintrag, team: Team, saveId: string): string {
  const ueblich = kiGrundOption(gameState, eintrag, team, saveId);
  if (team.teamId !== NULA_TEAM_ID || !gameState.rosters.some((r) => r.teamId === NULA_TEAM_ID && r.playerId === NULA_PLAYER_ID)) return ueblich;
  const delegierterMensch = antwortRechtVon(gameState, team) !== "ki";
  const wahl = (eintrag.optionen ?? [])
    .filter((o) => !o.folgen.some((f) => f.art === "zusage" || f.art === "versprechen" || f.art === "bleibt" || f.art === "vormerken" || f.art === "wette" || (delegierterMensch && (f.art === "kapitaen" || f.art === "gehalt"))))
    .filter((o) => istBezahlbar(gameState, team.teamId, o) && !(delegierterMensch && kostenVon(o.folgen) > 0))
    .map((o) => {
      const wirkung = wirkungFuer(gameState, eintrag, o);
      return { id: o.id, nula: moralFuer(wirkung, NULA_PLAYER_ID), wert: kiWert(wirkung) };
    });
  if (!wahl.some((w) => w.nula !== 0)) return ueblich;
  const beste = Math.max(...wahl.map((w) => w.nula));
  const kandidaten = wahl.filter((w) => w.nula === beste).sort((a, b) => b.wert - a.wert);
  return kandidaten.some((w) => w.id === ueblich) ? ueblich : kandidaten[0]!.id;
}

/** KI-Eintraege bleiben klein (Spielstand-Groesse): Text und Antworten werden nach dem Buchen gestrichen. */
function verschlanke(gameState: GameState, eintragId: string): GameState {
  return mitEreignisBuch(
    gameState,
    ereignisEintraege(gameState).map((e) => {
      if (e.id !== eintragId) return e;
      const { text: _text, kacheln: _kacheln, optionen: _optionen, vorab: _vorab, ...schlank } = e;
      if (!schlank.antwort) return schlank;
      // Die kurzen Gruende sind nur Anzeige fuer den Manager.
      const wirkung = schlank.antwort.wirkung.map((f) => (f.art === "moral" || f.art === "fans" ? { ...f, grund: undefined } : f));
      return { ...schlank, antwort: { ...schlank.antwort, wirkung } };
    }),
  );
}

/** Einen Brief zustellen (vom Takt benutzt; auch fuer Sichtpruefungen auf einer Kopie). `null` ohne Anlass. */
export function stelleBriefZu(gameState: GameState, ctx: EreignisKontext, nr: EreignisNr, platz: EreignisEintrag["platz"], team: Team): GameState | null {
  const vorlage = EREIGNIS_VORLAGEN[nr];
  const brief = vorlage.baue(ctx);
  return brief ? legeBriefEin(gameState, ctx, { nr, ebene: vorlage.ebene, absender: vorlage.absender, art: vorlage.art }, brief, platz, team) : null;
}

function legeBriefEin(
  gameState: GameState,
  ctx: EreignisKontext,
  vorlage: { nr: string; ebene: EreignisEbene; absender: EreignisEintrag["absender"]; art: EreignisEintrag["art"]; teile?: string[]; pflicht?: boolean; nachtrag?: boolean },
  brief: EreignisBrief,
  platz: EreignisEintrag["platz"],
  team: Team,
): GameState {
  const nr = vorlage.nr;
  const matchdayId = gameState.season.matchdayIds?.[ctx.spieltag - 1] ?? "";
  const mitFrist = vorlage.art === "brief";
  const eintrag: EreignisEintrag = {
    id: `${ctx.seasonId}:${ctx.spieltag}:${ctx.teamId}:${nr}${platz === "karte" ? `:${brief.spielerId}` : ""}`,
    katalogNr: nr,
    ebene: vorlage.ebene,
    absender: vorlage.absender,
    art: vorlage.art,
    pflicht: vorlage.pflicht ?? vorlage.art === "schlagzeile",
    ...(vorlage.teile ? { teile: vorlage.teile } : {}),
    // Karten-Gespraeche sind ein Zusatz-Brief: sie belegen keinen Platz im Brief-Takt.
    ...(platz === "karte" || platz === "tipp" || vorlage.nachtrag ? { nachtrag: true } : {}),
    teamId: ctx.teamId,
    spielerId: brief.spielerId ?? null,
    ...(brief.partnerId ? { partnerId: brief.partnerId } : {}),
    ...(brief.tipp ? { tipp: brief.tipp } : {}),
    ...(brief.beschwerde ? { beschwerde: brief.beschwerde } : {}),
    seasonId: ctx.seasonId,
    spieltag: ctx.spieltag,
    matchdayId,
    platz,
    titel: brief.titel,
    text: brief.text,
    kacheln: brief.kacheln,
    optionen: brief.optionen,
    standardOptionId: brief.standardOptionId,
    fristSpieltage: mitFrist ? (brief.fristSpieltage ?? EREIGNIS_FRIST_SPIELTAGE) : null,
    ...(brief.vorab ? { vorab: brief.vorab } : {}),
  };
  let stand = mitEreignisBuch(gameState, [...ereignisEintraege(gameState), eintrag]);
  if (brief.vorab) stand = bucheFolgen(stand, eintrag, brief.vorab);
  const beziehungen = spielerBeziehungenVon(stand);
  if (brief.paarGemeldet && beziehungen) {
    const { a, b, stufen } = brief.paarGemeldet;
    stand = { ...stand, seasonState: { ...stand.seasonState, spielerBeziehungen: mitPaarGemeldet(beziehungen, a, b, stufen) } };
  }
  const recht = antwortRechtVon(gameState, team);
  // TEXTBAUSTEINE: gemerkt wird nur, was ein Mensch lesen kann (KI-Eintraege verlieren den Text ohnehin).
  if (brief.textIds && recht !== "ki") stand = mitGedaechtnis(stand, team.teamId, mitGelesen(gedaechtnisVon(stand, team.teamId), brief.textIds));
  if (vorlage.art === "bericht" || recht !== "mensch") {
    const antwort = beantworteEreignis(stand, { eintragId: eintrag.id, optionId: kiOption(stand, eintrag, team, ctx.saveId), von: "ki", saveId: ctx.saveId, spieltag: ctx.spieltag });
    stand = antwort.gameState;
    if (recht === "ki") stand = verschlanke(stand, eintrag.id);
  }
  return stand;
}

/** KARTEN-GESPRAECHE: fester eigener Platz, auch wenn der Spieler-Platz belegt ist; je Spieler und Spieltag hoechstens eines. */
function stelleKartenGespraecheZu(gameState: GameState, ctx: EreignisKontext, team: Team): GameState {
  let stand = gameState;
  for (const brief of kartenGespraecheFuer(gameState, ctx)) {
    if (ereignisEintraege(stand).some((e) => e.id === `${ctx.seasonId}:${ctx.spieltag}:${ctx.teamId}:S01:${brief.spielerId}`)) continue;
    stand = legeBriefEin(stand, { ...ctx, gameState: stand }, { nr: "S01", ebene: "spieler", absender: "vorstand", art: "brief" }, brief, "karte", team);
  }
  return stand;
}

/** KABINENBRIEF NACH EINER BESTECHUNG (B01): zusaetzlicher Brief zu den Faellen des gewerteten Spieltags, belegt keinen Platz im Takt. */
function stelleBestechungsBriefZu(gameState: GameState, ctx: EreignisKontext, team: Team, matchdayId: string | undefined): GameState {
  let stand = gameState;
  for (const fall of bestechungsAnlaesse(gameState, ctx.seasonId, matchdayId, ctx.teamId)) {
    if (ereignisEintraege(stand).some((e) => e.id === `${ctx.seasonId}:${ctx.spieltag}:${ctx.teamId}:${BESTECHUNG_NR}`)) continue;
    const brief = bestechungsBrief(stand, { ...ctx, gameState: stand }, fall);
    if (brief) stand = legeBriefEin(stand, { ...ctx, gameState: stand }, { nr: BESTECHUNG_NR, ebene: "spieler", absender: "kabine", art: "brief", nachtrag: true }, brief, "kabine", team);
  }
  return stand;
}

/** Am letzten Spieltag gibt es keinen naechsten: der Brief kommt trotzdem. */
function stelleBestechungsBriefeAmEnde(gameState: GameState, saveId: string, gewertet: number): GameState {
  const seasonId = aktuelleSaisonId(gameState);
  const laenge = gameState.season.matchdayIds?.length || 20;
  let stand = gameState;
  for (const team of gameState.teams) {
    stand = stelleBestechungsBriefZu(stand, { gameState: stand, teamId: team.teamId, saveId, seasonId, spieltag: gewertet, halbserie: halbserieVon(gewertet, laenge) }, team, gameState.season.matchdayIds?.[gewertet - 1]);
  }
  return stand;
}

/** Die Briefe eines Teams fuer den Spieltag `ctx.spieltag`: hoechstens einer. */
function zieheFuerTeam(gameState: GameState, ctx: EreignisKontext, team: Team): GameState {
  const laenge = gameState.season.matchdayIds?.length || 20;
  const eigene = ereignisEintraege(gameState).filter((e) => e.teamId === ctx.teamId && e.seasonId === ctx.seasonId && !e.nachtrag);
  if (eigene.some((e) => e.spieltag === ctx.spieltag)) return gameState;

  // SCHICKSALSTAG: ersetzt an seinem Tag den Welt-Brief. Pflicht, aber mit Frist: bleibt er liegen, gilt die vorsichtige Antwort.
  const schicksal = schicksalFuerSpieltag(gameState, ctx.spieltag);
  if (schicksal && schicksal.vorsichtig[ctx.teamId]) {
    const brief = schicksalBrief(gameState, schicksal, ctx.teamId);
    return legeBriefEin(gameState, ctx, { nr: `SCH-${schicksal.art}`, ebene: "welt", absender: "liga_zeitung", art: "brief", pflicht: true }, { ...brief, fristSpieltage: 1 }, "schicksal", team);
  }

  // Welt zuerst: alle faelligen Meldungen des Spieltags in EINEM Pflicht-Brief (takt-liga-welt.ts). Ein Einbruch mitten in der Saison (W05) ist nicht gebaut.
  const welt = weltBriefFuer(gameState, ctx);
  if (welt) return legeBriefEin(gameState, ctx, { nr: welt.nr, ebene: "welt", absender: "liga_zeitung", art: "schlagzeile", teile: welt.teile }, welt.brief, "welt", team);

  const offen = eigene.filter((e) => istOffen(e) && !e.pflicht).length;
  // Der Kabinen-Platz kommt ohne Warte-Spieltag: er haengt an einem echten Anlass und geht dann vor.
  if (offen < EREIGNIS_MAX_OFFEN && !eigene.some((e) => e.platz === "kabine" && halbserieVon(e.spieltag, laenge) === ctx.halbserie)) {
    for (const nr of kabineKandidaten(ctx)) {
      const neu = stelleBriefZu(gameState, ctx, nr, "kabine", team);
      if (neu) return neu;
    }
  }
  // ENDSPURT (Spieltag 15 bis 19): nur mit echtem Anlass, er geht vor die gewoehnlichen Plaetze.
  if (offen < EREIGNIS_MAX_OFFEN) {
    for (const nr of endspurtKandidaten(ctx)) {
      const neu = stelleBriefZu(gameState, ctx, nr, "endspurt", team);
      if (neu) return neu;
    }
  }
  for (const platz of ["spieler", "team", "liga"] as const) {
    const belegt = eigene.some((e) => e.platz === platz && halbserieVon(e.spieltag, laenge) === ctx.halbserie);
    if (belegt) continue;
    if (ctx.spieltag < platzSpieltag({ saveId: ctx.saveId, seasonId: ctx.seasonId, teamId: ctx.teamId, platz, halbserie: ctx.halbserie, laenge })) continue;
    if (offen >= EREIGNIS_MAX_OFFEN) continue;
    let kandidaten: EreignisNr[];
    if (platz === "spieler") kandidaten = spielerKandidaten(ctx);
    else if (platz === "team") kandidaten = teamKandidaten(ctx, platzSpieltag({ saveId: ctx.saveId, seasonId: ctx.seasonId, teamId: ctx.teamId, platz, halbserie: ctx.halbserie, laenge }));
    else {
      // Jede Lage je Saison hoechstens einmal, Reihenfolge aus der Saat, fuer alle Klubs gleich.
      kandidaten = ligaLagen(ctx.saveId, ctx.seasonId, ctx.halbserie).filter((nr) => !eigene.some((e) => e.katalogNr === nr));
    }
    for (const nr of kandidaten) {
      const neu = stelleBriefZu(gameState, ctx, nr, platz, team);
      if (neu) return neu;
    }
  }
  return gameState;
}

/** Kurze Nachricht an den Manager (auch delegiert), nie an KI-Klubs. */
function meldeEnde(gameState: GameState, eintrag: EreignisEintrag, zusage: EreignisZusage, ende: ZusageEnde, punkte: number, gewertet: number, grund?: string): GameState {
  const team = gameState.teams.find((t) => t.teamId === eintrag.teamId);
  if (!team || antwortRechtVon(gameState, team) === "ki") return gameState;
  return meldeZusageEnde(gameState, { eintrag, zusage, ende, punkte, spieltag: gewertet + 1, grund });
}

/** Kann er die fehlenden Einsaetze bis zum Fristende noch bekommen? Zaehlt nur Spieltage ohne Verletzung und Sperre. */
function nochErfuellbar(gameState: GameState, teamId: string, z: EreignisZusage, einsaetze: number, gewertet: number): boolean {
  const verletzung = (gameState.seasonState.playerAvailabilityState ?? []).find((a) => a.playerId === z.spielerId && a.teamId === teamId && a.injuryStatus === "injured");
  const ids = gameState.season.matchdayIds ?? [];
  const bisIndex = verletzung?.injuryUntilMatchday ? ids.indexOf(verletzung.injuryUntilMatchday) : -1;
  const verletztBis = verletzung ? (bisIndex >= 0 ? bisIndex + 1 : z.bisSpieltag) : 0;
  let moeglich = 0;
  for (let t = Math.max(gewertet + 1, z.abSpieltag); t <= z.bisSpieltag; t += 1) {
    const matchdayId = ids[t - 1];
    if (t <= verletztBis || (matchdayId && sperreFuer(gameState, z.spielerId, matchdayId))) continue;
    moeglich += 1;
  }
  return einsaetze + moeglich >= z.einsaetze;
}

/** Zusagen, deren Ziel erreicht oder deren Frist abgelaufen ist, nach dem gewerteten Spieltag schliessen. */
function rechneZusagenAb(gameState: GameState, gewertet: number): GameState {
  const saison = aktuelleSaisonId(gameState);
  let stand = gameState;
  for (const e of ereignisEintraege(gameState)) {
    const z = e.zusage;
    if (z?.gebaeude && z.status === "offen") {
      stand = rechneGebaeudeAb(stand, e, z, gewertet);
      continue;
    }
    // Kabinen-Versprechen rechnet takt-kabine.ts ab.
    if (e.seasonId !== saison || !z || z.kabine || z.status !== "offen" || gewertet < z.abSpieltag) continue;
    if (z.art === "vertrag") {
      stand = rechneGespraechAb(stand, e, z, gewertet);
      continue;
    }
    let einsaetze = 0;
    for (let t = z.abSpieltag; t <= Math.min(gewertet, z.bisSpieltag); t += 1) if (einsatzGezaehlt(stand, e.teamId, z, t)) einsaetze += 1;
    const imKader = kader(stand, e.teamId).some((p) => p.id === z.spielerId);
    const verletzt = (stand.seasonState.playerAvailabilityState ?? []).some((a) => a.playerId === z.spielerId && a.teamId === e.teamId && a.injuryStatus === "injured");
    // Eine Sperre steht vor ihrem Spieltag im Konto und wird danach abgeraeumt: jeder Abschluss merkt sich, was noch kommt.
    const verhindert = z.verhindert || verhindertZwischen(stand, e.teamId, z.spielerId, gewertet, z.bisSpieltag);
    const status =
      z.bedingung === "pause"
        ? pauseStatus(stand, e.teamId, z, gewertet, imKader && !verletzt && !verhindert)
        : einsaetze >= z.einsaetze ? "gehalten" : !imKader || zusageUnmoeglich(stand, z) || (verletzt && !nochErfuellbar(stand, e.teamId, z, einsaetze, gewertet)) || (verhindert && gewertet >= z.bisSpieltag) ? "entfallen" : gewertet >= z.bisSpieltag ? "gebrochen" : "offen";
    const zusage = { ...z, stand: einsaetze, status, ...(verhindert ? { verhindert: true } : {}), ...(status === "offen" ? {} : { geschlossenSpieltag: gewertet + 1 }) } as const;
    stand = mitEreignisBuch(stand, ereignisEintraege(stand).map((x) => (x.id === e.id ? { ...x, zusage } : x)));
    if (status === "gehalten" || status === "gebrochen") {
      const punkte = status === "gebrochen" ? z.gebrochen : z.bedingung === "sieg" && !disziplinGewonnen(stand, e.teamId, z) ? (z.verloren ?? 0) : z.gehalten;
      stand = bucheMoral(stand, [z.spielerId], punkte);
      stand = meldeEnde(stand, e, z, status, punkte, gewertet);
    } else if (status === "entfallen") {
      stand = meldeEnde(stand, e, z, status, 0, gewertet, !imKader ? "nicht mehr im Kader" : verletzt || verhindert ? "verletzt oder gesperrt" : "die Disziplin kommt nicht mehr dran");
    }
  }
  return stand;
}

/** VERTRAGSGESPRAECH (M8): ein vorgelegtes Angebot oder eine Verlaengerung haelt das Wort, fuer Mensch und KI gleich; Verletzung spielt keine Rolle. */
function rechneGespraechAb(gameState: GameState, e: EreignisEintrag, z: EreignisZusage, gewertet: number): GameState {
  const verlaengert = (gameState.seasonState.contractEvents ?? []).some(
    (x) => x.eventType === "contract_renewed" && x.seasonId === gameState.season.id && x.teamId === e.teamId && x.playerId === z.spielerId,
  );
  const gefuehrt = verlaengert || z.gespraech === true;
  const imKader = gameState.rosters.some((r) => r.teamId === e.teamId && r.playerId === z.spielerId);
  const status = gefuehrt ? "gehalten" : !imKader ? "entfallen" : gewertet >= z.bisSpieltag ? "gebrochen" : "offen";
  if (status === "offen") return gameState;
  const zusage = { ...z, status, geschlossenSpieltag: gewertet + 1 } as const;
  const stand = mitEreignisBuch(gameState, ereignisEintraege(gameState).map((x) => (x.id === e.id ? { ...x, zusage } : x)));
  if (status === "entfallen") return meldeEnde(stand, e, z, status, 0, gewertet, "nicht mehr im Kader");
  const punkte = status === "gehalten" ? z.gehalten : z.gebrochen;
  return meldeEnde(bucheMoral(stand, [z.spielerId], punkte), e, z, status, punkte, gewertet);
}

/**
 * GEBAEUDE-VERSPRECHEN (Teil "gespraech-zwei"): gehalten, sobald das Trainingszentrum die Stufe hat; der Termin kennt die Bauzeit und
 * laeuft ueber den Saisonwechsel weiter (die Zusage zieht dann in die neue Saison um).
 */
function rechneGebaeudeAb(gameState: GameState, alt: EreignisEintrag, z: EreignisZusage, gewertet: number): GameState {
  const saison = aktuelleSaisonId(gameState);
  const gebaeude = z.gebaeude!;
  const e = alt.seasonId === saison ? alt : { ...alt, seasonId: saison };
  const fertig = (gameState.seasonState.teamFacilities?.[e.teamId]?.facilities?.training_center?.level ?? 0) >= gebaeude.zielStufe;
  const imKader = gameState.rosters.some((r) => r.teamId === e.teamId && r.playerId === z.spielerId);
  const rest = gebaeude.fristPos - bauPosition(gameState);
  const status = fertig ? "gehalten" : !imKader ? "entfallen" : rest <= 0 ? "gebrochen" : "offen";
  if (status === "offen" && e === alt) return gameState;
  const zusage: EreignisZusage =
    status === "offen"
      ? { ...z, abSpieltag: 1, bisSpieltag: Math.min(gameState.season.matchdayIds?.length || 20, gewertet + rest) }
      : { ...z, status, geschlossenSpieltag: gewertet + 1 };
  const stand = mitEreignisBuch(gameState, ereignisEintraege(gameState).map((x) => (x.id === e.id ? { ...e, zusage } : x)));
  if (status === "offen") return stand;
  if (status === "entfallen") return meldeEnde(stand, e, zusage, status, 0, gewertet, "nicht mehr im Kader");
  const punkte = status === "gehalten" ? z.gehalten : z.gebrochen;
  return meldeEnde(bucheMoral(stand, [z.spielerId], punkte), e, zusage, status, punkte, gewertet);
}

/** Offene Briefe mit abgelaufener Frist bekommen die Standardantwort; Briefe aus einer alten Saison verfallen ohne Folge. */
function schliesseAbgelaufene(gameState: GameState, saveId: string, naechster: number | null): GameState {
  const saison = aktuelleSaisonId(gameState);
  let stand = gameState;
  for (const e of ereignisEintraege(gameState)) {
    if (!istOffen(e)) continue;
    if (e.seasonId !== saison) {
      const antwort = { optionId: e.standardOptionId ?? "", von: "frist" as const, spieltag: 1, wirkung: [] };
      stand = mitEreignisBuch(stand, ereignisEintraege(stand).map((x) => (x.id === e.id ? { ...x, antwort } : x)));
      continue;
    }
    if (e.fristSpieltage == null || !e.standardOptionId) continue;
    if (naechster != null && naechster - e.spieltag < e.fristSpieltage) continue;
    stand = beantworteEreignis(stand, { eintragId: e.id, optionId: e.standardOptionId, von: "frist", saveId, spieltag: naechster ?? e.spieltag }).gameState;
  }
  return stand;
}

export function ziehEreignisse(gameState: GameState, input: { saveId: string; spieltag: number }): GameState {
  const laenge = gameState.season.matchdayIds?.length || 20;
  if (!ereignisseAktivFuer(gameState) || input.spieltag < 2 || input.spieltag > laenge) return gameState;
  const seasonId = aktuelleSaisonId(gameState);
  let stand = rufeSchicksalAus(gameState, input);
  for (const team of gameState.teams) {
    if (!stand.rosters.some((r) => r.teamId === team.teamId)) continue;
    const aktuell = stand.teams.find((t) => t.teamId === team.teamId)!;
    stand = zieheFuerTeam(stand, { gameState: stand, teamId: team.teamId, saveId: input.saveId, seasonId, spieltag: input.spieltag, halbserie: halbserieVon(input.spieltag, laenge) }, aktuell);
    stand = stelleBestechungsBriefZu(stand, { gameState: stand, teamId: team.teamId, saveId: input.saveId, seasonId, spieltag: input.spieltag, halbserie: halbserieVon(input.spieltag, laenge) }, aktuell, stand.season.matchdayIds?.[input.spieltag - 2]);
    stand = stelleKartenGespraecheZu(stand, { gameState: stand, teamId: team.teamId, saveId: input.saveId, seasonId, spieltag: input.spieltag, halbserie: halbserieVon(input.spieltag, laenge) }, aktuell);
    // SPIELER-TIPP: eigener Brief, belegt keinen Platz. KI-Klubs bekommen keinen, sie werten die Freunde in ihrer Merkliste auf.
    if (antwortRechtVon(stand, aktuell) !== "ki") {
      stand = stelleBriefZu(stand, { gameState: stand, teamId: team.teamId, saveId: input.saveId, seasonId, spieltag: input.spieltag, halbserie: halbserieVon(input.spieltag, laenge) }, "S38", "tipp", aktuell) ?? stand;
    }
    // WORT_ZAEHLT: ein schwaecher gewordener Spieler fragt nach; kein Briefplatz, nur mit echtem Anlass.
    stand = stelleBriefZu(stand, { gameState: stand, teamId: team.teamId, saveId: input.saveId, seasonId, spieltag: input.spieltag, halbserie: halbserieVon(input.spieltag, laenge) }, "S90", "nachtrag", aktuell) ?? stand;
    // GESPRAECH_ZWEI: „Hast du kurz Zeit?“; kein Briefplatz, hoechstens ein offenes Gespraech je Klub.
    stand = stelleBriefZu(stand, { gameState: stand, teamId: team.teamId, saveId: input.saveId, seasonId, spieltag: input.spieltag, halbserie: halbserieVon(input.spieltag, laenge) }, "S91", "nachtrag", aktuell) ?? stand;
    // LISTE_AUFSTAND: wer sich gegen die Transferliste wehrt; kein Briefplatz, hoechstens einer je Klub und Halbserie.
    stand = stelleBriefZu(stand, { gameState: stand, teamId: team.teamId, saveId: input.saveId, seasonId, spieltag: input.spieltag, halbserie: halbserieVon(input.spieltag, laenge) }, "S93", "nachtrag", aktuell) ?? stand;
    // M6 b: „zusammengewachsen“ und der Gegenbericht sind Berichte, sie belegen keinen Brief-Platz.
    stand = erzaehlePaare(stand, { teamId: team.teamId, spieltag: input.spieltag, mensch: antwortRechtVon(stand, aktuell) !== "ki" });
  }
  return stand;
}

/**
 * EINE Stelle fuer den Spieltagsabschluss. `gewertet` ist der gerade abgeschlossene Spieltag (1-basiert), `naechster` der folgende
 * oder `null` am Saisonende. Ohne Stempel dieselbe Referenz.
 */
export function ereignisseNachSpieltag(gameState: GameState, input: { saveId: string; gewertet: number; naechster: number | null }): GameState {
  if (!ereignisseAktivFuer(gameState) || input.gewertet < 1) return gameState;
  let stand = rechneWettenAb(rechneZusagenAb(gameState, input.gewertet), input.gewertet);
  stand = rechneKabineAb(stand, {
    saveId: input.saveId,
    gewertet: input.gewertet,
    spieltag: input.naechster ?? input.gewertet,
    istKi: (teamId) => {
      const team = gameState.teams.find((t) => t.teamId === teamId);
      return !team || antwortRechtVon(gameState, team) === "ki";
    },
  });
  stand = rechneTippsAb(stand, { saveId: input.saveId, gewertet: input.gewertet, spieltag: input.naechster ?? input.gewertet });
  stand = rechneBackstageAb(stand, {
    saveId: input.saveId,
    gewertet: input.gewertet,
    spieltag: input.naechster ?? input.gewertet,
    istKi: (teamId) => {
      const team = gameState.teams.find((t) => t.teamId === teamId);
      return !team || antwortRechtVon(gameState, team) === "ki";
    },
  });
  stand = zahleVorschussZurueck(stand, input.gewertet);
  stand = schliesseAbgelaufene(stand, input.saveId, input.naechster);
  // Erst nach den Fristen: dann steht die (notfalls vorsichtige) Wahl.
  stand = bucheSchicksalNachSpieltag(stand, input.gewertet);
  if (input.naechster != null) stand = pruefeVersprechen(stand, { saveId: input.saveId, spieltag: input.naechster });
  stand = rechneLigaWeltAb(stand, input);
  if (input.naechster != null) stand = ziehEreignisse(stand, { saveId: input.saveId, spieltag: input.naechster });
  else stand = stelleBestechungsBriefeAmEnde(stand, input.saveId, input.gewertet);
  if (input.naechster != null) stand = meldeHeimkehrWuensche(stand, input.naechster, (team) => antwortRechtVon(stand, team) !== "ki");
  return stand;
}

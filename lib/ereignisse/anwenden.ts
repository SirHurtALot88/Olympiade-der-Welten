/**
 * EREIGNISSE: Antworten anwenden. EINE Funktion fuer Mensch, KI und Frist, damit „gezeigt = gebucht“ gilt:
 * die Anzeige liest `wirkungFuer`, die Buchung schreibt genau diese Liste ins Ereignisbuch.
 * Jeder Geldbetrag wird genau einmal gebucht: ein beantworteter Eintrag nimmt keine zweite Antwort an.
 * Wertung und Spielerwerte bleiben unberuehrt (nur Kasse, Moral, Vertrauen, Fans, Transferliste, Zusage, Beziehung, Kapitaen).
 */
import { hebeScoutWissen } from "@/lib/ereignisse/tipp-aussicht";
import { scoutKraftAktivFuer } from "@/lib/resolve/scout-kraft";
import { istReinerKiKlub } from "@/lib/ai/ki-delegierte-transfers";
import { gedaechtnisVon, mitGedaechtnis, mitGelesen } from "@/lib/text/textbausteine";
import { BRUCH_FAKTOR, kiHaeltWort, versprechenAktiv } from "@/lib/morale/versprechen-kern";
import type { GameState } from "@/lib/data/olyDataTypes";
import { BESTECHUNG_WECHSEL_AB } from "@/lib/ereignisse/katalog-bestechung";
import { bucheBestechungsAntwort, bucheWechselwunsch, wirdZumWechselwunsch } from "@/lib/resolve/bestechung-antwort";
import { arenaAktiv } from "@/lib/arena/arena-regel";
import { holeArenaStand } from "@/lib/arena/arena-stand";
import { fanBilanzAddiere, wendeFanGruendeAn } from "@/lib/arena/fan-modell";
import { bucheBeziehungPaar, narbeAbbauen, spielerBeziehungenVon } from "@/lib/beziehungen/spieler-beziehungen";
import { antworteAufPresse } from "@/lib/morale/presse-kern";
import { aktuelleSaisonId, aktuellerSpieltag, ereignisEintraege, mitEreignisBuch } from "@/lib/ereignisse/buch";
import { listbar, verhindertZwischen } from "@/lib/ereignisse/helfer";
import { gehaltsAngebot } from "@/lib/ereignisse/katalog-beschwerde";
import { setzeRolle } from "@/lib/ereignisse/katalog-wort";
import { entscheideKartenStrafe, ungleichesMass } from "@/lib/resolve/karten-strafe-buchung";
import { bucheVersprechen, pruefeZusageAngebot } from "@/lib/morale/versprechen";
import { nimmVonTransferliste, setzeAufTransferliste } from "@/lib/market/transferliste";
import { beendeListenStimmung } from "@/lib/morale/listen-stimmung";
import { listenStimmungAktiv } from "@/lib/morale/listen-stimmung";
import { gebuchteSpieltage } from "@/lib/schatten/auslands-moral";
import { istUnverkaeuflich } from "@/lib/market/unverkaeuflich";
import { merke } from "@/lib/merkliste/merkliste-service";
import { kapitaensWechselStatus, setTeamCaptain } from "@/lib/morale/team-captain-service";
import type { EreignisAntwort, EreignisEintrag, EreignisFolge, EreignisOption } from "@/lib/ereignisse/typen";
import { getMatchdayScoringProgress } from "@/lib/season/season-discipline-schedule";
import { bucheSchicksalWahl } from "@/lib/schicksal/schicksal-takt";
import { legeScoutAuftragAn } from "@/lib/scouting/scout-auftraege";

const rund = (x: number, stellen = 2) => Math.round(x * 10 ** stellen) / 10 ** stellen;

/** GEWOEHNUNG: dieselbe nette Geste an dieselben Personen wirkt beim 2. Mal halb, ab dem 3. Mal ein Viertel (laufende und letzte Saison). */
export function gewoehnungsFaktor(gameState: GameState, eintrag: EreignisEintrag, geste: string | undefined): number {
  if (!geste) return 1;
  const spieler = eintrag.ebene === "spieler" ? eintrag.spielerId : null;
  const vorher = ereignisEintraege(gameState).filter(
    (e) => e.id !== eintrag.id && e.teamId === eintrag.teamId && e.antwort?.geste === geste && (spieler == null || e.spielerId === spieler),
  ).length;
  return vorher === 0 ? 1 : vorher === 1 ? 0.5 : 0.25;
}

/** Die Merkliste gehoert einem Manager: KI-Klubs haben ihre eigene und bekommen hier nichts. */
function fuehrtMensch(gameState: GameState, teamId: string): boolean {
  const modus = gameState.seasonState.teamControlSettings?.[teamId]?.controlMode ?? (gameState.teams.find((t) => t.teamId === teamId)?.humanControlled ? "manual" : "ai");
  return modus === "manual";
}

/** Suchprofil fuer einen Nachfolger: dieselbe Klasse, junge Altersbaender, auch bei anderen Klubs. */
function nachfolgerSuche(gameState: GameState, teamId: string, className: string) {
  return legeScoutAuftragAn(gameState, teamId, { bereich: { art: "offen" }, filter: { auchAndereTeams: true, profil: { klassen: [className], alter: ["u21", "21-23", "24-27"] } } });
}

/** Die Folgen, die eine Antwort HEUTE wirklich haette (nach Gewoehnung; Fans nur mit aktiver Arena). */
export function wirkungFuer(gameState: GameState, eintrag: EreignisEintrag, option: EreignisOption): EreignisFolge[] {
  const faktor = gewoehnungsFaktor(gameState, eintrag, option.geste);
  const mitFans = arenaAktiv(gameState);
  return option.folgen.flatMap<EreignisFolge>((f) => {
    if (f.art === "fans") return mitFans ? [f.prozent > 0 ? { ...f, prozent: rund(f.prozent * faktor, 1) } : f] : [];
    if (f.art === "merken") return fuehrtMensch(gameState, eintrag.teamId) ? [f] : [];
    if (f.art === "scoutWissen") return scoutKraftAktivFuer(gameState) && fuehrtMensch(gameState, eintrag.teamId) ? [f] : [];
    if (f.art === "karte") return [f, ...ungleichesMass(gameState, eintrag.teamId, f)];
    if (f.art === "bestechung") {
      const antwort = { ...f, ab: aktuellerSpieltag(gameState) };
      return wirdZumWechselwunsch(gameState, eintrag.teamId, f, BESTECHUNG_WECHSEL_AB) ? [antwort, { art: "wechselwunsch", spielerId: f.spielerId, wer: f.wer }] : [antwort];
    }
    if (f.art === "beziehung") return spielerBeziehungenVon(gameState) ? [f] : [];
    // Nur wenn ein Suchprofil wirklich angelegt werden kann (Regel an, Platz frei).
    if (f.art === "suchauftrag") return fuehrtMensch(gameState, eintrag.teamId) && nachfolgerSuche(gameState, eintrag.teamId, f.className).ok ? [f] : [];
    // Ohne moeglichen Wechsel faellt auch sein Preis („regel“) weg.
    if ((f.art === "regel" || (f.art === "kapitaen" && f.rolle === "kapitaen")) && !kapitaensWechselStatus(gameState, eintrag.teamId).moeglich) return [];
    if (f.art === "vormerken" && !listbar(gameState, eintrag.teamId, f.spielerId)) return [];
    if (f.art === "moral" && f.punkte > 0) return [{ ...f, punkte: rund(f.punkte * faktor, 1) }];
    return [f];
  });
}

function spielGewertet(gameState: GameState, spieltag: number): boolean {
  const matchdayId = gameState.season.matchdayIds?.[spieltag - 1];
  const stand = matchdayId ? getMatchdayScoringProgress(gameState, matchdayId) : null;
  return !!stand && (stand.d1.scored || stand.d2.scored);
}

/** Welche Spieltage (1-basiert, inklusive) zaehlt eine Zusage, die heute gegeben wird? EINE Frage fuer Buchung und Brief. */
export function zusageFenster(gameState: GameState, spieltage: number, abSpieltag = aktuellerSpieltag(gameState)): { abSpieltag: number; bisSpieltag: number } {
  const laenge = gameState.season.matchdayIds?.length || 20;
  // Ist der laufende Spieltag schon ganz gewertet, beginnt die Zusage erst beim naechsten: alle zugesagten Spieltage muessen noch spielbar sein.
  const matchdayId = gameState.season.matchdayIds?.[abSpieltag - 1];
  const stand = matchdayId ? getMatchdayScoringProgress(gameState, matchdayId) : null;
  const durch = !!stand && (stand.d1.scored || stand.d2.scored) && (!stand.d1.required || stand.d1.scored) && (!stand.d2.required || stand.d2.scored);
  const ab = durch && abSpieltag < laenge ? abSpieltag + 1 : abSpieltag;
  return { abSpieltag: ab, bisSpieltag: Math.min(laenge, ab + spieltage - 1) };
}

/** Fenster der Zusage; wer darin schon verletzt oder gesperrt ist, wird gleich vermerkt (die Sperre wird nach dem Absitzen abgeraeumt). */
function zusageZeitraum(gameState: GameState, teamId: string, f: Extract<EreignisFolge, { art: "zusage" }>, spieltag: number) {
  const fenster = f.nurSpieltag ? { nurSpieltag: f.nurSpieltag, abSpieltag: f.nurSpieltag, bisSpieltag: f.nurSpieltag } : zusageFenster(gameState, f.spieltage, spieltag);
  return { ...fenster, ...(verhindertZwischen(gameState, teamId, f.spielerId, fenster.abSpieltag, fenster.bisSpieltag) ? { verhindert: true } : {}) };
}

export function kostenVon(folgen: EreignisFolge[]): number {
  return folgen.reduce((s, f) => s + (f.art === "kasse" || f.art === "rate" ? f.betrag : 0), 0);
}

/** Kostet eine Antwort mehr, als in der Kasse liegt, ist sie gesperrt (nichts wird auf Pump bezahlt). */
export function istBezahlbar(gameState: GameState, teamId: string, option: EreignisOption): boolean {
  const kosten = kostenVon(option.folgen);
  return option.zwang === true || kosten <= 0 || (gameState.teams.find((t) => t.teamId === teamId)?.cash ?? 0) >= kosten;
}

export function bucheFolgen(gameState: GameState, eintrag: EreignisEintrag, folgen: EreignisFolge[]): GameState {
  let stand = gameState;
  for (const f of folgen) {
    if (f.art === "schicksal") {
      stand = bucheSchicksalWahl(stand, eintrag.teamId, f.schicksalId, f.wahl);
    } else if (f.art === "bestechung") {
      stand = bucheBestechungsAntwort(stand, eintrag.teamId, f);
    } else if (f.art === "wechselwunsch") {
      stand = bucheWechselwunsch(stand, eintrag.teamId, f.spielerId);
    } else if (f.art === "karte") {
      stand = entscheideKartenStrafe(stand, eintrag.teamId, f);
    } else if (f.art === "kasse") {
      stand = { ...stand, teams: stand.teams.map((t) => (t.teamId === eintrag.teamId ? { ...t, cash: rund((t.cash ?? 0) - f.betrag) } : t)) };
    } else if (f.art === "moral") {
      stand = bucheMoral(stand, f.spielerIds, f.punkte);
    } else if (f.art === "vertrauen") {
      const board = stand.seasonState.boardConfidence?.[eintrag.teamId];
      if (board) {
        const value = rund(Math.min(10, Math.max(1, board.value + f.punkte)));
        stand = { ...stand, seasonState: { ...stand.seasonState, boardConfidence: { ...stand.seasonState.boardConfidence, [eintrag.teamId]: { ...board, value } } } };
      }
    } else if (f.art === "fans") {
      const arena = holeArenaStand(stand, eintrag.teamId);
      const w = wendeFanGruendeAn(arena.fanbasis, arena.fanStart ?? arena.fanbasis, [{ id: "ereignis", label: "Ereignis-Briefe", delta: (arena.fanbasis * f.prozent) / 100 }]);
      stand = {
        ...stand,
        seasonState: {
          ...stand.seasonState,
          arena: { ...stand.seasonState.arena, [eintrag.teamId]: { ...arena, fanbasis: Math.round(w.fanbasis), fanBilanz: fanBilanzAddiere(arena.fanBilanz, w.gruende) } },
        },
      };
    } else if (f.art === "beziehung") {
      let beziehungen = spielerBeziehungenVon(stand);
      if (beziehungen) {
        for (const p of f.paare) {
          beziehungen = bucheBeziehungPaar(beziehungen, p.a, p.b, { laufend: p.punkte, ...(p.narbe ? { narbe: p.narbe } : {}) }, { laufend: p.punkte });
          if (p.narbeWeniger) beziehungen = narbeAbbauen(narbeAbbauen(beziehungen, p.a, p.b, p.narbeWeniger), p.b, p.a, p.narbeWeniger);
        }
        stand = { ...stand, seasonState: { ...stand.seasonState, spielerBeziehungen: beziehungen } };
      }
    } else if (f.art === "presse") {
      stand = antworteAufPresse(stand, eintrag.teamId, f.wirkung);
    } else if (f.art === "kapitaen") {
      const imKader = stand.rosters.some((r) => r.teamId === eintrag.teamId && r.playerId === f.spielerId);
      if (imKader && (f.rolle === "vize" || kapitaensWechselStatus(stand, eintrag.teamId).moeglich)) stand = setTeamCaptain(stand, eintrag.teamId, f.spielerId, { rolle: f.rolle });
    } else if (f.art === "rolle") {
      stand = setzeRolle(stand, eintrag.teamId, f.spielerId, f.rolle, f.stern);
    } else if (f.art === "gehalt") {
      stand = setzeGehalt(stand, eintrag.teamId, f.spielerId, f.neu);
    } else if (f.art === "versprechen") {
      const von = fuehrtMensch(stand, eintrag.teamId) ? ("mensch" as const) : ("ki" as const);
      const pruefung = pruefeZusageAngebot(stand, { teamId: eintrag.teamId, playerId: f.spielerId, art: f.versprechen, spieltag: eintrag.spieltag, ausBeschwerde: true });
      if (pruefung.ok) {
        stand = bucheVersprechen(stand, { teamId: eintrag.teamId, plan: pruefung.plan, von, beschwerde: true, ...(von === "ki" ? { haelt: kiHaeltWort(stand, eintrag.teamId, f.spielerId, f.versprechen) } : {}) });
      }
    } else if (f.art === "scoutWissen") {
      stand = hebeScoutWissen(stand, eintrag, f.spielerId, f.ziel);
    } else if (f.art === "merken") {
      const ownerId = stand.seasonState.teamControlSettings?.[eintrag.teamId]?.ownerId ?? null;
      for (const id of f.spielerIds) stand = merke({ gameState: stand, ownerId, art: "spieler", id });
    } else if (f.art === "training") {
      const ids = new Set(f.spielerIds);
      stand = { ...stand, players: stand.players.map((p) => (ids.has(p.id) ? { ...p, trainingMode: f.modus } : p)) };
    } else if (f.art === "zustand") {
      const alle = stand.seasonState.teamFacilities;
      const bestand = alle?.[eintrag.teamId];
      const gebaeude = bestand?.facilities?.[f.facilityId];
      if (alle && bestand && gebaeude) {
        const conditionPct = rund(Math.min(100, Math.max(0, (gebaeude.conditionPct ?? 100) + f.punkte)));
        // Abgesperrt wie ein ausgefallenes Gebaeude: die Reparatur (oder das Saisonende) macht es wieder auf.
        const gesperrt = f.sperren ? { enabled: false, disabledReason: "facility_disabled" } : {};
        const facilities = { ...bestand.facilities, [f.facilityId]: { ...gebaeude, conditionPct, ...gesperrt } };
        stand = { ...stand, seasonState: { ...stand.seasonState, teamFacilities: { ...alle, [eintrag.teamId]: { ...bestand, facilities } } } };
      }
    } else if (f.art === "suchauftrag") {
      const angelegt = nachfolgerSuche(stand, eintrag.teamId, f.className);
      if (angelegt.ok) stand = angelegt.gameState;
    } else if (f.art === "vormerken") {
      stand = setzeAufListe(stand, eintrag, f.spielerId);
    } else if (f.art === "listeRunter") {
      const vertrag = stand.rosters.find((r) => r.teamId === eintrag.teamId && r.playerId === f.spielerId);
      if (vertrag) stand = beendeListenStimmung(nimmVonTransferliste(stand, eintrag.teamId, vertrag.id), eintrag.teamId, f.spielerId);
    }
  }
  return stand;
}

/** Neues Saisongehalt bei gleicher Laufzeit (Gespraech): alle Gehaltsfelder im selben Verhaeltnis. */
function setzeGehalt(gameState: GameState, teamId: string, playerId: string, neu: number): GameState {
  return {
    ...gameState,
    rosters: gameState.rosters.map((r) => {
      if (r.teamId !== teamId || r.playerId !== playerId) return r;
      // Ein Gespraech senkt nie ein Gehalt.
      if (neu <= r.salary) return r;
      const faktor = r.salary > 0 ? neu / r.salary : 1;
      return {
        ...r,
        salary: neu,
        // Gestaffelter Vertrag: das vereinbarte Durchschnittsgehalt waechst im selben Verhaeltnis, nicht auf die Rate dieses Jahres.
        negotiatedAnnualSalary: r.negotiatedAnnualSalary != null ? rund(r.negotiatedAnnualSalary * faktor) : neu,
        ...(r.yearlySalarySchedule ? { yearlySalarySchedule: r.yearlySalarySchedule.map((j) => ({ ...j, salary: rund(j.salary * faktor) })) } : {}),
      };
    }),
  };
}

/** Geht das, was die Antwort verspricht oder zahlt, HEUTE noch? Sonst der Grund. */
function nichtMehrMoeglich(gameState: GameState, eintrag: EreignisEintrag, folgen: EreignisFolge[]): string | null {
  for (const f of folgen) {
    if (f.art === "gehalt" && gameState.rosters.find((r) => r.teamId === eintrag.teamId && r.playerId === f.spielerId)?.salary !== f.alt) {
      return "Sein Gehalt hat sich inzwischen geändert.";
    }
    if (f.art === "gehalt" && gehaltsAngebot(gameState, eintrag.teamId, f.alt, f.neu) == null) return "Dafür gibt es gerade kein Geld frei.";
    if (f.art === "versprechen") {
      const p = pruefeZusageAngebot(gameState, { teamId: eintrag.teamId, playerId: f.spielerId, art: f.versprechen, spieltag: eintrag.spieltag, ausBeschwerde: true });
      if (!p.ok) return p.grund;
    }
  }
  return null;
}

/** Schreibt Punkte auf den gespeicherten Moralwert; Spieler ohne Zeile bekommen sie beim naechsten Spieltag aus dem Buch. */
export function bucheMoral(gameState: GameState, spielerIds: string[], punkte: number): GameState {
  const ids = new Set(spielerIds);
  if (!gameState.playerMoraleState?.some((m) => ids.has(m.playerId))) return gameState;
  return {
    ...gameState,
    playerMoraleState: gameState.playerMoraleState.map((m) =>
      ids.has(m.playerId) ? { ...m, morale: rund(Math.min(100, Math.max(0, m.morale + punkte)), 1), ereignisPunkte: rund((m.ereignisPunkte ?? 0) + punkte, 1) } : m,
    ),
  };
}

/**
 * Folge „vormerken“ (der Name steht in alten Ereignisbuechern): setzt den Spieler wirklich auf die Transferliste. Wie er das aufnimmt, steht schon
 * in diesem Brief, deshalb haelt die Liste dazu einen Eintrag ohne eigene Moral-Punkte fest und bucht keine zweite Reaktion.
 */
function setzeAufListe(gameState: GameState, eintrag: EreignisEintrag, playerId: string): GameState {
  const vertrag = gameState.rosters.find((r) => r.teamId === eintrag.teamId && r.playerId === playerId);
  if (!vertrag) return gameState;
  const ergebnis = setzeAufTransferliste(gameState, { teamId: eintrag.teamId, activePlayerId: vertrag.id, quelle: istReinerKiKlub(gameState, eintrag.teamId) ? "ki" : "mensch" });
  if (!ergebnis.ok) return gameState;
  const stand = ergebnis.gameState;
  if (!listenStimmungAktiv(stand)) return stand;
  const andere = (stand.seasonState.listenStimmungen ?? []).filter((e) => e.teamId !== eintrag.teamId || e.playerId !== playerId);
  const ohnePunkte = { teamId: eintrag.teamId, playerId, seasonId: stand.season.id, ab: gebuchteSpieltage(stand), weg: null, art: "gelassen" as const, punkte: 0, warum: "im Brief besprochen" };
  return { ...stand, seasonState: { ...stand.seasonState, listenStimmungen: [...andere, ohnePunkte] } };
}

export type BeantwortenErgebnis = { ok: true; gameState: GameState } | { ok: false; fehler: string; gameState: GameState };

/**
 * VERSPRECHEN, DIE ZAEHLEN (M8): ein Bruch kostet mindestens doppelt so viel, wie die Antwort sofort an Moral gebracht hat. Ein KI-Klub
 * haelt sein Wort nach Charakter. Ohne die Regel nichts.
 */
function wortGewicht(gameState: GameState, teamId: string, zusage: Extract<EreignisFolge, { art: "zusage" }>, wirkung: EreignisFolge[], von: EreignisAntwort["von"]) {
  if (!versprechenAktiv(gameState)) return null;
  const sofort = wirkung.reduce((s, f) => (f.art === "moral" && f.punkte > 0 && f.spielerIds.includes(zusage.spielerId) ? s + f.punkte : s), 0);
  const team = gameState.teams.find((t) => t.teamId === teamId);
  const settings = gameState.seasonState.teamControlSettings?.[teamId];
  const ki = von === "ki" && (settings?.controlMode ?? (team?.humanControlled ? "manual" : "ai")) !== "manual";
  return {
    gebrochen: Math.min(zusage.gebrochen, -BRUCH_FAKTOR * sofort),
    ...(ki ? { haelt: kiHaeltWort(gameState, teamId, zusage.spielerId, zusage.art) } : {}),
  };
}

/** Die Gehaltsantwort mit dem Betrag vom Tisch; `null` = ausserhalb von heute bis Wunsch. */
function mitVerhandeltemGehalt(option: EreignisOption, betrag: number): EreignisOption | null {
  const f = option.folgen.find((x) => x.art === "gehalt");
  if (f?.art !== "gehalt" || !(betrag > f.alt) || betrag > f.neu + 0.005) return null;
  const c = (x: number) => `${x.toLocaleString("de-DE", { maximumFractionDigits: 2 })} C`;
  return {
    ...option,
    label: "Gehalt verhandelt",
    detail: `Ihr habt euch auf ${c(betrag)} je Saison geeinigt. Der Vertrag läuft weiter wie bisher.`,
    folgen: option.folgen.map((x) => (x === f ? { ...f, neu: betrag, satz: `Gehalt ${c(f.alt)} auf ${c(betrag)}` } : x)),
  };
}

function ohneEinigung(option: EreignisOption): EreignisOption {
  const { satz: _satz, reaktion: _reaktion, reaktionGeplatzt, ...rest } = option;
  return { ...rest, label: "Keine Einigung", detail: "Er ist vom Tisch aufgestanden.", ...(reaktionGeplatzt ? { reaktion: reaktionGeplatzt } : {}) };
}

export function beantworteEreignis(
  gameState: GameState,
  input: {
    eintragId: string;
    optionId: string;
    von: EreignisAntwort["von"];
    saveId: string;
    spieltag?: number;
    /** Am Tisch ausgehandeltes Gehalt (`spieler-tisch-gehalt.ts`), zwischen heute und seinem Wunsch. */
    verhandelt?: number;
    /** Die Verhandlung am Tisch ist geplatzt: wirkt wie „nein“, heisst aber so. */
    geplatzt?: boolean;
  },
): BeantwortenErgebnis {
  const eintraege = ereignisEintraege(gameState);
  const eintrag = eintraege.find((e) => e.id === input.eintragId);
  if (!eintrag) return { ok: false, fehler: "Diesen Brief gibt es nicht.", gameState };
  if (eintrag.antwort) return { ok: false, fehler: "Der Brief ist schon beantwortet.", gameState };
  if (eintrag.seasonId !== aktuelleSaisonId(gameState)) return { ok: false, fehler: "Der Brief stammt aus einer früheren Saison.", gameState };
  const vorlage = eintrag.optionen?.find((o) => o.id === input.optionId);
  if (!vorlage) return { ok: false, fehler: "Diese Antwort gibt es nicht.", gameState };
  const option = input.geplatzt ? ohneEinigung(vorlage) : input.verhandelt != null ? mitVerhandeltemGehalt(vorlage, input.verhandelt) : vorlage;
  if (!option) return { ok: false, fehler: "Dieser Betrag passt nicht.", gameState };
  if (!istBezahlbar(gameState, eintrag.teamId, option)) return { ok: false, fehler: "Dafür reicht die Kasse nicht.", gameState };

  const spieltag = input.spieltag ?? aktuellerSpieltag(gameState);
  // Auf ein Spiel, das schon gewertet ist, kann niemand mehr setzen.
  if (option.folgen.some((f) => f.art === "duellwette" && spielGewertet(gameState, f.spieltag))) {
    return { ok: false, fehler: "Das Spiel ist schon gelaufen.", gameState };
  }
  const wirkung = wirkungFuer(gameState, eintrag, option);
  const gesperrt = nichtMehrMoeglich(gameState, eintrag, wirkung);
  if (gesperrt) return { ok: false, fehler: gesperrt, gameState };
  const zusageFolge = wirkung.find((f) => f.art === "zusage");
  // Die Merkliste ("holen" mit Ziel Angebot) ist kein Wort: ihr Abzug wird nicht verdoppelt (M6).
  const nurWunsch = zusageFolge?.art === "zusage" && zusageFolge.kabine?.art === "holen" && zusageFolge.kabine.ziel === "angebot";
  const wort = zusageFolge?.art === "zusage" && !nurWunsch ? wortGewicht(gameState, eintrag.teamId, zusageFolge, wirkung, input.von) : null;
  const wetteFolge = wirkung.find((f) => f.art === "wette");
  const beantwortet: EreignisEintrag = {
    ...eintrag,
    // Gezeigt = gebucht: am Brief steht, was wirklich herauskam.
    ...(option !== vorlage ? { optionen: eintrag.optionen?.map((o) => (o === vorlage ? option : o)) } : {}),
    ...(wetteFolge && wetteFolge.art === "wette" ? { wette: { ...wetteFolge.wette, status: "offen" as const } } : {}),
    // Gezeigt = gebucht: am beantworteten Brief steht derselbe Wortbruch-Betrag wie in der Zusage.
    antwort: { optionId: option.id, von: input.von, spieltag, wirkung: wort ? wirkung.map((f) => (f === zusageFolge ? { ...f, gebrochen: wort.gebrochen } : f)) : wirkung, ...(option.geste ? { geste: option.geste } : {}) },
    ...(zusageFolge && zusageFolge.art === "zusage"
      ? {
          zusage: {
            spielerId: zusageFolge.spielerId,
            einsaetze: zusageFolge.einsaetze,
            spieltage: zusageFolge.spieltage,
            gehalten: zusageFolge.gehalten,
            gebrochen: zusageFolge.gebrochen,
            ...wort,
            ...(zusageFolge.bedingung ? { bedingung: zusageFolge.bedingung } : {}),
            ...(zusageFolge.verloren != null ? { verloren: zusageFolge.verloren } : {}),
            ...(zusageFolge.kabine ? { kabine: zusageFolge.kabine } : {}),
            ...(zusageFolge.disziplinId ? { disziplinId: zusageFolge.disziplinId, disziplinName: zusageFolge.disziplinName } : {}),
            ...zusageZeitraum(gameState, eintrag.teamId, zusageFolge, spieltag),
            status: "offen" as const,
            stand: 0,
          },
        }
      : {}),
  };
  const gebucht = bucheFolgen(gameState, eintrag, wirkung);
  // Aus dem GEBUCHTEN Buch: ein Versprechen aus dem Gespraech hat dort schon seinen eigenen Eintrag.
  let fertig = mitEreignisBuch(gebucht, ereignisEintraege(gebucht).map((e) => (e.id === eintrag.id ? { ...beantwortet, ...(e.tipp ? { tipp: e.tipp } : {}) } : e)));
  // TEXTBAUSTEINE: die Reaktion gilt erst als gelesen, wenn ein Mensch sie durch seine Wahl zu sehen bekommt.
  if (input.von === "mensch" && option.reaktion) fertig = mitGedaechtnis(fertig, eintrag.teamId, mitGelesen(gedaechtnisVon(fertig, eintrag.teamId), [option.reaktion.id]));
  return { ok: true, gameState: fertig };
}

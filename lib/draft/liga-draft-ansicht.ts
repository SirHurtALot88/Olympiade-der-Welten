/**
 * LIGA-DRAFT — die Lesesicht fuer die Seite (Draft-Neubau, Stufe Kern, 18.11.). Eine Funktion, ein JSON:
 * `baueLigaDraftAnsicht`. Die Seite (Mockup public/mockups/draft-modern-18-11.html) liest ausschliesslich diese Sicht
 * plus das Brett aus `/api/transfermarkt/free-agents` (dort sitzt der Scouting-Nebel, `baueSpielerSicht`).
 *
 * NEBEL: Diese Sicht traegt nur, was der Betrachter sehen darf — Name, Klasse, Rasse, Marktwert/Abloese, Gehalt und (bei gebuchten
 * Picks) die vier Bereichswerte so, wie er sie kennt (Zahl oder Scouting-Spanne). Keine Eignung, keinen KI-Nutzwert. Die Top 3 verraten nur die
 * Reihenfolge der KI (Konzept Frage 3/4: als Marktsignal gewollt). Werte zu einem Spieler holt die Seite aus dem Brett
 * (genebelt je Betrachter-Team). Die Wunschliste eines Menschen ist privat: fuer Menschen gibt es keine Top 3.
 *
 * KOSTEN: eine KI-Bewertung kostet ~0,1 s (Planrahmen ueber den ganzen Pool). Die Sicht bewertet nur den Zug jetzt plus
 * `vorschau` Folgezuege (Standard 6 = „Danach am Zug“ im Mockup) und merkt sich das Ergebnis je Draft-Stand.
 * „gefragt“ zaehlt deshalb ueber diese Teams, nicht ueber alle 32.
 */
import { draftGeldLageFuer, type GeldLage } from "@/lib/finance/liga-geld";
import { mitZielwertSpeicher, neuerZielwertSpeicher, preisWertFuer, type ZielwertSpeicher } from "@/lib/marktwert/marktwert-spielstand";
import { mitPreisMerker } from "@/lib/foundation/rechen-merker";
import { draftAbgesagteSpieler } from "@/lib/draft/draft-verhandlung";
import { entwicklungsplaetzeAnzahl } from "@/lib/foundation/entwicklungsplaetze-kader";
import { getPlayerPortraitBrowserUrl } from "@/lib/data/mediaAssets";
import type { GameState, LigaDraftEintrag, LigaDraftWunschHalt, LigaDraftWunschSperre, LigaDraftZustand, Player } from "@/lib/data/olyDataTypes";
import { wunschLaeuft, wunschReihenfolge } from "@/lib/draft/wunsch-reihenfolge";
import { autoDraftPlanFuer, bewerteKiPick, freieSpieler, standFuerAnzeige, type LigaDraftPickGrund } from "@/lib/draft/liga-draft-ki";
import { darfAuslassen, kaderStaerkeFuerReihenfolge, naechsteZuege, wartetAufStartWahl, werIstDran } from "@/lib/draft/liga-draft-modell";
import { nichtsLeistbar, pflichtReserve } from "@/lib/draft/liga-draft-dienst";
import { gehaltskurveNormFuer } from "@/lib/contracts/gehaltskurve";
import { draftGehaltFuer } from "@/lib/draft/draft-gehalt";
import { draftGehaltSpanneNachPick, draftGehaltSpanneVon } from "@/lib/draft/draft-gehalt-anzeige";
import { gehaltsbudgetNachDraft } from "@/lib/finance/draft-gehalt-boden-ansicht";
import { abloeseGrenze, kaufRahmen } from "@/lib/finance/vorstand-budgetfreigabe";
import { apronKontext, type ApronKontext } from "@/lib/market/apron-warnung";
import { MINDESTKADER_AUSNAHME_MW_MAX, mindestkaderAusnahmeAktivFuer, mindestkaderZielFuer } from "@/lib/resolve/mindestkader-ausnahme";
import { baueDraftBudgetAnsicht, type LigaDraftBudgetAnsicht } from "@/lib/draft/liga-draft-budget";
import { anzeigeBudgetStand, draftKasseAus, type DraftKasse } from "@/lib/finance/draft-kassen-anzeige";
import { NULA_PLAYER_ID, NULA_TEAM_ID } from "@/lib/foundation/ensure-nula-on-project-suicide";
import { isScoutingNebelAus } from "@/lib/market/transfermarkt-nebel-einstellung";
import { scoutPlanKurzFuer } from "@/lib/scouting/scout-plan-ansicht";
import { scoutNurSpannen, scoutSichtFuer, scoutWissenProzentFuer } from "@/lib/scouting/scout-sicht";
import type { Spanne, SpannenAchse } from "@/lib/scouting/scout-spanne";

export type LigaDraftSpielerKarte = {
  playerId: string;
  name: string;
  className: string | null;
  race: string | null;
  /** Abloese = Marktwert, exakt. */
  marktwert: number;
  /** Gehaltsforderung, exakt; wo der Betrachter nur eine Spanne kennt (Stempel `draftGehaltSpanne`), deren unterer Rand. */
  gehalt: number;
  /** Portrait, falls der Spieler eines hat (gebuchte Picks stehen nicht mehr im Brett-Feed). */
  portraitUrl?: string | null;
  /**
   * POW/SPE/MEN/SOC, wie der Betrachter sie kennt: exakt (eigener Kader, Stand ohne Spannen) oder als Scouting-Spanne. Nur bei
   * gebuchten Picks (Verlauf, Sonder-Pick) — sie stehen nicht mehr im Brett. 23.12.: ersetzt die alten Buchstaben-Gruppen.
   */
  achsen?: Partial<Record<SpannenAchse, Spanne>> | null;
};

/** Verlaufszeile der Sicht. `sonderregel` gibt es nur beim Maskottchen-Pick (`LigaDraftAnsicht.sonderPick`). */
export type LigaDraftVerlaufEintrag = Omit<LigaDraftEintrag, "top3" | "quelle"> & {
  top3: string[] | null;
  quelle: LigaDraftEintrag["quelle"] | "sonderregel";
  /** Nur bei fremden Picks mit Stempel `draftGehaltSpanne`: dann ist `gehalt` bloß der untere Rand. */
  gehaltSpanne?: { von: number; bis: number; exakt: boolean } | null;
};

/**
 * Sonderregel „Maskottchen“ (Chris 07.12.): Nula wird fuer P-S schon VOR dem Draft gekauft (`ensure-nula-on-project-suicide`).
 * In der Anzeige ist sie deshalb IMMER Pick #1 der Runde 1 (P-S pickt dort „doppelt“). Nur Sicht: der gespeicherte Verlauf,
 * `stand` (= `erwarteteNr`) und die Draft-Logik bleiben unberuehrt. Gibt es sie nicht (kein P-S, kein Nula bei P-S aus
 * dieser Saison), ist das Ergebnis `null`.
 */
export function nulaSonderPickFuer(gameState: GameState, draft: LigaDraftZustand): LigaDraftVerlaufEintrag | null {
  if (!draft.teams[NULA_TEAM_ID]) return null;
  if (draft.verlauf.some((eintrag) => eintrag.playerId === NULA_PLAYER_ID)) return null;
  const eintrag = gameState.rosters.find((roster) => roster.playerId === NULA_PLAYER_ID);
  if (!eintrag || eintrag.teamId !== NULA_TEAM_ID || eintrag.joinedSeasonId !== draft.saisonId) return null;
  const spieler = gameState.players.find((s) => s.id === NULA_PLAYER_ID);
  return {
    nr: 0,
    pickNr: 1,
    runde: 1,
    platz: 1,
    teamId: NULA_TEAM_ID,
    art: "pick",
    playerId: NULA_PLAYER_ID,
    quelle: "sonderregel",
    abloese: eintrag.purchasePrice ?? spieler?.marketValue ?? 0,
    gehalt: eintrag.salary ?? 0,
    transferId: null,
    top3: null,
    grund: "maskottchen",
    zeit: draft.erstelltAm,
  };
}

export type LigaDraftZugAnsicht = {
  teamId: string;
  runde: number;
  platz: number;
  art: "ki" | "mensch";
  automatisch: boolean;
  ownerId: string | null;
  /** Top 3 der KI fuer diesen Zug, Rang 1 zuerst (nur KI und Auto-Pick; Menschen: `null`). Die KI nimmt Rang 1. */
  top3: string[] | null;
  /** Anzeige-Grund je Top-3-Karte (gleiche Reihenfolge wie `top3`). */
  top3Gruende: LigaDraftPickGrund[] | null;
  /** Was die KI tun wuerde: kaufen oder aufhoeren (`null` bei Menschen). */
  absicht: "pick" | "aufhoeren" | null;
};

export type LigaDraftTeamAnsicht = {
  teamId: string;
  name: string;
  kuerzel: string;
  art: "ki" | "mensch";
  ownerId: string | null;
  autoPick: boolean;
  status: "aktiv" | "fertig" | "nachzug";
  fertigGrund: string | null;
  picks: number;
  auslassungen: number;
  kader: number;
  kasse: number;
  /** Ø der besten sechs je Disziplin ueber alle Disziplinen (Reihenfolge-Kriterium). */
  kaderStaerke: number;
  /** Summe der Abloesen (Marktwerte) aller Picks dieses Teams im Draft. Marktwerte sind immer exakt sichtbar (kein Nebel). */
  abloeseSumme: number;
  /** Summe der Gehaelter (Jahresgehalt) der Draft-Picks; bei fremden Teams mit Stempel `draftGehaltSpanne` nur der untere Rand. */
  gehaltSumme: number;
  /** Nur dann gesetzt: die Summe der Gehaltsspannen der Picks (fremdes Team). */
  gehaltSpanne?: { von: number; bis: number; exakt: boolean } | null;
  /** Marktwert des aktuellen Kaders (Summe ueber `rosters`). */
  kaderMarktwert: number;
  /** Startwahl des Menschen (`offen` | `spielen` | `selbst`); `null` bei KI und aelteren Drafts. */
  startWahl: "offen" | "spielen" | "selbst" | null;
};

export type LigaDraftAnsicht = {
  saveId: string;
  status: LigaDraftZustand["status"];
  regeln: LigaDraftZustand["regeln"];
  /** Nachwuchsplaetze zusaetzlich zu `regeln.maxPicksJeTeam` (0 oder 2, bis 23 Jahre). Nur Anzeige: im Draft selbst gilt das Pick-Limit. */
  entwicklungsPlaetze?: number;
  runde: number;
  /** Zahl der gebuchten Picks (ohne Auslassen/Ausstieg). */
  picks: number;
  /** Sonderregel-Pick #1 (Nula fuer P-S), nur in der Anzeige; sonst `null`. Nicht Teil von `verlauf`/`stand`. */
  sonderPick: LigaDraftVerlaufEintrag | null;
  /** 1, wenn `sonderPick` gesetzt ist: Anzeige-Nummern („Pick X“, `pickNr` im Verlauf) sind um eins versetzt; sonst 0. `picks`/`stand` bleiben echte Zaehler. */
  anzeigeVersatz: 0 | 1;
  /** Laenge des Verlaufs — als `erwarteteNr` an jede POST-Aktion zurueckgeben (Schutz vor Doppelklick/Wettlauf). */
  stand: number;
  /** Normierung der Gehaltskurve im Serverstand (1 ohne Kurve); die Seite rechnet damit die Gehaelter des Bretts (`draftGehaltFuer`). */
  gehaltNorm: number;
  amZug: LigaDraftZugAnsicht | null;
  /** Der Draft steht bei Pick 1, bis jeder Mensch „Draft spielen“ oder „Selbst kaufen“ gewaehlt hat (19.11.). */
  wartetAufStart: boolean;
  /** Wartet der Draft auf einen Menschen (kein Auto-Pick)? */
  wartetAufMensch: boolean;
  /** Kette der laufenden Runde in Pick-Reihenfolge. */
  kette: Array<{ teamId: string; platz: number; erledigt: boolean; amZug: boolean }>;
  /** Der Zug jetzt plus die Folgezuege (`vorschau`). */
  naechste: LigaDraftZugAnsicht[];
  /** `vorschauSpaeter`: einige Top 3 fehlen noch oder sind vom Stand davor, die Seite holt sie nach. */
  vorschauOffen?: boolean;
  /** Spieler-ID -> wie viele der angezeigten KI-Zuege ihn in den Top 3 haben. */
  gefragt: Record<string, number>;
  teams: LigaDraftTeamAnsicht[];
  /** Die letzten `verlaufLimit` Eintraege (neueste zuletzt); die Pick-Tafel nimmt `verlaufLimit: 0` = alle. */
  verlauf: LigaDraftVerlaufEintrag[];
  /** Karten fuer alle Spieler, die in `naechste`/`verlauf`/`mein` vorkommen. */
  spieler: Record<string, LigaDraftSpielerKarte>;
  /**
   * Sicht des Betrachter-Teams (falls angegeben und im Draft). PRIVAT: die Route setzt `betrachterTeamId` nur fuer ein
   * Team, fuer das der Aufrufer das Schreibrecht `draft_pick` hat — sonst `null`.
   */
  mein: null | {
    teamId: string;
    art: "ki" | "mensch";
    status: "aktiv" | "fertig" | "nachzug";
    autoPick: boolean;
    amZug: boolean;
    /**
     * Der naechste eigene Zug (`platz` ohne den Anzeige-Versatz, s. `rundePick`); `null`, wenn das Team nicht mehr in der Reihenfolge
     * steht. Haiku-Lauf 23.12.: „R1-P2“ (Stand des Drafts) wurde als eigener Pick gelesen, dabei zog der Mensch erst an Stelle 32.
     */
    naechsterZug?: { runde: number; platz: number } | null;
    /** Darf jetzt picken (am Zug ohne Auto-Pick, oder im Nachzug nach dem geordneten Teil). */
    darfPicken: boolean;
    /** Am Zug ohne Auto-Pick UND die restlichen Runden reichen nach dem Auslassen noch bis zum Mindestkader. */
    darfAuslassen: boolean;
    /** Ab dem Mindestkader, darunter nur wenn nichts mehr leistbar ist. */
    darfFertig: boolean;
    darfUeberspringen: boolean;
    kader: number;
    kasse: number;
    /**
     * Was der Vorstand fuer Abloesen JETZT freigibt (07.12., Chris: „das angezeigte budget stimmt also nicht mit dem vereinbarten
     * ueberein“): min(Kasse, freie Vorstands-Freigabe). Unter dem Pflichtkader gilt die Kasse (dort sperrt der Vorstand nie). Dieselbe
     * Rechnung wie die harte Sperre im Kaufweg (`kaufRahmen`/`pruefeKaufGegenRahmen`): gezeigt = gebucht.
     */
    freigabeAbloese: number;
    /** Freier Transfertopf des Vorstands, dieselbe Zahl wie „Transfer“ in der Kopfzeile. `null`: der Vorstand deckelt nicht. */
    transferFrei: number | null;
    /** Transferbudget, das der Auto-Draft fuer spaetere Kaeufe liegen laesst (Stempel `draftRestgeld`); weniger, wenn der Mindestkader mehr braucht. `null`: Regel aus. */
    autoDraftRest: number | null;
    /** Was `maxAbloese` gerade begrenzt: unter dem Pflichtkader nur die Kasse (samt Reserve), danach auch der Transfertopf. */
    abloeseGrenzeArt: "kasse" | "topf";
    pflichtKader: number;
    /** Freies Jahresgehalt laut Vorstands-Freigabe (Infinity-frei: ohne Deckel = null). */
    freigabeGehalt: number | null;
    /** Bis zu diesem Marktwert sperrt das Gehalt nicht (Mindestkader-Ausnahme, Kasse muss Ablöse + Gehalt tragen); `null` = keine Ausnahme. */
    gehaltAusnahmeBisMw: number | null;
    /**
     * Die zwei Toepfe des Vorstands und der Regler „Transfer ↔ Gehalt“ (Chris 19.12.): dieselben Zahlen wie die Finanzseite
     * (`berechneVorstandBudgetStand`), geschrieben ueber `POST /api/finance/vorstand` (Aktion `umschichten`). `null`: kein Deckel
     * (Saison 1 ohne Stempel `toepfeS1`) — dann gibt es nichts zu verschieben. Anders als `freigabeGehalt` zeigt es den Topf auch unter
     * dem Pflichtkader (dort sperrt der Vorstand nie, die Toepfe gibt es trotzdem).
     */
    budget: LigaDraftBudgetAnsicht | null;
    /** Gehaltstopf des Vorstands (19.12., Chris: „wie viel Gehalt noch frei ist“): Jahresgehalt gesamt, schon vergeben, frei. Auch in Saison 1 gerechnet (dort sperrt er nicht). */
    gehaltTopf: { gesamt: number; ausgegeben: number; frei: number; gedeckelt: boolean };
    /** Startdraft mit EINER Kasse fuer Abloesen und Gehalt ueber dem Sockel (sonst `null`), s. `draft-kassen-anzeige`. */
    gemeinsameKasse: DraftKasse | null;
    /** DRAFT_GEHALT_BODEN (22.12.): Gehaltsbudget, das nach dem Draft gilt (mindestens die Gehaelter von heute); `null`, wenn die Regel nicht gilt. */
    gehaltNachDraft?: number | null;
    /** Stand für die Apron-Warnung (Linien im Draft mindestens am Referenzgehalt); `null` ohne Linien. */
    apron: ApronKontext | null;
    /** „Geld in der Liga“ (24.12.): Gehalt, tragbar, empfohlen, geschätzte Linien; `null` außerhalb des Startdrafts. */
    geld: GeldLage | null;
    /** Reserve fuer die noch fehlenden Pflichtplaetze (billigste freie Spieler) nach einem Pick. */
    pflichtReserve: number;
    /** Hoechstens so viel Abloese fuer diesen Pick (Kasse − Pflichtreserve; unter dem Minimum bleibt der billigste immer). */
    maxAbloese: number;
    /** Vorschlag des eigenen GM (Top 3 der KI-Bewertung fuer dieses Team) — nur fuer den Betrachter selbst. */
    vorschlag: string[];
    /** Merkliste in der eigenen Reihenfolge und der Stand des Drafts am Stück (24.12.). */
    wunschliste: {
      reihenfolge: string[];
      /** Je gemerktem Spieler: Alter, Stärke und Potenzial wie in der Scout-Mappe. */
      werte: Record<string, ReturnType<typeof scoutPlanKurzFuer>>;
      lauf: null | {
        an: boolean;
        ab: number;
        bis: number | null;
        halt: LigaDraftWunschHalt | null;
        uebersprungen: Array<{ playerId: string; grund: LigaDraftWunschSperre }>;
        picks: Array<{ playerId: string; abloese: number | null; gehalt: number | null; laufzeit: number | null }>;
      };
    };
    /**
     * Wunsch-Kadergroesse (Opt, 19.11.): `playerOpt` der GM-Identitaet des Teams (dieselbe Quelle wie die KI-Kaderplanung),
     * sonst `rosterOptTarget` des Teams; zwischen Mindestkader und Hoechstzahl begrenzt. Eine Vorstandsvorgabe gibt es nicht
     * mehr (das Board-Ziel „Kader-Optimum“ wurde entfernt, `team-season-objectives-service.ts`). `null`: keine Angabe.
     */
    kaderOpt: number | null;
    /** Eigene Startwahl (`null`: keine Wahl noetig oder KI). */
    startWahl: "offen" | "spielen" | "selbst" | null;
    /** Picks bis zum eigenen Zug (0 = jetzt; `null` = nicht in der Reihenfolge). Ueber die Rundengrenze nach heutigem Stand geschaetzt. */
    picksBisZug: number | null;
    /** Erfragte Preise (Spieler-ID -> genaue Ablöse): diese zeigt das Brett dem eigenen Team genau, alles andere bleibt Spanne. */
    preisAuskunft: Record<string, number>;
    /** DRAFT_VERHANDLUNG: Spieler, die nach einer Absage erst beim naechsten eigenen Pick wieder ansprechbar sind. */
    abgesagt: string[];
  };
};

type KiCacheWert = { top: string[]; gruende: LigaDraftPickGrund[]; absicht: "pick" | "aufhoeren" };
const kiCache = new Map<string, KiCacheWert>();
const KI_CACHE_MAX = 256;

/**
 * Die Werte der Wunschliste sind über alle Spieler zu rechnen (rund eine Viertelsekunde) und ändern sich im Draft nicht: je Spieler gemerkt,
 * neu erst, wenn das Team mehr über ihn weiß oder der Nebel umgestellt wird.
 */
const KURZ_CACHE = new Map<string, ReturnType<typeof scoutPlanKurzFuer>>();

function wunschWerte(gameState: GameState, saveId: string, teamId: string, ids: readonly string[]) {
  const werte: Record<string, ReturnType<typeof scoutPlanKurzFuer>> = {};
  for (const id of ids) {
    const schluessel = `${saveId}|${gameState.season.id}|${teamId}|${id}|${scoutWissenProzentFuer(gameState, teamId, id)}|${isScoutingNebelAus(gameState)}`;
    let wert = KURZ_CACHE.get(schluessel);
    if (!wert) {
      const player = gameState.players.find((p) => p.id === id);
      if (!player) continue;
      if (KURZ_CACHE.size >= 2000) KURZ_CACHE.clear();
      KURZ_CACHE.set(schluessel, (wert = scoutPlanKurzFuer(gameState, teamId, player)));
    }
    werte[id] = wert;
  }
  return werte;
}

/** Letzte gerechnete Top 3 je Team, nur als Platzhalter in der sofortigen Sicht (`vorschauSpaeter`). */
const kiZuletzt = new Map<string, KiCacheWert>();

const kiSchluessel = (saveId: string, draft: LigaDraftZustand, teamId: string) => `${saveId}|${draft.verlauf.length}|${draft.aktualisiertAm}|${teamId}`;
const zuletztSchluessel = (saveId: string, draft: LigaDraftZustand, teamId: string) => `${saveId}|${draft.saisonId}|${teamId}`;

function kiBewertungGemerkt(
  gameState: GameState,
  saveId: string,
  draft: LigaDraftZustand,
  teamId: string,
  pool: ReturnType<typeof freieSpieler>,
  zielwerte: ZielwertSpeicher,
): KiCacheWert {
  const schluessel = kiSchluessel(saveId, draft, teamId);
  const gemerkt = kiCache.get(schluessel);
  if (gemerkt) return gemerkt;
  // Dieselben Merker wie beim KI-Pick: alle Teams bewerten denselben Stand, die Werte sind gleich, nur schneller.
  const bewertung = mitPreisMerker(() => mitZielwertSpeicher(() => bewerteKiPick({ gameState, saveId, draft, teamId, topN: 3, freiePool: pool }), zielwerte));
  const wert: KiCacheWert = {
    top: bewertung.top.map((eintrag) => eintrag.playerId),
    gruende: bewertung.top.map((eintrag) => eintrag.grund),
    absicht: bewertung.kind === "buy" ? "pick" : "aufhoeren",
  };
  if (kiCache.size >= KI_CACHE_MAX) kiCache.delete(kiCache.keys().next().value as string);
  kiCache.set(schluessel, wert);
  kiZuletzt.delete(zuletztSchluessel(saveId, draft, teamId));
  if (kiZuletzt.size >= KI_CACHE_MAX) kiZuletzt.delete(kiZuletzt.keys().next().value as string);
  kiZuletzt.set(zuletztSchluessel(saveId, draft, teamId), wert);
  return wert;
}

/**
 * Rechnet die Top 3 vor, die `baueLigaDraftAnsicht` gleich braucht, eine je Schritt der Ereignisschleife: ein Pick wartet
 * höchstens eine Bewertung lang statt auf alle. `false`: abgebrochen, weil `vorbei` (der Stand ist weitergegangen).
 */
export async function fuelleDraftVorschau(input: {
  gameState: GameState;
  saveId: string;
  betrachterTeamId?: string | null;
  vorschau?: number;
  vorbei: () => boolean;
}): Promise<boolean> {
  const { gameState, saveId } = input;
  const draft = gameState.seasonState.ligaDraft;
  if (!draft || draft.saisonId !== gameState.season.id) return true;
  const vorschau = Math.max(0, Math.min(12, Math.floor(input.vorschau ?? 6)));
  const teamIds = naechsteZuege(draft, gameState, vorschau + 1)
    .filter((zug) => zug.automatisch)
    .map((zug) => zug.teamId);
  const betrachter = input.betrachterTeamId ? draft.teams[input.betrachterTeamId] : undefined;
  if (betrachter && (draft.status === "laeuft" || (betrachter.status === "nachzug" && draft.status === "nachzug"))) teamIds.unshift(betrachter.teamId);
  const pool = freieSpieler(gameState);
  const zielwerte = neuerZielwertSpeicher();
  for (const teamId of teamIds) {
    if (kiCache.has(kiSchluessel(saveId, draft, teamId))) continue;
    await new Promise<void>((weiter) => setImmediate(weiter));
    if (input.vorbei()) return false;
    kiBewertungGemerkt(gameState, saveId, draft, teamId, pool, zielwerte);
  }
  return true;
}

function autoDraftRestFuer(gameState: GameState, draft: LigaDraftZustand, teamId: string, kasse: number): number | null {
  const plan = autoDraftPlanFuer(gameState, draft, teamId);
  if (!plan || plan.rest <= 0) return null;
  const ausgegeben = (draft.teams[teamId]?.startKasse ?? kasse) - kasse;
  return Math.round(Math.max(0, Math.min(plan.rest, plan.planKasse + plan.rest - ausgegeben)) * 100) / 100;
}

/** Wunsch-Kadergroesse des Teams (siehe `LigaDraftAnsicht.mein.kaderOpt`). */
export function kaderOptFuer(
  gameState: Pick<GameState, "teams" | "teamIdentities">,
  teamId: string,
  regeln: { minKader: number; maxPicksJeTeam: number },
): number | null {
  const identitaet = gameState.teamIdentities?.find((eintrag) => eintrag.teamId === teamId);
  const team = gameState.teams.find((eintrag) => eintrag.teamId === teamId);
  const roh = identitaet?.playerOpt ?? team?.rosterOptTarget ?? null;
  if (roh == null || !Number.isFinite(roh) || roh <= 0) return null;
  return Math.max(regeln.minKader, Math.min(regeln.maxPicksJeTeam, Math.round(roh)));
}

export function baueLigaDraftAnsicht(input: {
  gameState: GameState;
  saveId: string;
  betrachterTeamId?: string | null;
  vorschau?: number;
  verlaufLimit?: number;
  /**
   * SCHNELLER PICK (24.12.): sofort gerechnet werden nur das Team am Zug und der eigene Vorschlag, wenn man picken darf. Die
   * übrigen Top 3 kommen aus dem Merker oder sind vom Stand davor (`vorschauOffen`); die Seite holt sie nach.
   */
  vorschauSpaeter?: boolean;
}): LigaDraftAnsicht | null {
  const { gameState, saveId } = input;
  const draft = gameState.seasonState.ligaDraft;
  if (!draft || draft.saisonId !== gameState.season.id) return null;
  const vorschau = Math.max(0, Math.min(12, Math.floor(input.vorschau ?? 6)));
  const pool = freieSpieler(gameState);
  const spielerById = new Map(gameState.players.map((spieler) => [spieler.id, spieler]));
  const karten: Record<string, LigaDraftSpielerKarte> = {};
  const gehaltGezeigt = (spieler: Player, gehalt: number) => draftGehaltSpanneVon(gameState, input.betrachterTeamId, spieler, gehalt)?.von ?? gehalt;
  const kaderEintrag = new Map(gameState.rosters.map((eintrag) => [eintrag.playerId, eintrag]));
  /** Fremder Kader: auch nach dem Pick nur die Spanne (`draftGehaltSpanneNachPick`). */
  const spanneNachPick = (playerId: string | null | undefined, teamId: string, gehalt: number | null | undefined) => {
    const spieler = playerId ? spielerById.get(playerId) : undefined;
    return spieler && gehalt != null ? draftGehaltSpanneNachPick(gameState, input.betrachterTeamId, teamId, spieler, gehalt) : null;
  };
  const karte = (playerId: string | null | undefined) => {
    if (!playerId || karten[playerId]) return;
    const spieler = spielerById.get(playerId);
    if (!spieler) return;
    const imKader = kaderEintrag.get(playerId);
    const verdeckt = imKader ? spanneNachPick(playerId, imKader.teamId, imKader.salary) : null;
    karten[playerId] = {
      playerId,
      name: spieler.name,
      className: spieler.className ?? null,
      race: spieler.race ?? null,
      marktwert: preisWertFuer(gameState, spieler),
      // Gezeigt = gebucht: der Draft bucht das Grundgehalt MIT Gehaltskurve (Faktor 1, solange der Stempel alt ist).
      // Freie Spieler im Startdraft (Stempel `draftGehaltSpanne`): nur der untere Rand, nie die genaue Zahl.
      gehalt: verdeckt?.von ?? gehaltGezeigt(spieler, Math.max(0, draftGehaltFuer(gameState, spieler) ?? 0)),
      portraitUrl: getPlayerPortraitBrowserUrl(spieler.id, spieler.portraitUrl, spieler.portraitPath),
    };
  };
  /** Die vier Bereichswerte eines gebuchten Picks aus Sicht des Betrachters (ohne Betrachter: keine). */
  const merkeAchsen = (playerId: string | null | undefined) => {
    const spieler = playerId ? spielerById.get(playerId) : undefined;
    const eintrag = playerId ? karten[playerId] : undefined;
    const betrachterTeamId = input.betrachterTeamId;
    if (!spieler?.coreStats || !eintrag || !betrachterTeamId) return;
    if (!isScoutingNebelAus(gameState) && scoutNurSpannen(gameState, betrachterTeamId, spieler.id)) {
      eintrag.achsen = scoutSichtFuer(gameState, betrachterTeamId, spieler).achsen;
      return;
    }
    const exakt = (wert: number) => ({ von: Math.round(wert), bis: Math.round(wert), exakt: true });
    const { pow, spe, men, soc } = spieler.coreStats;
    eintrag.achsen = { pow: exakt(pow), spe: exakt(spe), men: exakt(men), soc: exakt(soc) };
  };

  const zielwerte = neuerZielwertSpeicher();
  let vorschauOffen = false;
  let freieIds: Set<string> | null = null;
  const topDrei = (teamId: string, sofort: boolean): KiCacheWert | null => {
    if (sofort || !input.vorschauSpaeter || kiCache.has(kiSchluessel(saveId, draft, teamId))) {
      return kiBewertungGemerkt(gameState, saveId, draft, teamId, pool, zielwerte);
    }
    vorschauOffen = true;
    const zuletzt = kiZuletzt.get(zuletztSchluessel(saveId, draft, teamId));
    if (!zuletzt) return null;
    const frei = (freieIds ??= new Set(pool.map((spieler) => spieler.id)));
    const noch = zuletzt.top.map((playerId, index) => ({ playerId, grund: zuletzt.gruende[index]! })).filter((e) => frei.has(e.playerId));
    return noch.length > 0 ? { top: noch.map((e) => e.playerId), gruende: noch.map((e) => e.grund), absicht: zuletzt.absicht } : null;
  };

  const zugAnsicht = (zug: { teamId: string; runde: number; platz: number; automatisch: boolean }, index: number): LigaDraftZugAnsicht => {
    const team = draft.teams[zug.teamId]!;
    let top3: string[] | null = null;
    let top3Gruende: LigaDraftPickGrund[] | null = null;
    let absicht: LigaDraftZugAnsicht["absicht"] = null;
    const bewertung = zug.automatisch ? topDrei(zug.teamId, index === 0) : null;
    if (bewertung) {
      top3 = bewertung.top;
      top3Gruende = bewertung.gruende;
      absicht = bewertung.absicht;
      top3.forEach(karte);
    }
    return { teamId: zug.teamId, runde: zug.runde, platz: zug.platz, art: team.art, automatisch: zug.automatisch, ownerId: team.ownerId, top3, top3Gruende, absicht };
  };

  const jetzt = werIstDran(draft);
  const folge = naechsteZuege(draft, gameState, vorschau + 1);
  const naechste = folge.map(zugAnsicht);
  const gefragt: Record<string, number> = {};
  for (const zug of naechste) for (const playerId of zug.top3 ?? []) gefragt[playerId] = (gefragt[playerId] ?? 0) + 1;

  const kette = draft.reihenfolge.map((teamId, index) => ({
    teamId,
    platz: index + 1,
    erledigt: index < draft.platz || draft.status !== "laeuft",
    amZug: jetzt?.teamId === teamId && jetzt.platz === index + 1,
  }));

  const kaderJeTeam = new Map<string, number>();
  for (const eintrag of gameState.rosters) kaderJeTeam.set(eintrag.teamId, (kaderJeTeam.get(eintrag.teamId) ?? 0) + 1);
  const mwJeTeam = new Map<string, number>();
  for (const eintrag of gameState.rosters) {
    const sp = spielerById.get(eintrag.playerId);
    mwJeTeam.set(eintrag.teamId, (mwJeTeam.get(eintrag.teamId) ?? 0) + (sp ? preisWertFuer(gameState, sp) : 0));
  }
  // Fremde Gehaltssummen sind die Summe derselben Spannen wie in „Alle Picks“: die genaue Summe verriete nach einem Pick das Einzelgehalt.
  const abloeseJeTeam = new Map<string, { abloese: number; gehalt: number; bis: number; verdeckt: boolean }>();
  for (const e of draft.verlauf) {
    if (e.art !== "pick") continue;
    const alt = abloeseJeTeam.get(e.teamId) ?? { abloese: 0, gehalt: 0, bis: 0, verdeckt: false };
    const spanne = spanneNachPick(e.playerId, e.teamId, e.gehalt);
    abloeseJeTeam.set(e.teamId, {
      abloese: alt.abloese + (e.abloese ?? 0),
      gehalt: alt.gehalt + (spanne?.von ?? e.gehalt ?? 0),
      bis: alt.bis + (spanne?.bis ?? e.gehalt ?? 0),
      verdeckt: alt.verdeckt || spanne != null,
    });
  }
  const teams: LigaDraftTeamAnsicht[] = gameState.teams
    .filter((team) => draft.teams[team.teamId])
    .map((team) => {
      const zustand = draft.teams[team.teamId]!;
      return {
        teamId: team.teamId,
        name: team.name,
        kuerzel: team.shortCode ?? team.teamId,
        art: zustand.art,
        ownerId: zustand.ownerId,
        autoPick: zustand.autoPick,
        status: zustand.status,
        fertigGrund: zustand.fertigGrund,
        picks: zustand.picks,
        auslassungen: zustand.auslassungen,
        kader: kaderJeTeam.get(team.teamId) ?? 0,
        kasse: Math.round((team.cash ?? 0) * 100) / 100,
        kaderStaerke: Math.round(kaderStaerkeFuerReihenfolge(gameState, team.teamId) * 10) / 10,
        abloeseSumme: Math.round((abloeseJeTeam.get(team.teamId)?.abloese ?? 0) * 100) / 100,
        gehaltSumme: Math.round((abloeseJeTeam.get(team.teamId)?.gehalt ?? 0) * 100) / 100,
        gehaltSpanne: abloeseJeTeam.get(team.teamId)?.verdeckt
          ? { von: Math.round(abloeseJeTeam.get(team.teamId)!.gehalt * 100) / 100, bis: Math.round(abloeseJeTeam.get(team.teamId)!.bis * 100) / 100, exakt: false }
          : null,
        kaderMarktwert: Math.round((mwJeTeam.get(team.teamId) ?? 0) * 100) / 100,
        startWahl: zustand.startWahl ?? null,
      };
    });

  const verlaufLimit = input.verlaufLimit ?? 40;
  const verlaufRoh = verlaufLimit > 0 ? draft.verlauf.slice(-verlaufLimit) : draft.verlauf;
  const verdecke = (eintrag: LigaDraftVerlaufEintrag): LigaDraftVerlaufEintrag => {
    const spanne = spanneNachPick(eintrag.playerId, eintrag.teamId, eintrag.gehalt);
    return spanne ? { ...eintrag, gehalt: spanne.von, gehaltSpanne: spanne } : eintrag;
  };
  const sonderRoh = nulaSonderPickFuer(gameState, draft);
  const sonderPick = sonderRoh ? verdecke(sonderRoh) : null;
  const versatz: 0 | 1 = sonderPick ? 1 : 0;
  const verlauf: LigaDraftVerlaufEintrag[] = verlaufRoh.map((eintrag) => {
    karte(eintrag.playerId);
    merkeAchsen(eintrag.playerId);
    // Nur die ANZEIGE-Nummer wandert um eins (Nula ist #1); `nr` (Protokoll) bleibt, wie gespeichert.
    return verdecke({ ...eintrag, pickNr: eintrag.pickNr != null ? eintrag.pickNr + versatz : null, top3: eintrag.top3 ? eintrag.top3.map((t) => t.playerId) : null });
  });
  if (sonderPick) {
    karte(sonderPick.playerId);
    merkeAchsen(sonderPick.playerId);
  }

  // Nur sofortige Sicht: die Karten der zuletzt gezogenen Top 3, falls die Vorschau davor sie noch nicht kannte (Aufdeckung im Takt).
  if (input.vorschauSpaeter) for (const eintrag of verlauf.slice(-12)) eintrag.top3?.forEach(karte);

  let mein: LigaDraftAnsicht["mein"] = null;
  const betrachter = input.betrachterTeamId ? draft.teams[input.betrachterTeamId] : undefined;
  if (betrachter) {
    const teamId = betrachter.teamId;
    const kader = kaderJeTeam.get(teamId) ?? 0;
    const kasse = gameState.teams.find((team) => team.teamId === teamId)?.cash ?? 0;
    // Vor der Startwahl aller Menschen ist noch niemand dran: sonst stand beim Ersten in der Reihenfolge „Du bist dran“, und die
    // Spielerwahl blieb nach der Wahl des Mitspielers ohne Biet-Knopf stehen (24.12., Zwei-Spieler-Test).
    const amZug = !wartetAufStartWahl(draft) && jetzt?.teamId === teamId;
    const imNachzugOffen = betrachter.status === "nachzug" && draft.status === "nachzug";
    const reserve = pflichtReserve(gameState, teamId, draft.regeln.minKader);
    // Vorstands-Freigabe: dieselbe Grenze wie die harte Sperre im Kaufweg. Unter dem Pflichtkader sperrt der Vorstand nie.
    const rahmen = kaufRahmen(standFuerAnzeige(gameState, teamId), teamId);
    const grenze = rahmen.grenzeFuer(kader, 0, 0);
    const unterPflicht = !rahmen.gedeckelt || kader < rahmen.pflichtKader;
    const vorstandAbloese = unterPflicht ? Number.POSITIVE_INFINITY : abloeseGrenze(rahmen, kader, true);
    const vorstandGehalt = unterPflicht ? Number.POSITIVE_INFINITY : Math.max(rahmen.gehaltFrei, grenze.salary);
    const transferFrei = rahmen.gedeckelt && Number.isFinite(rahmen.abloeseFrei) ? Math.round(Math.max(0, rahmen.abloeseFrei) * 100) / 100 : null;
    // Gezeigt wird der Anzeige-Stand (ohne den Sperrwert im Gehaltstopf); gesperrt wird weiter mit `rahmen`.
    const zeige = anzeigeBudgetStand(gameState, rahmen.stand);
    const budget = rahmen.gedeckelt ? baueDraftBudgetAnsicht(zeige) : null;
    const billigster = pool.reduce(
      (min, spieler) => Math.min(min, preisWertFuer(gameState, spieler)),
      Number.POSITIVE_INFINITY,
    );
    const darfPicken = betrachter.art === "mensch" && ((amZug && !betrachter.autoPick) || imNachzugOffen);
    const vorschlag = draft.status === "laeuft" || imNachzugOffen ? (topDrei(teamId, darfPicken)?.top ?? []).filter((id) => !draftAbgesagteSpieler(draft, teamId).has(id)) : [];
    vorschlag.forEach(karte);
    const reihenfolge = wunschReihenfolge(gameState, teamId, betrachter.wunschReihenfolge);
    const lauf = betrachter.wunschLauf;
    const laufPicks = lauf
      ? draft.verlauf
          .slice(lauf.ab, lauf.bis ?? undefined)
          .filter((eintrag) => eintrag.teamId === teamId && eintrag.grund === "wunschliste" && eintrag.playerId)
      : [];
    [...reihenfolge, ...laufPicks.map((eintrag) => eintrag.playerId!)].forEach(karte);
    // Ueber die ganze Reihenfolge suchen (Rest der Runde plus naechste), nicht nur in der kurzen Vorschau: sonst hiess es ab 13 Picks
    // Abstand „nicht in der Reihenfolge“. Ohne KI-Bewertung, also billig.
    const meineFolge = naechsteZuege(draft, gameState, draft.reihenfolge.length * 2);
    const index = meineFolge.findIndex((zug) => zug.teamId === teamId);
    const mensch = betrachter.art === "mensch";
    const leer = mensch && betrachter.status !== "fertig" && nichtsLeistbar(gameState, teamId, draftAbgesagteSpieler(draft, teamId));
    mein = {
      teamId,
      art: betrachter.art,
      status: betrachter.status,
      autoPick: betrachter.autoPick,
      amZug,
      darfPicken,
      // Auslassen nur, solange die restlichen Runden noch bis zum Mindestkader reichen (oder nichts leistbar ist).
      darfAuslassen: mensch && amZug && !betrachter.autoPick && darfAuslassen(draft, kader, leer),
      // „Ich bin fertig“ ab dem Mindestkader — darunter nur, wenn nichts mehr leistbar ist.
      darfFertig: mensch && betrachter.status !== "fertig" && (kader >= draft.regeln.minKader || leer),
      darfUeberspringen: betrachter.art === "mensch" && betrachter.status === "aktiv" && draft.status === "laeuft",
      kader,
      kasse: Math.round(kasse * 100) / 100,
      pflichtReserve: Math.round(reserve * 100) / 100,
      freigabeAbloese: Math.round(Math.max(0, Math.min(kasse, vorstandAbloese)) * 100) / 100,
      freigabeGehalt: Number.isFinite(vorstandGehalt) ? Math.round(Math.max(0, vorstandGehalt) * 100) / 100 : null,
      gehaltAusnahmeBisMw: mindestkaderAusnahmeAktivFuer(gameState) && kader < mindestkaderZielFuer(gameState, teamId) ? MINDESTKADER_AUSNAHME_MW_MAX : null,
      transferFrei,
      autoDraftRest: autoDraftRestFuer(gameState, draft, teamId, kasse),
      abloeseGrenzeArt: vorstandAbloese < kasse - reserve ? "topf" : "kasse",
      pflichtKader: rahmen.pflichtKader,
      // Dieselbe „Transfer frei“-Zahl wie in der Kopfzeile (ohne den an Gebäude gebundenen Teil).
      budget: budget && transferFrei != null ? { ...budget, transfer: { ...budget.transfer, frei: transferFrei } } : budget,
      gehaltNachDraft: gehaltsbudgetNachDraft(gameState, teamId),
      gehaltTopf: {
        gesamt: Math.round(zeige.gehalt.gesamt * 100) / 100,
        ausgegeben: Math.round(zeige.gehalt.ausgegeben * 100) / 100,
        frei: Math.round(Math.max(0, zeige.gehalt.frei) * 100) / 100,
        gedeckelt: rahmen.gedeckelt,
      },
      gemeinsameKasse: draftKasseAus(gameState, rahmen.stand),
      apron: apronKontext(gameState, teamId),
      geld: draftGeldLageFuer(gameState, teamId, zeige),
      maxAbloese:
        Math.round(
          Math.min(
            vorstandAbloese,
            Math.max(kasse - reserve, kader < draft.regeln.minKader && Number.isFinite(billigster) && billigster <= kasse ? billigster : 0),
          ) * 100,
        ) / 100,
      vorschlag,
      wunschliste: {
        reihenfolge,
        werte: wunschWerte(gameState, saveId, teamId, reihenfolge),
        lauf: lauf
          ? {
              an: wunschLaeuft(betrachter),
              ab: lauf.ab,
              bis: lauf.bis,
              halt: lauf.halt,
              uebersprungen: lauf.uebersprungen,
              picks: laufPicks.map((eintrag) => ({
                playerId: eintrag.playerId!,
                abloese: eintrag.abloese,
                gehalt: eintrag.gehalt,
                laufzeit: gameState.rosters.find((r) => r.teamId === teamId && r.playerId === eintrag.playerId)?.contractLength ?? null,
              })),
            }
          : null,
      },
      startWahl: betrachter.startWahl ?? null,
      kaderOpt: kaderOptFuer(gameState, teamId, draft.regeln),
      picksBisZug: index >= 0 ? index : null,
      naechsterZug: index >= 0 ? { runde: meineFolge[index]!.runde, platz: meineFolge[index]!.platz } : null,
      abgesagt: [...draftAbgesagteSpieler(draft, teamId)],
      preisAuskunft: Object.fromEntries(
        (betrachter.preisAuskunft ?? []).flatMap((id) => {
          const spieler = gameState.players.find((p) => p.id === id);
          return spieler ? [[id, Math.round(preisWertFuer(gameState, spieler) * 100) / 100] as const] : [];
        }),
      ),
    };
  }

  return {
    ...(vorschauOffen ? { vorschauOffen: true } : {}),
    saveId,
    status: draft.status,
    regeln: draft.regeln,
    entwicklungsPlaetze: entwicklungsplaetzeAnzahl(gameState),
    runde: draft.runde,
    picks: draft.verlauf.filter((eintrag) => eintrag.art === "pick").length,
    sonderPick,
    anzeigeVersatz: versatz,
    stand: draft.verlauf.length,
    gehaltNorm: gehaltskurveNormFuer(gameState),
    amZug: naechste[0] && jetzt && naechste[0].teamId === jetzt.teamId ? naechste[0] : null,
    wartetAufStart: wartetAufStartWahl(draft),
    wartetAufMensch: Boolean(jetzt && !jetzt.automatisch),
    kette,
    naechste,
    gefragt,
    teams,
    verlauf,
    spieler: karten,
    mein,
  };
}

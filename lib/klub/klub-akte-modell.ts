/**
 * KLUB-AKTE (27.12., Paket KM1): was die Seite zeigt. Rein. Es steht nur da, was im Spielstand wirklich passiert ist oder
 * heute wirklich wirkt; fremde Erinnerungen an Dritte zeigt die Seite nicht.
 */
import { anrufHindernis } from "@/lib/klub/klub-gespraech";
import { pronomen } from "@/lib/text/pronomen";
import { FREUNDSCHAFTSSPIEL } from "@/lib/klub/klub-spiel";
import { leiheAusPosten, leiheKosten } from "@/lib/leihe/leihe";
import { leiheAktivFuer } from "@/lib/resolve/leihe";
import type { GameState, ManagerErinnerung, TeamGeneralManagerArchetype } from "@/lib/data/olyDataTypes";
import { ligageldPlatzFuer } from "@/lib/sponsors/sponsor-topf-buchung";
import { sponsorLigaVon } from "@/lib/sponsors/sponsor-topf-eingaben";
import { getPlayerPortraitBrowserUrl, getTeamLogoModel } from "@/lib/data/mediaAssets";
import { abloeseFuer } from "@/lib/market/abloese-modell";
import { begrenzeForderung } from "@/lib/market/forderungs-obergrenze";
import { isScoutingNebelAus } from "@/lib/market/transfermarkt-nebel-einstellung";
import { marktwertAnzeigeFuerTeam } from "@/lib/marktwert/marktwert-sicht";
import { scoutNurSpannen, scoutSichtFuer } from "@/lib/scouting/scout-sicht";
import { gueltigerWunschpreis, transferlisteAktiv, transferlisteFuer } from "@/lib/market/transferliste";
import { getGmAussehen, gmPortraetPfad } from "@/lib/foundation/gm-aussehen";
import { getTeamGeneralManager, getTeamGeneralManagerProfile } from "@/lib/foundation/team-general-managers";
import { managerCharakterFuer, type ManagerCharakter } from "@/lib/ai/manager-charakter";
import { FRANKY_OWNER_ID, getTeamControlSettings, LOCAL_USER_DISPLAY_LABEL, RAMONA_DISPLAY_LABEL, DEFAULT_ACTIVE_OWNER_ID, RAMONA_OWNER_ID } from "@/lib/foundation/team-control-settings";
import { klubGedaechtnisAktivFuer } from "@/lib/resolve/klub-gedaechtnis";
import { klubGespraechAktivFuer } from "@/lib/resolve/klub-gespraech";
import { kreditKonditionen } from "@/lib/finance/loan-service";
import { klubHandelVon, laufendeAbmachungen, offeneAnrufe, offeneGefallen, postenText, geldText, teamName } from "@/lib/klub/klub-handel-lesen";
import { erinnerungenAn, istKiTeam, klubStartwert, klubStufe, klubTischWirkung, klubWert, type KlubStufe } from "@/lib/klub/klub-beziehung";

export type KlubAkteZeile = {
  teamId: string;
  name: string;
  logo: { src: string | null; initials: string };
  manager: string;
  stufe: KlubStufe;
  wert: number;
  mitspieler: boolean;
  /** Der Klub hat angerufen und wartet auf eine Antwort (KM5). */
  anruft: boolean;
  /** Steht in der kurzen Liste (nicht neutral, mit Erinnerung, Abmachung, Gefallen oder Anruf). */
  auffaellig: boolean;
};

export type KlubAkteErinnerung = { id: string; text: string; wann: string; gut: boolean };

export type KlubAkteAbgabe = {
  playerId: string;
  name: string;
  portraet: string | null;
  /** POW/SPE/MEN/SOC aus Sicht deines Teams: Zahl bzw. Scouting-Spanne, nie mehr als der Markt zeigt. */
  achsen: { label: string; text: string }[];
  /** Preisspanne in Worten, z. B. „14 bis 17 C“. */
  preis: string;
  /** Der Manager hat selbst einen Wunschpreis genannt. */
  wunsch: boolean;
};

export type KlubAkteDetail = KlubAkteZeile & {
  portraet: string | null;
  charakterSatz: string | null;
  stationSatz: string;
  /** Frühere Stationen aus `seasonState.managerWechsel` (Manager-Karussell); leer ohne Wechsel. */
  stationen: string[];
  zitat: string | null;
  erinnerungen: KlubAkteErinnerung[];
  vonHausAus: KlubStufe;
  /** Was die Beziehung heute am Tisch und beim Kredit bewirkt, in Worten. */
  wirkung: { art: "gut" | "schlecht" | "ruhig"; text: string }[];
  arena: { vorn: number; hinten: number } | null;
  kredite: string[];
  /** Wie der Manager kauft und aufstellt (in einfachem Deutsch, je Manager-Typ); `null` ohne GM. */
  tickt: { kauf: string; aufstellung: string } | null;
  /** Wen der Klub laut Transferliste gerade abgeben will; leer, wenn die Liste nicht gilt oder nichts draufsteht. */
  abzugeben: KlubAkteAbgabe[];
  /** Die Stufe stand schon vor allem, was zwischen euch passiert ist. */
  schonImmer: boolean;
  /** Lage auf der Skala verfeindet (−5) bis befreundet (+5). */
  wert: number;
  /** Abgeschlossene Wechsel zwischen den beiden Klubs, neueste zuerst. */
  geschaefte: { id: string; text: string; wann: string }[];
  /** Klubgespräch (KM5): `null`, wenn es in diesem Spielstand keine Gespräche gibt. */
  handel: KlubAkteHandel | null;
  /** Leihe (KM6): gibt es den Knopf (Regel aktiv oder noch eine laufende Leihe mit diesem Klub)? */
  leihe: boolean;
};

export type KlubAkteHandel = {
  abmachungen: { id: string; titel: string; text: string }[];
  gut: number;
  schuldig: number;
  /** `hindernis`: warum „Annehmen“ heute nicht geht (dann nur „Ablehnen“). */
  anrufe: { id: string; satz: string; gebe: string[]; bekomme: string[]; hindernis: string | null }[];
  /** Gebrochenes Wort zwischen euch, diese und letzte Saison. */
  brueche: string[];
};

export type KlubAkteModell = {
  aktiv: boolean;
  meinTeam: { teamId: string; name: string; logo: { src: string | null; initials: string } };
  klubs: KlubAkteZeile[];
};

function mitspielerName(gameState: GameState, teamId: string): string {
  const owner = getTeamControlSettings(gameState, teamId)?.ownerId;
  if (owner === DEFAULT_ACTIVE_OWNER_ID) return LOCAL_USER_DISPLAY_LABEL;
  if (owner === FRANKY_OWNER_ID) return "Franky";
  if (owner === RAMONA_OWNER_ID) return RAMONA_DISPLAY_LABEL;
  return "Mitspieler";
}

/** Die Wechselliste schreibt das Manager-Karussell (`lib/season/manager-karussell.ts`); ohne Karussell gibt es sie nicht. */
type Wechsel = { seasonId: string; teamId: string; alterGmId: string; neuerGmId: string; grund: string | null };

function wechselListe(gameState: GameState): readonly Wechsel[] {
  return (gameState.seasonState as { managerWechsel?: Wechsel[] }).managerWechsel ?? [];
}

const ENTLASSUNGS_GRUND: Record<string, string> = {
  low_board_confidence: "kein Vertrauen im Vorstand",
  high_board_pressure: "Druck vom Vorstand",
  board_objective_missed: "Saisonziel klar verfehlt",
  losing_streak: "nach einer Pleitenserie",
  cash_crisis: "Kasse im Minus",
};

const geld = (wert: number) => `${wert.toLocaleString("de-DE", { maximumFractionDigits: 1 })} C`;
const saisonNr = (seasonId: string | null | undefined) => Number(/(\d+)$/.exec(seasonId ?? "")?.[1] ?? 1) || 1;

/** Wie der Manager-Typ kauft und aufstellt, in einfachem Deutsch (die Sätze im GM-Profil sind Fachsprache). */
const SO_TICKT: Record<TeamGeneralManagerArchetype, { kauf: string; aufstellung: string }> = {
  bargain_hunter: { kauf: "Sucht Schnäppchen. Lange Verträge gibt es nur, wenn sie sich rechnen.", aufstellung: "Spielt solide und schont die teuren Leute." },
  talent_builder: { kauf: "Holt lieber junge Spieler, die noch wachsen, als fertige teure.", aufstellung: "Lässt die Jungen ran, wenn die Saison es erlaubt." },
  star_chaser: { kauf: "Holt lieber einen Star als drei Solide, auch wenn er viel kostet.", aufstellung: "Setzt die Besten ein, auch wenn sie müde sind." },
  depth_spammer: { kauf: "Kauft viele bezahlbare Spieler statt weniger großer Namen.", aufstellung: "Wechselt viel durch und schont die Stars öfter." },
  elite_curator: { kauf: "Hält den Kader klein und fein. Wer nicht passt, wird schnell verkauft.", aufstellung: "Die Stars spielen die wichtigsten Plätze." },
  facility_architect: { kauf: "Baut lieber Gebäude, als teuer einzukaufen.", aufstellung: "Geht vorsichtig mit den Kräften um." },
  risk_gambler: { kauf: "Wagt unsichere Geschäfte, wenn viel zu holen ist.", aufstellung: "Gibt oft Vollgas, auch wenn es wehtun kann." },
  culture_keeper: { kauf: "Holt nur, wer in die Truppe passt, und hält seine Leute.", aufstellung: "Wechselt fair durch und vermeidet Ärger." },
  rivalry_hawk: { kauf: "Kauft gezielt gegen die Rivalen.", aufstellung: "Gegen Rivalen wird voll dagegengehalten, koste es was es wolle." },
  systems_tinkerer: { kauf: "Rechnet viel und greift zu, wo er einen klaren Vorteil sieht.", aufstellung: "Tüftelt, bis jeder am passenden Platz steht." },
};

const CHARAKTER_SATZ: Record<ManagerCharakter, (er: string) => string> = {
  draufgaenger: (er) => `Draufgänger. Vergisst schnell, was war, ${er} schaut nach vorn.`,
  ruhig: () => "Der ruhige Typ. Rechnet lieber zweimal.",
  taktiker: () => "Fuchs. Vergisst so schnell nichts.",
  hitzkopf: () => "Hitzkopf. Rivalen bringen schnell Stimmung in die Bude.",
};

function nameVon(gameState: GameState, teamId: string): string {
  return gameState.teams.find((t) => t.teamId === teamId)?.name ?? teamId;
}

function spielerName(gameState: GameState, playerId: string | null | undefined): string {
  return gameState.players.find((p) => p.id === playerId)?.name ?? "einen Spieler";
}

const ACHSEN = ["pow", "spe", "men", "soc"] as const;
const ganz = (n: number) => Math.round(n).toLocaleString("de-DE");
const spanneWort = (von: number, bis: number) => (ganz(von) === ganz(bis) ? ganz(von) : `${ganz(von)} bis ${ganz(bis)}`);

/** „Will abgeben“ (02.01.): Porträt, Achsen und Preis je gelistetem Spieler, mit demselben Nebel wie der Transfermarkt. */
function abgabeZeilen(gameState: GameState, meinTeamId: string, teamId: string): KlubAkteAbgabe[] {
  if (!transferlisteAktiv(gameState)) return [];
  const eintraege = transferlisteFuer(gameState, teamId).slice(0, 4);
  if (eintraege.length === 0) return [];
  const nebelAus = isScoutingNebelAus(gameState);
  return eintraege.flatMap((e) => {
    const spieler = gameState.players.find((p) => p.id === e.playerId);
    if (!spieler) return [];
    // Derselbe Richtpreis wie im Transfermarkt (`transferliste-markt.ts`); die Datei selbst zieht Server-Code nach und geht hier nicht.
    const platz = gameState.rosters.find((r) => r.id === e.activePlayerId);
    const abloese = platz ? abloeseFuer(gameState, spieler, platz, { ohneStempel: true }) : null;
    const spannen = !nebelAus && scoutNurSpannen(gameState, meinTeamId, spieler.id) ? scoutSichtFuer(gameState, meinTeamId, spieler).achsen : null;
    const achsen = ACHSEN.map((a) => {
      const s = spannen?.[a];
      const offen = spieler.coreStats?.[a];
      const text = spannen ? (s ? (s.exakt ? ganz(s.von) : `${ganz(s.von)}–${ganz(s.bis)}`) : "?") : offen != null ? ganz(offen) : "?";
      return { label: a.toUpperCase(), text };
    });
    const wunsch = abloese?.abloesefrei ? null : gueltigerWunschpreis(e.wunschpreis);
    let preis = "Preis offen";
    if (wunsch != null) preis = geld(wunsch);
    else if (abloese?.abloesefrei) preis = "ablösefrei";
    else if (abloese) {
      const richtpreis = begrenzeForderung(gameState, abloese.richtpreis, abloese.marktwert);
      const mw = marktwertAnzeigeFuerTeam(gameState, meinTeamId, spieler);
      // Verschleierter Marktwert: dieselbe Spanne wie im Markt, auf den Preis umgerechnet; sonst rund um den Richtpreis.
      preis =
        mw && !mw.exakt && abloese.marktwert > 0
          ? `${spanneWort(mw.von * (richtpreis / abloese.marktwert), mw.bis * (richtpreis / abloese.marktwert))} C`
          : `${spanneWort(richtpreis * 0.9, richtpreis * 1.1)} C`;
    }
    return [{ playerId: spieler.id, name: spieler.name, portraet: getPlayerPortraitBrowserUrl(spieler.id, spieler.portraitUrl, spieler.portraitPath) ?? null, achsen, preis, wunsch: wunsch != null }];
  });
}

export function erinnerungsSatz(gameState: GameState, e: ManagerErinnerung): string {
  const spieler = spielerName(gameState, e.playerId);
  const betrag = e.betrag != null ? geld(e.betrag) : null;
  switch (e.tat) {
    case "handschlag":
      if (!e.playerId) return "Ihr habt am Telefon eingeschlagen.";
      return `Ihr seid euch um ${spieler} einig geworden${betrag ? `, für ${betrag}` : ""}.`;
    case "frech":
      return `Dein erstes Gebot für ${spieler} war frech.`;
    case "geplatzt":
      return `Die Gespräche um ${spieler} sind geplatzt.`;
    case "kredit_zurueck":
      return `Du hast den Kredit${betrag ? ` über ${betrag}` : ""} zurückgezahlt, ohne eine Rate zu verpassen.`;
    case "kredit_verpasst":
      return `Du hast beim Kredit${betrag ? ` über ${betrag}` : ""} eine Rate verpasst.`;
    case "gefallen_getan":
      return "Du hast einen Gefallen eingelöst, als es darauf ankam.";
    case "gefallen_verweigert":
      return "Du hast einen Gefallen verweigert, den du schuldig warst.";
    case "wortbruch":
      return e.playerId ? `Du hast dein Wort gebrochen, es ging um ${spieler}.` : "Du hast dein Wort gebrochen.";
    case "leihe_genutzt":
      return `${spieler} hat bei dir als Leihspieler oft gespielt.`;
    case "leihe_sitzen":
      return `Du hast ${spieler} ausgeliehen und kein einziges Mal eingesetzt.`;
    case "weggeschnappt":
      return `Du hast ${spieler} an ${nameVon(gameState, e.dritterTeamId ?? "")} verkauft, obwohl sie dort selbst Interesse hatten.`;
  }
}

const ZITAT: Record<ManagerErinnerung["tat"], string> = {
  handschlag: "Mit euch wird man einig. Das merke ich mir.",
  frech: "Das erste Angebot habe ich noch im Ohr.",
  geplatzt: "Wir waren schon weit. Und dann?",
  kredit_zurueck: "Geliehen, zurückgezahlt. So mag ich das.",
  kredit_verpasst: "Ich warte nicht gern auf mein Geld.",
  weggeschnappt: "Ausgerechnet an die. Das vergesse ich nicht so bald.",
  gefallen_getan: "Wenn es drauf ankommt, seid ihr da.",
  gefallen_verweigert: "Ihr wart mir etwas schuldig.",
  wortbruch: "Euer Wort ist nichts wert.",
  leihe_genutzt: "Er hat bei euch gespielt. So verleiht man gern.",
  leihe_sitzen: "Er saß bei euch nur herum. Das merke ich mir.",
};

function zeile(gameState: GameState, meinTeamId: string, teamId: string): KlubAkteZeile {
  const team = gameState.teams.find((t) => t.teamId === teamId)!;
  const mitspieler = !istKiTeam(gameState, teamId);
  const wert = klubWert(gameState, teamId, meinTeamId);
  const stufe = klubStufe(wert);
  const gm = getTeamGeneralManager(gameState, teamId);
  const gespraech = klubGespraechAktivFuer(gameState);
  // „ruft an“ nur, wenn man das Angebot auch annehmen kann; sonst steht es mit dem Grund in der Karte.
  const anruft = gespraech && offeneAnrufe(gameState, meinTeamId).some((a) => a.vonTeamId === teamId && !anrufHindernis(gameState, meinTeamId, a));
  const gefallen = gespraech ? offeneGefallen(gameState, meinTeamId, teamId) : null;
  const gebunden = gespraech && (laufendeAbmachungen(gameState, meinTeamId, teamId).length > 0 || Boolean(gefallen && (gefallen.gut.length || gefallen.schuldig.length)));
  return {
    teamId,
    name: team.name,
    logo: getTeamLogoModel(team),
    manager: mitspieler ? mitspielerName(gameState, teamId) : (gm?.profile.name ?? "Ohne Manager"),
    stufe,
    wert,
    mitspieler,
    anruft,
    auffaellig: anruft || gebunden || (!mitspieler && (stufe !== "neutral" || erinnerungenAn(gameState, teamId, meinTeamId).length > 0)),
  };
}

export function baueKlubAkte(gameState: GameState, meinTeamId: string): KlubAkteModell | null {
  const mein = gameState.teams.find((t) => t.teamId === meinTeamId);
  if (!mein) return null;
  const klubs = gameState.teams
    .filter((t) => t.teamId !== meinTeamId)
    .map((t) => zeile(gameState, meinTeamId, t.teamId))
    // Freunde oben, Feinde unten, innerhalb gleicher Werte nach Name; Mitspieler stehen am Ende.
    .sort((a, b) => Number(a.mitspieler) - Number(b.mitspieler) || b.wert - a.wert || a.name.localeCompare(b.name, "de"));
  return { aktiv: klubGedaechtnisAktivFuer(gameState), meinTeam: { teamId: meinTeamId, name: mein.name, logo: getTeamLogoModel(mein) }, klubs };
}

/** Die kurze Liste: höchstens `platz` Klubs, die etwas zu erzählen haben, Mitspieler zählen nicht mit. */
export function kurzeKlubListe(klubs: readonly KlubAkteZeile[], platz = 8): KlubAkteZeile[] {
  const ki = klubs.filter((k) => !k.mitspieler);
  const gewaehlt = new Set(
    [...ki].sort((a, b) => Number(b.auffaellig) - Number(a.auffaellig) || Math.abs(b.wert) - Math.abs(a.wert)).slice(0, platz).map((k) => k.teamId),
  );
  // Wer angerufen hat, steht immer drin.
  return klubs.filter((k) => k.mitspieler || k.anruft || gewaehlt.has(k.teamId));
}

/** Disziplinen aus den direkten Duellen dieser Saison (Spielplan); `null`, wenn die beiden nie gegeneinander gespielt haben. */
export function direkteDuelle(gameState: GameState, meinTeamId: string, teamId: string): { vorn: number; hinten: number } | null {
  const duellTage = new Set(
    (gameState.seasonState.schedule ?? [])
      .filter((f) => (f.homeTeamId === meinTeamId && f.awayTeamId === teamId) || (f.homeTeamId === teamId && f.awayTeamId === meinTeamId))
      .map((f) => f.matchdayId),
  );
  const spieltage = new Set(
    (gameState.seasonState.matchdayResults ?? [])
      .filter((r) => r.seasonId === gameState.season.id && duellTage.has(r.matchdayId))
      .map((r) => r.id),
  );
  const punkte = new Map<string, { mein?: number; ihr?: number }>();
  for (const zeileErg of gameState.seasonState.disciplineResults ?? []) {
    if (!spieltage.has(zeileErg.matchdayResultId) || (zeileErg.teamId !== meinTeamId && zeileErg.teamId !== teamId)) continue;
    const key = `${zeileErg.matchdayResultId}:${zeileErg.disciplineSide}`;
    const paar = punkte.get(key) ?? {};
    if (zeileErg.teamId === meinTeamId) paar.mein = zeileErg.totalScore;
    else paar.ihr = zeileErg.totalScore;
    punkte.set(key, paar);
  }
  let vorn = 0;
  let hinten = 0;
  for (const p of punkte.values()) {
    if (p.mein == null || p.ihr == null || p.mein === p.ihr) continue;
    if (p.mein > p.ihr) vorn += 1;
    else hinten += 1;
  }

  return vorn + hinten > 0 ? { vorn, hinten } : null;
}

const zahl = (w: number) => w.toLocaleString("de-DE", { maximumFractionDigits: 2 });

/** Was der angebotene Kredit kostet, in Zahlen wie am Tisch: Rate und Zinsen zum zugesagten Satz. */
function kreditKosten(gameState: GameState, p: { betrag: number; laufzeit: number; zins?: number }): string {
  if (p.zins == null) return "Zins und Raten";
  const k = kreditKonditionen(gameState, p.betrag, p.zins, p.laufzeit);
  const raten = k.rateJeSpieltag != null ? `${zahl(k.rateJeSpieltag)} C je Spieltag in ${k.ratenGesamt} Raten` : `${zahl(k.installmentPerSeason)} C je Saison, ${p.laufzeit} Saisons`;
  return `${raten}, zusammen ${zahl(k.gesamtZinsen)} C Zinsen`;
}

function handelMit(gameState: GameState, meinTeamId: string, teamId: string): KlubAkteHandel | null {
  if (!klubGespraechAktivFuer(gameState)) return null;
  const bis = (n: number) => `bis Ende Saison ${n}`;
  const abmachungen = laufendeAbmachungen(gameState, meinTeamId, teamId).map((a) => {
    const ich = a.geberTeamId === meinTeamId;
    const wer = spielerName(gameState, a.playerId);
    if (a.art === "schuetzenhilfe") {
      const tag = (gameState.season.matchdayIds ?? []).indexOf(a.matchdayId ?? "") + 1;
      return { id: a.id, titel: `Schützenhilfe gegen ${teamName(gameState, a.rivaleTeamId ?? "")}`, text: `${ich ? "du legst" : "sie legen"} am Spieltag ${tag} die beste Formkarte` };
    }
    if (a.art === "nicht_abwerben") return { id: a.id, titel: "Nicht abwerben", text: `gilt für beide, ${bis(a.bisSaison)}` };
    if (a.art === "vorkaufsrecht") return { id: a.id, titel: `Vorkaufsrecht auf ${wer}`, text: `${ich ? "sie dürfen bei jedem Gebot mitgehen" : "du erfährst jedes Gebot zuerst"}, ${bis(a.bisSaison)}` };
    return { id: a.id, titel: `Nicht bieten: ${wer}`, text: `${ich ? "du hältst dich raus" : "sie halten sich raus"}, ${bis(a.bisSaison)}` };
  });
  const gefallen = offeneGefallen(gameState, meinTeamId, teamId);
  // Ein Kredit steht mit seinem Satz da; Rate und Zinsen stehen auf der Gegenseite (man gibt oder bekommt sie zurück).
  const mitSatz = (p: Parameters<typeof postenText>[1]) => (p.art === "kredit" ? `${postenText(gameState, p).titel} (${postenText(gameState, p).unter})` : postenText(gameState, p).titel);
  const kosten = (seite: Parameters<typeof postenText>[1][]) => seite.flatMap((p) => (p.art === "kredit" ? [kreditKosten(gameState, p)] : []));
  const anrufe = offeneAnrufe(gameState, meinTeamId)
    .filter((a) => a.vonTeamId === teamId)
    .map((a) => {
      const gebe = [...a.gebe.map(mitSatz), ...kosten(a.bekomme)];
      const bekomme = [...a.bekomme.map(mitSatz), ...kosten(a.gebe)];
      // Leihe: Gebühr und Gehalt stehen bei dem, der zahlt bzw. bekommt (gezeigt = gebucht).
      for (const [zeilen, ichVerleihe] of [[a.gebe, true], [a.bekomme, false]] as const) {
        for (const p of zeilen) {
          if (p.art !== "leihe") continue;
          const k = leiheKosten(gameState, leiheAusPosten(ichVerleihe ? meinTeamId : teamId, ichVerleihe ? teamId : meinTeamId, p));
          (ichVerleihe ? bekomme : gebe).push(`${geldText(k.gebuehr)} Leihgebühr sofort`);
          const pr = pronomen(gameState.players.find((x) => x.id === p.playerId) ?? null);
          if (ichVerleihe) bekomme.push(`${Math.round(p.gehaltsAnteil * 100)} % ${pr.sein("es")} Gehalts zahlen sie`);
          else gebe.push(`${Math.round(p.gehaltsAnteil * 100)} % ${pr.sein("es")} Gehalts`);
        }
      }
      if (a.bekomme.some((p) => p.art === "freundschaftsspiel")) {
        gebe.push("deine zweite Reihe, sie geht müder in die Saison");
        bekomme.push(`${geldText(FREUNDSCHAFTSSPIEL.einnahme)} Eintrittsgeld`);
      }
      return { id: a.id, satz: a.satz, gebe, bekomme, hindernis: anrufHindernis(gameState, meinTeamId, a) };
    });
  const brueche = klubHandelVon(gameState)
    .wortbruch.filter((w) => saisonNr(gameState.season.id) - w.seasonNr < 2 && ((w.teamId === teamId && w.beiTeamId === meinTeamId) || (w.teamId === meinTeamId && w.beiTeamId === teamId)))
    .map((w) => w.satz);
  return { abmachungen, gut: gefallen.gut.length, schuldig: gefallen.schuldig.length, anrufe, brueche };
}

export function baueKlubAkteDetail(gameState: GameState, meinTeamId: string, teamId: string): KlubAkteDetail | null {
  const team = gameState.teams.find((t) => t.teamId === teamId);
  if (!team || teamId === meinTeamId) return null;
  const basis = zeile(gameState, meinTeamId, teamId);
  const gm = basis.mitspieler ? null : getTeamGeneralManager(gameState, teamId);
  const er = gm && getGmAussehen(gm.assignment.gmId)?.geschlecht === "w" ? "sie" : "er";

  const erinnerungen = basis.mitspieler ? [] : erinnerungenAn(gameState, teamId, meinTeamId);
  const eintraege: KlubAkteErinnerung[] = erinnerungen.slice(0, 5).map((e) => {
    const ort = e.beiTeamId !== teamId ? `, damals bei ${nameVon(gameState, e.beiTeamId)}` : "";
    return {
      id: e.id,
      text: erinnerungsSatz(gameState, e),
      wann: `Saison ${saisonNr(e.seasonId)}${e.matchday ? `, Spieltag ${e.matchday}` : ""}${ort}`,
      gut: e.gewicht > 0,
    };
  });
  const staerkste = [...erinnerungen].sort((a, b) => Math.abs(b.gewicht) - Math.abs(a.gewicht))[0];

  const wechsel = wechselListe(gameState);
  const gmId = gm?.assignment.gmId ?? null;
  const gekommen = gmId ? [...wechsel].reverse().find((w) => w.neuerGmId === gmId && w.teamId === teamId) : undefined;
  const seit = saisonNr(gekommen?.seasonId ?? gm?.assignment.changedSeasonId ?? "season-1");
  const platzInLiga = ligageldPlatzFuer(gameState, teamId);
  const platz = [`Liga ${sponsorLigaVon(gameState, teamId)}`, platzInLiga ? `Platz ${platzInLiga}` : null].filter(Boolean).join(", ");
  const stationSatz = [gm ? `${team.name} seit Saison ${seit}` : team.name, platz].filter(Boolean).join(" · ");

  const wirkung: KlubAkteDetail["wirkung"] = [];
  const zwischenMenschen = basis.mitspieler;
  if (!zwischenMenschen) {
    const tisch = klubTischWirkung(gameState, teamId, meinTeamId);
    if (tisch.aufschlag > 0) wirkung.push({ art: "schlecht", text: `Ihre Spieler kosten dich ${Math.round(tisch.aufschlag * 100)} % mehr.` });
    if (tisch.geduld < 0) wirkung.push({ art: "schlecht", text: "Am Tisch verlieren sie schneller die Geduld." });
    if (tisch.geduld > 0) wirkung.push({ art: "gut", text: "Am Tisch haben sie mehr Geduld mit dir." });
  }
  // Der Kredit folgt der Klub-Beziehung (`loan-service.ts`: ab −4 kein Angebot, sonst Nachlass nach dem Wert).
  if (basis.wert <= -4) wirkung.push({ art: "schlecht", text: "Von ihnen bekommst du keinen Kredit." });
  else if (basis.wert >= 2) wirkung.push({ art: "gut", text: "Ein Kredit von ihnen ist etwas günstiger." });
  if (wirkung.length === 0) wirkung.push({ art: "ruhig", text: "Geschäft wie mit jedem anderen auch." });

  const kredite = (gameState.seasonState.loans ?? [])
    .filter((l) => l.lenderType === "team" && l.status === "active")
    .flatMap((l) => {
      if (l.lenderTeamId === teamId && l.borrowerTeamId === meinTeamId) return [`Du schuldest ihnen noch ${geld(l.principalOutstanding)}.`];
      if (l.lenderTeamId === meinTeamId && l.borrowerTeamId === teamId) return [`Sie schulden dir noch ${geld(l.principalOutstanding)}.`];
      return [];
    });

  const stationen: string[] = [];
  if (gekommen) {
    const vorgaenger = getTeamGeneralManagerProfile(gekommen.alterGmId)?.name;
    if (vorgaenger) stationen.push(`Hier Nachfolger von ${vorgaenger}${gekommen.grund ? ` (${ENTLASSUNGS_GRUND[gekommen.grund] ?? "entlassen"})` : ""}.`);
  }
  for (const w of [...wechsel].reverse()) {
    if (!gmId || w.alterGmId !== gmId) continue;
    stationen.push(`Früher bei ${nameVon(gameState, w.teamId)}, bis Saison ${saisonNr(w.seasonId)}${w.grund ? ` (${ENTLASSUNGS_GRUND[w.grund] ?? "entlassen"})` : ""}.`);
  }

  return {
    ...basis,
    stationen: stationen.slice(0, 3),
    portraet: gm ? gmPortraetPfad(gm.assignment.gmId) : null,
    charakterSatz: gm ? CHARAKTER_SATZ[managerCharakterFuer(gameState, teamId)](er) : null,
    stationSatz,
    zitat: staerkste ? ZITAT[staerkste.tat] : null,
    erinnerungen: eintraege,
    vonHausAus: klubStufe(klubStartwert(teamId, meinTeamId)),
    wirkung,
    arena: direkteDuelle(gameState, meinTeamId, teamId),
    kredite,
    tickt: gm ? SO_TICKT[gm.profile.archetype] : null,
    abzugeben: abgabeZeilen(gameState, meinTeamId, teamId),
    schonImmer: !basis.mitspieler && basis.stufe !== "neutral" && klubStufe(klubStartwert(teamId, meinTeamId)) === basis.stufe,
    handel: handelMit(gameState, meinTeamId, teamId),
    leihe: leiheAktivFuer(gameState) || gameState.rosters.some((r) => r.leihe && [r.teamId, r.leihe.verleiherTeamId].includes(meinTeamId)),
    geschaefte: (gameState.seasonState.angebote ?? [])
      .filter(
        (a) =>
          a.status === "ausgefuehrt" &&
          ((a.kaeuferTeamId === meinTeamId && a.verkaeuferTeamId === teamId) || (a.kaeuferTeamId === teamId && a.verkaeuferTeamId === meinTeamId)),
      )
      .reverse()
      .slice(0, 3)
      .map((a) => {
        const spieler = spielerName(gameState, a.playerId);
        const preis = geld(a.preis ?? a.betrag);
        return {
          id: a.id,
          text: a.kaeuferTeamId === meinTeamId ? `${spieler} kam zu dir, ${preis}.` : `${spieler} ging zu ihnen, ${preis}.`,
          wann: `Saison ${saisonNr(a.seasonId)}`,
        };
      }),
  };
}

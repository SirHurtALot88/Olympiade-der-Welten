/**
 * START, SPIELSTAENDE, NEUES SPIEL (30.11.): reine Hilfen ohne React, damit Tests sie ohne Browser pruefen koennen.
 * Vorlage: public/mockups/neues-spiel-modern-30-11.html, Erklaerung: docs/design/neues-spiel-modern-30-11.md.
 */
import { spieltagNummer } from "@/lib/season/spieltag-kennung";
import { MINDESTKADER } from "@/lib/resolve/kader-regel";
import type { DelegationStufe, DelegationBereich } from "@/lib/data/olyDataTypes";
import { DELEGATION_BEREICHE, DELEGATION_BEREICH_LABEL, DELEGATION_STUFEN, type DelegationTeamWahl } from "@/lib/foundation/team-delegation";
import type { FoundationSaveMode } from "@/lib/persistence/foundation-save-mode";
import { matchesFoundationSaveMode } from "@/lib/persistence/foundation-save-mode";
import type { SaveSummary } from "@/lib/persistence/types";
import type { NewGameTeamPreview } from "@/lib/game/new-game-setup-service";

export type StartAnsicht = "start" | "neu" | "raum";
export type Wer = "chris" | "franky" | "ramona" | "ki";
export type MenschWer = Exclude<Wer, "ki">;

export const WER_INFO: Record<Wer, { name: string; kurz: string; farbe: string }> = {
  chris: { name: "Chris", kurz: "C", farbe: "--chris" },
  franky: { name: "Franky", kurz: "F", farbe: "--franky" },
  ramona: { name: "Ramona", kurz: "R", farbe: "--ramona" },
  ki: { name: "KI", kurz: "KI", farbe: "--ki" },
};

/** Hoechstens so viele Klubs je Mensch beim Anlegen (Obergrenze des freien Anlege-Wegs, `getGameModeOwnershipLimits("custom")`). */
export const MAX_KLUBS_JE_MENSCH = 4;

/**
 * Der erste Klub eines Menschen bekommt seinen eigenen GM: dann zeigen Teamwahl und Steckbrief dessen Werte statt der KI-Werte
 * (dieselbe Regel wie beim Anlegen, `festeGmZuteilungBeiSpielstart`).
 */
export function mitMenschGm<T extends Pick<NewGameTeamPreview, "teamId" | "gm" | "fuerMensch" | "ausrichtung" | "vorstand">>(teams: T[], besitz: Record<string, Wer>): T[] {
  const vergeben = new Set<Wer>();
  return teams.map((t) => {
    const wer = besitz[t.teamId];
    if (!wer || wer === "ki" || vergeben.has(wer)) return t;
    vergeben.add(wer);
    const eigen = t.fuerMensch?.[wer];
    return eigen ? { ...t, gm: eigen.gm, ausrichtung: eigen.ausrichtung, vorstand: eigen.vorstand } : t;
  });
}

/** Die acht Schritte des `newGameFlow` bis zur Einsatzliste, in der Reihenfolge von `buildNewGameStateFromBaseline`. */
export const FLOW_SCHRITTE: ReadonlyArray<{ stepId: string; titel: string; text: string }> = [
  { stepId: "season_intro", titel: "Saison-Info", text: "Regeln, Disziplinplan, Termine" },
  { stepId: "team_confirm", titel: "Team bestätigen", text: "welches Team zuerst" },
  { stepId: "roster_review", titel: "Kader ansehen", text: "Stärken, Lücken, Verträge" },
  { stepId: "first_transfers", titel: "Erste Transfers", text: "Markt und Draft" },
  { stepId: "fill_roster", titel: "Kader füllen", text: `Pflichtkader ${MINDESTKADER}` },
  { stepId: "training_facilities", titel: "Training und Gebäude", text: "Ziel-Disziplin, erster Ausbau" },
  { stepId: "choose_sponsor", titel: "Sponsor wählen", text: "Vertragsart, Farb-Partner" },
  { stepId: "set_lineup", titel: "Einsatzliste", text: "Spieltag 1 aufstellen" },
];

export const STUFEN_REIHENFOLGE: DelegationStufe[] = ["voll_selbst", "halbautomatik", "voll_ki"];

/** Je Bereich: erledigt ihn die KI (`true`) oder der Mensch selbst? Direkt aus `DELEGATION_STUFEN`, nichts nachgebaut. */
export function bereicheDerStufe(
  stufe: DelegationStufe,
  abweichend?: DelegationTeamWahl["bereiche"],
): Array<{ bereich: DelegationBereich; label: string; ki: boolean }> {
  return DELEGATION_BEREICHE.map((bereich) => ({
    bereich,
    label: DELEGATION_BEREICH_LABEL[bereich],
    ki: (abweichend?.[bereich] ?? DELEGATION_STUFEN[stufe][bereich]) === "ki",
  }));
}

/** Kurzwoerter je Bereich fuer den Erklaersatz unter den Stufen-Knoepfen. */
const BEREICH_KURZ: Record<DelegationBereich, string> = {
  einsatzliste: "Aufstellung",
  draft: "Draft",
  transfers: "Transfers und Verträge",
  training: "Training",
  gebaeude: "Gebäude",
  sponsor: "Sponsor",
  ausruestung: "Ausrüstung",
  vorstand: "Vorstand",
  kapitaen: "Kapitän",
  ereignisse: "Briefe",
  marketing: "Marketing",
};

/** Ein Satz: was macht der Mensch, was die KI? Aus den wirksamen Bereichen, damit Einzelschalter mitzaehlen. */
export function delegationSatz(wahl: DelegationTeamWahl): { du: string; ki: string } {
  const zeilen = bereicheDerStufe(wahl.stufe, wahl.bereiche);
  const selbst = zeilen.filter((z) => !z.ki).map((z) => BEREICH_KURZ[z.bereich]);
  const ki = zeilen.filter((z) => z.ki).map((z) => BEREICH_KURZ[z.bereich]);
  if (ki.length === 0) return { du: "alles", ki: "nichts" };
  if (selbst.length === 0) return { du: "nichts", ki: "alles, auch Draft und Transfers" };
  // Die kuerzere Seite wird aufgezaehlt, die andere ist der Rest.
  return selbst.length <= ki.length ? { du: selbst.join(", "), ki: "den ganzen Rest" } : { du: "den ganzen Rest", ki: ki.join(", ") };
}

/* ---------------------------------------------------------------- Spielstand-Liste */

export type SpielstandSpalte = "name" | "modus" | "saison" | "menschen" | "zeit";

export type SpielstandZeile = SaveSummary & { saveMode?: FoundationSaveMode | string };

export function istTestSpielstand(s: SaveSummary): boolean {
  const meta = s.scenarioMeta;
  return String(meta?.scenarioType ?? "").startsWith("sandbox") || meta?.isStableTestPoint === true || meta?.allowTestWrites === true;
}

/** "S1 · Spieltag" als Sortierschluessel: Saisonnummer mal 1000 plus Spieltag. */
export function saisonSpieltagSchluessel(s: SaveSummary): number {
  const saison = Number(String(s.scenarioMeta?.activeSeasonId ?? "").match(/(\d+)\s*$/)?.[1] ?? 0);
  const tag = spieltagNummer(String(s.scenarioMeta?.activeMatchday ?? "")) ?? 0;
  return saison * 1000 + tag;
}

export function saisonSpieltagText(s: SaveSummary, spieltagAnzahl?: number): string {
  const saison = String(s.scenarioMeta?.activeSeasonId ?? "").match(/(\d+)\s*$/)?.[1];
  const tag = spieltagNummer(String(s.scenarioMeta?.activeMatchday ?? ""));
  if (!saison) return "—";
  const rest = tag ? ` · Spieltag ${tag}${spieltagAnzahl ? ` / ${spieltagAnzahl}` : ""}` : " · Draft";
  return `Saison ${saison}${rest}`;
}

/** Wie viele Teams stehen unter Menschen? Nur wenn der Spielstand es sagt (`humanControlledTeamCount`), sonst `null`: nicht raten. */
export function menschenTeamAnzahl(s: SaveSummary & { menschenTeams?: number }): number | null {
  const n = s.menschenTeams ?? s.scenarioMeta?.humanControlledTeamCount;
  return typeof n === "number" && Number.isFinite(n) ? n : null;
}

export function filtereSpielstaende(saves: SaveSummary[], bereich: FoundationSaveMode): SaveSummary[] {
  return bereich === "all" ? saves : saves.filter((s) => matchesFoundationSaveMode(bereich, s));
}

export function sortiereSpielstaende(saves: SaveSummary[], spalte: SpielstandSpalte, absteigend: boolean): SaveSummary[] {
  const wert = (s: SaveSummary): string | number => {
    switch (spalte) {
      case "name":
        return s.name.toLocaleLowerCase("de");
      case "modus":
        return s.scenarioMeta?.gameMode === "battle" ? 1 : 0;
      case "saison":
        return saisonSpieltagSchluessel(s);
      case "menschen":
        return menschenTeamAnzahl(s) ?? -1;
      case "zeit":
        return s.updatedAt;
    }
  };
  return [...saves].sort((a, b) => {
    const x = wert(a);
    const y = wert(b);
    const c = x < y ? -1 : x > y ? 1 : 0;
    return (absteigend ? -c : c) || a.name.localeCompare(b.name, "de");
  });
}

/** Marken je Spielstand (zweite Zeile unter dem Namen): Testspiel, Stable Testpoint, S1-Endstand, S2-Start. */
export function spielstandMarken(s: SaveSummary): Array<{ text: string; art: "a" | "b" | "" }> {
  const meta = s.scenarioMeta;
  const marken: Array<{ text: string; art: "a" | "b" | "" }> = [];
  // Eine Marke, in Spielersprache: die Schalter heißen intern Sandbox und Test-Schreibzugriffe.
  if (String(meta?.scenarioType ?? "").startsWith("sandbox") || meta?.allowTestWrites) marken.push({ text: "Testspiel", art: "a" });
  if (meta?.isStableTestPoint) marken.push({ text: "Stable Testpoint", art: "b" });
  if (meta?.containsFinalStandings) marken.push({ text: "S1-Endstand", art: "" });
  if (meta?.containsSeasonHistory) marken.push({ text: "Saisonhistorie", art: "" });
  return marken;
}

/* ---------------------------------------------------------------- Klub-Verteilung */

export type KlubBesitz = Record<string, Wer>;

export function zaehleBesitz(besitz: KlubBesitz, wer: Wer): number {
  return Object.values(besitz).filter((w) => w === wer).length;
}

/**
 * Ein Klick auf einen Klub mit dem gewaehlten Pinsel. Gleicher Besitzer: zurueck an die KI; sonst dem Pinsel geben, solange er
 * unter seiner Obergrenze liegt. Liefert den neuen Besitz oder `null` samt Grund, wenn die Obergrenze greift.
 */
export function klubKlick(
  besitz: KlubBesitz,
  teamId: string,
  pinsel: Wer,
  max = MAX_KLUBS_JE_MENSCH,
): { besitz: KlubBesitz; grund: string | null } {
  const jetzt = besitz[teamId] ?? "ki";
  if (pinsel === "ki" || jetzt === pinsel) return { besitz: { ...besitz, [teamId]: "ki" }, grund: null };
  if (zaehleBesitz(besitz, pinsel) >= max) {
    return { besitz, grund: `${WER_INFO[pinsel].name} hat schon ${max} Teams. Erst eines freigeben.` };
  }
  return { besitz: { ...besitz, [teamId]: pinsel }, grund: null };
}

export function teamIdsVon(besitz: KlubBesitz, wer: Wer): string[] {
  return Object.entries(besitz)
    .filter(([, w]) => w === wer)
    .map(([id]) => id);
}

/* ---------------------------------------------------------------- Antwort der leichten Uebersicht */

/** Form der Antwort von `GET /api/singleplayer-state/uebersicht`. */
export type Uebersicht = {
  activeSaveId: string | null;
  saves: Array<SaveSummary & { menschenTeams?: number }>;
  aktiv: {
    saveId: string;
    chris: string[];
    franky: string[];
    ramona: string[];
    kiAnzahl: number;
    teamAnzahl: number;
    saisonId: string;
    spieltag: string;
    spieltagAnzahl: number;
  } | null;
  importStatus: {
    spieler: number;
    teams: number;
    gemappt: number;
    warnungen: Array<{ type: string; message: string }>;
  } | null;
};

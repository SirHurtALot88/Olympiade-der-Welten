/**
 * SAISONSTART-WAHLEN (25.12., Chris: „dauerkarten muss im flow gewählt werden“, „markenbotschafter auch“, „kapitän benenne muss auch in den
 * flow“, dazu alles, was man sonst wählt oder nominiert; `docs/regeln/start-ziele.md`).
 *
 * Zwei Sammelschritte des geführten Ablaufs, jede Saison vor Spieltag 1: **Verein** (nach dem Sponsor, vor den Transfers) und **Mannschaft**
 * (nach den Transfers, wenn der Kader steht). Nur für ein selbst geführtes Menschen-Team; KI-Klubs und delegierte Bereiche wählen wie bisher
 * von selbst. Rein, ohne Schreibwege: Ablauf, Fenster, Seiten und Arena fragen dieselben Funktionen. Die Regeln, was ohne Wahl gilt, sind
 * unverändert, jeder Vorschlag kommt aus der vorhandenen Rechnung.
 */
import { DAUERKARTEN_LABEL } from "@/lib/arena/arena-modell";
import { arenaAktiv } from "@/lib/arena/arena-regel";
import { dauerkartenFuer, dauerkartenRegelStufe, holeArenaStand } from "@/lib/arena/arena-stand";
import type { DauerkartenStufe } from "@/lib/arena/arena-typen";
import { gespielteSpieltage } from "@/lib/contracts/verlaengerung-in-saison";
import type { DelegationBereich, GameState } from "@/lib/data/olyDataTypes";
import { SIEG_STUFEN, TREUE_STUFEN } from "@/lib/finance/vorstand-praemien";
import { normalisiereFinanzwert } from "@/lib/finance/ki-ruecklage";
import { activeTeamTransfersFinalized } from "@/lib/foundation/form-card-flow";
import { buildTeamControlSettingsMap } from "@/lib/foundation/team-control-settings";
import { isBereichDelegiert } from "@/lib/foundation/team-delegation";
import { besteSechs, gewaehltesAushaengeschild, kiAushaengeschild } from "@/lib/marketing/marketing-kontext";
import { WERBESATZ_NAMEN } from "@/lib/marketing/marketing-modell";
import { marketingAktiv, werbeklauselAktiv, werbeKurveFuer } from "@/lib/marketing/marketing-regel";
import { marketingBotschafterKandidaten, marketingTeamUebersicht } from "@/lib/marketing/marketing-team";
import { kiKlauselFuerTeam } from "@/lib/marketing/werbesatz";
import { gespeicherterKapitaen, KAPITAEN_AUTO_QUELLE, kapitaensVorschlag } from "@/lib/morale/kapitaens-binde";
import { KAPITAENS_ROLLEN_NAME } from "@/lib/morale/kapitaens-profil-rechner";

export type SaisonstartWahl = "dauerkarten" | "werbesatz" | "kapitaen" | "botschafter" | "training" | "praemien";
export type SaisonstartSchritt = "verein" | "mannschaft";
/** "entfaellt": fuer dieses Team gibt es die Wahl jetzt nicht (Regel aus, delegiert, noch nicht dran, Saison laeuft). */
export type SaisonstartStand = "offen" | "erledigt" | "entfaellt";

export const SAISONSTART_WAHLEN: Record<SaisonstartSchritt, readonly SaisonstartWahl[]> = {
  verein: ["dauerkarten", "werbesatz"],
  mannschaft: ["kapitaen", "botschafter", "training", "praemien"],
};

export const SAISONSTART_SCHRITT_ID: Record<SaisonstartSchritt, string> = {
  verein: "saisonstart_verein",
  mannschaft: "saisonstart_mannschaft",
};

export const SAISONSTART_SCHRITT_TITEL: Record<SaisonstartSchritt, string> = { verein: "Verein", mannschaft: "Mannschaft" };

export const SAISONSTART_TITEL: Record<SaisonstartWahl, string> = {
  dauerkarten: "Dauerkarten",
  werbesatz: "Werbegeld aufteilen",
  kapitaen: "Kapitän und Vize",
  botschafter: "Markenbotschafter",
  training: "Trainingshärte",
  praemien: "Prämien",
};

/** Wer die Wahl sonst trifft, wenn sie an die KI delegiert ist. */
const BEREICH: Record<SaisonstartWahl, DelegationBereich> = {
  dauerkarten: "gebaeude",
  werbesatz: "transfers",
  kapitaen: "kapitaen",
  botschafter: "sponsor",
  training: "training",
  praemien: "vorstand",
};

/** Vor Spieltag 1, Startdraft (falls es einen gibt) vorbei, und der Mensch fuehrt diesen Bereich selbst. */
export function menschIstDran(gameState: GameState, teamId: string | null | undefined, bereich: DelegationBereich): teamId is string {
  if (!teamId || !gameState.teams.some((team) => team.teamId === teamId)) return false;
  if (gespielteSpieltage(gameState) > 0 || (gameState.season.currentMatchday ?? 1) > 1) return false;
  if ((gameState.seasonState.spieltagFinanzen ?? []).some((z) => z.seasonId === gameState.season.id && z.teamId === teamId)) return false;
  const draft = gameState.seasonState.ligaDraft;
  if (draft && draft.saisonId === gameState.season.id && draft.status !== "fertig") return false;
  if (!draft && gameState.season.id === "season-1" && gameState.seasonState.leagueSetupStatus === "in_progress") return false;
  const einstellung = buildTeamControlSettingsMap(gameState.teams, gameState.seasonState.teamControlSettings)[teamId];
  return einstellung?.controlMode === "manual" && !isBereichDelegiert(einstellung, bereich);
}

const hatImKader = (gameState: GameState, teamId: string, playerId: string | null | undefined) =>
  Boolean(playerId) && gameState.rosters.some((r) => r.teamId === teamId && r.playerId === playerId);

export function saisonstartStand(
  gameState: GameState,
  teamId: string | null | undefined,
  art: SaisonstartWahl,
  optionen: { kaderSteht?: boolean } = {},
): SaisonstartStand {
  if (!menschIstDran(gameState, teamId, BEREICH[art])) return "entfaellt";
  // `kaderSteht`: die Preseason-Woche „Der Kader steht“ fragt nach dem Markt, auch ohne „Transfers finalisieren“.
  if (!optionen.kaderSteht && SAISONSTART_WAHLEN.mannschaft.includes(art)) {
    // Erst wenn der Kader steht: sonst waehlt man jemanden, der gleich verkauft wird.
    if (!activeTeamTransfersFinalized(gameState, teamId) || !gameState.rosters.some((r) => r.teamId === teamId)) return "entfaellt";
  }
  const stand = (erledigt: boolean): SaisonstartStand => (erledigt ? "erledigt" : "offen");
  const seasonId = gameState.season.id;
  switch (art) {
    case "dauerkarten": {
      if (!arenaAktiv(gameState)) return "entfaellt";
      const arena = holeArenaStand(gameState, teamId);
      return stand(arena.dauerkarten?.seasonId === arena.seasonId);
    }
    case "werbesatz":
      if (!marketingAktiv(gameState) || !werbeKurveFuer(gameState)) return "entfaellt";
      return stand(gameState.seasonState.marketingSatz?.[teamId] !== undefined);
    case "kapitaen": {
      const binde = gespeicherterKapitaen(gameState, teamId);
      // In der Preseason-Woche zählt nur eine eigene Wahl; der automatisch eingetragene Vorschlag ist noch keine.
      if (optionen.kaderSteht && binde?.source === KAPITAEN_AUTO_QUELLE) return "offen";
      return stand(hatImKader(gameState, teamId, binde?.playerId));
    }
    case "botschafter":
      if (!werbeklauselAktiv(gameState) || besteSechs(gameState, teamId).length === 0) return "entfaellt";
      return stand(Boolean(gewaehltesAushaengeschild(gameState, teamId)?.gesperrt));
    case "training":
      return stand(gameState.seasonState.trainingIntensityConfirmations?.[teamId]?.seasonId === seasonId);
    case "praemien":
      return stand(gameState.seasonState.vorstandPraemien?.[teamId]?.seasonId === seasonId);
  }
}

/**
 * Leiste auf der Trainingsseite (01.01.): `null` = keine, sonst ob die Härte noch unbestätigt ist. In Preseason-Woche 3
 * (`kaderSteht`) bleibt sie auch nach der ersten Änderung stehen, als Weg zurück in den Ablauf.
 */
export function trainingSaisonstartLeiste(gameState: GameState, teamId: string | null | undefined, kaderSteht: boolean): { offen: boolean } | null {
  const stand = saisonstartStand(gameState, teamId, "training", { kaderSteht });
  if (stand === "offen") return { offen: true };
  return kaderSteht && stand === "erledigt" ? { offen: false } : null;
}

/** Ein Sammelschritt ist offen, solange eine seiner Wahlen offen ist; er entfaellt, wenn es keine einzige gibt. */
export function saisonstartSchrittStand(gameState: GameState, teamId: string | null | undefined, schritt: SaisonstartSchritt): SaisonstartStand {
  const staende = SAISONSTART_WAHLEN[schritt].map((art) => saisonstartStand(gameState, teamId, art));
  if (staende.includes("offen")) return "offen";
  return staende.includes("erledigt") ? "erledigt" : "entfaellt";
}

/** Der erste offene Sammelschritt eines Teams, sonst `null`. */
export function offenerSaisonstartSchritt(gameState: GameState, teamId: string | null | undefined): SaisonstartSchritt | null {
  return (["verein", "mannschaft"] as const).find((schritt) => saisonstartSchrittStand(gameState, teamId, schritt) === "offen") ?? null;
}

const prozent = (anteil: number) => `${Math.round(anteil * 100)} %`;
const c2 = (v: number) => `${v.toLocaleString("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} C`;

const spielerName = (gameState: GameState, playerId: string | null | undefined) => gameState.players.find((p) => p.id === playerId)?.name ?? null;

/** „10× Mittel · 2× Hart“ über den Kader; ohne Modus zählt „Mittel“ (Vorgabe neuer Spieler). */
function trainingsVerteilung(gameState: GameState, teamId: string): string {
  const ids = new Set(gameState.rosters.filter((r) => r.teamId === teamId).map((r) => r.playerId));
  const zahl = { leicht: 0, mittel: 0, hart: 0 };
  for (const p of gameState.players) if (ids.has(p.id)) zahl[p.trainingMode ?? "mittel"] += 1;
  return (["leicht", "mittel", "hart"] as const)
    .filter((m) => zahl[m] > 0)
    .map((m) => `${zahl[m]}× ${m === "leicht" ? "Leicht" : m === "mittel" ? "Mittel" : "Hart"}`)
    .join(" · ");
}

/** Was gerade gilt, als kurzer Text für die Zeile im Fenster. */
export function saisonstartStandText(gameState: GameState, teamId: string, art: SaisonstartWahl): string {
  const offen = saisonstartStand(gameState, teamId, art) === "offen";
  switch (art) {
    case "dauerkarten": {
      const wahl = holeArenaStand(gameState, teamId).dauerkarten;
      return offen || !wahl ? "noch offen" : DAUERKARTEN_LABEL[wahl.stufe];
    }
    case "werbesatz": {
      const wahl = gameState.seasonState.marketingSatz?.[teamId];
      return wahl === undefined ? "noch offen, es gilt „Ausgewogen“" : WERBESATZ_NAMEN[String(wahl) as "-1" | "0" | "1"];
    }
    case "kapitaen": {
      if (offen) return "noch offen";
      const record = gespeicherterKapitaen(gameState, teamId);
      return record ? `${record.playerName}${record.vizePlayerName ? `, Vize ${record.vizePlayerName}` : ""}` : "noch offen";
    }
    case "botschafter":
      return offen ? "noch offen" : (spielerName(gameState, gewaehltesAushaengeschild(gameState, teamId)?.playerId) ?? "noch offen");
    case "training":
      return `${trainingsVerteilung(gameState, teamId)}${offen ? " (noch nicht bestätigt)" : ""}`;
    case "praemien": {
      if (offen) return "noch offen, bisher keine";
      const plan = gameState.seasonState.vorstandPraemien?.[teamId];
      if (!plan || (plan.siegStufe === 0 && plan.treueStufe === 0)) return "keine";
      return `Sieg ${SIEG_STUFEN[plan.siegStufe]?.titel ?? "Aus"}, Treue ${TREUE_STUFEN[plan.treueStufe]?.titel ?? "Aus"}`;
    }
  }
}

export type SaisonstartEmpfehlung = { kurz: string; grund: string } & (
  | { art: "dauerkarten"; stufe: DauerkartenStufe }
  | { art: "werbesatz"; stufe: -1 | 0 | 1 }
  | { art: "kapitaen"; kapitaenId: string; vizeId: string | null }
  | { art: "botschafter"; playerId: string }
  | { art: "training" }
  | { art: "praemien"; siegStufe: number; treueStufe: number }
);

export function saisonstartEmpfehlung(gameState: GameState, teamId: string, art: SaisonstartWahl): SaisonstartEmpfehlung | null {
  switch (art) {
    case "dauerkarten": {
      const { stufe, auslastung, kasseKnapp } = dauerkartenRegelStufe(gameState, teamId);
      const lage =
        auslastung < 0.7
          ? "klar unter 75 %, der Rabatt kostet dich also nichts"
          : auslastung > 0.8
            ? "über 75 %, an der Tageskasse bringen die Plätze mehr"
            : "nah an der Schwelle von 75 %, die Mitte ist am sichersten";
      return {
        art,
        stufe,
        kurz: `${DAUERKARTEN_LABEL[stufe]} (+${c2(dauerkartenFuer(gameState, teamId, stufe).geld)} sofort)`,
        grund: `Erwartet sind rund ${prozent(auslastung)} Auslastung, ${lage}${kasseKnapp ? "; weil die Kasse knapp ist, eine Stufe mehr" : ""}.`,
      };
    }
    case "werbesatz": {
      const stufe = kiKlauselFuerTeam(gameState, teamId);
      const gs: GameState = { ...gameState, seasonState: { ...gameState.seasonState, marketingSatz: { ...(gameState.seasonState.marketingSatz ?? {}), [teamId]: stufe } } };
      const anteil = marketingTeamUebersicht(gs, teamId).teamAnteile;
      const finanzwert = Math.round(normalisiereFinanzwert(gameState.teamIdentities?.find((i) => i.teamId === teamId)?.finances ?? 5));
      return {
        art,
        stufe,
        kurz: WERBESATZ_NAMEN[String(stufe) as "-1" | "0" | "1"],
        grund: `So wählt ein Verein mit deiner Finanzlage (${finanzwert} von 10); das bringt rund ${c2(anteil)} je Saison in die Kasse.`,
      };
    }
    case "kapitaen": {
      const v = kapitaensVorschlag(gameState, teamId);
      if (!v) return null;
      return {
        art,
        kapitaenId: v.kapitaen.id,
        vizeId: v.vize?.id ?? null,
        kurz: v.vize ? `${v.kapitaen.name}, Vize ${v.vize.name}` : v.kapitaen.name,
        grund: `${v.kapitaen.name} bringt als Kapitän in deinem Kader am meisten (${KAPITAENS_ROLLEN_NAME[v.kapitaenProfil.rolle]}).`,
      };
    }
    case "botschafter": {
      const playerId = kiAushaengeschild(gameState, teamId);
      const name = besteSechs(gameState, teamId).find((k) => k.player.id === playerId)?.player.name;
      if (!playerId || !name) return null;
      const zusatz = marketingBotschafterKandidaten(gameState, teamId).find((k) => k.playerId === playerId)?.zusatz ?? 0;
      return {
        art,
        playerId,
        kurz: name,
        grund: `Von deinen sechs Besten bringt ${name} als Gesicht am meisten dazu: ${zusatz >= 0 ? "+" : "−"}${c2(Math.abs(zusatz))} für dein Team in dieser Saison.`,
      };
    }
    case "training":
      return {
        art,
        kurz: `So lassen: ${trainingsVerteilung(gameState, teamId)}`,
        grund: "Härter bringt mehr Zuwachs und kostet mehr Kraft. Du kannst jeden Spieler jederzeit umstellen.",
      };
    case "praemien":
      return {
        art,
        siegStufe: 0,
        treueStufe: 0,
        kurz: "Keine Prämie",
        grund: "Kostet nichts aus dem Gehaltstopf; eine Prämie kannst du im Büro jederzeit dazunehmen.",
      };
  }
}

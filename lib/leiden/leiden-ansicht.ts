/**
 * ANZEIGE DER LEIDEN (rein): was der betrachtende Manager über die Leiden eines Spielers wissen darf und wie es dasteht.
 * Eigener Kader: alles (Anlass, Abzug, Behandlung). Fremde nach Scouting-Stufe: 0 nichts, 1 bis 3 „Auffälligkeit“, 4 der Name, ab 5 auch die Stufe.
 * Jede Fläche (Akte, Einsatzliste, Kader, Markt) fragt diese eine Funktion.
 */
import type { GameState, Player, PlayerLeidenRecord } from "@/lib/data/olyDataTypes";
import { spielerLeidenAktivFuer } from "@/lib/resolve/spieler-leiden";
import { scoutSpannenStufeFuer } from "@/lib/scouting/scout-sicht";
import { LEIDEN_STUFE_NAME, leidenDef } from "./leiden-anzeige";
import { behandlungsAngebot, behandlungWaehlbar } from "./leiden-angebot";
import { behandlungsPlan, behandlungsSchluessel, rehaStufeVon } from "./leiden-behandlung";
import type { LeidenId } from "./leiden-icons";
import { LEIDEN_TRAINING_MINUS, PSYCHOLOGISCHER_DIENST_AB, leidenArt } from "./leiden-tabelle";
import { leidenMoralZeilen, leidenRef } from "./leiden-wirkung";

export type LeidenEintragAnsicht = {
  id: LeidenId;
  name: string;
  /** `null`, wenn der Betrachter die Stufe nicht kennt. */
  stufe: 1 | 2 | 3 | null;
  /** „schwer“, „chronisch“, „bleibende Folge“ oder `null`. */
  zusatz: string | null;
  ausloeser: string | null;
  /** „Will −12,6 · Determination −5,4“ */
  attribute: string | null;
  folgen: string | null;
  behandlung: string | null;
  /** Abgezogene Punkte je Attribut (klein geschrieben); nur für den eigenen Klub gefüllt. */
  abzug: Array<{ attribut: string; punkte: number }>;
  /** Alles zusammen für den Hover, mehrzeilig. */
  hover: string;
};

export type LeidenAnsicht =
  | { art: "nichts" }
  | { art: "auffaellig"; hover: string }
  | { art: "bekannt"; voll: boolean; eintraege: LeidenEintragAnsicht[] };

const NICHTS: LeidenAnsicht = { art: "nichts" };
const zahl = (w: number) => w.toLocaleString("de-DE", { maximumFractionDigits: 1 });
const gross = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function behandlungsText(gameState: GameState, teamId: string, player: Player, l: PlayerLeidenRecord): string {
  if (l.bleibt) return "Ausgeheilt, der Rest bleibt.";
  if (l.rest == null) return "Chronisch: heilt nicht.";
  if (behandlungWaehlbar(gameState)) {
    const a = behandlungsAngebot(gameState, teamId, player, l)!;
    const halbNeu = l.start >= 2 ? " Ohne Behandlung heilt nur die Hälfte." : "";
    if (a.laeuft) return `In Behandlung: ${a.ort}.`;
    if (a.gewaehlt) return `Behandlung pausiert. ${a.sperrText}${halbNeu}`;
    return `Nicht in Behandlung.${halbNeu}`;
  }
  const stufe = rehaStufeVon(gameState, teamId);
  const kader = new Set(gameState.rosters.filter((r) => r.teamId === teamId).map((r) => r.playerId));
  const platz = behandlungsPlan(gameState.players.filter((p) => kader.has(p.id) && p.leiden?.length), stufe).has(behandlungsSchluessel(player.id, l.id));
  if (platz) return leidenArt(l.id) === "seele" ? "In Behandlung beim Psychologischen Dienst." : "In Behandlung im Reha-Zentrum.";
  const halb = l.start >= 2 ? " Ohne Behandlung heilt nur die Hälfte." : "";
  if (leidenArt(l.id) === "seele" && stufe < PSYCHOLOGISCHER_DIENST_AB) return `Keine Behandlung: Der Psychologische Dienst braucht das Reha-Zentrum Stufe ${PSYCHOLOGISCHER_DIENST_AB}.${halb}`;
  if (stufe < 1) return `Keine Behandlung: ohne Reha-Zentrum.${halb}`;
  return `Kein freier Behandlungsplatz.${halb}`;
}

function eintragVoll(gameState: GameState, teamId: string, player: Player, l: PlayerLeidenRecord): LeidenEintragAnsicht {
  const def = leidenDef(l.id);
  const werte = player.attributAbzuege?.find((z) => z.ref === leidenRef(l))?.werte ?? {};
  const attribute =
    [def.primaer, def.zweit]
      .map((name) => [name, werte[name.toLowerCase() as keyof typeof werte] ?? 0] as const)
      .filter(([, w]) => w > 0)
      .map(([name, w]) => `${name} −${zahl(w)}`)
      .join(" · ") || null;
  const moral = leidenMoralZeilen({ leiden: [l] })[0]?.wert;
  const folgen = l.bleibt ? null : `Training −${Math.round(LEIDEN_TRAINING_MINUS[l.stufe - 1]! * 100)} % · Moral −${Math.abs(moral ?? 0)}`;
  const drueckt = gameState.playerPotential?.find((r) => r.playerId === player.id)?.potenzialSchaeden?.some((z) => z.ref === `${leidenRef(l)}:${l.seit.seasonId}:${l.seit.matchdayId}`);
  const mitPotenzial = [folgen, drueckt ? "Potenzial gedrückt" : null].filter(Boolean).join(" · ") || null;
  const zusatz = l.bleibt ? "bleibende Folge" : l.rest == null ? `${LEIDEN_STUFE_NAME[l.stufe]}, chronisch` : LEIDEN_STUFE_NAME[l.stufe];
  const behandlung = behandlungsText(gameState, teamId, player, l);
  return {
    id: l.id,
    name: def.name,
    stufe: l.stufe,
    zusatz,
    ausloeser: l.ausloeser,
    attribute,
    folgen: mitPotenzial,
    behandlung,
    abzug: Object.entries(werte).flatMap(([attribut, punkte]) => (typeof punkte === "number" && punkte > 0 ? [{ attribut, punkte }] : [])),
    hover: [`${def.name} (${zusatz})`, `Anlass: ${l.ausloeser}`, [attribute, mitPotenzial].filter(Boolean).join(" · "), behandlung].filter(Boolean).join("\n"),
  };
}

export function leidenAnsichtFuer(
  gameState: GameState | null | undefined,
  player: Pick<Player, "id" | "leiden"> | string | null | undefined,
  viewerTeamId: string | null | undefined,
): LeidenAnsicht {
  if (!gameState || !player) return NICHTS;
  const playerId = typeof player === "string" ? player : player.id;
  const voll = gameState.players.find((p) => p.id === playerId);
  if (!voll?.leiden?.length || !spielerLeidenAktivFuer(gameState)) return NICHTS;
  const teamId = gameState.rosters.find((r) => r.playerId === playerId)?.teamId ?? null;
  if (viewerTeamId && teamId === viewerTeamId) {
    return { art: "bekannt", voll: true, eintraege: voll.leiden.map((l) => eintragVoll(gameState, viewerTeamId, voll, l)) };
  }
  const stufe = viewerTeamId ? scoutSpannenStufeFuer(gameState, viewerTeamId, playerId) : 0;
  if (stufe <= 0) return NICHTS;
  if (stufe < 4) return { art: "auffaellig", hover: "Dem Scouting ist etwas aufgefallen. Für Näheres braucht es eine höhere Scouting-Stufe." };
  return {
    art: "bekannt",
    voll: false,
    eintraege: voll.leiden.map((l) => {
      const def = leidenDef(l.id);
      const zusatz = stufe >= 5 ? (l.bleibt ? "bleibende Folge" : LEIDEN_STUFE_NAME[l.stufe]) : null;
      return {
        id: l.id,
        name: def.name,
        stufe: stufe >= 5 ? l.stufe : null,
        zusatz,
        ausloeser: null,
        attribute: null,
        folgen: null,
        behandlung: null,
        abzug: [],
        hover: `${def.name}${zusatz ? ` (${zusatz})` : ""}\n${gross(def.hover)}`,
      };
    }),
  };
}

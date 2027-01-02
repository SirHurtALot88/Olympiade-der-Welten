/**
 * REGEL LORE_BEZIEHUNGEN (23.12.): Startbeziehungen aus Chris' Spielergeschichten (`lib/beziehungen/lore-beziehungen.ts`).
 *
 * Chris 23.12.: „daraus könntest du dann ja auch ein bisschen was für die Beziehungen ableiten“. Die TEXTE sind reine Anzeige und
 * gelten in jedem Spiel; die Beziehungen sind Spielstand und kommen nur so hinein:
 *
 *   NEUES SPIEL                              Lore-Beziehungen von Anfang an (Stempel `seasonState.loreBeziehungen`).
 *   laufendes Spiel in Saison 1              bekommt sie beim Laden nachgetragen (das neue Spiel, das kurz vor dem Ausrollen begann).
 *   laufendes Spiel ab Saison 2              unverändert.
 *   OLY_LORE_BEZIEHUNGEN=nachtragen          trägt sie auch in ältere laufende Spiele nach.
 *   Nachtragen heisst immer: nur fehlende Einträge, nie überschrieben; jede Lieferung genau einmal (der Stempel merkt sich die Quellen).
 *   Das GESAMTNETZ (Quelle `netz`, Chris 23.12.) bekommen nur neue Spiele und `nachtragen`, nie der Nachtrag in Saison 1.
 *   OLY_LORE_BEZIEHUNGEN=alt | aus           auch neue Spiele ohne Lore-Beziehungen. Schon Gebuchtes bleibt (Ausschalter der Beziehungen:
 *                                            `OLY_SPIELER_BEZIEHUNGEN`).
 *
 * Nur mit der Beziehungs-Regel (`spielerBeziehungenRegelAktivFuer`). Kein Verbraucher liest diesen Stempel im Rechenweg.
 */
import type { GameState } from "@/lib/data/olyDataTypes";
import { ergaenzeLoreBeziehungen, LORE_QUELLE_NETZ, loreBeziehungPaare, loreQuellen } from "@/lib/beziehungen/lore-beziehungen";
import { familieAktiv, familienPaare } from "@/lib/beziehungen/familie";
import type { SpielerBeziehungenStand } from "@/lib/beziehungen/spieler-beziehungen";
import { passungGeschichten } from "@/lib/beziehungen/passung";
import { spielerBeziehungenRegelAktivFuer } from "@/lib/resolve/spieler-beziehungen-regel";

export type LoreBeziehungenStempel = { seasonId: string | null; nachgetragen: boolean; quellen: string[] };

type Spielstand = Pick<GameState, "seasonState" | "season"> & {
  scenarioMeta?: { gameMode?: string | null } | null;
  players?: Array<{ id: string }>;
};

/** Beziehungen freigeschalteter Werkstatt-Figuren: gleiche Buchung wie die Lore. Hier, damit die grosse Datei nicht noch einen Lader bekommt. */
export const ergaenzeWerkstattBeziehungen = ergaenzeLoreBeziehungen;
/** Der Grund eines Paares aus der Vorgeschichte, fuer die Server-Vorlagen (die grosse Datei haengt nur an diesem Modul). */
export { loreAnlass } from "@/lib/beziehungen/lore-beziehungen";

const schalter = () => (process.env["OLY_LORE_BEZIEHUNGEN"] ?? "").trim().toLowerCase();
const AUS = ["alt", "aus", "0", "false", "nein", "off", "alt-sofort", "aus-sofort"];

/** Teil `familie`: Eintraege zwischen Verwandten markieren (verblassen nicht, belegen keinen der 8 Plaetze). */
export function markiereFamilie(gameState: Spielstand, stand: SpielerBeziehungenStand): SpielerBeziehungenStand {
  if (!familieAktiv(gameState)) return stand;
  const von = { ...stand.von };
  for (const p of familienPaare()) {
    for (const [a, b] of [[p.a, p.b], [p.b, p.a]] as const) {
      const eintrag = von[a]?.[b];
      if (eintrag && !eintrag.familie) von[a] = { ...von[a], [b]: { ...eintrag, familie: true } };
    }
  }
  return { ...stand, von };
}

function buche<T extends Spielstand>(gameState: T, nachgetragen: boolean, quellen: readonly string[] = loreQuellen()): T {
  if (!gameState?.seasonState) return gameState;
  const gebucht = gameState.seasonState.loreBeziehungen?.quellen ?? [];
  const fehlend = quellen.filter((q) => !gebucht.includes(q));
  if (fehlend.length === 0 || !spielerBeziehungenRegelAktivFuer(gameState)) return gameState;
  const ids = gameState.players ? new Set(gameState.players.map((p) => p.id)) : null;
  return {
    ...gameState,
    seasonState: {
      ...gameState.seasonState,
      spielerBeziehungen: markiereFamilie(gameState, ergaenzeLoreBeziehungen(gameState.seasonState.spielerBeziehungen, ids, loreBeziehungPaare(), fehlend)),
      loreBeziehungen: { seasonId: gameState.seasonState.seasonId ?? gameState.season?.id ?? null, nachgetragen, quellen: [...gebucht, ...fehlend] },
    },
  };
}

/** NEUES SPIEL: alle Lore-Beziehungen samt Netz ab Saison 1. Rein und idempotent. */
export function stempleLoreBeziehungenNeuesSpiel<T extends Spielstand>(gameState: T): T {
  return AUS.includes(schalter()) ? gameState : buche(gameState, false);
}

/** Saison 1 nach Kennung (`season-1`); ohne lesbare Nummer lieber nicht. */
function inSaisonEins(gameState: Spielstand): boolean {
  return /(^|[^0-9])1$/.test(String(gameState.season?.id ?? gameState.seasonState?.seasonId ?? ""));
}

/** LADE-MIGRATION: Saison-1-Spiele immer (ohne Netz), ältere und das Netz nur mit `OLY_LORE_BEZIEHUNGEN=nachtragen`. Rein und idempotent. */
export function trageLoreBeziehungenNach<T extends Spielstand>(gameState: T): T {
  if (AUS.includes(schalter()) || !gameState?.seasonState) return gameState;
  if (schalter() === "nachtragen") return buche(gameState, true);
  return inSaisonEins(gameState) ? buche(gameState, true, loreQuellen().filter((q) => q !== LORE_QUELLE_NETZ)) : gameState;
}

let geschichten: ReturnType<typeof passungGeschichten> | null = null;

/** Die Vorgeschichte je Paar fuer die Passung (`passung.ts`), nur am Server. */
export function lorePassungGeschichten(): ReturnType<typeof passungGeschichten> {
  return (geschichten ??= passungGeschichten(loreBeziehungPaare()));
}
